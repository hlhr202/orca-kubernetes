import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import type {
  ExplorerIconName,
  ExplorerNodeDto,
  ExplorerSubgroupKey,
  NodeInfoField,
  NodeInfoRequest,
  NodeInfoSummary,
  NodeStatusTone,
  ResourceRef,
  TreeBranchResponse,
} from '../../shared/tree-types.ts';
import type { LocaleKey } from '../../shared/locales/en.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';

export interface K8sMetadata {
  name?: string;
  namespace?: string;
  uid?: string;
  resourceVersion?: string;
  creationTimestamp?: string;
  deletionTimestamp?: string;
  labels?: Record<string, string>;
}

export interface K8sListResponse<T = Record<string, unknown>> {
  kind?: string;
  apiVersion?: string;
  metadata?: {
    resourceVersion?: string;
    continue?: string;
  };
  items?: T[];
}

export interface SubgroupSpec {
  readonly key: ExplorerSubgroupKey;
  readonly label: string;
  readonly icon: ExplorerIconName;
}

export const WORKLOAD_SUBGROUPS: ReadonlyArray<SubgroupSpec> = [
  { key: 'deployments', label: 'Deployments', icon: 'deployment' },
  { key: 'statefulsets', label: 'StatefulSets', icon: 'workload' },
  { key: 'daemonsets', label: 'DaemonSets', icon: 'workload' },
  { key: 'jobs', label: 'Jobs', icon: 'workload' },
  { key: 'cronjobs', label: 'CronJobs', icon: 'workload' },
  { key: 'pods', label: 'Pods', icon: 'pod' },
];

export const NETWORK_SUBGROUPS: ReadonlyArray<SubgroupSpec> = [
  { key: 'services', label: 'Services', icon: 'service' },
  { key: 'endpoints', label: 'Endpoints', icon: 'network' },
  { key: 'ingresses', label: 'Ingress', icon: 'network' },
];

export const STORAGE_SUBGROUPS: ReadonlyArray<SubgroupSpec> = [
  { key: 'persistentvolumes', label: 'Persistent Volumes', icon: 'storage' },
  { key: 'persistentvolumeclaims', label: 'Persistent Volume Claims', icon: 'storage' },
  { key: 'storageclasses', label: 'Storage Classes', icon: 'storage' },
];

export const CONFIGURATION_SUBGROUPS: ReadonlyArray<SubgroupSpec> = [
  { key: 'configmaps', label: 'Config Maps', icon: 'config' },
  { key: 'secrets', label: 'Secrets', icon: 'secret' },
];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function getMetadata(item: unknown): K8sMetadata {
  if (!isRecord(item) || !isRecord(item.metadata)) return {};
  return item.metadata as K8sMetadata;
}

export function sortByName<T>(items: T[], getName: (item: T) => string): T[] {
  return [...items].sort((a, b) => getName(a).localeCompare(getName(b)));
}

export function encodeSeg(value: string): string {
  return encodeURIComponent(value);
}

