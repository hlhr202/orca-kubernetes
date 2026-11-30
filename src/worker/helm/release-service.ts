import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import type {
  HelmMutationResult,
  HelmReleaseDetailDto,
} from '../../shared/helm-types.ts';
import {
  MAX_HELM_INFLATED_BYTES,
  decodeHelmReleaseDetail,
} from '../k8s/helm-secrets.ts';
import { K8sTransportError, type K8sTransport } from '../k8s/transport.ts';
import { encodeSeg } from '../k8s/tree-projection.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import type { WriteGate } from '../mutations/write-gate.ts';
import {
  MAX_LOCAL_YAML_BYTES,
  assertSafeChartRef,
  assertSafeCliArg,
  assertSafeNamespace,
  assertSafeReleaseName,
  assertSafeVersion,
  truncateUtf8Text,
  type HelmCliAdapter,
} from './cli-adapter.ts';
import type { HelmRepoService } from './repo-service.ts';

export interface HelmReleaseServiceOptions {
  transport: K8sTransport;
  cliAdapter: HelmCliAdapter;
  repoService: HelmRepoService;
  writeGate: WriteGate;
  getHelmPath: () => string | undefined;
  maxInflatedBytes?: number;
  maxIpcResponseBytes?: number;
}

function assertPositiveRevision(revision: unknown): number {
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 1) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      'revision must be a positive integer (>= 1).',
      400
    );
  }
  return revision;
}

function fitReleaseDetailToIpcBudget(
  detail: HelmReleaseDetailDto,
  maxBytes: number
): HelmReleaseDetailDto {
  const measure = (candidate: HelmReleaseDetailDto): number =>
    Buffer.byteLength(JSON.stringify(candidate), 'utf8');

  if (measure(detail) <= maxBytes) {
    return detail;
  }

  let safeBodyBudget = Math.max(2048, maxBytes - 8192);
  let candidate: HelmReleaseDetailDto = { ...detail, truncated: true };

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const manifestCap = Math.max(256, Math.floor(safeBodyBudget * 0.55));
    const valuesCap = Math.max(256, Math.floor(safeBodyBudget * 0.30));
    const notesCap = Math.max(128, Math.floor(safeBodyBudget * 0.15));

    candidate = {
      ...detail,
      manifest: truncateUtf8Text(detail.manifest, manifestCap).text,
      valuesYaml: truncateUtf8Text(detail.valuesYaml, valuesCap).text,
      notes: truncateUtf8Text(detail.notes, notesCap).text,
      truncated: true,
    };

    if (measure(candidate) <= maxBytes) {
      return candidate;
    }
    safeBodyBudget = Math.max(512, Math.floor(safeBodyBudget * 0.72));
  }

  // Final deterministic hard clamp if metadata + suffix still approaches budget
  return {
    ...detail,
    manifest: '',
    valuesYaml: '',
    notes: '',
    truncated: true,
  };
}

function fitMutationOutputToIpcBudget(
  result: HelmMutationResult,
  maxBytes: number
): HelmMutationResult {
  const measure = (candidate: HelmMutationResult): number =>
    Buffer.byteLength(JSON.stringify(candidate), 'utf8');
  if (measure(result) <= maxBytes) {
    return result;
  }
  let cap = Math.max(1024, maxBytes - 4096);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate: HelmMutationResult = {
      ...result,
      output: truncateUtf8Text(result.output, cap).text,
      truncated: true,
    };
    if (measure(candidate) <= maxBytes) {
      return candidate;
    }
    cap = Math.max(256, Math.floor(cap * 0.7));
  }
  return { ...result, output: '', truncated: true };
}

/**
 * Implements Helm Release Lifecycle (`Get`, `Install`, `Rollback`, `Uninstall`):
 * - `Get` decodes the exact Helm v3 release Secret revision via direct `K8sTransport`
 *   with bounded gunzip cap and 820 KiB IPC DTO projection (values never logged).
 * - `Install`, `Rollback`, and `Uninstall` pass through `WriteGate` (`readOnlyMode`,
 *   `identityEpoch`, confirmation/exact-name checks, immediate `QueryCoordinator` invalidation)
 *   and execute via restricted credential env vars (zero credential temp files; values via stdin).
 */
