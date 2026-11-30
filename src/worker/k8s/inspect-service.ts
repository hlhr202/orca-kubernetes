import { stringify as stringifyYaml } from 'yaml';
import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import type {
  ClusterInfoDto,
  ConfigKeyDataDto,
  DescribeField,
  DescribeSection,
  ExplainFieldDto,
  ExplainResultDto,
  K8sEventDto,
  ResourceDescribeDto,
  ResourceDocumentDto,
  ResourceDocumentFormat,
  ResourceGetColumn,
  ResourceGetRow,
  ResourceGetSummaryDto,
} from '../../shared/inspect-types.ts';
import type { ExplorerNodeKind, ResourceRef } from '../../shared/tree-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import {
  extractConfigMapKeyNames,
  extractSecretKeyNames,
  sanitizeKubernetesObject,
} from '../security/kubernetes.ts';
import { redactText, redactUrl } from '../security/redact.ts';
import { KubectlCliAdapter } from './cli-adapter.ts';
import {
  buildListPathForTarget,
  buildResourceItemPath,
  formatRelativeAge,
  normalizeK8sEvent,
  sortEventsDescending,
} from './resource-paths.ts';
import { K8sTransportError, MAX_K8S_RESPONSE_BYTES, type K8sTransport } from './transport.ts';
import {
  deriveDeploymentStatus,
  derivePodStatus,
  encodeSeg,
  formatServicePorts,
  getMetadata,
  isRecord,
  type K8sListResponse,
} from './tree-projection.ts';

const OPENAPI_CACHE_MAX_ENTRIES = 4;
const OPENAPI_CACHE_TTL_MS = 5 * 60 * 1000;
const STRICT_BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

const utf8FatalDecoder = new TextDecoder('utf-8', { fatal: true });

export interface InspectServiceOptions {
  transport: K8sTransport;
  cliAdapter: KubectlCliAdapter;
  maxIpcResponseBytes?: number;
  now?: () => number;
}

interface OpenApiSchemaProperty {
  type?: string;
  description?: string;
  $ref?: string;
  items?: OpenApiSchemaProperty;
  additionalProperties?: OpenApiSchemaProperty | boolean;
}

interface OpenApiDefinition {
  description?: string;
  type?: string;
  required?: string[];
  properties?: Record<string, OpenApiSchemaProperty>;
  'x-kubernetes-group-version-kind'?: Array<{
    group?: string;
    version?: string;
    kind?: string;
  }>;
}

interface OpenApiCacheEntry {
  definitions: Record<string, OpenApiDefinition>;
  expiresAt: number;
}

function isBinaryBuffer(buf: Buffer): boolean {
  if (buf.byteLength === 0) return false;
  for (let i = 0; i < buf.byteLength; i += 1) {
    if (buf[i] === 0) return true;
  }
  let text: string;
  try {
    text = utf8FatalDecoder.decode(buf);
  } catch {
    return true;
  }
  let controlCount = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
      controlCount += 1;
    }
  }
  return text.length > 0 && controlCount / text.length > 0.1;
}

function decodeStrictBase64(raw: string): { ok: true; buffer: Buffer } | { ok: false } {
  const compact = raw.replace(/\s+/g, '');
  if (compact.length === 0) {
    return { ok: true, buffer: Buffer.alloc(0) };
  }
  if (compact.length % 4 !== 0 || !STRICT_BASE64_RE.test(compact)) {
    return { ok: false };
  }
  return { ok: true, buffer: Buffer.from(compact, 'base64') };
}

const MAX_MAP_ENTRY_CHARS = 512;
const MAX_MAP_SUMMARY_CHARS = 2_048;

function formatMapSummary(map: unknown): string {
  if (!isRecord(map)) return '<none>';
  const entries = Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return '<none>';
  const parts: string[] = [];
  let totalChars = 0;
  for (let i = 0; i < entries.length; i += 1) {
    const [k, rawV] = entries[i]!;
    const vStr = String(rawV);
    const boundedV =
      vStr.length > MAX_MAP_ENTRY_CHARS
        ? `${vStr.slice(0, MAX_MAP_ENTRY_CHARS)}...[truncated ${vStr.length - MAX_MAP_ENTRY_CHARS} chars]`
        : vStr;
    const item = `${k}=${boundedV}`;
    if (parts.length > 0 && totalChars + item.length + 2 > MAX_MAP_SUMMARY_CHARS) {
      parts.push(`...(+${entries.length - i} more)`);
      break;
    }
    parts.push(item);
    totalChars += item.length + 2;
  }
  return parts.join(', ');
}

function formatContainerState(statusObj?: Record<string, unknown>): string {
  if (!statusObj || !isRecord(statusObj.state)) return 'Unknown';
  const state = statusObj.state;
  if (isRecord(state.running)) return 'Running';
  if (isRecord(state.waiting)) {
    const reason = typeof state.waiting.reason === 'string' ? state.waiting.reason : 'Waiting';
    return `Waiting (${reason})`;
  }
  if (isRecord(state.terminated)) {
    const reason = typeof state.terminated.reason === 'string' ? state.terminated.reason : 'Terminated';
    const exit = typeof state.terminated.exitCode === 'number' ? `, exit ${state.terminated.exitCode}` : '';
    return `Terminated (${reason}${exit})`;
  }
  return 'Unknown';
}

function truncateUtf8ToBytes(text: string, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text;
  const buf = Buffer.from(text, 'utf8');
  // Back off from partial UTF-8 continuation bytes
  let end = Math.min(buf.byteLength, maxBytes);
  while (end > 0 && (buf[end - 1]! & 0xc0) === 0x80) {
    end -= 1;
  }
  if (end > 0 && (buf[end - 1]! & 0x80) !== 0) {
    end -= 1;
  }
  return buf.subarray(0, end).toString('utf8');
}

function resolveRefName(ref: string): string {
  const prefix = '#/definitions/';
  return ref.startsWith(prefix) ? ref.slice(prefix.length) : ref;
}

function describePropertyType(prop: OpenApiSchemaProperty | undefined): string {
  if (!prop) return 'object';
  if (prop.type === 'array') {
    const itemType = prop.items ? describePropertyType(prop.items) : 'any';
    return `[]${itemType}`;
  }
  if (prop.type === 'object' && prop.additionalProperties && typeof prop.additionalProperties === 'object') {
    return `map[string]${describePropertyType(prop.additionalProperties)}`;
  }
  if (prop.$ref) {
    const name = resolveRefName(prop.$ref);
    const short = name.split('.').pop() ?? name;
    return short;
  }
  return prop.type ?? 'object';
}