export function derivePodStatus(pod: Record<string, unknown>): {
  status: string;
  readyCount: number;
  totalCount: number;
  podIp: string;
  tone: NodeStatusTone;
  icon: ExplorerIconName;
} {
  const meta = getMetadata(pod);
  const spec = isRecord(pod.spec) ? pod.spec : {};
  const statusObj = isRecord(pod.status) ? pod.status : {};
  const phase = typeof statusObj.phase === 'string' ? statusObj.phase : 'Unknown';
  const podIp = typeof statusObj.podIP === 'string' ? statusObj.podIP : '';

  const specContainers = Array.isArray(spec.containers) ? spec.containers : [];
  const containerStatuses = Array.isArray(statusObj.containerStatuses)
    ? statusObj.containerStatuses.filter(isRecord)
    : [];
  const initStatuses = Array.isArray(statusObj.initContainerStatuses)
    ? statusObj.initContainerStatuses.filter(isRecord)
    : [];

  const totalCount = Math.max(specContainers.length, containerStatuses.length);
  const readyCount = containerStatuses.filter((c) => c.ready === true).length;

  if (meta.deletionTimestamp) {
    return {
      status: 'Terminating',
      readyCount,
      totalCount,
      podIp,
      tone: 'warning',
      icon: 'status-warning',
    };
  }

  let errorReason: string | undefined;
  let progressingReason: string | undefined;

  for (const cs of [...initStatuses, ...containerStatuses]) {
    const state = isRecord(cs.state) ? cs.state : undefined;
    const waiting = state && isRecord(state.waiting) ? state.waiting : undefined;
    const terminated = state && isRecord(state.terminated) ? state.terminated : undefined;

    if (waiting && typeof waiting.reason === 'string' && waiting.reason) {
      const reason = waiting.reason;
      if (
        reason === 'CrashLoopBackOff' ||
        reason === 'ImagePullBackOff' ||
        reason === 'ErrImagePull' ||
        reason === 'CreateContainerConfigError' ||
        reason === 'InvalidImageName' ||
        reason === 'RunContainerError'
      ) {
        errorReason = reason;
      } else if (!progressingReason) {
        progressingReason = reason;
      }
    } else if (terminated) {
      const reason = typeof terminated.reason === 'string' ? terminated.reason : '';
      const exitCode = typeof terminated.exitCode === 'number' ? terminated.exitCode : 0;
      if (reason === 'OOMKilled' || reason === 'Error' || exitCode !== 0) {
        errorReason = reason || `Error(${exitCode})`;
      }
    }
  }

  if (errorReason) {
    return { status: errorReason, readyCount, totalCount, podIp, tone: 'error', icon: 'status-error' };
  }
  if (progressingReason) {
    return {
      status: progressingReason,
      readyCount,
      totalCount,
      podIp,
      tone: 'progressing',
      icon: 'status-progressing',
    };
  }
  if (phase === 'Running') {
    const allReady = totalCount === 0 || readyCount >= totalCount;
    return {
      status: 'Running',
      readyCount,
      totalCount,
      podIp,
      tone: allReady ? 'ready' : 'progressing',
      icon: allReady ? 'status-ready' : 'status-progressing',
    };
  }
  if (phase === 'Succeeded') {
    return { status: 'Succeeded', readyCount, totalCount, podIp, tone: 'ready', icon: 'status-ready' };
  }
  if (phase === 'Pending') {
    return { status: 'Pending', readyCount, totalCount, podIp, tone: 'progressing', icon: 'status-progressing' };
  }
  if (phase === 'Failed') {
    return { status: 'Failed', readyCount, totalCount, podIp, tone: 'error', icon: 'status-error' };
  }

  return { status: phase, readyCount, totalCount, podIp, tone: 'muted', icon: 'status-unknown' };
}

export function deriveDeploymentStatus(dep: Record<string, unknown>): {
  desired: number;
  ready: number;
  available: number;
  tone: NodeStatusTone;
  icon: ExplorerIconName;
  description: string;
} {
  const spec = isRecord(dep.spec) ? dep.spec : {};
  const status = isRecord(dep.status) ? dep.status : {};
  const desired = typeof spec.replicas === 'number' ? spec.replicas : 1;
  const ready = typeof status.readyReplicas === 'number' ? status.readyReplicas : 0;
  const available = typeof status.availableReplicas === 'number' ? status.availableReplicas : 0;
  const conditions = Array.isArray(status.conditions) ? status.conditions.filter(isRecord) : [];

  const replicaFailure = conditions.find((c) => c.type === 'ReplicaFailure' && c.status === 'True');
  const progressDeadline = conditions.find(
    (c) => c.type === 'Progressing' && c.status === 'False' && c.reason === 'ProgressDeadlineExceeded'
  );

  let tone: NodeStatusTone;
  let icon: ExplorerIconName;
  if (replicaFailure || progressDeadline) {
    tone = 'error';
    icon = 'status-error';
  } else if (desired === 0) {
    tone = 'muted';
    icon = 'deployment';
  } else if (ready >= desired && available >= desired) {
    tone = 'ready';
    icon = 'status-ready';
  } else if (ready > 0) {
    tone = 'progressing';
    icon = 'status-progressing';
  } else {
    tone = 'warning';
    icon = 'status-warning';
  }

  return { desired, ready, available, tone, icon, description: `${ready}/${desired}` };
}

export function formatServicePorts(spec: Record<string, unknown>): string {
  if (!Array.isArray(spec.ports)) return '';
  const parts: string[] = [];
  for (const p of spec.ports) {
    if (!isRecord(p)) continue;
    if (typeof p.port === 'number') {
      const proto = typeof p.protocol === 'string' ? p.protocol : 'TCP';
      parts.push(`${p.port}/${proto}`);
    }
  }
  return parts.join(', ');
}

