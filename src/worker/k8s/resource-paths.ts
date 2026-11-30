import type { K8sEventDto } from '../../shared/inspect-types.ts';
import type {
  ExplorerGroupKey,
  ExplorerNodeKind,
  ExplorerSubgroupKey,
  ResourceRef,
} from '../../shared/tree-types.ts';
import { K8sTransportError } from './transport.ts';
import { encodeSeg, getMetadata, isRecord } from './tree-projection.ts';

export interface BuiltinGvr {
  group: string;
  version: string;
  plural: string;
  kind: string;
  namespaced: boolean;
}

const BUILTIN_BY_PLURAL: Record<string, BuiltinGvr> = {
  namespaces: { group: '', version: 'v1', plural: 'namespaces', kind: 'Namespace', namespaced: false },
  nodes: { group: '', version: 'v1', plural: 'nodes', kind: 'Node', namespaced: false },
  pods: { group: '', version: 'v1', plural: 'pods', kind: 'Pod', namespaced: true },
  deployments: { group: 'apps', version: 'v1', plural: 'deployments', kind: 'Deployment', namespaced: true },
  replicasets: { group: 'apps', version: 'v1', plural: 'replicasets', kind: 'ReplicaSet', namespaced: true },
  replicationcontrollers: { group: '', version: 'v1', plural: 'replicationcontrollers', kind: 'ReplicationController', namespaced: true },
  statefulsets: { group: 'apps', version: 'v1', plural: 'statefulsets', kind: 'StatefulSet', namespaced: true },
  daemonsets: { group: 'apps', version: 'v1', plural: 'daemonsets', kind: 'DaemonSet', namespaced: true },
  jobs: { group: 'batch', version: 'v1', plural: 'jobs', kind: 'Job', namespaced: true },
  cronjobs: { group: 'batch', version: 'v1', plural: 'cronjobs', kind: 'CronJob', namespaced: true },
  services: { group: '', version: 'v1', plural: 'services', kind: 'Service', namespaced: true },
  endpoints: { group: '', version: 'v1', plural: 'endpoints', kind: 'Endpoints', namespaced: true },
  ingresses: { group: 'networking.k8s.io', version: 'v1', plural: 'ingresses', kind: 'Ingress', namespaced: true },
  persistentvolumes: { group: '', version: 'v1', plural: 'persistentvolumes', kind: 'PersistentVolume', namespaced: false },
  persistentvolumeclaims: { group: '', version: 'v1', plural: 'persistentvolumeclaims', kind: 'PersistentVolumeClaim', namespaced: true },
  storageclasses: { group: 'storage.k8s.io', version: 'v1', plural: 'storageclasses', kind: 'StorageClass', namespaced: false },
  configmaps: { group: '', version: 'v1', plural: 'configmaps', kind: 'ConfigMap', namespaced: true },
  secrets: { group: '', version: 'v1', plural: 'secrets', kind: 'Secret', namespaced: true },
  serviceaccounts: { group: '', version: 'v1', plural: 'serviceaccounts', kind: 'ServiceAccount', namespaced: true },
  events: { group: '', version: 'v1', plural: 'events', kind: 'Event', namespaced: true },
  roles: { group: 'rbac.authorization.k8s.io', version: 'v1', plural: 'roles', kind: 'Role', namespaced: true },
  rolebindings: { group: 'rbac.authorization.k8s.io', version: 'v1', plural: 'rolebindings', kind: 'RoleBinding', namespaced: true },
  clusterroles: { group: 'rbac.authorization.k8s.io', version: 'v1', plural: 'clusterroles', kind: 'ClusterRole', namespaced: false },
  clusterrolebindings: { group: 'rbac.authorization.k8s.io', version: 'v1', plural: 'clusterrolebindings', kind: 'ClusterRoleBinding', namespaced: false },
  networkpolicies: { group: 'networking.k8s.io', version: 'v1', plural: 'networkpolicies', kind: 'NetworkPolicy', namespaced: true },
  horizontalpodautoscalers: { group: 'autoscaling', version: 'v2', plural: 'horizontalpodautoscalers', kind: 'HorizontalPodAutoscaler', namespaced: true },
  poddisruptionbudgets: { group: 'policy', version: 'v1', plural: 'poddisruptionbudgets', kind: 'PodDisruptionBudget', namespaced: true },
  resourcequotas: { group: '', version: 'v1', plural: 'resourcequotas', kind: 'ResourceQuota', namespaced: true },
  limitranges: { group: '', version: 'v1', plural: 'limitranges', kind: 'LimitRange', namespaced: true },
  customresourcedefinitions: {
    group: 'apiextensions.k8s.io',
    version: 'v1',
    plural: 'customresourcedefinitions',
    kind: 'CustomResourceDefinition',
    namespaced: false,
  },
};

