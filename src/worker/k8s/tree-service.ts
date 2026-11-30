import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import {
  EXPLORER_GROUP_SPECS,
  type ExplorerActionId,
  type ExplorerGroupKey,
  type ExplorerIconName,
  type ExplorerNodeDto,
  type ExplorerSubgroupKey,
  type NodeInfoRequest,
  type NodeInfoSummary,
  type NodeStatusTone,
  type ResourceRef,
  type TreeBranchRequest,
  type TreeBranchResponse,
} from '../../shared/tree-types.ts';
import { isMinikubeContext, type KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { extractConfigMapKeyNames, extractSecretKeyNames } from '../security/kubernetes.ts';
import type { QueryCoordinator } from './coordinator.ts';
import { listCrdDefinitions, listCrdInstances } from './crd-service.ts';
import {
  formatRelativeTime,
  groupHelmReleaseSecrets,
  mapHelmStatusToTone,
  type HelmReleaseGroup,
} from './helm-secrets.ts';
import {
  buildControllerLabelSelector,
  buildServiceLabelSelector,
  formatNodeFieldSelector,
} from './selectors.ts';
import { K8sTransportError, type K8sTransport } from './transport.ts';
import {
  CONFIGURATION_SUBGROUPS,
  NETWORK_SUBGROUPS,
  STORAGE_SUBGROUPS,
  WORKLOAD_SUBGROUPS,
  buildNodeInfoSummary,
  buildPodInfoLeaves,
  deriveDeploymentStatus,
  derivePodStatus,
  encodeSeg,
  fitTreeResponseToIpcBudget,
  formatServicePorts,
  getMetadata,
  isRecord,
  mapPodsToNodes,
  sortByName,
  type K8sListResponse,
  type SubgroupSpec,
} from './tree-projection.ts';

export { fitTreeResponseToIpcBudget };

const DEFAULT_CRD_PAGE_LIMIT = 100;
const DEFAULT_CRD_CURSOR_TTL_MS = 2 * 60 * 1000;

export interface ClustersTreeServiceOptions {
  transport: K8sTransport;
  coordinator: QueryCoordinator;
  crdPageLimit?: number;
  crdCursorTtlMs?: number;
  maxIpcResponseBytes?: number;
  now?: () => number;
}

interface PartialBuiltInConfig {
  path: (ns?: string) => string;
  nodeKind: ExplorerNodeDto['kind'];
  kind: string;
  group: string;
  version: string;
  plural: string;
  icon: ExplorerIconName;
  expandable: boolean;
  namespaced: boolean;
}

const PARTIAL_SUBGROUP_CONFIGS: Partial<Record<ExplorerSubgroupKey, PartialBuiltInConfig>> = {
  statefulsets: {
    path: (ns) => `/apis/apps/v1/namespaces/${encodeSeg(ns!)}/statefulsets`,
    nodeKind: 'statefulset',
    kind: 'StatefulSet',
    group: 'apps',
    version: 'v1',
    plural: 'statefulsets',
    icon: 'workload',
    expandable: true,
    namespaced: true,
  },
  daemonsets: {
    path: (ns) => `/apis/apps/v1/namespaces/${encodeSeg(ns!)}/daemonsets`,
    nodeKind: 'daemonset',
    kind: 'DaemonSet',
    group: 'apps',
    version: 'v1',
    plural: 'daemonsets',
    icon: 'workload',
    expandable: true,
    namespaced: true,
  },
  jobs: {
    path: (ns) => `/apis/batch/v1/namespaces/${encodeSeg(ns!)}/jobs`,
    nodeKind: 'job',
    kind: 'Job',
    group: 'batch',
    version: 'v1',
    plural: 'jobs',
    icon: 'workload',
    expandable: true,
    namespaced: true,
  },
  cronjobs: {
    path: (ns) => `/apis/batch/v1/namespaces/${encodeSeg(ns!)}/cronjobs`,
    nodeKind: 'cronjob',
    kind: 'CronJob',
    group: 'batch',
    version: 'v1',
    plural: 'cronjobs',
    icon: 'workload',
    expandable: false,
    namespaced: true,
  },
  endpoints: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns!)}/endpoints`,
    nodeKind: 'endpoint',
    kind: 'Endpoints',
    group: '',
    version: 'v1',
    plural: 'endpoints',
    icon: 'network',
    expandable: false,
    namespaced: true,
  },
  ingresses: {
    path: (ns) => `/apis/networking.k8s.io/v1/namespaces/${encodeSeg(ns!)}/ingresses`,
    nodeKind: 'ingress',
    kind: 'Ingress',
    group: 'networking.k8s.io',
    version: 'v1',
    plural: 'ingresses',
    icon: 'network',
    expandable: false,
    namespaced: true,
  },
  persistentvolumes: {
    path: () => '/api/v1/persistentvolumes',
    nodeKind: 'persistentvolume',
    kind: 'PersistentVolume',
    group: '',
    version: 'v1',
    plural: 'persistentvolumes',
    icon: 'storage',
    expandable: false,
    namespaced: false,
  },
  persistentvolumeclaims: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns!)}/persistentvolumeclaims`,
    nodeKind: 'persistentvolumeclaim',
    kind: 'PersistentVolumeClaim',
    group: '',
    version: 'v1',
    plural: 'persistentvolumeclaims',
    icon: 'storage',
    expandable: false,
    namespaced: true,
  },
  storageclasses: {
    path: () => '/apis/storage.k8s.io/v1/storageclasses',
    nodeKind: 'storageclass',
    kind: 'StorageClass',
    group: 'storage.k8s.io',
    version: 'v1',
    plural: 'storageclasses',
    icon: 'storage',
    expandable: false,
    namespaced: false,
  },
  configmaps: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns!)}/configmaps`,
    nodeKind: 'configmap',
    kind: 'ConfigMap',
    group: '',
    version: 'v1',
    plural: 'configmaps',
    icon: 'config',
    expandable: true,
    namespaced: true,
  },
  secrets: {
    path: (ns) => `/api/v1/namespaces/${encodeSeg(ns!)}/secrets`,
    nodeKind: 'secret',
    kind: 'Secret',
    group: '',
    version: 'v1',
    plural: 'secrets',
    icon: 'secret',
    expandable: true,
    namespaced: true,
  },
};

export class ClustersTreeService {
  private readonly transport: K8sTransport;
  private readonly coordinator: QueryCoordinator;
  private readonly crdPageLimit: number;
  private readonly crdCursorTtlMs: number;
  private readonly maxIpcResponseBytes: number;
  private readonly now: () => number;

  constructor(options: ClustersTreeServiceOptions) {
    this.transport = options.transport;
    this.coordinator = options.coordinator;
    this.crdPageLimit = options.crdPageLimit ?? DEFAULT_CRD_PAGE_LIMIT;
    this.crdCursorTtlMs = options.crdCursorTtlMs ?? DEFAULT_CRD_CURSOR_TTL_MS;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
    this.now = options.now ?? (() => Date.now());
  }

  public buildRootContextNodes(snapshot: KubeconfigSnapshot): ExplorerNodeDto[] {
    const nodes: ExplorerNodeDto[] = [];
    for (const ctx of snapshot.contexts.values()) {
      const cluster = snapshot.clusters.get(ctx.cluster);
      const isCurrent = snapshot.activeContext === ctx.name;
      const isMinikube = isMinikubeContext(ctx.name, ctx.cluster, cluster?.server);
      const effectiveNs =
        (isCurrent ? snapshot.activeNamespace : undefined) ?? ctx.namespace ?? 'default';

      const baseActions: ExplorerActionId[] = isCurrent
        ? ['refresh-branch', 'cluster-info', 'dashboard', 'show-events', 'follow-events', 'explain']
        : ['useContext'];
      if (isMinikube) {
        baseActions.push('minikubeStatus', 'minikubeStart', 'minikubeStop');
      }
      baseActions.push('deleteContext', 'copy-name', 'show-info');

      nodes.push({
        id: `context:${ctx.name}`,
        kind: 'context',
        label: ctx.name,
        copyValue: ctx.name,
        description: isCurrent ? effectiveNs : undefined,
        tooltip: cluster?.server
          ? `${ctx.name}\n${cluster.server}\nNamespace: ${effectiveNs}`
          : `${ctx.name}\nNamespace: ${effectiveNs}`,
        icon: 'cluster',
        tone: isCurrent ? 'ready' : 'muted',
        expandable: isCurrent,
        expanded: isCurrent,
        context: ctx.name,
        namespace: effectiveNs,
        resource: { kind: 'Context', name: ctx.name, namespace: effectiveNs },
        actions: baseActions,
        children: isCurrent ? this.buildGroupNodes(ctx.name, effectiveNs) : undefined,
      });
    }
    return nodes;
  }

  public buildGroupNodes(contextName: string, namespace: string): ExplorerNodeDto[] {
    const watchableGroups = new Set<ExplorerGroupKey>(['namespaces', 'nodes', 'custom-resources']);
    return EXPLORER_GROUP_SPECS.map((spec) => ({
      id: `${contextName}:group:${spec.key}`,
      kind: 'group',
      label: spec.label,
      copyValue: spec.label,
      icon: spec.icon,
      expandable: true,
      expanded: false,
      context: contextName,
      namespace,
      resource: { groupKey: spec.key, name: spec.label },
      actions: watchableGroups.has(spec.key)
        ? ['refresh-branch', 'get', 'add-watch', 'show-info']
        : ['refresh-branch', 'show-info'],
    }));
  }

  public getNodeInfo(snapshot: KubeconfigSnapshot, req: NodeInfoRequest): NodeInfoSummary {
    return buildNodeInfoSummary(snapshot, req);
  }

  public async getChildren(
    snapshot: KubeconfigSnapshot,
    req: TreeBranchRequest,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const contextName = req.context;
    const ctxConfig = snapshot.contexts.get(contextName);
    if (!ctxConfig) {
      throw new K8sTransportError('NOT_FOUND', `Context "${contextName}" was not found.`);
    }
    if (snapshot.activeContext !== contextName) {
      throw new K8sTransportError(
        'FORBIDDEN',
        `Context "${contextName}" is inactive. Switch to it before expanding cluster branches.`
      );
    }

    const activeNs = req.namespace ?? snapshot.activeNamespace ?? ctxConfig.namespace ?? 'default';
    const rawResponse = await this.resolveChildren(snapshot, req, contextName, activeNs, signal);
    return fitTreeResponseToIpcBudget(rawResponse, this.maxIpcResponseBytes);
  }

  private get crdDeps() {
    return {
      transport: this.transport,
      coordinator: this.coordinator,
      crdPageLimit: this.crdPageLimit,
      crdCursorTtlMs: this.crdCursorTtlMs,
      now: this.now,
    };
  }

  private async resolveChildren(
    snapshot: KubeconfigSnapshot,
    req: TreeBranchRequest,
    contextName: string,
    activeNs: string,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const fetchedAt = this.now();
    const force = Boolean(req.forceRefresh);

    switch (req.nodeKind) {
      case 'context':
        return { nodes: this.buildGroupNodes(contextName, activeNs), fetchedAt };
      case 'group': {
        const groupKey = req.resource?.groupKey ?? this.extractKey(req.nodeId, ':group:');
        return this.resolveGroup(snapshot, contextName, activeNs, groupKey as ExplorerGroupKey, force, signal);
      }
      case 'subgroup': {
        const subKey = req.resource?.subgroupKey ?? this.extractKey(req.nodeId, ':subgroup:');
        return this.resolveSubgroup(snapshot, contextName, activeNs, subKey as ExplorerSubgroupKey, force, signal);
      }
      case 'node':
        return req.resource?.name
          ? this.listPodsForNode(snapshot, contextName, req.resource.name, force, signal)
          : { nodes: [], fetchedAt };
      case 'deployment':
      case 'statefulset':
      case 'daemonset':
      case 'job':
      case 'service':
        return this.listPodsForOwner(
          snapshot,
          contextName,
          req.namespace ?? activeNs,
          req.nodeKind,
          req.resource,
          force,
          signal
        );
      case 'pod':
        return this.resolvePodInfo(snapshot, contextName, req.namespace ?? activeNs, req.resource, force, signal);
      case 'configmap':
        return this.listDataKeys(snapshot, contextName, req.namespace ?? activeNs, req.resource?.name ?? '', 'configmap', force, signal);
      case 'secret':
        return this.listDataKeys(snapshot, contextName, req.namespace ?? activeNs, req.resource?.name ?? '', 'secret', force, signal);
      case 'crd':
        return listCrdInstances(this.crdDeps, snapshot, contextName, activeNs, req.resource, undefined, force, signal);
      case 'load-more':
        if (!req.cursor) {
          throw new K8sTransportError('INVALID_PARAMS', 'Missing pagination cursor for Load more.');
        }
        return listCrdInstances(
          this.crdDeps,
          snapshot,
          contextName,
          activeNs,
          req.resource,
          req.cursor,
          true,
          signal
        );
      case 'helm-release':
        return this.listHelmRevisions(
          snapshot,
          contextName,
          req.namespace ?? activeNs,
          req.resource?.release ?? req.resource?.name ?? '',
          force,
          signal
        );
      default:
        return { nodes: [], fetchedAt };
    }
  }

  private extractKey(nodeId: string, marker: string): string | undefined {
    const idx = nodeId.indexOf(marker);
    return idx === -1 ? undefined : nodeId.slice(idx + marker.length);
  }

  private makeSubgroupNodes(
    contextName: string,
    namespace: string,
    specs: ReadonlyArray<SubgroupSpec>
  ): ExplorerNodeDto[] {
    return specs.map((sub) => ({
      id: `${contextName}:subgroup:${sub.key}`,
      kind: 'subgroup',
      label: sub.label,
      copyValue: sub.label,
      icon: sub.icon,
      expandable: true,
      expanded: false,
      context: contextName,
      namespace,
      resource: { subgroupKey: sub.key, name: sub.label },
      actions: ['refresh-branch', 'get', 'add-watch', 'show-info'],
    }));
  }

  private async resolveGroup(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    activeNs: string,
    groupKey: ExplorerGroupKey | undefined,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const fetchedAt = this.now();
    switch (groupKey) {
      case 'namespaces':
        return this.listNamespaces(snapshot, contextName, activeNs, forceRefresh, signal);
      case 'nodes':
        return this.listNodes(snapshot, contextName, forceRefresh, signal);
      case 'workloads':
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, WORKLOAD_SUBGROUPS), fetchedAt };
      case 'network':
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, NETWORK_SUBGROUPS), fetchedAt };
      case 'storage':
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, STORAGE_SUBGROUPS), fetchedAt };
      case 'configuration':
        return { nodes: this.makeSubgroupNodes(contextName, activeNs, CONFIGURATION_SUBGROUPS), fetchedAt };
      case 'custom-resources':
        return listCrdDefinitions(this.crdDeps, snapshot, contextName, activeNs, forceRefresh, signal);
      case 'helm-releases':
        return this.listHelmReleases(snapshot, contextName, activeNs, forceRefresh, signal);
      default:
        throw new K8sTransportError('INVALID_PARAMS', `Unknown explorer group "${String(groupKey)}".`);
    }
  }

  private async resolveSubgroup(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    activeNs: string,
    subgroupKey: ExplorerSubgroupKey | undefined,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    if (subgroupKey === 'deployments') {
      return this.listDeployments(snapshot, contextName, activeNs, forceRefresh, signal);
    }
    if (subgroupKey === 'pods') {
      return this.listPods(snapshot, contextName, activeNs, undefined, undefined, forceRefresh, signal);
    }
    if (subgroupKey === 'services') {
      return this.listServices(snapshot, contextName, activeNs, forceRefresh, signal);
    }

    const partialCfg = subgroupKey ? PARTIAL_SUBGROUP_CONFIGS[subgroupKey] : undefined;
    if (!partialCfg) {
      throw new K8sTransportError('INVALID_PARAMS', `Unknown subgroup "${String(subgroupKey)}".`);
    }
    return this.listPartialBuiltIn(
      snapshot,
      contextName,
      partialCfg.namespaced ? activeNs : undefined,
      partialCfg,
      forceRefresh,
      signal
    );
  }

  private async listNamespaces(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    activeNs: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:namespaces`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () =>
        (
          await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
            path: '/api/v1/namespaces',
            preferPartialMetadata: true,
            signal,
          })
        ).data
    );

    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? '');
    const nodes = items
      .map((item): ExplorerNodeDto | null => {
        const meta = getMetadata(item);
        const name = meta.name;
        if (!name) return null;
        const isActive = name === activeNs;
        return {
          id: `${contextName}:namespace:${name}`,
          kind: 'namespace',
          label: isActive ? `* ${name}` : name,
          copyValue: name,
          tooltip: isActive ? `${name} (current namespace)` : name,
          icon: 'namespace',
          tone: isActive ? 'ready' : 'neutral',
          expandable: false,
          context: contextName,
          namespace: name,
          resource: {
            group: '',
            version: 'v1',
            kind: 'Namespace',
            plural: 'namespaces',
            name,
            uid: meta.uid,
            resourceVersion: meta.resourceVersion,
            creationTimestamp: meta.creationTimestamp,
            namespaced: false,
          },
          actions: isActive
            ? ['load', 'diff', 'apply', 'get', 'describe', 'show-events', 'follow-events', 'add-watch', 'explain', 'deleteNamespace', 'copy-name', 'show-info']
            : ['useNamespace', 'load', 'diff', 'apply', 'get', 'describe', 'show-events', 'follow-events', 'add-watch', 'explain', 'deleteNamespace', 'copy-name', 'show-info'],
        };
      })
      .filter((n): n is ExplorerNodeDto => n !== null);

    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }

  private async listNodes(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:nodes`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () =>
        (
          await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
            path: '/api/v1/nodes',
            preferPartialMetadata: true,
            signal,
          })
        ).data
    );

    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? '');
    const nodes = items
      .map((item): ExplorerNodeDto | null => {
        const meta = getMetadata(item);
        const name = meta.name;
        if (!name) return null;
        return {
          id: `${contextName}:node:${name}`,
          kind: 'node',
          label: name,
          copyValue: name,
          tooltip: `Node ${name}`,
          icon: 'node',
          tone: 'neutral',
          expandable: true,
          context: contextName,
          resource: {
            group: '',
            version: 'v1',
            kind: 'Node',
            plural: 'nodes',
            name,
            nodeName: name,
            uid: meta.uid,
            resourceVersion: meta.resourceVersion,
            creationTimestamp: meta.creationTimestamp,
            namespaced: false,
          },
          actions: ['refresh-branch', 'load', 'diff', 'apply', 'get', 'describe', 'show-events', 'add-watch', 'explain', 'delete', 'deleteNow', 'copy-name', 'show-info'],
        };
      })
      .filter((n): n is ExplorerNodeDto => n !== null);

    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }

  private async listPartialBuiltIn(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string | undefined,
    cfg: PartialBuiltInConfig,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:${cfg.plural}:${namespace ?? '_cluster'}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () =>
        (
          await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
            path: cfg.path(namespace),
            preferPartialMetadata: true,
            signal,
          })
        ).data
    );

    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? '');
    const supportsLogs =
      cfg.nodeKind === 'statefulset' || cfg.nodeKind === 'daemonset' || cfg.nodeKind === 'job';
    const supportsScale = cfg.nodeKind === 'statefulset' || cfg.nodeKind === 'job';
    const supportsCronRun = cfg.nodeKind === 'cronjob';
    const supportsAddKey = cfg.nodeKind === 'configmap' || cfg.nodeKind === 'secret';

    const actions: ExplorerActionId[] = [];
    if (cfg.expandable) actions.push('refresh-branch');
    actions.push('load', 'diff', 'apply', 'get', 'describe');
    if (supportsLogs) actions.push('logs');
    if (supportsScale) actions.push('scale');
    if (supportsCronRun) actions.push('runCronJobNow');
    if (supportsAddKey) actions.push('addKey');
    actions.push('show-events', 'add-watch', 'explain', 'delete', 'deleteNow', 'copy-name', 'show-info');

    const nodes = items
      .map((item): ExplorerNodeDto | null => {
        const meta = getMetadata(item);
        const name = meta.name;
        if (!name) return null;
        const itemNs = meta.namespace ?? namespace;
        return {
          id: `${contextName}:${cfg.nodeKind}:${itemNs ?? '_cluster'}:${name}`,
          kind: cfg.nodeKind,
          label: name,
          copyValue: name,
          tooltip: itemNs ? `${cfg.kind} ${itemNs}/${name}` : `${cfg.kind} ${name}`,
          icon: cfg.icon,
          tone: 'neutral',
          expandable: cfg.expandable,
          context: contextName,
          namespace: itemNs,
          resource: {
            group: cfg.group,
            version: cfg.version,
            kind: cfg.kind,
            plural: cfg.plural,
            name,
            namespace: itemNs,
            uid: meta.uid,
            resourceVersion: meta.resourceVersion,
            creationTimestamp: meta.creationTimestamp,
            namespaced: cfg.namespaced,
          },
          actions,
        };
      })
      .filter((n): n is ExplorerNodeDto => n !== null);

    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }

  private async listDeployments(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:deployments:${namespace}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () =>
        (
          await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
            path: `/apis/apps/v1/namespaces/${encodeSeg(namespace)}/deployments`,
            preferPartialMetadata: false,
            signal,
          })
        ).data
    );

    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? '');
    const nodes = items
      .map((item): ExplorerNodeDto | null => {
        if (!isRecord(item)) return null;
        const meta = getMetadata(item);
        const name = meta.name;
        if (!name) return null;
        const itemNs = meta.namespace ?? namespace;
        const spec = isRecord(item.spec) ? item.spec : {};
        const depStatus = deriveDeploymentStatus(item);
        const sel = buildControllerLabelSelector(spec.selector);

        return {
          id: `${contextName}:deployment:${itemNs}:${name}`,
          kind: 'deployment',
          label: name,
          copyValue: name,
          description: depStatus.description,
          tooltip: `Deployment ${itemNs}/${name}\nReady: ${depStatus.ready}/${depStatus.desired}`,
          icon: depStatus.icon,
          tone: depStatus.tone,
          expandable: true,
          context: contextName,
          namespace: itemNs,
          resource: {
            group: 'apps',
            version: 'v1',
            kind: 'Deployment',
            plural: 'deployments',
            name,
            namespace: itemNs,
            uid: meta.uid,
            resourceVersion: meta.resourceVersion,
            creationTimestamp: meta.creationTimestamp,
            namespaced: true,
            replicas: depStatus.description,
            selector: sel.valid ? sel.selector : undefined,
            selectorError: sel.valid ? undefined : sel.reason,
          },
          actions: ['refresh-branch', 'load', 'diff', 'apply', 'get', 'describe', 'logs', 'portForward', 'scale', 'expose', 'show-events', 'add-watch', 'explain', 'delete', 'deleteNow', 'copy-name', 'show-info'],
        };
      })
      .filter((n): n is ExplorerNodeDto => n !== null);

    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }

  private async listServices(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:services:${namespace}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () =>
        (
          await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
            path: `/api/v1/namespaces/${encodeSeg(namespace)}/services`,
            preferPartialMetadata: false,
            signal,
          })
        ).data
    );

    const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? '');
    const nodes = items
      .map((item): ExplorerNodeDto | null => {
        if (!isRecord(item)) return null;
        const meta = getMetadata(item);
        const name = meta.name;
        if (!name) return null;
        const itemNs = meta.namespace ?? namespace;
        const spec = isRecord(item.spec) ? item.spec : {};
        const svcType = typeof spec.type === 'string' ? spec.type : 'ClusterIP';
        const clusterIp = typeof spec.clusterIP === 'string' ? spec.clusterIP : '';
        const ports = formatServicePorts(spec);
        const sel = buildServiceLabelSelector(spec.selector);

        return {
          id: `${contextName}:service:${itemNs}:${name}`,
          kind: 'service',
          label: name,
          copyValue: name,
          description: ports ? `${svcType} · ${ports}` : svcType,
          tooltip: `Service ${itemNs}/${name}\nType: ${svcType}${clusterIp ? `\nClusterIP: ${clusterIp}` : ''}${ports ? `\nPorts: ${ports}` : ''}`,
          icon: 'service',
          tone: 'neutral',
          expandable: true,
          context: contextName,
          namespace: itemNs,
          resource: {
            group: '',
            version: 'v1',
            kind: 'Service',
            plural: 'services',
            name,
            namespace: itemNs,
            uid: meta.uid,
            resourceVersion: meta.resourceVersion,
            creationTimestamp: meta.creationTimestamp,
            namespaced: true,
            serviceType: svcType,
            clusterIp,
            ports,
            selector: sel.valid ? sel.selector : undefined,
            selectorError: sel.valid ? undefined : sel.reason,
          },
          actions: ['refresh-branch', 'load', 'diff', 'apply', 'get', 'describe', 'logs', 'portForward', 'expose', 'show-events', 'add-watch', 'explain', 'delete', 'deleteNow', 'copy-name', 'show-info'],
        };
      })
      .filter((n): n is ExplorerNodeDto => n !== null);

    return { nodes, listResourceVersion: list.metadata?.resourceVersion, fetchedAt: this.now() };
  }

  private async listPodsForNode(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    nodeName: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:node-pods:${nodeName}`;
    const { value: list } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () =>
        (
          await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
            path: '/api/v1/pods',
            query: { fieldSelector: formatNodeFieldSelector(nodeName) },
            preferPartialMetadata: false,
            signal,
          })
        ).data
    );

    return {
      nodes: mapPodsToNodes(contextName, list.items ?? [], `node:${nodeName}`, true),
      listResourceVersion: list.metadata?.resourceVersion,
      fetchedAt: this.now(),
    };
  }

  private async listPodsForOwner(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    ownerKind: 'deployment' | 'statefulset' | 'daemonset' | 'job' | 'service',
    resource: ResourceRef | undefined,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const ownerName = resource?.name ?? '';
    if (!ownerName) return { nodes: [], fetchedAt: this.now() };

    let selector = forceRefresh ? undefined : resource?.selector;
    let selectorError = forceRefresh ? undefined : resource?.selectorError;

    if (!selector && !selectorError) {
      const ns = encodeSeg(namespace);
      const n = encodeSeg(ownerName);
      const pathMap: Record<typeof ownerKind, string> = {
        deployment: `/apis/apps/v1/namespaces/${ns}/deployments/${n}`,
        statefulset: `/apis/apps/v1/namespaces/${ns}/statefulsets/${n}`,
        daemonset: `/apis/apps/v1/namespaces/${ns}/daemonsets/${n}`,
        job: `/apis/batch/v1/namespaces/${ns}/jobs/${n}`,
        service: `/api/v1/namespaces/${ns}/services/${n}`,
      };
      const cacheKey = `${snapshot.identityEpoch}:${contextName}:owner:${ownerKind}:${namespace}:${ownerName}`;
      const { value: obj } = await this.coordinator.execute(
        { cacheKey, scopeKey: cacheKey, forceRefresh, signal },
        async () =>
          (
            await this.transport.requestJson<Record<string, unknown>>(snapshot, contextName, {
              path: pathMap[ownerKind],
              preferPartialMetadata: false,
              signal,
            })
          ).data
      );
      const spec = isRecord(obj.spec) ? obj.spec : {};
      const built =
        ownerKind === 'service'
          ? buildServiceLabelSelector(spec.selector)
          : buildControllerLabelSelector(spec.selector);
      if (built.valid) selector = built.selector;
      else selectorError = built.reason;
    }

    if (!selector || selectorError) {
      return {
        nodes: [],
        warning: selectorError ?? 'Selector is invalid or empty; refusing to list all Pods.',
        fetchedAt: this.now(),
      };
    }

    return this.listPods(
      snapshot,
      contextName,
      namespace,
      selector,
      `${ownerKind}:${ownerName}`,
      forceRefresh,
      signal
    );
  }

  private async listPods(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    labelSelector: string | undefined,
    idPrefix: string | undefined,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:pods:${namespace}`;
    const cacheKey = labelSelector ? `${scopeKey}:sel:${labelSelector}` : scopeKey;
    const { value: list } = await this.coordinator.execute(
      { cacheKey, scopeKey, forceRefresh, signal },
      async () =>
        (
          await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
            path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods`,
            query: labelSelector ? { labelSelector } : undefined,
            preferPartialMetadata: false,
            signal,
          })
        ).data
    );

    return {
      nodes: mapPodsToNodes(contextName, list.items ?? [], idPrefix ?? 'pods', false),
      listResourceVersion: list.metadata?.resourceVersion,
      fetchedAt: this.now(),
    };
  }

  private async resolvePodInfo(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    resource: ResourceRef | undefined,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const podName = resource?.name ?? '';
    let status = resource?.podStatus;
    let readyText = resource?.podReady;
    let podIp = resource?.podIp ?? '';
    let tone: NodeStatusTone = 'neutral';
    let icon: ExplorerIconName = 'info';

    if (forceRefresh || !status || readyText === undefined) {
      if (podName) {
        const cacheKey = `${snapshot.identityEpoch}:${contextName}:pod:${namespace}:${podName}`;
        const { value: pod } = await this.coordinator.execute(
          { cacheKey, scopeKey: cacheKey, forceRefresh, signal },
          async () =>
            (
              await this.transport.requestJson<Record<string, unknown>>(snapshot, contextName, {
                path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(podName)}`,
                preferPartialMetadata: false,
                signal,
              })
            ).data
        );
        const derived = derivePodStatus(pod);
        status = derived.status;
        readyText = `${derived.readyCount}/${derived.totalCount}`;
        podIp = derived.podIp;
        tone = derived.tone;
        icon = derived.icon;
      }
    } else {
      const lower = status.toLowerCase();
      if (lower === 'running' || lower === 'succeeded') {
        tone = 'ready';
        icon = 'status-ready';
      } else if (lower === 'pending' || lower === 'containercreating' || lower === 'podinitializing') {
        tone = 'progressing';
        icon = 'status-progressing';
      } else if (lower === 'terminating') {
        tone = 'warning';
        icon = 'status-warning';
      } else {
        tone = 'error';
        icon = 'status-error';
      }
    }

    return {
      nodes: buildPodInfoLeaves(
        contextName,
        namespace,
        podName,
        resource,
        status ?? 'Unknown',
        readyText ?? '0/0',
        podIp,
        tone,
        icon
      ),
      fetchedAt: this.now(),
    };
  }

  private async listDataKeys(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    name: string,
    kind: 'configmap' | 'secret',
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    if (!name) return { nodes: [], fetchedAt: this.now() };
    const plural = kind === 'secret' ? 'secrets' : 'configmaps';
    const displayKind = kind === 'secret' ? 'Secret' : 'ConfigMap';
    const cacheKey = `${snapshot.identityEpoch}:${contextName}:${kind}-keys:${namespace}:${name}`;

    const { value: keyMeta } = await this.coordinator.execute(
      { cacheKey, scopeKey: `${snapshot.identityEpoch}:${contextName}:${plural}:${namespace}`, forceRefresh, signal },
      async () => {
        const res = await this.transport.requestJson<Record<string, unknown>>(snapshot, contextName, {
          path: `/api/v1/namespaces/${encodeSeg(namespace)}/${plural}/${encodeSeg(name)}`,
          preferPartialMetadata: false,
          signal,
        });
        // Extract sorted key names and object UID ONLY — zero Secret/ConfigMap values enter tree DTOs!
        return {
          keys: kind === 'secret' ? extractSecretKeyNames(res.data) : extractConfigMapKeyNames(res.data),
          uid: getMetadata(res.data).uid,
        };
      }
    );

    const nodes: ExplorerNodeDto[] = keyMeta.keys.map((key) => ({
      id: `${contextName}:${kind}-key:${namespace}:${name}:${key}`,
      kind: 'data-key',
      label: key,
      copyValue: key,
      tooltip:
        kind === 'secret'
          ? `Secret ${namespace}/${name} key "${key}" (values hidden in tree)`
          : `ConfigMap ${namespace}/${name} key "${key}"`,
      icon: kind === 'secret' ? 'secret' : 'file',
      tone: 'neutral',
      expandable: false,
      context: contextName,
      namespace,
      resource: { kind: displayKind, name, namespace, key, uid: keyMeta.uid },
      actions: ['load-config-key', 'deleteKey', 'copy-name', 'show-info'],
    }));

    return { nodes, fetchedAt: this.now() };
  }

  private async fetchHelmGroups(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<HelmReleaseGroup[]> {
    const scopeKey = `${snapshot.identityEpoch}:${contextName}:helm-releases:${namespace}`;
    const { value } = await this.coordinator.execute(
      { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
      async () => {
        const res = await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
          path: `/api/v1/namespaces/${encodeSeg(namespace)}/secrets`,
          query: { labelSelector: 'owner=helm' },
          preferPartialMetadata: false,
          signal,
        });
        return groupHelmReleaseSecrets(res.data.items ?? []);
      }
    );
    return value;
  }

  private async listHelmReleases(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    const groups = await this.fetchHelmGroups(snapshot, contextName, namespace, forceRefresh, signal);
    const nodes: ExplorerNodeDto[] = groups.map((group) => ({
      id: `${contextName}:helm-release:${group.namespace}:${group.release}`,
      kind: 'helm-release',
      label: group.release,
      copyValue: group.release,
      description: `${group.status} · rev ${group.latestRevision}`,
      tooltip: `Helm Release ${group.namespace}/${group.release}\nStatus: ${group.status}\nLatest Revision: ${group.latestRevision}${group.chart ? `\nChart: ${group.chart}` : ''}`,
      icon: 'helm',
      tone: group.tone,
      expandable: true,
      context: contextName,
      namespace: group.namespace,
      resource: {
        kind: 'HelmRelease',
        name: group.release,
        release: group.release,
        namespace: group.namespace,
        revision: group.latestRevision,
        status: group.status,
        chart: group.chart,
        appVersion: group.appVersion,
        updated: group.updated,
      },
      actions: ['refresh-branch', 'helmGet', 'helmRollback', 'helmUninstall', 'copy-name', 'show-info'],
    }));

    return { nodes, fetchedAt: this.now() };
  }

  private async listHelmRevisions(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    namespace: string,
    releaseName: string,
    forceRefresh: boolean,
    signal?: AbortSignal
  ): Promise<TreeBranchResponse> {
    if (!releaseName) return { nodes: [], fetchedAt: this.now() };
    const groups = await this.fetchHelmGroups(snapshot, contextName, namespace, forceRefresh, signal);
    const match = groups.find((g) => g.release === releaseName);
    if (!match) return { nodes: [], fetchedAt: this.now() };

    const nowMs = this.now();
    const nodes: ExplorerNodeDto[] = match.revisions.map((rev) => {
      const relTime = formatRelativeTime(rev.updated, nowMs);
      return {
        id: `${contextName}:helm-revision:${rev.namespace}:${rev.release}:${rev.revision}`,
        kind: 'helm-revision',
        label: `Revision ${rev.revision}`,
        copyValue: String(rev.revision),
        description: relTime ? `${rev.status} · ${relTime}` : rev.status,
        tooltip: `Release: ${rev.release}\nRevision: ${rev.revision}\nStatus: ${rev.status}${rev.chart ? `\nChart: ${rev.chart}` : ''}${rev.updated ? `\nUpdated: ${rev.updated}` : ''}`,
        icon:
          rev.status === 'deployed'
            ? 'status-ready'
            : rev.status === 'failed'
              ? 'status-error'
              : 'helm',
        tone: mapHelmStatusToTone(rev.status),
        expandable: false,
        context: contextName,
        namespace: rev.namespace,
        resource: {
          kind: 'HelmRevision',
          name: `${rev.release}-r${rev.revision}`,
          release: rev.release,
          namespace: rev.namespace,
          revision: rev.revision,
          status: rev.status,
          chart: rev.chart,
          appVersion: rev.appVersion,
          updated: rev.updated,
        },
        actions: ['helmGet', 'helmRollback', 'copy-name', 'show-info'],
      };
    });

    return { nodes, fetchedAt: nowMs };
  }
}