export function mapPodsToNodes(
  contextName: string,
  items: Record<string, unknown>[],
  idScope: string,
  includeNamespaceInDesc: boolean
): ExplorerNodeDto[] {
  const sorted = sortByName(items, (item) => getMetadata(item).name ?? '');
  const out: ExplorerNodeDto[] = [];

  for (const item of sorted) {
    if (!isRecord(item)) continue;
    const meta = getMetadata(item);
    const name = meta.name;
    if (!name) continue;
    const ns = meta.namespace ?? 'default';
    const spec = isRecord(item.spec) ? item.spec : {};
    const nodeName = typeof spec.nodeName === 'string' ? spec.nodeName : undefined;
    const podInfo = derivePodStatus(item);
    const readyText = `${podInfo.readyCount}/${podInfo.totalCount}`;
    const descParts = [`${podInfo.status} (${readyText})`];
    if (includeNamespaceInDesc) {
      descParts.push(ns);
    }

    out.push({
      id: `${contextName}:${idScope}:pod:${ns}:${name}`,
      kind: 'pod',
      label: name,
      copyValue: name,
      description: descParts.join(' · '),
      tooltip: `Pod ${ns}/${name}\nStatus: ${podInfo.status} (${readyText})\nIP: ${podInfo.podIp || '<none>'}${nodeName ? `\nNode: ${nodeName}` : ''}`,
      icon: podInfo.icon,
      tone: podInfo.tone,
      expandable: true,
      context: contextName,
      namespace: ns,
      resource: {
        group: '',
        version: 'v1',
        kind: 'Pod',
        plural: 'pods',
        name,
        namespace: ns,
        uid: meta.uid,
        resourceVersion: meta.resourceVersion,
        creationTimestamp: meta.creationTimestamp,
        namespaced: true,
        nodeName,
        podStatus: podInfo.status,
        podReady: readyText,
        podIp: podInfo.podIp,
        status: podInfo.status,
      },
      actions: ['refresh-branch', 'load', 'diff', 'apply', 'get', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'expose', 'show-events', 'add-watch', 'explain', 'delete', 'deleteNow', 'copy-name', 'show-info'],
    });
  }

  return out;
}

export function buildPodInfoLeaves(
  contextName: string,
  namespace: string,
  podName: string,
  resource: ResourceRef | undefined,
  status: string,
  readyText: string,
  podIp: string,
  tone: NodeStatusTone,
  icon: ExplorerIconName
): ExplorerNodeDto[] {
  const finalIp = podIp && podIp.length > 0 ? podIp : '<none>';
  const baseId = `${contextName}:pod-info:${namespace}:${podName}`;

  return [
    {
      id: `${baseId}:status`,
      kind: 'pod-info',
      label: `${status} (${readyText})`,
      copyValue: `${status} (${readyText})`,
      tooltip: `Pod status: ${status}, ready containers: ${readyText}`,
      icon,
      tone,
      expandable: false,
      context: contextName,
      namespace,
      resource: { ...resource, podStatus: status, podReady: readyText },
      actions: ['copy-name'],
    },
    {
      id: `${baseId}:ip`,
      kind: 'pod-info',
      label: `IP: ${finalIp}`,
      copyValue: finalIp === '<none>' ? '' : finalIp,
      tooltip: `Pod IP: ${finalIp}`,
      icon: 'network',
      tone: finalIp === '<none>' ? 'muted' : 'neutral',
      expandable: false,
      context: contextName,
      namespace,
      resource: { ...resource, podIp: finalIp },
      actions: finalIp === '<none>' ? [] : ['copy-name'],
    },
  ];
}

/**
 * Enforces the worker-side 820 KiB IPC DTO projection cap before returning responses over Orca IPC.
 */