export class InspectService {
  private readonly transport: K8sTransport;
  private readonly cliAdapter: KubectlCliAdapter;
  private readonly maxIpcResponseBytes: number;
  private readonly now: () => number;
  private readonly openApiCache = new Map<string, OpenApiCacheEntry>();

  constructor(options: InspectServiceOptions) {
    this.transport = options.transport;
    this.cliAdapter = options.cliAdapter;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
    this.now = options.now ?? (() => Date.now());
  }

  public clearCache(): void {
    this.openApiCache.clear();
  }

  /**
   * `Load` (`extension.vsKubernetesLoad`): fetches exact live object by GVR/name/namespace,
   * enforces optional `expectedUid` pin (`409 RESOURCE_CHANGED`), masks Secret values,
   * renders YAML & JSON, and enforces the 820 KiB IPC DTO cap.
   */
  public async loadResource(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      resource: ResourceRef;
      expectedUid?: string;
      format?: ResourceDocumentFormat;
    },
    signal?: AbortSignal
  ): Promise<ResourceDocumentDto> {
    const activeNs = snapshot.activeNamespace ?? snapshot.contexts.get(params.context)?.namespace ?? 'default';
    const target = buildResourceItemPath(params.resource, activeNs);

    const resp = await this.transport.requestJson<Record<string, unknown>>(
      snapshot,
      params.context,
      {
        path: target.path,
        preferPartialMetadata: false,
        signal,
      }
    );

    const rawObj = isRecord(resp.data) ? resp.data : {};
    const meta = getMetadata(rawObj);
    const liveUid = meta.uid;

    if (params.expectedUid && liveUid && liveUid !== params.expectedUid) {
      throw new K8sTransportError(
        'RESOURCE_CHANGED',
        `Resource "${target.name}" was replaced (expected UID ${params.expectedUid}, found ${liveUid}).`,
        409,
        {
          expectedUid: params.expectedUid,
          actualUid: liveUid,
          name: target.name,
          namespace: target.namespace,
        }
      );
    }

    const resolvedKind = typeof rawObj.kind === 'string' && rawObj.kind ? rawObj.kind : target.gvr.kind;
    const isSecret = resolvedKind === 'Secret';
    const safeObj = sanitizeKubernetesObject({
      apiVersion:
        typeof rawObj.apiVersion === 'string' && rawObj.apiVersion
          ? rawObj.apiVersion
          : target.gvr.group
            ? `${target.gvr.group}/${target.gvr.version}`
            : target.gvr.version,
      kind: resolvedKind,
      ...rawObj,
    });

    const yamlText = stringifyYaml(safeObj, { lineWidth: 0 });
    const jsonText = JSON.stringify(safeObj, null, 2);
    const format: ResourceDocumentFormat = params.format === 'json' ? 'json' : 'yaml';

    const dto: ResourceDocumentDto = {
      context: params.context,
      apiVersion: String(safeObj.apiVersion ?? ''),
      kind: resolvedKind,
      name: meta.name ?? target.name,
      namespace: meta.namespace ?? target.namespace,
      uid: liveUid,
      resourceVersion: meta.resourceVersion,
      format,
      content: format === 'json' ? jsonText : yamlText,
      yaml: yamlText,
      json: jsonText,
      maskedSecret: isSecret,
      fetchedAt: this.now(),
    };

    return this.fitDocumentToBudget(dto);
  }

  /**
   * `Get` (`extension.vsKubernetesGet`): compact tabular summary for either a single resource
   * or a branch list.
   */
  public async getResourceSummary(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      resource?: ResourceRef;
      nodeKind?: ExplorerNodeKind;
      namespace?: string;
    },
    signal?: AbortSignal
  ): Promise<ResourceGetSummaryDto> {
    const activeNs =
      params.namespace ??
      params.resource?.namespace ??
      snapshot.activeNamespace ??
      snapshot.contexts.get(params.context)?.namespace ??
      'default';

    const isSingleObject =
      Boolean(params.resource?.name) &&
      params.nodeKind !== 'group' &&
      params.nodeKind !== 'subgroup' &&
      params.nodeKind !== 'crd';

    let items: Record<string, unknown>[] = [];
    let kind = params.resource?.kind ?? 'Resource';
    let listResourceVersion: string | undefined;
    let subtitle: string | undefined;

    if (isSingleObject && params.resource) {
      const target = buildResourceItemPath(params.resource, activeNs);
      const resp = await this.transport.requestJson<Record<string, unknown>>(
        snapshot,
        params.context,
        {
          path: target.path,
          preferPartialMetadata: false,
          signal,
        }
      );
      if (isRecord(resp.data)) {
        items = [sanitizeKubernetesObject(resp.data)];
        kind = typeof resp.data.kind === 'string' && resp.data.kind ? resp.data.kind : target.gvr.kind;
        listResourceVersion = getMetadata(resp.data).resourceVersion;
      }
      subtitle = target.namespace ? `${kind} · ${target.namespace}` : kind;
    } else {
      const target = buildListPathForTarget({
        resource: params.resource,
        nodeKind: params.nodeKind,
        namespace: activeNs,
      });
      const resp = await this.transport.requestJson<K8sListResponse>(
        snapshot,
        params.context,
        {
          path: target.path,
          preferPartialMetadata: false,
          signal,
        }
      );
      kind = target.gvr.kind;
      listResourceVersion = resp.data.metadata?.resourceVersion;
      items = (resp.data.items ?? [])
        .filter(isRecord)
        .map((item) => sanitizeKubernetesObject(item));
      subtitle = target.namespace ? `${target.gvr.plural} · ${target.namespace}` : target.gvr.plural;
    }

    const { columns, rows } = this.projectGetTable(kind, items, activeNs);
    const result: ResourceGetSummaryDto = {
      title: isSingleObject ? `${kind}/${params.resource?.name ?? ''}` : kind,
      subtitle,
      context: params.context,
      namespace: activeNs,
      columns,
      rows,
      listResourceVersion,
      fetchedAt: this.now(),
    };

    return this.fitGetSummaryToBudget(result);
  }

  /**
   * `Describe` + `Describe Refresh`: structured resource description + related events,
   * with optional fixed-argument `kubectl describe` adapter fallback.
   */
  public async describeResource(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      resource: ResourceRef;
      useKubectl?: boolean;
      kubectlPath?: string;
    },
    signal?: AbortSignal
  ): Promise<ResourceDescribeDto> {
    const activeNs = snapshot.activeNamespace ?? snapshot.contexts.get(params.context)?.namespace ?? 'default';
    const target = buildResourceItemPath(params.resource, activeNs);

    if (params.useKubectl) {
      const cliRes = await this.cliAdapter.describe(
        snapshot,
        params.context,
        {
          kind: target.gvr.plural || target.gvr.kind,
          name: target.name,
          namespace: target.namespace,
        },
        { kubectlPath: params.kubectlPath, signal }
      );
      return this.fitDescribeToBudget({
        context: params.context,
        kind: target.gvr.kind,
        name: target.name,
        namespace: target.namespace,
        uid: params.resource.uid,
        resourceVersion: params.resource.resourceVersion,
        source: 'kubectl',
        sections: [
          {
            id: 'kubectl-output',
            title: `kubectl describe ${target.gvr.kind}/${target.name}`,
            text: cliRes.stdout,
          },
        ],
        relatedEvents: [],
        fetchedAt: this.now(),
      });
    }

    const resp = await this.transport.requestJson<Record<string, unknown>>(
      snapshot,
      params.context,
      {
        path: target.path,
        preferPartialMetadata: false,
        signal,
      }
    );

    const rawObj = isRecord(resp.data) ? resp.data : {};
    const safeObj = sanitizeKubernetesObject(rawObj);
    const meta = getMetadata(safeObj);
    const resolvedKind = typeof safeObj.kind === 'string' && safeObj.kind ? safeObj.kind : target.gvr.kind;

    let relatedEvents: K8sEventDto[] = [];
    let eventsWarning: string | undefined;
    try {
      relatedEvents = await this.fetchRelatedEvents(
        snapshot,
        params.context,
        meta.namespace ?? target.namespace,
        meta.name ?? target.name,
        meta.uid,
        signal
      );
    } catch (err) {
      eventsWarning = `Related events unavailable: ${redactText(err instanceof Error ? err.message : String(err))}`;
    }

    const sections = this.buildDescribeSections(resolvedKind, safeObj, relatedEvents, eventsWarning);
    return this.fitDescribeToBudget({
      context: params.context,
      kind: resolvedKind,
      name: meta.name ?? target.name,
      namespace: meta.namespace ?? target.namespace,
      uid: meta.uid,
      resourceVersion: meta.resourceVersion,
      source: 'api',
      sections,
      relatedEvents,
      warning: eventsWarning,
      fetchedAt: this.now(),
    });
  }

  /**
   * `Cluster Info` (`extension.vsKubernetesClusterInfo`): `/version`, `/api`, `/apis`, and redacted server URL.
   */
  public async getClusterInfo(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    signal?: AbortSignal
  ): Promise<ClusterInfoDto> {
    const ctx = snapshot.contexts.get(contextName);
    if (!ctx) {
      throw new K8sTransportError('NOT_FOUND', `Context "${contextName}" was not found.`);
    }
    const cluster = snapshot.clusters.get(ctx.cluster);
    const serverUrl = redactUrl(cluster?.server ?? '');

    const [versionResp, coreResp, apisResp] = await Promise.all([
      this.transport
        .requestJson<Record<string, unknown>>(snapshot, contextName, { path: '/version', signal })
        .catch(() => null),
      this.transport
        .requestJson<{ versions?: string[] }>(snapshot, contextName, { path: '/api', signal })
        .catch(() => null),
      this.transport
        .requestJson<{ groups?: Array<{ name?: string; preferredVersion?: { groupVersion?: string } }> }>(
          snapshot,
          contextName,
          { path: '/apis', signal }
        )
        .catch(() => null),
    ]);

    if (!versionResp && !coreResp && !apisResp) {
      throw new K8sTransportError(
        'UNAVAILABLE',
        `Unable to reach Kubernetes API server for context "${contextName}".`
      );
    }

    const ver = versionResp?.data ?? {};
    const groups = apisResp?.data.groups ?? [];
    const preferredApiGroups = groups
      .map((g) => g.preferredVersion?.groupVersion ?? g.name ?? '')
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));

    return {
      context: contextName,
      clusterName: ctx.cluster,
      serverUrl,
      gitVersion: typeof ver.gitVersion === 'string' ? ver.gitVersion : undefined,
      major: typeof ver.major === 'string' ? ver.major : undefined,
      minor: typeof ver.minor === 'string' ? ver.minor : undefined,
      platform: typeof ver.platform === 'string' ? ver.platform : undefined,
      goVersion: typeof ver.goVersion === 'string' ? ver.goVersion : undefined,
      apiGroupsCount: groups.length,
      coreApiVersions: Array.isArray(coreResp?.data.versions) ? coreResp.data.versions : ['v1'],
      preferredApiGroups: preferredApiGroups.slice(0, 60),
      fetchedAt: this.now(),
    };
  }

  /**
   * `Explain` (`extension.vsKubernetesExplain`): OpenAPI v2 schema lookup with bounded cache
   * and 2 MB receive cap, plus optional `kubectl explain` fallback.
   */
  public async explainResource(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      fieldPath: string;
      useKubectl?: boolean;
      kubectlPath?: string;
    },
    signal?: AbortSignal
  ): Promise<ExplainResultDto> {
    const fieldPath = params.fieldPath.trim();
    if (!fieldPath) {
      throw new K8sTransportError('INVALID_PARAMS', 'Field path is required for Explain (e.g. "pod.spec").');
    }

    if (params.useKubectl) {
      const cliRes = await this.cliAdapter.explain(snapshot, params.context, fieldPath, {
        kubectlPath: params.kubectlPath,
        signal,
      });
      return this.fitExplainToBudget({
        context: params.context,
        fieldPath,
        source: 'kubectl',
        description: '',
        fields: [],
        rawText: cliRes.stdout,
        fetchedAt: this.now(),
      });
    }

    let definitions: Awaited<ReturnType<InspectService['loadOpenApiDefinitions']>>;
    try {
      definitions = await this.loadOpenApiDefinitions(snapshot, params.context, signal);
    } catch (err) {
      if (err instanceof K8sTransportError && err.code === 'TOO_LARGE') {
        try {
          const cliRes = await this.cliAdapter.explain(snapshot, params.context, fieldPath, {
            kubectlPath: params.kubectlPath,
            signal,
          });
          return this.fitExplainToBudget({
            context: params.context,
            fieldPath,
            source: 'kubectl',
            description: '',
            fields: [],
            rawText: cliRes.stdout,
            fetchedAt: this.now(),
          });
        } catch {
          throw err;
        }
      }
      throw err;
    }
    const resolved = this.resolveOpenApiPath(definitions, fieldPath);
    if (!resolved) {
      throw new K8sTransportError(
        'NOT_FOUND',
        `Schema definition for "${fieldPath}" was not found in cluster OpenAPI v2 specification.`
      );
    }

    return this.fitExplainToBudget({
      context: params.context,
      fieldPath,
      source: 'openapi',
      kind: resolved.kind,
      version: resolved.version,
      type: resolved.type,
      description: resolved.description,
      fields: resolved.fields,
      fetchedAt: this.now(),
    });
  }

  /**
   * `Load ConfigMap / Secret Key` (`extension.vsKubernetesLoadConfigMapData`):
   * On-demand single-key fetch distinguishing `value`, `empty`, `absent`, `binary`, and `decode_error`.
   * Zero Secret value logging.
   */
  public async loadConfigKeyData(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      kind: 'ConfigMap' | 'Secret';
      name: string;
      namespace: string;
      key: string;
      expectedUid?: string;
    },
    signal?: AbortSignal
  ): Promise<ConfigKeyDataDto> {
    const plural = params.kind === 'Secret' ? 'secrets' : 'configmaps';
    const ns = params.namespace || snapshot.activeNamespace || 'default';
    if (!params.name || !params.key) {
      throw new K8sTransportError('INVALID_PARAMS', 'Resource name and key are required.');
    }

    const resp = await this.transport.requestJson<Record<string, unknown>>(
      snapshot,
      params.context,
      {
        path: `/api/v1/namespaces/${encodeSeg(ns)}/${plural}/${encodeSeg(params.name)}`,
        preferPartialMetadata: false,
        signal,
      }
    );

    const obj = isRecord(resp.data) ? resp.data : {};
    const meta = getMetadata(obj);
    if (params.expectedUid && meta.uid && meta.uid !== params.expectedUid) {
      throw new K8sTransportError(
        'RESOURCE_CHANGED',
        `${params.kind} "${params.name}" was replaced (UID changed).`,
        409,
        { expectedUid: params.expectedUid, actualUid: meta.uid }
      );
    }

    const base: Omit<ConfigKeyDataDto, 'state' | 'byteLength'> = {
      context: params.context,
      kind: params.kind,
      name: meta.name ?? params.name,
      namespace: meta.namespace ?? ns,
      uid: meta.uid,
      resourceVersion: meta.resourceVersion,
      key: params.key,
      isSecret: params.kind === 'Secret',
      fetchedAt: this.now(),
    };

    const ensureConfigKeyFitsBudget = (dto: ConfigKeyDataDto): ConfigKeyDataDto => {
      const bytes = Buffer.byteLength(JSON.stringify(dto), 'utf8');
      if (bytes > this.maxIpcResponseBytes) {
        throw new K8sTransportError(
          'TOO_LARGE',
          `${params.kind} key "${params.key}" (${bytes} bytes) exceeds the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget and cannot be truncated safely.`,
          413,
          { bytes, limit: this.maxIpcResponseBytes }
        );
      }
      return dto;
    };

    const dataMap = isRecord(obj.data) ? obj.data : undefined;

    if (params.kind === 'ConfigMap') {
      const binaryMap = isRecord(obj.binaryData) ? obj.binaryData : undefined;
      if (dataMap && Object.prototype.hasOwnProperty.call(dataMap, params.key)) {
        const val = dataMap[params.key];
        const text = typeof val === 'string' ? val : String(val ?? '');
        if (text.length === 0) {
          return { ...base, state: 'empty', value: '', byteLength: 0, encoding: 'utf8' };
        }
        return ensureConfigKeyFitsBudget({
          ...base,
          state: 'value',
          value: text,
          byteLength: Buffer.byteLength(text, 'utf8'),
          encoding: 'utf8',
        });
      }
      if (binaryMap && Object.prototype.hasOwnProperty.call(binaryMap, params.key)) {
        const rawB64 = String(binaryMap[params.key] ?? '');
        const decoded = decodeStrictBase64(rawB64);
        if (!decoded.ok) {
          return {
            ...base,
            state: 'decode_error',
            byteLength: 0,
            encoding: 'base64',
            message: `Invalid base64 encoding in ConfigMap binaryData key "${params.key}".`,
          };
        }
        if (decoded.buffer.byteLength === 0) {
          return { ...base, state: 'empty', value: '', byteLength: 0, encoding: 'binary' };
        }
        return {
          ...base,
          state: 'binary',
          byteLength: decoded.buffer.byteLength,
          encoding: 'binary',
          message: `Key "${params.key}" contains ${decoded.buffer.byteLength} bytes of binary data.`,
        };
      }
      return {
        ...base,
        state: 'absent',
        byteLength: 0,
        message: `Key "${params.key}" is absent in ConfigMap "${params.name}".`,
      };
    }

    // Secret: inspect `data` (base64) or `stringData` (plaintext) without logging values
    const stringDataMap = isRecord(obj.stringData) ? obj.stringData : undefined;
    if (dataMap && Object.prototype.hasOwnProperty.call(dataMap, params.key)) {
      const rawVal = dataMap[params.key];
      if (typeof rawVal !== 'string') {
        return {
          ...base,
          state: 'decode_error',
          byteLength: 0,
          encoding: 'base64',
          message: `Secret key "${params.key}" is not a base64 string.`,
        };
      }
      const decoded = decodeStrictBase64(rawVal);
      if (!decoded.ok) {
        return {
          ...base,
          state: 'decode_error',
          byteLength: 0,
          encoding: 'base64',
          message: `Failed to base64-decode Secret key "${params.key}".`,
        };
      }
      if (decoded.buffer.byteLength === 0) {
        return { ...base, state: 'empty', value: '', byteLength: 0, encoding: 'base64' };
      }
      if (isBinaryBuffer(decoded.buffer)) {
        return {
          ...base,
          state: 'binary',
          byteLength: decoded.buffer.byteLength,
          encoding: 'binary',
          message: `Secret key "${params.key}" contains ${decoded.buffer.byteLength} bytes of binary/non-UTF-8 data.`,
        };
      }
      const text = decoded.buffer.toString('utf8');
      return ensureConfigKeyFitsBudget({
        ...base,
        state: 'value',
        value: text,
        byteLength: decoded.buffer.byteLength,
        encoding: 'utf8',
      });
    }

    if (stringDataMap && Object.prototype.hasOwnProperty.call(stringDataMap, params.key)) {
      const text = String(stringDataMap[params.key] ?? '');
      if (text.length === 0) {
        return { ...base, state: 'empty', value: '', byteLength: 0, encoding: 'utf8' };
      }
      return ensureConfigKeyFitsBudget({
        ...base,
        state: 'value',
        value: text,
        byteLength: Buffer.byteLength(text, 'utf8'),
        encoding: 'utf8',
      });
    }

    return {
      ...base,
      state: 'absent',
      byteLength: 0,
      message: `Key "${params.key}" is absent in Secret "${params.name}".`,
    };
  }

  private async fetchRelatedEvents(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string | undefined,
    objectName: string,
    objectUid: string | undefined,
    signal?: AbortSignal
  ): Promise<K8sEventDto[]> {
    const path = namespace
      ? `/api/v1/namespaces/${encodeSeg(namespace)}/events`
      : '/api/v1/events';

    const resp = await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
      path,
      query: { fieldSelector: `involvedObject.name=${objectName}` },
      preferPartialMetadata: false,
      signal,
    });

    const events = (resp.data.items ?? [])
      .filter(isRecord)
      .map((item) => normalizeK8sEvent(item))
      .filter((ev) => {
        if (objectUid && ev.involvedUid) {
          return ev.involvedUid === objectUid;
        }
        return !ev.involvedName || ev.involvedName === objectName;
      });

    return sortEventsDescending(events).slice(0, 50);
  }

  private buildDescribeSections(
    kind: string,
    obj: Record<string, unknown>,
    events: K8sEventDto[],
    eventsWarning?: string
  ): DescribeSection[] {
    const meta = getMetadata(obj);
    const spec = isRecord(obj.spec) ? obj.spec : {};
    const status = isRecord(obj.status) ? obj.status : {};
    const sections: DescribeSection[] = [];

    // 1. Metadata
    const metaFields: DescribeField[] = [
      { label: 'Name', value: meta.name ?? '-', mono: true },
      ...(meta.namespace ? [{ label: 'Namespace', value: meta.namespace, mono: true }] : []),
      { label: 'Kind', value: kind },
      ...(typeof obj.apiVersion === 'string' ? [{ label: 'API Version', value: obj.apiVersion, mono: true }] : []),
      ...(meta.uid ? [{ label: 'UID', value: meta.uid, mono: true }] : []),
      ...(meta.resourceVersion ? [{ label: 'Resource Version', value: meta.resourceVersion, mono: true }] : []),
      { label: 'Age', value: formatRelativeAge(meta.creationTimestamp, this.now()) },
      { label: 'Labels', value: formatMapSummary(meta.labels), mono: true },
      { label: 'Annotations', value: formatMapSummary((obj.metadata as Record<string, unknown> | undefined)?.annotations), mono: true },
    ];
    sections.push({ id: 'metadata', title: 'Metadata', fields: metaFields });

    // 2. Spec Highlights
    const specFields: DescribeField[] = [];
    if (kind === 'Pod') {
      if (typeof spec.nodeName === 'string') specFields.push({ label: 'Node', value: spec.nodeName, mono: true });
      if (typeof spec.serviceAccountName === 'string') specFields.push({ label: 'Service Account', value: spec.serviceAccountName, mono: true });
      if (typeof spec.restartPolicy === 'string') specFields.push({ label: 'Restart Policy', value: spec.restartPolicy });
      if (typeof spec.dnsPolicy === 'string') specFields.push({ label: 'DNS Policy', value: spec.dnsPolicy });
    } else if (kind === 'Deployment' || kind === 'StatefulSet') {
      if (typeof spec.replicas === 'number') specFields.push({ label: 'Replicas', value: String(spec.replicas), mono: true });
      if (isRecord(spec.strategy) && typeof spec.strategy.type === 'string') {
        specFields.push({ label: 'Strategy', value: spec.strategy.type });
      }
      if (isRecord(spec.selector) && isRecord(spec.selector.matchLabels)) {
        specFields.push({ label: 'Selector', value: formatMapSummary(spec.selector.matchLabels), mono: true });
      }
    } else if (kind === 'Service') {
      if (typeof spec.type === 'string') specFields.push({ label: 'Type', value: spec.type });
      if (typeof spec.clusterIP === 'string') specFields.push({ label: 'Cluster IP', value: spec.clusterIP, mono: true });
      const ports = formatServicePorts(spec);
      if (ports) specFields.push({ label: 'Ports', value: ports, mono: true });
      if (isRecord(spec.selector)) specFields.push({ label: 'Selector', value: formatMapSummary(spec.selector), mono: true });
    } else if (kind === 'ConfigMap') {
      const keys = extractConfigMapKeyNames(obj);
      specFields.push({ label: 'Data Keys', value: keys.length > 0 ? keys.join(', ') : '<none>', mono: true });
    } else if (kind === 'Secret') {
      if (typeof obj.type === 'string') specFields.push({ label: 'Secret Type', value: obj.type, mono: true });
      const keys = extractSecretKeyNames(obj);
      specFields.push({ label: 'Data Keys', value: keys.length > 0 ? `${keys.join(', ')} (values masked)` : '<none>', mono: true });
    } else if (kind === 'CronJob') {
      if (typeof spec.schedule === 'string') specFields.push({ label: 'Schedule', value: spec.schedule, mono: true });
      if (typeof spec.suspend === 'boolean') specFields.push({ label: 'Suspend', value: String(spec.suspend) });
    } else {
      for (const [k, v] of Object.entries(spec).slice(0, 8)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          specFields.push({ label: k, value: String(v), mono: true });
        }
      }
    }
    if (specFields.length > 0) {
      sections.push({ id: 'spec', title: 'Spec Highlights', fields: specFields });
    }

    // 3. Status & Conditions
    const statusFields: DescribeField[] = [];
    if (kind === 'Pod') {
      const podInfo = derivePodStatus(obj);
      statusFields.push({ label: 'Status', value: podInfo.status });
      statusFields.push({ label: 'Ready', value: `${podInfo.readyCount}/${podInfo.totalCount}`, mono: true });
      if (podInfo.podIp) statusFields.push({ label: 'Pod IP', value: podInfo.podIp, mono: true });
      if (typeof status.hostIP === 'string') statusFields.push({ label: 'Host IP', value: status.hostIP, mono: true });
      if (typeof status.qosClass === 'string') statusFields.push({ label: 'QoS Class', value: status.qosClass });
    } else if (kind === 'Deployment') {
      const dep = deriveDeploymentStatus(obj);
      statusFields.push({ label: 'Replicas', value: `${dep.ready} ready / ${dep.available} available / ${dep.desired} desired`, mono: true });
    } else {
      for (const [k, v] of Object.entries(status).slice(0, 6)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          statusFields.push({ label: k, value: String(v), mono: true });
        }
      }
    }

    const conditions = Array.isArray(status.conditions) ? status.conditions.filter(isRecord) : [];
    const conditionTable =
      conditions.length > 0
        ? {
            columns: [
              { key: 'type', label: 'Type' },
              { key: 'status', label: 'Status' },
              { key: 'reason', label: 'Reason' },
              { key: 'message', label: 'Message' },
            ],
            rows: conditions.map((c, idx) => ({
              id: `cond-${idx}`,
              cells: {
                type: String(c.type ?? ''),
                status: String(c.status ?? ''),
                reason: String(c.reason ?? '-'),
                message: String(c.message ?? '-'),
              },
            })),
          }
        : undefined;

    if (statusFields.length > 0 || conditionTable) {
      sections.push({
        id: 'status',
        title: 'Status & Conditions',
        fields: statusFields.length > 0 ? statusFields : undefined,
        table: conditionTable,
      });
    }

    // 4. Containers (Pod or workload pod template)
    const podSpec =
      kind === 'Pod'
        ? spec
        : isRecord(spec.template) && isRecord(spec.template.spec)
          ? spec.template.spec
          : undefined;

    if (podSpec) {
      const containerRows: ResourceGetRow[] = [];
      const appStatuses = Array.isArray(status.containerStatuses) ? status.containerStatuses.filter(isRecord) : [];
      const initStatuses = Array.isArray(status.initContainerStatuses) ? status.initContainerStatuses.filter(isRecord) : [];
      const ephStatuses = Array.isArray(status.ephemeralContainerStatuses) ? status.ephemeralContainerStatuses.filter(isRecord) : [];

      const pushContainers = (
        list: unknown,
        category: string,
        statuses: Record<string, unknown>[]
      ): void => {
        if (!Array.isArray(list)) return;
        for (const item of list) {
          if (!isRecord(item) || typeof item.name !== 'string') continue;
          const st = statuses.find((s) => s.name === item.name);
          containerRows.push({
            id: `${category}-${item.name}`,
            cells: {
              name: item.name,
              category,
              image: typeof item.image === 'string' ? item.image : '-',
              ready: st ? String(Boolean(st.ready)) : '-',
              state: st ? formatContainerState(st) : '-',
              restarts: st && typeof st.restartCount === 'number' ? String(st.restartCount) : '-',
            },
          });
        }
      };

      pushContainers(podSpec.initContainers, 'init', initStatuses);
      pushContainers(podSpec.containers, 'app', appStatuses);
      pushContainers(podSpec.ephemeralContainers, 'ephemeral', ephStatuses);

      if (containerRows.length > 0) {
        sections.push({
          id: 'containers',
          title: 'Containers',
          table: {
            columns: [
              { key: 'name', label: 'Name', mono: true },
              { key: 'category', label: 'Category' },
              { key: 'image', label: 'Image', mono: true },
              { key: 'ready', label: 'Ready' },
              { key: 'state', label: 'State' },
              { key: 'restarts', label: 'Restarts', align: 'end', mono: true },
            ],
            rows: containerRows,
          },
        });
      }
    }

    // 5. Related Events
    sections.push({
      id: 'events',
      title: 'Related Events',
      text: events.length === 0 ? (eventsWarning ?? 'No related events.') : undefined,
      table:
        events.length > 0
          ? {
              columns: [
                { key: 'type', label: 'Type' },
                { key: 'reason', label: 'Reason' },
                { key: 'count', label: 'Count', align: 'end', mono: true },
                { key: 'age', label: 'Last Seen' },
                { key: 'message', label: 'Message' },
              ],
              rows: events.map((ev) => ({
                id: ev.uid,
                tone: ev.type === 'Warning' ? 'warning' : 'neutral',
                cells: {
                  type: ev.type,
                  reason: ev.reason,
                  count: String(ev.count),
                  age: formatRelativeAge(ev.lastTimestamp ?? ev.eventTime ?? ev.firstTimestamp, this.now()),
                  message: ev.message,
                },
              })),
            }
          : undefined,
    });

    return sections;
  }

  private projectGetTable(
    kind: string,
    items: Record<string, unknown>[],
    fallbackNs: string
  ): { columns: ResourceGetColumn[]; rows: ResourceGetRow[] } {
    const nowMs = this.now();
    if (kind === 'Pod') {
      const columns: ResourceGetColumn[] = [
        { key: 'name', label: 'Name', mono: true },
        { key: 'ready', label: 'Ready', mono: true },
        { key: 'status', label: 'Status' },
        { key: 'restarts', label: 'Restarts', align: 'end', mono: true },
        { key: 'ip', label: 'IP', mono: true },
        { key: 'node', label: 'Node', mono: true },
        { key: 'age', label: 'Age' },
      ];
      const rows: ResourceGetRow[] = items.map((item) => {
        const meta = getMetadata(item);
        const spec = isRecord(item.spec) ? item.spec : {};
        const statusObj = isRecord(item.status) ? item.status : {};
        const pod = derivePodStatus(item);
        const statuses = Array.isArray(statusObj.containerStatuses)
          ? statusObj.containerStatuses.filter(isRecord)
          : [];
        const restarts = statuses.reduce(
          (sum, c) => sum + (typeof c.restartCount === 'number' ? c.restartCount : 0),
          0
        );
        return {
          id: meta.uid ?? meta.name ?? 'pod',
          tone: pod.tone,
          cells: {
            name: meta.name ?? '-',
            ready: `${pod.readyCount}/${pod.totalCount}`,
            status: pod.status,
            restarts: String(restarts),
            ip: pod.podIp || '<none>',
            node: typeof spec.nodeName === 'string' ? spec.nodeName : '-',
            age: formatRelativeAge(meta.creationTimestamp, nowMs),
          },
        };
      });
      return { columns, rows };
    }

    if (kind === 'Deployment') {
      const columns: ResourceGetColumn[] = [
        { key: 'name', label: 'Name', mono: true },
        { key: 'ready', label: 'Ready', mono: true },
        { key: 'available', label: 'Available', align: 'end', mono: true },
        { key: 'age', label: 'Age' },
      ];
      const rows: ResourceGetRow[] = items.map((item) => {
        const meta = getMetadata(item);
        const dep = deriveDeploymentStatus(item);
        return {
          id: meta.uid ?? meta.name ?? 'dep',
          tone: dep.tone,
          cells: {
            name: meta.name ?? '-',
            ready: dep.description,
            available: String(dep.available),
            age: formatRelativeAge(meta.creationTimestamp, nowMs),
          },
        };
      });
      return { columns, rows };
    }

    if (kind === 'Service') {
      const columns: ResourceGetColumn[] = [
        { key: 'name', label: 'Name', mono: true },
        { key: 'type', label: 'Type' },
        { key: 'clusterIp', label: 'Cluster IP', mono: true },
        { key: 'ports', label: 'Ports', mono: true },
        { key: 'age', label: 'Age' },
      ];
      const rows: ResourceGetRow[] = items.map((item) => {
        const meta = getMetadata(item);
        const spec = isRecord(item.spec) ? item.spec : {};
        return {
          id: meta.uid ?? meta.name ?? 'svc',
          cells: {
            name: meta.name ?? '-',
            type: typeof spec.type === 'string' ? spec.type : 'ClusterIP',
            clusterIp: typeof spec.clusterIP === 'string' ? spec.clusterIP : '<none>',
            ports: formatServicePorts(spec) || '<none>',
            age: formatRelativeAge(meta.creationTimestamp, nowMs),
          },
        };
      });
      return { columns, rows };
    }

    const columns: ResourceGetColumn[] = [
      { key: 'name', label: 'Name', mono: true },
      { key: 'namespace', label: 'Namespace', mono: true },
      { key: 'rv', label: 'Resource Version', mono: true },
      { key: 'age', label: 'Age' },
    ];
    const rows: ResourceGetRow[] = items.map((item) => {
      const meta = getMetadata(item);
      return {
        id: meta.uid ?? meta.name ?? 'item',
        cells: {
          name: meta.name ?? '-',
          namespace: meta.namespace ?? fallbackNs ?? '-',
          rv: meta.resourceVersion ?? '-',
          age: formatRelativeAge(meta.creationTimestamp, nowMs),
        },
      };
    });
    return { columns, rows };
  }

  private async loadOpenApiDefinitions(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    signal?: AbortSignal
  ): Promise<Record<string, OpenApiDefinition>> {
    const cacheKey = `${snapshot.identityEpoch}:${contextName}`;
    const nowMs = this.now();
    const cached = this.openApiCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      // LRU refresh
      this.openApiCache.delete(cacheKey);
      this.openApiCache.set(cacheKey, cached);
      return cached.definitions;
    }

    const resp = await this.transport.requestJson<{ definitions?: Record<string, OpenApiDefinition> }>(
      snapshot,
      contextName,
      {
        path: '/openapi/v2',
        maxBytes: MAX_K8S_RESPONSE_BYTES,
        budgetStage: 'openapi-v2',
        signal,
      }
    );

    const defs = isRecord(resp.data?.definitions)
      ? (resp.data.definitions as Record<string, OpenApiDefinition>)
      : {};

    while (this.openApiCache.size >= OPENAPI_CACHE_MAX_ENTRIES) {
      const oldest = this.openApiCache.keys().next().value;
      if (oldest === undefined) break;
      this.openApiCache.delete(oldest);
    }
    this.openApiCache.set(cacheKey, {
      definitions: defs,
      expiresAt: nowMs + OPENAPI_CACHE_TTL_MS,
    });

    return defs;
  }

  private resolveOpenApiPath(
    definitions: Record<string, OpenApiDefinition>,
    fieldPath: string
  ): {
    kind?: string;
    version?: string;
    type?: string;
    description: string;
    fields: ExplainFieldDto[];
  } | null {
    const segments = fieldPath
      .split('.')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) return null;

    const rootSegment = segments[0]!.toLowerCase();
    const aliases: Record<string, string> = {
      po: 'pod',
      pods: 'pod',
      deploy: 'deployment',
      deployments: 'deployment',
      svc: 'service',
      services: 'service',
      cm: 'configmap',
      configmaps: 'configmap',
      secrets: 'secret',
      ns: 'namespace',
      namespaces: 'namespace',
      no: 'node',
      nodes: 'node',
      sts: 'statefulset',
      statefulsets: 'statefulset',
      ds: 'daemonset',
      daemonsets: 'daemonset',
      jobs: 'job',
      cj: 'cronjob',
      cronjobs: 'cronjob',
      ing: 'ingress',
      ingresses: 'ingress',
      pv: 'persistentvolume',
      pvc: 'persistentvolumeclaim',
      sc: 'storageclass',
      ev: 'event',
      events: 'event',
    };
    const canonicalRoot = aliases[rootSegment] ?? rootSegment;

    let rootDef: OpenApiDefinition | undefined;
    let rootKind: string | undefined;
    let rootVersion: string | undefined;

    for (const [defName, def] of Object.entries(definitions)) {
      const gvks = def['x-kubernetes-group-version-kind'];
      if (Array.isArray(gvks)) {
        const match = gvks.find((g) => (g.kind ?? '').toLowerCase() === canonicalRoot);
        if (match) {
          rootDef = def;
          rootKind = match.kind;
          rootVersion = match.group ? `${match.group}/${match.version ?? ''}` : match.version;
          break;
        }
      }
      const shortName = (defName.split('.').pop() ?? '').toLowerCase();
      if (!rootDef && shortName === canonicalRoot) {
        rootDef = def;
        rootKind = defName.split('.').pop();
      }
    }

    if (!rootDef) {
      return null;
    }

    let currentDef: OpenApiDefinition | undefined = rootDef;
    let currentProp: OpenApiSchemaProperty | undefined;

    for (let i = 1; i < segments.length; i += 1) {
      const seg = segments[i]!;
      const props: Record<string, OpenApiSchemaProperty> | undefined = currentDef?.properties;
      if (!props) return null;

      const matchedKey: string | undefined =
        Object.prototype.hasOwnProperty.call(props, seg)
          ? seg
          : Object.keys(props).find((k) => k.toLowerCase() === seg.toLowerCase());
      if (!matchedKey) return null;

      currentProp = props[matchedKey];
      if (!currentProp) return null;

      if (currentProp.$ref) {
        currentDef = definitions[resolveRefName(currentProp.$ref)];
      } else if (currentProp.type === 'array' && currentProp.items?.$ref) {
        currentDef = definitions[resolveRefName(currentProp.items.$ref)];
      } else {
        currentDef = undefined;
      }
    }

    const description = currentProp?.description ?? currentDef?.description ?? 'No schema description available.';
    const requiredSet = new Set(currentDef?.required ?? []);
    const fields: ExplainFieldDto[] = [];

    if (currentDef?.properties) {
      for (const [propName, prop] of Object.entries(currentDef.properties).sort(([a], [b]) => a.localeCompare(b))) {
        fields.push({
          name: propName,
          type: describePropertyType(prop),
          required: requiredSet.has(propName) || undefined,
          description: prop.description ?? '',
        });
      }
    }

    return {
      kind: rootKind,
      version: rootVersion,
      type: currentProp ? describePropertyType(currentProp) : currentDef?.type ?? 'object',
      description,
      fields,
    };
  }

  private fitDocumentToBudget(dto: ResourceDocumentDto): ResourceDocumentDto {
    const measure = (candidate: ResourceDocumentDto): number =>
      Buffer.byteLength(JSON.stringify(candidate), 'utf8');

    if (measure(dto) <= this.maxIpcResponseBytes) {
      return dto;
    }

    // Drop duplicate alternate representation first so the active view gets the full budget
    const stripped: ResourceDocumentDto = {
      ...dto,
      yaml: dto.format === 'yaml' ? dto.yaml : '',
      json: dto.format === 'json' ? dto.json : '',
    };
    if (measure(stripped) <= this.maxIpcResponseBytes) {
      return stripped;
    }

    const warning = `Document truncated to stay within the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget.`;
    const fullBytes = Buffer.byteLength(dto.content, 'utf8');
    let low = 0;
    let high = fullBytes;
    let bestContent = '';

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const sliced = truncateUtf8ToBytes(dto.content, mid);
      const candidate: ResourceDocumentDto = {
        ...stripped,
        content: sliced,
        yaml: dto.format === 'yaml' ? sliced : '',
        json: dto.format === 'json' ? sliced : '',
        truncated: true,
        warning,
      };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        bestContent = sliced;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return {
      ...stripped,
      content: bestContent,
      yaml: dto.format === 'yaml' ? bestContent : '',
      json: dto.format === 'json' ? bestContent : '',
      truncated: true,
      warning,
    };
  }

  private fitGetSummaryToBudget(summary: ResourceGetSummaryDto): ResourceGetSummaryDto {
    const measure = (candidate: ResourceGetSummaryDto): number =>
      Buffer.byteLength(JSON.stringify(candidate), 'utf8');

    if (measure(summary) <= this.maxIpcResponseBytes) {
      return summary;
    }

    const warning = `Result truncated to stay within the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget.`;
    let low = 0;
    let high = summary.rows.length;
    let best = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate: ResourceGetSummaryDto = {
        ...summary,
        rows: summary.rows.slice(0, mid),
        truncated: true,
        warning,
      };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return {
      ...summary,
      rows: summary.rows.slice(0, best),
      truncated: true,
      warning,
    };
  }

  private fitDescribeToBudget(dto: ResourceDescribeDto): ResourceDescribeDto {
    const measure = (candidate: ResourceDescribeDto): number =>
      Buffer.byteLength(JSON.stringify(candidate), 'utf8');

    if (measure(dto) <= this.maxIpcResponseBytes) {
      return dto;
    }

    const warning =
      dto.warning ??
      `Describe output truncated to stay within the ${Math.floor(this.maxIpcResponseBytes / 1024)} KiB Orca IPC response budget.`;

    // 1. Drop duplicated rawText first if present
    let current: ResourceDescribeDto = { ...dto, rawText: undefined, warning };
    if (measure(current) <= this.maxIpcResponseBytes) {
      return current;
    }

    // 2. If single text section (e.g. kubectl output), binary-search truncate its text
    if (current.sections.length === 1 && typeof current.sections[0]?.text === 'string') {
      const sec = current.sections[0]!;
      const fullText = sec.text!;
      let low = 0;
      let high = Buffer.byteLength(fullText, 'utf8');
      let bestText = '';
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const sliced = truncateUtf8ToBytes(fullText, mid);
        const candidate: ResourceDescribeDto = {
          ...current,
          sections: [{ ...sec, text: sliced }],
        };
        if (measure(candidate) <= this.maxIpcResponseBytes) {
          bestText = sliced;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      return { ...current, sections: [{ ...sec, text: bestText }] };
    }

    // 3. Trim relatedEvents and table rows cleanly
    current = {
      ...current,
      relatedEvents: [],
      sections: current.sections.map((sec) => ({
        ...sec,
        ...(sec.fields
          ? {
              fields: sec.fields.map((f) => ({
                ...f,
                value: f.value.length > 256 ? `${f.value.slice(0, 256)}...` : f.value,
              })),
            }
          : {}),
        ...(sec.table ? { table: { ...sec.table, rows: sec.table.rows.slice(0, 20) } } : {}),
        ...(sec.text ? { text: truncateUtf8ToBytes(sec.text, 2048) } : {}),
      })),
    };
    if (measure(current) <= this.maxIpcResponseBytes) {
      return current;
    }

    // 4. Final fallback: keep leading sections that fit strictly under budget
    const kept: DescribeSection[] = [];
    for (const sec of current.sections) {
      const candidate: ResourceDescribeDto = { ...current, sections: [...kept, sec] };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        kept.push(sec);
      } else {
        break;
      }
    }
    return { ...current, sections: kept };
  }

  private fitExplainToBudget(dto: ExplainResultDto): ExplainResultDto {
    const measure = (candidate: ExplainResultDto): number =>
      Buffer.byteLength(JSON.stringify(candidate), 'utf8');

    if (measure(dto) <= this.maxIpcResponseBytes) {
      return dto;
    }

    if (typeof dto.rawText === 'string' && dto.rawText.length > 0) {
      const full = dto.rawText;
      let low = 0;
      let high = Buffer.byteLength(full, 'utf8');
      let best = '';
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        const sliced = truncateUtf8ToBytes(full, mid);
        const candidate: ExplainResultDto = { ...dto, description: '', rawText: sliced };
        if (measure(candidate) <= this.maxIpcResponseBytes) {
          best = sliced;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      return { ...dto, description: '', rawText: best };
    }

    let low = 0;
    let high = dto.fields.length;
    let best = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate: ExplainResultDto = { ...dto, fields: dto.fields.slice(0, mid) };
      if (measure(candidate) <= this.maxIpcResponseBytes) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    return { ...dto, fields: dto.fields.slice(0, best) };
  }
}