const BUILTIN_BY_KIND: Record<string, BuiltinGvr> = Object.fromEntries(
  Object.values(BUILTIN_BY_PLURAL).map((gvr) => [gvr.kind.toLowerCase(), gvr])
);

const NODE_KIND_TO_PLURAL: Partial<Record<ExplorerNodeKind, string>> = {
  namespace: 'namespaces',
  node: 'nodes',
  pod: 'pods',
  deployment: 'deployments',
  statefulset: 'statefulsets',
  daemonset: 'daemonsets',
  job: 'jobs',
  cronjob: 'cronjobs',
  service: 'services',
  endpoint: 'endpoints',
  ingress: 'ingresses',
  persistentvolume: 'persistentvolumes',
  persistentvolumeclaim: 'persistentvolumeclaims',
  storageclass: 'storageclasses',
  configmap: 'configmaps',
  secret: 'secrets',
  crd: 'customresourcedefinitions',
};

export function resolveGvr(resource?: ResourceRef, nodeKind?: ExplorerNodeKind): BuiltinGvr {
  if (resource?.plural && resource.version !== undefined) {
    const group = resource.group ?? '';
    const known = group === '' || group === 'apps' || group === 'batch' || group === 'networking.k8s.io' || group === 'storage.k8s.io' || group === 'apiextensions.k8s.io'
      ? BUILTIN_BY_PLURAL[resource.plural.toLowerCase()]
      : undefined;
    return {
      group,
      version: resource.version || 'v1',
      plural: resource.plural,
      kind: resource.kind ?? known?.kind ?? resource.plural,
      namespaced: resource.namespaced ?? known?.namespaced ?? true,
    };
  }

  if (resource?.subgroupKey) {
    const sub = BUILTIN_BY_PLURAL[resource.subgroupKey];
    if (sub) return sub;
  }

  if (resource?.groupKey) {
    const map: Partial<Record<ExplorerGroupKey, string>> = {
      namespaces: 'namespaces',
      nodes: 'nodes',
      'custom-resources': 'customresourcedefinitions',
    };
    const plural = map[resource.groupKey];
    if (plural && BUILTIN_BY_PLURAL[plural]) {
      return BUILTIN_BY_PLURAL[plural]!;
    }
  }

  if (resource?.plural) {
    const known = BUILTIN_BY_PLURAL[resource.plural.toLowerCase()];
    if (known) return known;
  }

  if (resource?.kind) {
    const known = BUILTIN_BY_KIND[resource.kind.toLowerCase()];
    if (known) return known;
  }

  if (nodeKind) {
    const plural = NODE_KIND_TO_PLURAL[nodeKind];
    if (plural && BUILTIN_BY_PLURAL[plural]) {
      return BUILTIN_BY_PLURAL[plural]!;
    }
  }

  throw new K8sTransportError(
    'INVALID_PARAMS',
    `Unable to resolve Kubernetes API path for resource "${resource?.kind ?? nodeKind ?? 'unknown'}".`
  );
}

const CLUSTER_SCOPED_KINDS = new Set([
  'namespace',
  'node',
  'persistentvolume',
  'storageclass',
  'customresourcedefinition',
  'clusterrole',
  'clusterrolebinding',
]);

export function parseApiVersion(apiVersion: string): { group: string; version: string } {
  const trimmed = apiVersion.trim();
  const slashIdx = trimmed.indexOf('/');
  if (slashIdx === -1) {
    return { group: '', version: trimmed };
  }
  return {
    group: trimmed.slice(0, slashIdx),
    version: trimmed.slice(slashIdx + 1),
  };
}