export function fitTreeResponseToIpcBudget(
  response: TreeBranchResponse,
  maxBytes: number = MAX_RESPONSE_BYTES
): TreeBranchResponse {
  const measure = (candidate: TreeBranchResponse): number =>
    Buffer.byteLength(JSON.stringify(candidate), 'utf8');

  if (measure(response) <= maxBytes) {
    return response;
  }

  const truncationWarning =
    response.warning ??
    `Result truncated to stay within the ${Math.floor(maxBytes / 1024)} KiB Orca IPC response budget.`;

  let low = 0;
  let high = response.nodes.length;
  let bestCount = 0;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate: TreeBranchResponse = {
      ...response,
      nodes: response.nodes.slice(0, mid),
      truncated: true,
      warning: truncationWarning,
    };
    if (measure(candidate) <= maxBytes) {
      bestCount = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return {
    ...response,
    nodes: response.nodes.slice(0, bestCount),
    truncated: true,
    warning: truncationWarning,
  };
}

/**
 * Builds a sanitized, structured summary for `Show Info` (zero secret values).
 */
export function buildNodeInfoSummary(
  snapshot: KubeconfigSnapshot,
  req: NodeInfoRequest
): NodeInfoSummary {
  const ctx = snapshot.contexts.get(req.context);
  const cluster = ctx ? snapshot.clusters.get(ctx.cluster) : undefined;
  const res = req.resource;
  const fields: NodeInfoField[] = [];
  const warnings: string[] = [];
  const warningKeys: LocaleKey[] = [];

  fields.push({ label: 'Context', labelKey: 'info.fieldContext', value: req.context, mono: true });
  if (ctx?.cluster) {
    fields.push({ label: 'Cluster', labelKey: 'info.fieldCluster', value: ctx.cluster, mono: true });
  }
  if (cluster?.server) {
    fields.push({ label: 'API Server', labelKey: 'info.fieldServer', value: cluster.server, mono: true });
  }
  if (req.namespace ?? res?.namespace) {
    fields.push({
      label: 'Namespace',
      labelKey: 'info.fieldNamespace',
      value: (req.namespace ?? res?.namespace)!,
      mono: true,
    });
  }
  if (res?.kind) {
    fields.push({ label: 'Kind', labelKey: 'info.fieldKind', value: res.kind });
  }
  if (res?.name) {
    fields.push({ label: 'Name', labelKey: 'info.fieldName', value: res.name, mono: true });
  }
  if (res?.group !== undefined || res?.version) {
    const apiVer = res.group ? `${res.group}/${res.version ?? ''}` : (res.version ?? '');
    if (apiVer) {
      fields.push({ label: 'API Version', labelKey: 'info.fieldApiVersion', value: apiVer, mono: true });
    }
  }
  if (res?.uid) {
    fields.push({ label: 'UID', labelKey: 'info.fieldUid', value: res.uid, mono: true });
  }
  if (res?.resourceVersion) {
    fields.push({
      label: 'Resource Version',
      labelKey: 'info.fieldResourceVersion',
      value: res.resourceVersion,
      mono: true,
    });
  }
  if (res?.namespaced !== undefined) {
    fields.push({
      label: 'Scope',
      labelKey: 'info.fieldScope',
      value: res.namespaced ? 'Namespaced' : 'Cluster',
    });
  }
  if (res?.status ?? res?.podStatus) {
    fields.push({ label: 'Status', labelKey: 'info.fieldStatus', value: (res.status ?? res.podStatus)! });
  }
  if (res?.podReady) {
    fields.push({ label: 'Ready', labelKey: 'info.fieldReady', value: res.podReady, mono: true });
  }
  if (res?.podIp) {
    fields.push({ label: 'Pod IP', labelKey: 'info.fieldPodIp', value: res.podIp, mono: true });
  }
  if (res?.nodeName) {
    fields.push({ label: 'Node', labelKey: 'info.fieldNode', value: res.nodeName, mono: true });
  }
  if (res?.replicas) {
    fields.push({ label: 'Replicas', labelKey: 'info.fieldReplicas', value: res.replicas, mono: true });
  }
  if (res?.serviceType) {
    fields.push({ label: 'Type', labelKey: 'info.fieldServiceType', value: res.serviceType });
  }
  if (res?.clusterIp) {
    fields.push({ label: 'Cluster IP', labelKey: 'info.fieldClusterIp', value: res.clusterIp, mono: true });
  }
  if (res?.ports) {
    fields.push({ label: 'Ports', labelKey: 'info.fieldPorts', value: res.ports, mono: true });
  }
  if (res?.key) {
    fields.push({ label: 'Key', labelKey: 'info.fieldKey', value: res.key, mono: true });
  }
  if (res?.chart) {
    fields.push({ label: 'Chart', labelKey: 'info.fieldChart', value: res.chart, mono: true });
  }
  if (res?.appVersion) {
    fields.push({ label: 'App Version', labelKey: 'info.fieldAppVersion', value: res.appVersion, mono: true });
  }
  if (res?.revision !== undefined) {
    fields.push({ label: 'Revision', labelKey: 'info.fieldRevision', value: String(res.revision), mono: true });
  }
  if (res?.updated) {
    fields.push({ label: 'Updated', labelKey: 'info.fieldUpdated', value: res.updated, mono: true });
  }
  if (res?.creationTimestamp) {
    fields.push({ label: 'Created', labelKey: 'info.fieldCreated', value: res.creationTimestamp, mono: true });
  }
  if (req.nodeKind === 'context' && ctx?.sourcePath) {
    fields.push({ label: 'Kubeconfig Source', labelKey: 'info.fieldSource', value: ctx.sourcePath, mono: true });
  }
  if (res?.selectorError) warnings.push(res.selectorError);
  if (req.nodeKind === 'secret' || (req.nodeKind === 'data-key' && res?.kind === 'Secret')) {
    warnings.push('Secret values are never exposed in tree listings.');
    warningKeys.push('info.secretValuesHidden');
  }

  return {
    nodeId: req.nodeId,
    nodeKind: req.nodeKind,
    title: res?.key ?? res?.name ?? req.context,
    subtitle: res?.kind
      ? `${res.kind}${req.namespace ? ` · ${req.namespace}` : ''}`
      : req.nodeKind,
    fields,
    ...(warnings.length > 0 ? { warnings } : {}),
    ...(warningKeys.length > 0 ? { warningKeys } : {}),
  };
}