export class HelmReleaseService {
  private readonly transport: K8sTransport;
  private readonly cliAdapter: HelmCliAdapter;
  private readonly repoService: HelmRepoService;
  private readonly writeGate: WriteGate;
  private readonly getHelmPath: () => string | undefined;
  private readonly maxInflatedBytes: number;
  private readonly maxIpcResponseBytes: number;

  constructor(options: HelmReleaseServiceOptions) {
    this.transport = options.transport;
    this.cliAdapter = options.cliAdapter;
    this.repoService = options.repoService;
    this.writeGate = options.writeGate;
    this.getHelmPath = options.getHelmPath;
    this.maxInflatedBytes = options.maxInflatedBytes ?? MAX_HELM_INFLATED_BYTES;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
  }

  public async getRelease(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      namespace: string;
      releaseName: string;
      revision: number;
    },
    signal?: AbortSignal
  ): Promise<HelmReleaseDetailDto> {
    const context = assertSafeCliArg(params.context, 'context');
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const revision = assertPositiveRevision(params.revision);

    const secretName = `sh.helm.release.v1.${releaseName}.v${revision}`;
    const res = await this.transport.requestJson<Record<string, unknown>>(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/secrets/${encodeSeg(secretName)}`,
      preferPartialMetadata: false,
      signal,
    });

    const decoded = decodeHelmReleaseDetail(res.data, this.maxInflatedBytes);
    if (!decoded) {
      throw new K8sTransportError(
        'UNAVAILABLE',
        `Helm release secret "${secretName}" could not be decoded or exceeded the inflated size limit.`,
        422
      );
    }

    const dto: HelmReleaseDetailDto = {
      context,
      namespace: decoded.namespace,
      releaseName: decoded.release,
      revision: decoded.revision,
      status: decoded.status,
      updated: decoded.updated,
      description: decoded.description,
      chart: decoded.chart,
      appVersion: decoded.appVersion,
      manifest: decoded.manifest,
      notes: decoded.notes,
      valuesYaml: decoded.valuesYaml,
      truncated: false,
    };

    return fitReleaseDetailToIpcBudget(dto, this.maxIpcResponseBytes);
  }

  public async installRelease(
    snapshot: KubeconfigSnapshot,
    params: {
      clientEpoch?: string;
      context: string;
      namespace: string;
      releaseName: string;
      chartRef: string;
      version?: string;
      valuesYaml?: string;
      createNamespace?: boolean;
      confirmed?: boolean;
    },
    signal?: AbortSignal
  ): Promise<HelmMutationResult> {
    const context = assertSafeCliArg(params.context, 'context');
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : undefined;

    if (params.valuesYaml !== undefined) {
      if (typeof params.valuesYaml !== 'string') {
        throw new K8sTransportError('INVALID_PARAMS', 'valuesYaml must be a string.', 400);
      }
      if (Buffer.byteLength(params.valuesYaml, 'utf8') > MAX_LOCAL_YAML_BYTES) {
        throw new K8sTransportError('TOO_LARGE', 'valuesYaml exceeds the 1 MiB limit.', 413);
      }
    }

    const hasValues = Boolean(params.valuesYaml && params.valuesYaml.trim().length > 0);

    return this.writeGate.execute({
      op: 'helm.release.install',
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `install:${context}:${namespace}:${releaseName}`,
      targetLabel: `Helm Install ${namespace}/${releaseName} (${chartRef})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: [
        `${snapshot.identityEpoch}:${context}:helm-releases:${namespace}`,
        `${snapshot.identityEpoch}:${context}:secrets:${namespace}`,
      ],
      validate: () => {
        if (!snapshot.contexts.has(context)) {
          throw new K8sTransportError('NOT_FOUND', `Kubernetes context "${context}" not found.`, 404);
        }
      },
      run: async () => {
        const repoFlags = await this.repoService.getRepoCliFlags();
        const args = ['install', releaseName, chartRef, '--namespace', namespace, ...repoFlags];
        if (version) args.push('--version', version);
        if (params.createNamespace) args.push('--create-namespace');
        if (hasValues) args.push('-f', '-');

        const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
          binaryPath: this.getHelmPath(),
          stdinText: hasValues ? params.valuesYaml : undefined,
          signal,
        });

        return fitMutationOutputToIpcBudget(
          {
            action: 'install',
            ok: true,
            target: `${namespace}/${releaseName}`,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Installed Helm release "${releaseName}" in namespace "${namespace}".`,
          },
          this.maxIpcResponseBytes
        );
      },
    });
  }

  public async rollbackRelease(
    snapshot: KubeconfigSnapshot,
    params: {
      clientEpoch?: string;
      context: string;
      namespace: string;
      releaseName: string;
      revision: number;
      confirmed?: boolean;
    },
    signal?: AbortSignal
  ): Promise<HelmMutationResult> {
    const context = assertSafeCliArg(params.context, 'context');
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const revision = assertPositiveRevision(params.revision);

    return this.writeGate.execute({
      op: 'helm.release.rollback',
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `rollback:${context}:${namespace}:${releaseName}:r${revision}`,
      targetLabel: `Helm Rollback ${namespace}/${releaseName} -> rev ${revision}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: [
        `${snapshot.identityEpoch}:${context}:helm-releases:${namespace}`,
        `${snapshot.identityEpoch}:${context}:secrets:${namespace}`,
      ],
      validate: () => {
        if (!snapshot.contexts.has(context)) {
          throw new K8sTransportError('NOT_FOUND', `Kubernetes context "${context}" not found.`, 404);
        }
      },
      run: async () => {
        const args = ['rollback', releaseName, String(revision), '--namespace', namespace];
        const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
          binaryPath: this.getHelmPath(),
          signal,
        });

        return fitMutationOutputToIpcBudget(
          {
            action: 'rollback',
            ok: true,
            target: `${namespace}/${releaseName}`,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Rolled back Helm release "${releaseName}" in "${namespace}" to revision ${revision}.`,
          },
          this.maxIpcResponseBytes
        );
      },
    });
  }

  public async uninstallRelease(
    snapshot: KubeconfigSnapshot,
    params: {
      clientEpoch?: string;
      context: string;
      namespace: string;
      releaseName: string;
      confirmName?: string;
    },
    signal?: AbortSignal
  ): Promise<HelmMutationResult> {
    const context = assertSafeCliArg(params.context, 'context');
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);

    return this.writeGate.execute({
      op: 'helm.release.uninstall',
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `uninstall:${context}:${namespace}:${releaseName}`,
      targetLabel: `Helm Uninstall ${namespace}/${releaseName}`,
      requireConfirmName: releaseName,
      confirmName: params.confirmName,
      invalidateScopes: [
        `${snapshot.identityEpoch}:${context}:helm-releases:${namespace}`,
        `${snapshot.identityEpoch}:${context}:secrets:${namespace}`,
      ],
      validate: () => {
        if (!snapshot.contexts.has(context)) {
          throw new K8sTransportError('NOT_FOUND', `Kubernetes context "${context}" not found.`, 404);
        }
      },
      run: async () => {
        const args = ['uninstall', releaseName, '--namespace', namespace];
        const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
          binaryPath: this.getHelmPath(),
          signal,
        });

        return fitMutationOutputToIpcBudget(
          {
            action: 'uninstall',
            ok: true,
            target: `${namespace}/${releaseName}`,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Uninstalled Helm release "${releaseName}" from namespace "${namespace}".`,
          },
          this.maxIpcResponseBytes
        );
      },
    });
  }
}