export function resolveGvrFromManifest(
  apiVersion: string,
  kind: string,
  hint?: ResourceRef
): BuiltinGvr {
  const { group, version } = parseApiVersion(apiVersion);
  const kindLower = kind.trim().toLowerCase();
  const known = BUILTIN_BY_KIND[kindLower];
  if (known && (known.group === group || (!group && known.group === ''))) {
    return {
      ...known,
      version: version || known.version,
    };
  }
  if (hint?.plural && (!hint.kind || hint.kind.toLowerCase() === kindLower)) {
    return {
      group,
      version: version || hint.version || 'v1',
      plural: hint.plural,
      kind: kind.trim(),
      namespaced: hint.namespaced ?? !CLUSTER_SCOPED_KINDS.has(kindLower),
    };
  }
  if (known) {
    return {
      ...known,
      group,
      version: version || known.version,
    };
  }
  // Best-effort pluralization for custom resources when apiVersion has explicit group/version
  if (group && version && /^[A-Za-z][A-Za-z0-9]*$/.test(kind.trim())) {
    const base = kindLower;
    const plural = base.endsWith('s')
      ? `${base}es`
      : base.endsWith('y') && !/[aeiou]y$/.test(base)
        ? `${base.slice(0, -1)}ies`
        : `${base}s`;
    return {
      group,
      version,
      plural,
      kind: kind.trim(),
      namespaced: hint?.namespaced ?? !CLUSTER_SCOPED_KINDS.has(kindLower),
    };
  }
  throw new K8sTransportError(
    'INVALID_PARAMS',
    `Unsupported or unrecognized Kubernetes resource "${apiVersion} ${kind}".`
  );
}

export function buildCollectionPath(gvr: BuiltinGvr, namespace?: string): string {
  const prefix = gvr.group ? `/apis/${encodeSeg(gvr.group)}/${encodeSeg(gvr.version)}` : `/api/${encodeSeg(gvr.version)}`;
  if (gvr.namespaced && namespace) {
    return `${prefix}/namespaces/${encodeSeg(namespace)}/${encodeSeg(gvr.plural)}`;
  }
  return `${prefix}/${encodeSeg(gvr.plural)}`;
}

export function buildResourceItemPath(
  resource: ResourceRef,
  fallbackNamespace?: string
): { path: string; gvr: BuiltinGvr; name: string; namespace?: string } {
  // Handle CRD definition node specifically (either explicit kind or crdName matching name/absent name)
  if (
    resource.kind === 'CustomResourceDefinition' ||
    (Boolean(resource.crdName) && (!resource.name || resource.name === resource.crdName))
  ) {
    const crdName = resource.crdName ?? resource.name ?? '';
    if (!crdName) {
      throw new K8sTransportError('INVALID_PARAMS', 'CRD name is required.');
    }
    const gvr = BUILTIN_BY_PLURAL.customresourcedefinitions!;
    return {
      path: `${buildCollectionPath(gvr)}/${encodeSeg(crdName)}`,
      gvr,
      name: crdName,
    };
  }

  const gvr = resolveGvr(resource);
  const name = resource.name?.trim();
  if (!name) {
    throw new K8sTransportError('INVALID_PARAMS', `Resource name is required for ${gvr.kind}.`);
  }
  const ns = gvr.namespaced ? (resource.namespace ?? fallbackNamespace ?? 'default') : undefined;
  const collection = buildCollectionPath(gvr, ns);
  return {
    path: `${collection}/${encodeSeg(name)}`,
    gvr,
    name,
    namespace: ns,
  };
}

export function buildListPathForTarget(params: {
  resource?: ResourceRef;
  nodeKind?: ExplorerNodeKind;
  namespace?: string;
}): { path: string; gvr: BuiltinGvr; namespace?: string; fieldSelector?: string } {
  const { resource, nodeKind, namespace } = params;
  // Special case: CRD definition node lists instances of that CRD
  if (nodeKind === 'crd' && resource?.group && resource?.version && resource?.plural) {
    const gvr: BuiltinGvr = {
      group: resource.group,
      version: resource.version,
      plural: resource.plural,
      kind: resource.kind ?? resource.plural,
      namespaced: resource.namespaced ?? true,
    };
    const ns = gvr.namespaced ? (resource.namespace ?? namespace ?? 'default') : undefined;
    return { path: buildCollectionPath(gvr, ns), gvr, namespace: ns };
  }

  // Single object watch/list uses fieldSelector=metadata.name=<name>
  if (resource?.name && nodeKind !== 'group' && nodeKind !== 'subgroup' && nodeKind !== 'crd') {
    const gvr = resolveGvr(resource, nodeKind);
    const ns = gvr.namespaced ? (resource.namespace ?? namespace ?? 'default') : undefined;
    return {
      path: buildCollectionPath(gvr, ns),
      gvr,
      namespace: ns,
      fieldSelector: `metadata.name=${resource.name}`,
    };
  }

  const gvr = resolveGvr(resource, nodeKind);
  const ns = gvr.namespaced ? (resource?.namespace ?? namespace ?? 'default') : undefined;
  return {
    path: buildCollectionPath(gvr, ns),
    gvr,
    namespace: ns,
  };
}

