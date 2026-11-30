import type { LocaleKey } from './locales/en.ts';

export type ExplorerNodeKind =
  | 'context'
  | 'group'
  | 'subgroup'
  | 'namespace'
  | 'node'
  | 'deployment'
  | 'statefulset'
  | 'daemonset'
  | 'job'
  | 'cronjob'
  | 'pod'
  | 'pod-info'
  | 'service'
  | 'endpoint'
  | 'ingress'
  | 'persistentvolume'
  | 'persistentvolumeclaim'
  | 'storageclass'
  | 'configmap'
  | 'secret'
  | 'data-key'
  | 'crd'
  | 'crd-instance'
  | 'load-more'
  | 'helm-release'
  | 'helm-revision'
  | 'helm-repo'
  | 'helm-chart'
  | 'helm-chart-version';

export type NodeStatusTone = 'neutral' | 'ready' | 'progressing' | 'warning' | 'error' | 'muted';

export type ExplorerNodeState = 'idle' | 'loading' | 'empty' | 'failed' | 'stale';

export type ExplorerIconName =
  | 'cluster'
  | 'namespace'
  | 'node'
  | 'workload'
  | 'deployment'
  | 'pod'
  | 'service'
  | 'network'
  | 'storage'
  | 'config'
  | 'secret'
  | 'crd'
  | 'helm'
  | 'helm-repo'
  | 'status-ready'
  | 'status-progressing'
  | 'status-warning'
  | 'status-error'
  | 'status-unknown'
  | 'info'
  | 'file'
  | 'more';

export type ExplorerActionId =
  | 'refresh-branch'
  | 'copy-name'
  | 'show-info'
  | 'load-more'
  | 'load'
  | 'get'
  | 'describe'
  | 'load-config-key'
  | 'logs'
  | 'show-events'
  | 'follow-events'
  | 'explain'
  | 'cluster-info'
  | 'add-watch'
  | 'diff'
  | 'apply'
  | 'delete'
  | 'deleteNow'
  | 'scale'
  | 'expose'
  | 'runCronJobNow'
  | 'addKey'
  | 'deleteKey'
  | 'useContext'
  | 'deleteContext'
  | 'useNamespace'
  | 'deleteNamespace'
  | 'terminal'
  | 'exec'
  | 'portForward'
  | 'dashboard'
  | 'helmGet'
  | 'helmRollback'
  | 'helmUninstall'
  | 'helmInstall'
  | 'helmInspectChart'
  | 'helmFetchValues'
  | 'helmFetch'
  | 'helmTemplate'
  | 'helmTemplatePreview'
  | 'helmDryRun'
  | 'helmInsertReq'
  | 'minikubeStart'
  | 'minikubeStop'
  | 'minikubeStatus';

export type ExplorerGroupKey =
  | 'namespaces'
  | 'nodes'
  | 'workloads'
  | 'network'
  | 'storage'
  | 'configuration'
  | 'custom-resources'
  | 'helm-releases';

export interface ExplorerGroupSpec {
  readonly key: ExplorerGroupKey;
  readonly label: string;
  readonly icon: ExplorerIconName;
}

/**
 * Exact VS Code Kubernetes 1.4.1 Clusters group order.
 * Group labels remain in English across all locales.
 */
export const EXPLORER_GROUP_SPECS: ReadonlyArray<ExplorerGroupSpec> = Object.freeze([
  { key: 'namespaces', label: 'Namespaces', icon: 'namespace' },
  { key: 'nodes', label: 'Nodes', icon: 'node' },
  { key: 'workloads', label: 'Workloads', icon: 'workload' },
  { key: 'network', label: 'Network', icon: 'network' },
  { key: 'storage', label: 'Storage', icon: 'storage' },
  { key: 'configuration', label: 'Configuration', icon: 'config' },
  { key: 'custom-resources', label: 'Custom Resources', icon: 'crd' },
  { key: 'helm-releases', label: 'Helm Releases', icon: 'helm' },
]);