export function subgroupToBuiltinGvr(subgroupKey: ExplorerSubgroupKey): BuiltinGvr | undefined {
  return BUILTIN_BY_PLURAL[subgroupKey];
}

export function normalizeK8sEvent(raw: Record<string, unknown>): K8sEventDto {
  const meta = getMetadata(raw);
  const involved = isRecord(raw.involvedObject) ? raw.involvedObject : {};
  const sourceObj = isRecord(raw.source) ? raw.source : {};
  const series = isRecord(raw.series) ? raw.series : {};

  const firstTimestamp = typeof raw.firstTimestamp === 'string' ? raw.firstTimestamp : undefined;
  const lastTimestamp = typeof raw.lastTimestamp === 'string' ? raw.lastTimestamp : undefined;
  const eventTime = typeof raw.eventTime === 'string' ? raw.eventTime : undefined;
  const lastObservedTime = typeof series.lastObservedTime === 'string' ? series.lastObservedTime : undefined;

  const effectiveIso = lastObservedTime ?? eventTime ?? lastTimestamp ?? firstTimestamp ?? meta.creationTimestamp;
  const parsedTs = effectiveIso ? Date.parse(effectiveIso) : NaN;
  const sortTimestamp = Number.isFinite(parsedTs) ? parsedTs : 0;

  let count = 1;
  if (typeof raw.count === 'number' && Number.isFinite(raw.count) && raw.count > 0) {
    count = raw.count;
  } else if (typeof series.count === 'number' && Number.isFinite(series.count) && series.count > 0) {
    count = series.count;
  }

  const sourceParts: string[] = [];
  if (typeof sourceObj.component === 'string' && sourceObj.component) {
    sourceParts.push(sourceObj.component);
  } else if (typeof raw.reportingComponent === 'string' && raw.reportingComponent) {
    sourceParts.push(raw.reportingComponent);
  }
  if (typeof sourceObj.host === 'string' && sourceObj.host) {
    sourceParts.push(sourceObj.host);
  }

  return {
    uid: meta.uid ?? `${meta.namespace ?? 'default'}/${meta.name ?? String(sortTimestamp)}`,
    name: meta.name ?? '',
    namespace: meta.namespace ?? 'default',
    type: typeof raw.type === 'string' && raw.type ? raw.type : 'Normal',
    reason: typeof raw.reason === 'string' ? raw.reason : '',
    message: typeof raw.message === 'string' ? raw.message : '',
    count,
    firstTimestamp,
    lastTimestamp: lastObservedTime ?? lastTimestamp,
    eventTime,
    sortTimestamp,
    involvedKind: typeof involved.kind === 'string' ? involved.kind : undefined,
    involvedName: typeof involved.name === 'string' ? involved.name : undefined,
    involvedUid: typeof involved.uid === 'string' ? involved.uid : undefined,
    source: sourceParts.length > 0 ? sourceParts.join('/') : undefined,
    resourceVersion: meta.resourceVersion,
  };
}

export function sortEventsDescending(events: K8sEventDto[]): K8sEventDto[] {
  return [...events].sort((a, b) => {
    if (b.sortTimestamp !== a.sortTimestamp) {
      return b.sortTimestamp - a.sortTimestamp;
    }
    const rvA = Number(a.resourceVersion ?? 0);
    const rvB = Number(b.resourceVersion ?? 0);
    if (Number.isFinite(rvA) && Number.isFinite(rvB) && rvB !== rvA) {
      return rvB - rvA;
    }
    return a.name.localeCompare(b.name);
  });
}

export function formatRelativeAge(iso?: string, nowMs: number = Date.now()): string {
  if (!iso) return '-';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '-';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d`;
}