export type ExplorerSubgroupKey =
  | 'deployments'
  | 'statefulsets'
  | 'daemonsets'
  | 'jobs'
  | 'cronjobs'
  | 'pods'
  | 'services'
  | 'endpoints'
  | 'ingresses'
  | 'persistentvolumes'
  | 'persistentvolumeclaims'
  | 'storageclasses'
  | 'configmaps'
  | 'secrets';

export interface ResourceRef {
  group?: string;
  version?: string;
  kind?: string;
  plural?: string;
  name?: string;
  namespace?: string;
  uid?: string;
  resourceVersion?: string;
  namespaced?: boolean;
  listKind?: string;
  groupKey?: ExplorerGroupKey;
  subgroupKey?: ExplorerSubgroupKey;
  key?: string;
  release?: string;
  revision?: number;
  selector?: string;
  selectorError?: string;
  nodeName?: string;
  podStatus?: string;
  podReady?: string;
  podIp?: string;
  serviceType?: string;
  clusterIp?: string;
  ports?: string;
  replicas?: string;
  chart?: string;
  appVersion?: string;
  updated?: string;
  status?: string;
  creationTimestamp?: string;
  crdName?: string;
  repoName?: string;
  chartName?: string;
  chartVersion?: string;
  chartRef?: string;
  repositoryUrl?: string;
  description?: string;
  indexExists?: boolean;
}

export interface CrdCursor {
  token: string;
  group: string;
  version: string;
  plural: string;
  crdName: string;
  namespaced: boolean;
  namespace?: string;
  crdUid: string;
  crdResourceVersion: string;
  listResourceVersion: string;
  queryKey: string;
  expiresAt: number;
}

export interface ExplorerNodeDto {
  id: string;
  kind: ExplorerNodeKind;
  label: string;
  copyValue: string;
  description?: string;
  tooltip?: string;
  icon?: ExplorerIconName;
  tone?: NodeStatusTone;
  expandable: boolean;
  expanded?: boolean;
  state?: ExplorerNodeState;
  stateMessage?: string;
  context: string;
  namespace?: string;
  resource?: ResourceRef;
  cursor?: CrdCursor;
  actions: ExplorerActionId[];
  children?: ExplorerNodeDto[];
}

export interface KubeconfigWarning {
  code: string;
  message: string;
  source?: string;
}

export interface ContextSummary {
  name: string;
  cluster?: string;
  user?: string;
  namespace?: string;
  server?: string;
  isCurrent: boolean;
  isMinikube?: boolean;
  sourcePath?: string;
}

export interface ListContextsResponse {
  contexts: ContextSummary[];
  activeContext?: string;
  activeNamespace?: string;
  sources: string[];
  warnings: KubeconfigWarning[];
}

export interface TreeBranchRequest {
  nodeId: string;
  nodeKind: ExplorerNodeKind;
  context: string;
  namespace?: string;
  resource?: ResourceRef;
  cursor?: CrdCursor;
  forceRefresh?: boolean;
}

export interface TreeBranchResponse {
  nodes: ExplorerNodeDto[];
  stale?: boolean;
  truncated?: boolean;
  warning?: string;
  listResourceVersion?: string;
  fetchedAt: number;
}

export interface NodeInfoRequest {
  nodeId: string;
  nodeKind: ExplorerNodeKind;
  context: string;
  namespace?: string;
  resource?: ResourceRef;
}

export interface NodeInfoField {
  label: string;
  labelKey?: LocaleKey;
  value: string;
  mono?: boolean;
}

export interface NodeInfoSummary {
  nodeId: string;
  nodeKind: ExplorerNodeKind;
  title: string;
  subtitle?: string;
  tone?: NodeStatusTone;
  fields: NodeInfoField[];
  warnings?: string[];
  warningKeys?: LocaleKey[];
}
