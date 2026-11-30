import type { Disposable, StatusBarTone } from 'orca/host';
import type { OrcaWorkerApi, PanelHandleContext } from 'orca/worker';
import {
  COMMAND_IDS,
  DEFAULT_PLUGIN_SETTINGS,
  PLUGIN_SETTING_KEYS,
  STATUS_BAR_ITEM_ID,
  errorResponse,
  normalizePluginSettings,
  okResponse,
  type ApiResponse,
  type BootstrapPayload,
  type BootstrapRequestInput,
  type DiagnosticsSummary,
  type OperationRequestInput,
  type PluginSettings,
  type StatusEventPayload,
} from '../protocol.ts';
import type {
  ResourceDocumentFormat,
  WatchTargetKind,
} from '../shared/inspect-types.ts';
import type {
  CrdCursor,
  ExplorerNodeKind,
  ListContextsResponse,
  NodeInfoRequest,
  ResourceRef,
  TreeBranchRequest,
} from '../shared/tree-types.ts';
import { KubectlCliAdapter } from './k8s/cli-adapter.ts';
import { QueryCoordinator } from './k8s/coordinator.ts';
import { InspectService } from './k8s/inspect-service.ts';
import { LogSessionManager } from './k8s/log-session.ts';
import { K8sTransport, K8sTransportError } from './k8s/transport.ts';
import { ClustersTreeService } from './k8s/tree-service.ts';
import { WatchStreamManager } from './k8s/watch-manager.ts';
import { K8sWsClient } from './k8s/ws-client.ts';
import { AuthResolver, KubeAuthError } from './kubeconfig/auth.ts';
import { KubeconfigLoader, type KubeconfigSnapshot } from './kubeconfig/loader.ts';
import { handlePhase3Operation } from './mutations/handlers.ts';
import { KubeconfigMutationService } from './mutations/kubeconfig-mutations.ts';
import { ResourceMutationService } from './mutations/resource-mutations.ts';
import { PayloadStagingStore } from './mutations/staging.ts';
import { WriteGate, isWriteOperation } from './mutations/write-gate.ts';
import { createWorkerLogger, type WorkerLogger } from './security/logs.ts';
import { redactErrorMessage } from './security/redact.ts';
import { DashboardService } from './sessions/dashboard-service.ts';
import { ExecService } from './sessions/exec-service.ts';
import { handlePhase4Operation } from './sessions/handlers.ts';
import { PortForwardManager } from './sessions/portforward-manager.ts';
import { TerminalSessionManager } from './sessions/terminal-manager.ts';
import { HelmChartService } from './helm/chart-service.ts';
import { HelmCliAdapter } from './helm/cli-adapter.ts';
import { handlePhase5Operation } from './helm/handlers.ts';
import { MinikubeService } from './helm/minikube-service.ts';
import { HelmReleaseService } from './helm/release-service.ts';
import { HelmRepoService } from './helm/repo-service.ts';

const PLUGIN_VERSION = '1.0.0';

type CleanupFn = () => void | Promise<void>;

interface WorkerRuntimeState {
  orca: OrcaWorkerApi;
  logger: WorkerLogger;
  loader: KubeconfigLoader;
  authResolver: AuthResolver;
  transport: K8sTransport;
  coordinator: QueryCoordinator;
  treeService: ClustersTreeService;
  cliAdapter: KubectlCliAdapter;
  inspectService: InspectService;
  logManager: LogSessionManager;
  watchManager: WatchStreamManager;
  writeGate: WriteGate;
  staging: PayloadStagingStore;
  resourceMutations: ResourceMutationService;
  kubeconfigMutations: KubeconfigMutationService;
  wsClient: K8sWsClient;
  terminalManager: TerminalSessionManager;
  execService: ExecService;
  portForwardManager: PortForwardManager;
  dashboardService: DashboardService;
  helmCliAdapter: HelmCliAdapter;
  helmRepoService: HelmRepoService;
  helmChartService: HelmChartService;
  helmReleaseService: HelmReleaseService;
  minikubeService: MinikubeService;
  snapshot: KubeconfigSnapshot;
  startedAt: number;
  settings: PluginSettings;
  activeContextOverride?: string;
  activeNamespaceOverride?: string;
  activeWatches: number;
  activeLogStreams: number;
  activeTerminals: number;
  activePortForwards: number;
  disposables: Disposable[];
  cleanups: Set<CleanupFn>;
}

let runtime: WorkerRuntimeState | null = null;

export function registerCleanup(fn: CleanupFn): () => void {
  if (!runtime) {
    return () => {};
  }
  const cleanups = runtime.cleanups;
  cleanups.add(fn);
  return () => {
    cleanups.delete(fn);
  };
}

async function loadSettings(orca: OrcaWorkerApi): Promise<PluginSettings> {
  const raw: Partial<Record<string, unknown>> = {};
  for (const key of PLUGIN_SETTING_KEYS) {
    try {
      raw[key] = await orca.settings.get(key);
    } catch {
      raw[key] = DEFAULT_PLUGIN_SETTINGS[key];
    }
  }
  return normalizePluginSettings(raw);
}

async function reloadSnapshot(state: WorkerRuntimeState): Promise<KubeconfigSnapshot> {
  const prevEpoch = state.snapshot?.identityEpoch;
  const next = await state.loader.discover({
    settingsKubeconfigPath: state.settings.kubeconfigPath,
    suppressWarnings: state.settings.suppressKubeconfigWarnings,
    activeContextOverride: state.activeContextOverride,
    activeNamespaceOverride: state.activeNamespaceOverride,
  });
  state.snapshot = next;
  if (prevEpoch && prevEpoch !== next.identityEpoch) {
    state.coordinator.clearAll();
    state.authResolver.clearCache();
    state.inspectService.clearCache();
    state.staging.clear();
    state.writeGate.clearState();
    state.logManager.stopAll();
    state.watchManager.stopAll();
    state.terminalManager.stopAll();
    await state.portForwardManager.stopAll();
    await state.dashboardService.stopAll();
  }
  return next;
}

function buildStatusPayload(state: WorkerRuntimeState): StatusEventPayload {
  state.activeTerminals = state.terminalManager.activeCount();
  state.activePortForwards = state.portForwardManager.activeCount();
  return {
    connected: Boolean(state.snapshot.activeContext),
    activeContext: state.snapshot.activeContext,
    activeNamespace: state.snapshot.activeNamespace,
    readOnlyMode: state.settings.readOnlyMode,
    activePortForwards: state.activePortForwards,
    activeTerminals: state.activeTerminals,
  };
}

async function syncStatusBar(state: WorkerRuntimeState): Promise<void> {
  if (!state.orca.host.has('statusBar.update')) {
    return;
  }

  if (!state.settings.statusBarEnabled) {
    try {
      await state.orca.host.call('statusBar.update', {
        id: STATUS_BAR_ITEM_ID,
        visible: false,
      });
    } catch (error) {
      state.logger.warn('statusBar hide failed', { error });
    }
    return;
  }

  const activeContext = state.snapshot.activeContext;
  const activeNamespace = state.snapshot.activeNamespace;
  const labelParts: string[] = [];
  if (activeContext) {
    labelParts.push(activeContext);
    if (activeNamespace) {
      labelParts.push(`(${activeNamespace})`);
    }
  } else {
    labelParts.push('Kubernetes');
  }
  state.activeTerminals = state.terminalManager.activeCount();
  state.activePortForwards = state.portForwardManager.activeCount();

  if (state.settings.readOnlyMode) {
    labelParts.push('RO');
  }
  if (state.activeTerminals > 0) {
    labelParts.push(`Term:${state.activeTerminals}`);
  }
  if (state.activePortForwards > 0) {
    labelParts.push(`PF:${state.activePortForwards}`);
  }

  const rawText = labelParts.join(' ');
  const text = rawText.length > 64 ? `${rawText.slice(0, 61)}...` : rawText;

  let tone: StatusBarTone = 'neutral';
  if (state.settings.readOnlyMode) {
    tone = 'warning';
  } else if (activeContext) {
    tone = 'success';
  }

  const tooltipLines = [
    `Context: ${activeContext ?? 'None'}`,
    `Namespace: ${activeNamespace ?? 'default'}`,
    `Mode: ${state.settings.readOnlyMode ? 'Read-Only' : 'Read/Write'}`,
    `Sessions: ${state.activeTerminals} terminal(s), ${state.activePortForwards} port-forward(s)`,
  ];
  const rawTooltip = tooltipLines.join(' | ');
  const tooltip = rawTooltip.length > 256 ? `${rawTooltip.slice(0, 253)}...` : rawTooltip;

  try {
    await state.orca.host.call('statusBar.update', {
      id: STATUS_BAR_ITEM_ID,
      text,
      icon: 'blocks',
      tone,
      tooltip,
      visible: true,
    });
  } catch (error) {
    state.logger.warn('statusBar update failed', { error });
  }
}

function toStrictJson<T>(value: T): T {
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    return null as T;
  }
  return JSON.parse(serialized) as T;
}

function postPanelEvent<K extends keyof import('orca').PluginPanelEvents>(
  orca: OrcaWorkerApi,
  event: K,
  payload: import('orca').PluginPanelEvents[K]
): void {
  orca.panels.post(event, toStrictJson(payload));
}

function broadcastStatus(state: WorkerRuntimeState): void {
  postPanelEvent(state.orca, 'k8s:status', buildStatusPayload(state));
}

function mapErrorToResponse<T = never>(
  err: unknown,
  identityEpoch: string
): ApiResponse<T> {
  if (err instanceof K8sTransportError) {
    return errorResponse(err.code, err.message, err.details, identityEpoch);
  }
  if (err instanceof KubeAuthError) {
    return errorResponse(err.code, err.message, err.details, identityEpoch);
  }
  return errorResponse('INTERNAL_ERROR', redactErrorMessage(err), undefined, identityEpoch);
}

async function handleBootstrap(
  state: WorkerRuntimeState,
  input: BootstrapRequestInput | undefined
): Promise<ApiResponse<BootstrapPayload>> {
  if (input?.context) {
    state.activeContextOverride = input.context;
  }
  if (input?.forceReload) {
    // Explicitly invalidate query & auth caches even if kubeconfig identityEpoch did not change
    state.coordinator.clearAll();
    state.authResolver.clearCache();
  }
  if (input?.forceReload || input?.context || state.snapshot.existingSources.length === 0) {
    await reloadSnapshot(state);
    broadcastStatus(state);
    await syncStatusBar(state);
  }

  const contexts = state.loader.summarizeContexts(state.snapshot);
  const rootNodes = state.treeService.buildRootContextNodes(state.snapshot);

  const payload: BootstrapPayload = {
    pluginVersion: PLUGIN_VERSION,
    apiVersion: {
      major: state.orca.api.major,
      minor: state.orca.api.minor,
    },
    identityEpoch: state.snapshot.identityEpoch,
    settings: { ...state.settings },
    contexts,
    activeContext: state.snapshot.activeContext,
    activeNamespace: state.snapshot.activeNamespace,
    warnings: state.snapshot.warnings.map((w) => w.message),
    kubeconfigSources: [...state.snapshot.existingSources],
    kubeconfigWarnings: [...state.snapshot.warnings],
    rootNodes,
    capabilities: {
      statusBar: state.orca.host.has('statusBar.update'),
      notifications: state.orca.host.has('notifications.show'),
    },
  };

  return okResponse(payload, state.snapshot.identityEpoch);
}

async function handleOperation(
  state: WorkerRuntimeState,
  input: OperationRequestInput | undefined,
  ctx?: PanelHandleContext
): Promise<ApiResponse<unknown>> {
  const epoch = state.snapshot.identityEpoch;

  if (!input || typeof input.op !== 'string' || input.op.trim().length === 0) {
    return errorResponse(
      'INVALID_PARAMS',
      'Operation name ("op") must be a non-empty string.',
      undefined,
      epoch
    );
  }

  // Operations that refresh/list contexts or clear cache are allowed even if client epoch is stale.
  const bypassEpochCheck =
    input.op === 'clusters.listContexts' ||
    input.op === 'clusters.refresh' ||
    input.op === 'clusters.clearCache' ||
    input.op === 'clusters.selectContext' ||
    input.op === 'kubeconfig.setPaths' ||
    input.op === 'logs.stop' ||
    input.op === 'watch.delete' ||
    input.op === 'watch.list' ||
    input.op === 'terminal.list' ||
    input.op === 'terminal.close' ||
    input.op === 'portforward.list' ||
    input.op === 'portforward.stop' ||
    input.op === 'dashboard.status' ||
    input.op === 'dashboard.stop' ||
    isWriteOperation(input.op);

  if (!bypassEpochCheck && input.identityEpoch && input.identityEpoch !== epoch) {
    return errorResponse(
      'EXPIRED',
      'Client identityEpoch is stale. Refresh explorer state before retrying.',
      { expectedEpoch: epoch },
      epoch
    );
  }

  const params = input.params ?? {};

  try {
    const phase3Result = await handlePhase3Operation(
      {
        writeGate: state.writeGate,
        staging: state.staging,
        resourceMutations: state.resourceMutations,
        kubeconfigMutations: state.kubeconfigMutations,
        getSnapshot: () => state.snapshot,
      },
      input,
      ctx?.signal
    );
    if (phase3Result !== null) {
      return phase3Result;
    }

    const phase4Result = await handlePhase4Operation(
      {
        terminalManager: state.terminalManager,
        execService: state.execService,
        portForwardManager: state.portForwardManager,
        dashboardService: state.dashboardService,
        getSnapshot: () => state.snapshot,
      },
      input,
      ctx?.signal
    );
    if (phase4Result !== null) {
      return phase4Result;
    }

    const phase5Result = await handlePhase5Operation(
      {
        repoService: state.helmRepoService,
        chartService: state.helmChartService,
        releaseService: state.helmReleaseService,
        minikubeService: state.minikubeService,
        getSnapshot: () => state.snapshot,
      },
      input,
      ctx?.signal
    );
    if (phase5Result !== null) {
      return phase5Result;
    }

    switch (input.op) {
      case 'health.ping': {
        return okResponse({ pong: true, timestamp: Date.now() }, epoch);
      }

      case 'clusters.listContexts': {
        if (params.forceReload === true) {
          await reloadSnapshot(state);
          broadcastStatus(state);
          await syncStatusBar(state);
        }
        const data: ListContextsResponse = {
          contexts: state.loader.summarizeContexts(state.snapshot),
          activeContext: state.snapshot.activeContext,
          activeNamespace: state.snapshot.activeNamespace,
          sources: [...state.snapshot.existingSources],
          warnings: [...state.snapshot.warnings],
        };
        return okResponse(data, state.snapshot.identityEpoch);
      }

      case 'clusters.selectContext': {
        const nextContext =
          typeof params.context === 'string' && params.context.trim().length > 0
            ? params.context.trim()
            : undefined;
        if (!nextContext) {
          return errorResponse('INVALID_PARAMS', 'Target context name is required.', undefined, epoch);
        }
        if (!state.snapshot.contexts.has(nextContext)) {
          return errorResponse(
            'NOT_FOUND',
            `Kubernetes context "${nextContext}" was not found.`,
            undefined,
            epoch
          );
        }
        state.activeContextOverride = nextContext;
        state.activeNamespaceOverride = undefined;
        await reloadSnapshot(state);
        broadcastStatus(state);
        await syncStatusBar(state);

        return okResponse(
          {
            contexts: state.loader.summarizeContexts(state.snapshot),
            activeContext: state.snapshot.activeContext,
            activeNamespace: state.snapshot.activeNamespace,
            sources: [...state.snapshot.existingSources],
            warnings: [...state.snapshot.warnings],
            rootNodes: state.treeService.buildRootContextNodes(state.snapshot),
          },
          state.snapshot.identityEpoch
        );
      }

      case 'clusters.getChildren': {
        const nodeId = typeof params.nodeId === 'string' ? params.nodeId : '';
        const nodeKind = typeof params.nodeKind === 'string' ? (params.nodeKind as ExplorerNodeKind) : undefined;
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';

        if (!nodeId || !nodeKind || !context) {
          return errorResponse(
            'INVALID_PARAMS',
            'clusters.getChildren requires nodeId, nodeKind, and context.',
            undefined,
            epoch
          );
        }

        const branchReq: TreeBranchRequest = {
          nodeId,
          nodeKind,
          context,
          namespace:
            typeof params.namespace === 'string'
              ? params.namespace
              : input.namespace,
          resource:
            params.resource && typeof params.resource === 'object'
              ? (params.resource as ResourceRef)
              : undefined,
          cursor:
            params.cursor && typeof params.cursor === 'object'
              ? (params.cursor as CrdCursor)
              : undefined,
          forceRefresh: params.forceRefresh === true,
        };

        const result = await state.treeService.getChildren(state.snapshot, branchReq, ctx?.signal);
        return okResponse(result, state.snapshot.identityEpoch);
      }

      case 'clusters.getNodeInfo': {
        const nodeId = typeof params.nodeId === 'string' ? params.nodeId : '';
        const nodeKind = typeof params.nodeKind === 'string' ? (params.nodeKind as ExplorerNodeKind) : undefined;
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';

        if (!nodeId || !nodeKind || !context) {
          return errorResponse(
            'INVALID_PARAMS',
            'clusters.getNodeInfo requires nodeId, nodeKind, and context.',
            undefined,
            epoch
          );
        }

        const infoReq: NodeInfoRequest = {
          nodeId,
          nodeKind,
          context,
          namespace:
            typeof params.namespace === 'string'
              ? params.namespace
              : input.namespace,
          resource:
            params.resource && typeof params.resource === 'object'
              ? (params.resource as ResourceRef)
              : undefined,
        };

        const info = state.treeService.getNodeInfo(state.snapshot, infoReq);
        return okResponse(info, state.snapshot.identityEpoch);
      }

      case 'clusters.refresh': {
        const scopeKey = typeof params.scopeKey === 'string' ? params.scopeKey : undefined;
        let invalidated: number;
        if (scopeKey) {
          invalidated = state.coordinator.invalidateScope(scopeKey);
        } else {
          invalidated = state.coordinator.clearAll();
          state.authResolver.clearCache();
          await reloadSnapshot(state);
          broadcastStatus(state);
          await syncStatusBar(state);
        }
        return okResponse(
          { invalidated, identityEpoch: state.snapshot.identityEpoch },
          state.snapshot.identityEpoch
        );
      }

      case 'clusters.clearCache': {
        const invalidated = state.coordinator.clearAll();
        state.authResolver.clearCache();
        state.inspectService.clearCache();
        return okResponse({ invalidated }, state.snapshot.identityEpoch);
      }

      case 'inspect.load': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        const resource =
          params.resource && typeof params.resource === 'object'
            ? (params.resource as ResourceRef)
            : undefined;
        if (!context || !resource) {
          return errorResponse('INVALID_PARAMS', 'inspect.load requires context and resource.', undefined, epoch);
        }
        const doc = await state.inspectService.loadResource(
          state.snapshot,
          {
            context,
            resource,
            expectedUid: typeof params.expectedUid === 'string' ? params.expectedUid : undefined,
            format:
              params.format === 'json' || params.format === 'yaml'
                ? (params.format as ResourceDocumentFormat)
                : 'yaml',
          },
          ctx?.signal
        );
        return okResponse(doc, state.snapshot.identityEpoch);
      }

      case 'inspect.get': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        if (!context) {
          return errorResponse('INVALID_PARAMS', 'inspect.get requires context.', undefined, epoch);
        }
        const summary = await state.inspectService.getResourceSummary(
          state.snapshot,
          {
            context,
            resource:
              params.resource && typeof params.resource === 'object'
                ? (params.resource as ResourceRef)
                : undefined,
            nodeKind: typeof params.nodeKind === 'string' ? (params.nodeKind as ExplorerNodeKind) : undefined,
            namespace: typeof params.namespace === 'string' ? params.namespace : input.namespace,
          },
          ctx?.signal
        );
        return okResponse(summary, state.snapshot.identityEpoch);
      }

      case 'inspect.describe': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        const resource =
          params.resource && typeof params.resource === 'object'
            ? (params.resource as ResourceRef)
            : undefined;
        if (!context || !resource) {
          return errorResponse('INVALID_PARAMS', 'inspect.describe requires context and resource.', undefined, epoch);
        }
        const described = await state.inspectService.describeResource(
          state.snapshot,
          {
            context,
            resource,
            useKubectl: params.useKubectl === true,
            kubectlPath: state.settings.kubectlPath || undefined,
          },
          ctx?.signal
        );
        return okResponse(described, state.snapshot.identityEpoch);
      }

      case 'inspect.clusterInfo': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        if (!context) {
          return errorResponse('INVALID_PARAMS', 'inspect.clusterInfo requires context.', undefined, epoch);
        }
        const info = await state.inspectService.getClusterInfo(state.snapshot, context, ctx?.signal);
        return okResponse(info, state.snapshot.identityEpoch);
      }

      case 'inspect.explain': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        const fieldPath = typeof params.fieldPath === 'string' ? params.fieldPath : '';
        if (!context || !fieldPath.trim()) {
          return errorResponse('INVALID_PARAMS', 'inspect.explain requires context and fieldPath.', undefined, epoch);
        }
        const explained = await state.inspectService.explainResource(
          state.snapshot,
          {
            context,
            fieldPath,
            useKubectl: params.useKubectl === true,
            kubectlPath: state.settings.kubectlPath || undefined,
          },
          ctx?.signal
        );
        return okResponse(explained, state.snapshot.identityEpoch);
      }

      case 'inspect.loadConfigKey': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        const kind = params.kind === 'Secret' ? 'Secret' : params.kind === 'ConfigMap' ? 'ConfigMap' : undefined;
        const name = typeof params.name === 'string' ? params.name : '';
        const namespace =
          (typeof params.namespace === 'string' && params.namespace) ||
          input.namespace ||
          state.snapshot.activeNamespace ||
          'default';
        const key = typeof params.key === 'string' ? params.key : '';
        if (!context || !kind || !name || !key) {
          return errorResponse(
            'INVALID_PARAMS',
            'inspect.loadConfigKey requires context, kind (ConfigMap|Secret), name, and key.',
            undefined,
            epoch
          );
        }
        const data = await state.inspectService.loadConfigKeyData(
          state.snapshot,
          {
            context,
            kind,
            name,
            namespace,
            key,
            expectedUid: typeof params.expectedUid === 'string' ? params.expectedUid : undefined,
          },
          ctx?.signal
        );
        return okResponse(data, state.snapshot.identityEpoch);
      }

      case 'logs.targets': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        const resource =
          params.resource && typeof params.resource === 'object'
            ? (params.resource as ResourceRef)
            : undefined;
        if (!context || !resource) {
          return errorResponse('INVALID_PARAMS', 'logs.targets requires context and resource.', undefined, epoch);
        }
        const targets = await state.logManager.listLogTargets(
          state.snapshot,
          { context, resource },
          ctx?.signal
        );
        return okResponse(targets, state.snapshot.identityEpoch);
      }

      case 'logs.start': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        const namespace =
          (typeof params.namespace === 'string' && params.namespace) ||
          input.namespace ||
          state.snapshot.activeNamespace ||
          'default';
        const podName = typeof params.podName === 'string' ? params.podName : '';
        const container = typeof params.container === 'string' ? params.container : '';
        if (!context || !podName || !container) {
          return errorResponse('INVALID_PARAMS', 'logs.start requires context, podName, and container.', undefined, epoch);
        }
        const started = await state.logManager.startLogs(
          state.snapshot,
          {
            context,
            namespace,
            podName,
            podUid: typeof params.podUid === 'string' ? params.podUid : undefined,
            container,
            tailLines: typeof params.tailLines === 'number' ? params.tailLines : undefined,
            sinceSeconds: typeof params.sinceSeconds === 'number' ? params.sinceSeconds : undefined,
            timestamps: params.timestamps === true,
            previous: params.previous === true,
            follow: params.follow === true,
          },
          ctx?.signal
        );
        return okResponse(started, state.snapshot.identityEpoch);
      }

      case 'logs.catchup': {
        const sessionId = typeof params.sessionId === 'string' ? params.sessionId : '';
        const afterSeq = typeof params.afterSeq === 'number' ? params.afterSeq : 0;
        if (!sessionId) {
          return errorResponse('INVALID_PARAMS', 'logs.catchup requires sessionId.', undefined, epoch);
        }
        const data = state.logManager.catchupLogs(sessionId, afterSeq);
        return okResponse(data, state.snapshot.identityEpoch);
      }

      case 'logs.stop': {
        const sessionId = typeof params.sessionId === 'string' ? params.sessionId : '';
        if (!sessionId) {
          return errorResponse('INVALID_PARAMS', 'logs.stop requires sessionId.', undefined, epoch);
        }
        const stopped = state.logManager.stopLogs(sessionId);
        return okResponse({ stopped }, state.snapshot.identityEpoch);
      }

      case 'events.list': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        if (!context) {
          return errorResponse('INVALID_PARAMS', 'events.list requires context.', undefined, epoch);
        }
        const data = await state.watchManager.listEvents(
          state.snapshot,
          {
            context,
            namespace: typeof params.namespace === 'string' ? params.namespace : input.namespace,
            involvedObjectName:
              typeof params.involvedObjectName === 'string' ? params.involvedObjectName : undefined,
            involvedObjectUid:
              typeof params.involvedObjectUid === 'string' ? params.involvedObjectUid : undefined,
          },
          ctx?.signal
        );
        return okResponse(data, state.snapshot.identityEpoch);
      }

      case 'events.follow': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        if (!context) {
          return errorResponse('INVALID_PARAMS', 'events.follow requires context.', undefined, epoch);
        }
        const data = await state.watchManager.followEvents(
          state.snapshot,
          {
            context,
            namespace: typeof params.namespace === 'string' ? params.namespace : input.namespace,
            resourceVersion:
              typeof params.resourceVersion === 'string' ? params.resourceVersion : undefined,
          },
          ctx?.signal
        );
        return okResponse(data, state.snapshot.identityEpoch);
      }

      case 'watch.add': {
        const context =
          (typeof params.context === 'string' && params.context) ||
          input.context ||
          state.snapshot.activeContext ||
          '';
        const targetKind: WatchTargetKind =
          params.targetKind === 'object' || params.targetKind === 'events'
            ? params.targetKind
            : 'branch';
        const label = typeof params.label === 'string' && params.label.trim() ? params.label.trim() : 'Watch';
        if (!context) {
          return errorResponse('INVALID_PARAMS', 'watch.add requires context.', undefined, epoch);
        }
        const item = await state.watchManager.addWatch(
          state.snapshot,
          {
            context,
            targetKind,
            label,
            namespace: typeof params.namespace === 'string' ? params.namespace : input.namespace,
            nodeKind: typeof params.nodeKind === 'string' ? (params.nodeKind as ExplorerNodeKind) : undefined,
            resource:
              params.resource && typeof params.resource === 'object'
                ? (params.resource as ResourceRef)
                : undefined,
            resourceVersion:
              typeof params.resourceVersion === 'string' ? params.resourceVersion : undefined,
          },
          ctx?.signal
        );
        return okResponse(item, state.snapshot.identityEpoch);
      }

      case 'watch.delete': {
        const watchId = typeof params.watchId === 'string' ? params.watchId : '';
        if (!watchId) {
          return errorResponse('INVALID_PARAMS', 'watch.delete requires watchId.', undefined, epoch);
        }
        const deleted = state.watchManager.deleteWatch(watchId);
        return okResponse({ deleted }, state.snapshot.identityEpoch);
      }

      case 'watch.list': {
        const context = typeof params.context === 'string' ? params.context : undefined;
        const watches = state.watchManager.listWatches(context);
        return okResponse({ watches }, state.snapshot.identityEpoch);
      }

      default: {
        return errorResponse(
          'NOT_IMPLEMENTED',
          `Operation "${input.op}" is not implemented.`,
          { op: input.op },
          epoch
        );
      }
    }
  } catch (err) {
    state.logger.error(`Operation ${input.op} failed`, { error: err });
    return mapErrorToResponse(err, state.snapshot.identityEpoch);
  }
}

async function handleSettingsUpdate(
  state: WorkerRuntimeState,
  patch: Partial<PluginSettings> | undefined
): Promise<ApiResponse<PluginSettings>> {
  const epoch = state.snapshot.identityEpoch;
  if (!patch || typeof patch !== 'object') {
    return errorResponse('INVALID_PARAMS', 'Settings update payload must be an object.', undefined, epoch);
  }

  const allowedKeys = new Set<string>(PLUGIN_SETTING_KEYS);
  const nextRaw: Record<string, unknown> = { ...state.settings };
  const updatedKeys: Array<keyof PluginSettings> = [];

  for (const [key, value] of Object.entries(patch)) {
    if (!allowedKeys.has(key)) {
      return errorResponse('INVALID_PARAMS', `Unknown setting key "${key}".`, { key }, epoch);
    }
    nextRaw[key] = value;
    updatedKeys.push(key as keyof PluginSettings);
  }

  const normalized = normalizePluginSettings(nextRaw);
  const kubeconfigChanged =
    normalized.kubeconfigPath !== state.settings.kubeconfigPath ||
    normalized.suppressKubeconfigWarnings !== state.settings.suppressKubeconfigWarnings;

  for (const key of updatedKeys) {
    await state.orca.settings.set(key, normalized[key]);
  }

  const prevReadOnly = state.settings.readOnlyMode;
  state.settings = normalized;
  if (!state.settings.enableWatchStream) {
    state.watchManager.stopAll(true);
  }
  if (!prevReadOnly && state.settings.readOnlyMode) {
    state.terminalManager.stopAll();
  }
  if (kubeconfigChanged) {
    state.activeContextOverride = undefined;
    state.activeNamespaceOverride = undefined;
    await reloadSnapshot(state);
  }

  postPanelEvent(state.orca, 'k8s:settings', { settings: { ...state.settings } });
  broadcastStatus(state);
  await syncStatusBar(state);

  return okResponse({ ...state.settings }, state.snapshot.identityEpoch);
}

function handleDiagnostics(state: WorkerRuntimeState): ApiResponse<DiagnosticsSummary> {
  const summary: DiagnosticsSummary = {
    pluginVersion: PLUGIN_VERSION,
    uptimeMs: Math.max(0, Date.now() - state.startedAt),
    identityEpoch: state.snapshot.identityEpoch,
    readOnlyMode: state.settings.readOnlyMode,
    activeWatches: state.watchManager.activeCount(),
    activeLogStreams: state.logManager.activeCount(),
    activeTerminals: state.terminalManager.activeCount(),
    activePortForwards: state.portForwardManager.activeCount(),
    cacheEntries: state.coordinator.size(),
    registeredCleanups: state.cleanups.size,
  };
  return okResponse(summary, state.snapshot.identityEpoch);
}

function registerCommands(state: WorkerRuntimeState): void {
  const { orca } = state;

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.refresh, async () => {
      state.coordinator.clearAll();
      state.authResolver.clearCache();
      await reloadSnapshot(state);
      postPanelEvent(orca, 'k8s:command', {
        commandId: COMMAND_IDS.refresh,
        timestamp: Date.now(),
      });
      broadcastStatus(state);
      await syncStatusBar(state);
      return toStrictJson({ ok: true, identityEpoch: state.snapshot.identityEpoch });
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.switchContext, async (args) => {
      const requested =
        args && typeof args === 'object' && 'context' in args && typeof (args as { context?: unknown }).context === 'string'
          ? (args as { context: string }).context.trim()
          : undefined;
      if (requested && state.snapshot.contexts.has(requested)) {
        state.activeContextOverride = requested;
        state.activeNamespaceOverride = undefined;
        await reloadSnapshot(state);
        broadcastStatus(state);
        await syncStatusBar(state);
      }
      postPanelEvent(orca, 'k8s:command', {
        commandId: COMMAND_IDS.switchContext,
        timestamp: Date.now(),
      });
      return toStrictJson({ ok: true, activeContext: state.snapshot.activeContext });
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.toggleReadOnly, async () => {
      const nextReadOnly = !state.settings.readOnlyMode;
      const result = await handleSettingsUpdate(state, { readOnlyMode: nextReadOnly });
      postPanelEvent(orca, 'k8s:command', {
        commandId: COMMAND_IDS.toggleReadOnly,
        timestamp: Date.now(),
      });
      return toStrictJson(result);
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.clearCache, () => {
      const invalidated = state.coordinator.clearAll();
      state.authResolver.clearCache();
      postPanelEvent(orca, 'k8s:command', {
        commandId: COMMAND_IDS.clearCache,
        timestamp: Date.now(),
      });
      return toStrictJson({ ok: true, invalidated, identityEpoch: state.snapshot.identityEpoch });
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.showPortForwards, () => {
      postPanelEvent(orca, 'k8s:command', {
        commandId: COMMAND_IDS.showPortForwards,
        timestamp: Date.now(),
      });
      return toStrictJson({ ok: true });
    })
  );
}

export default async function activate(orca: OrcaWorkerApi): Promise<void> {
  if (runtime) {
    await deactivate();
  }

  const logger = createWorkerLogger((line) => orca.log(line));
  const settings = await loadSettings(orca);
  const loader = new KubeconfigLoader();
  const authResolver = new AuthResolver({ loader });
  const transport = new K8sTransport({ authResolver });
  const coordinator = new QueryCoordinator();
  const treeService = new ClustersTreeService({ transport, coordinator });
  const cliAdapter = new KubectlCliAdapter();
  const inspectService = new InspectService({ transport, cliAdapter });
  const logManager = new LogSessionManager({
    transport,
    emitStream: (payload) => postPanelEvent(orca, 'k8s:stream', payload),
  });

  // Lazy discovery only: zero authentication or ExecCredential execution during activation!
  const snapshot = await loader.discover({
    settingsKubeconfigPath: settings.kubeconfigPath,
    suppressWarnings: settings.suppressKubeconfigWarnings,
  });

  let stateRef: WorkerRuntimeState | null = null;
  const staging = new PayloadStagingStore();
  const writeGate = new WriteGate({
    isReadOnly: () => stateRef?.settings.readOnlyMode ?? settings.readOnlyMode,
    getCurrentEpoch: () => stateRef?.snapshot.identityEpoch ?? snapshot.identityEpoch,
    coordinator,
    logger,
  });
  const resourceMutations = new ResourceMutationService({
    transport,
    writeGate,
    staging,
  });
  const kubeconfigMutations = new KubeconfigMutationService({
    writeGate,
    staging,
    persistKubeconfigPaths: async (joinedPath) => {
      if (!stateRef) return snapshot.identityEpoch;
      const res = await handleSettingsUpdate(stateRef, { kubeconfigPath: joinedPath });
      return res.identityEpoch ?? stateRef.snapshot.identityEpoch;
    },
    onKubeconfigMutated: async (opts) => {
      if (!stateRef) return snapshot;
      if (opts?.clearOverrides) {
        stateRef.activeContextOverride = undefined;
        stateRef.activeNamespaceOverride = undefined;
      }
      const next = await reloadSnapshot(stateRef);
      broadcastStatus(stateRef);
      await syncStatusBar(stateRef);
      return next;
    },
  });

  const watchManager = new WatchStreamManager({
    transport,
    emitStream: (payload) => postPanelEvent(orca, 'k8s:stream', payload),
    isWatchEnabled: () => stateRef?.settings.enableWatchStream ?? true,
    isNotifyOnWorkloadFailure: () => stateRef?.settings.notifyOnWorkloadFailure ?? false,
    notifyWorkloadFailure: (alert) => {
      if (!orca.host.has('notifications.show')) return;
      void orca.host
        .call('notifications.show', {
          title: alert.title,
          body: alert.body,
        })
        .catch((error) => {
          logger.warn('notifications.show failed', { error });
        });
    },
  });

  const notifySessionsChanged = (): void => {
    if (!stateRef) return;
    broadcastStatus(stateRef);
    void syncStatusBar(stateRef);
  };

  const wsClient = new K8sWsClient({ transport });
  const terminalManager = new TerminalSessionManager({
    transport,
    wsClient,
    emitStream: (payload) => postPanelEvent(orca, 'k8s:stream', payload),
    isReadOnly: () => stateRef?.settings.readOnlyMode ?? settings.readOnlyMode,
    onSessionsChanged: notifySessionsChanged,
  });
  const execService = new ExecService({
    transport,
    wsClient,
    isReadOnly: () => stateRef?.settings.readOnlyMode ?? settings.readOnlyMode,
  });
  const portForwardManager = new PortForwardManager({
    transport,
    wsClient,
    emitStream: (payload) => postPanelEvent(orca, 'k8s:stream', payload),
    onSessionsChanged: notifySessionsChanged,
  });
  const dashboardService = new DashboardService({ transport });
  const getHelmPath = (): string | undefined =>
    (stateRef?.settings.helmPath ?? settings.helmPath) || undefined;
  const helmCliAdapter = new HelmCliAdapter({ authResolver });
  const helmRepoService = new HelmRepoService({
    cliAdapter: helmCliAdapter,
    getHelmPath,
  });
  const helmChartService = new HelmChartService({
    cliAdapter: helmCliAdapter,
    repoService: helmRepoService,
    writeGate,
    getHelmPath,
  });
  const helmReleaseService = new HelmReleaseService({
    transport,
    cliAdapter: helmCliAdapter,
    repoService: helmRepoService,
    writeGate,
    getHelmPath,
  });
  const minikubeService = new MinikubeService({
    cliAdapter: helmCliAdapter,
    writeGate,
  });

  const state: WorkerRuntimeState = {
    orca,
    logger,
    loader,
    authResolver,
    transport,
    coordinator,
    treeService,
    cliAdapter,
    inspectService,
    logManager,
    watchManager,
    writeGate,
    staging,
    resourceMutations,
    kubeconfigMutations,
    wsClient,
    terminalManager,
    execService,
    portForwardManager,
    dashboardService,
    helmCliAdapter,
    helmRepoService,
    helmChartService,
    helmReleaseService,
    minikubeService,
    snapshot,
    startedAt: Date.now(),
    settings,
    activeWatches: 0,
    activeLogStreams: 0,
    activeTerminals: 0,
    activePortForwards: 0,
    disposables: [],
    cleanups: new Set(),
  };
  stateRef = state;
  runtime = state;

  state.cleanups.add(async () => {
    state.logManager.stopAll();
    state.watchManager.stopAll();
    state.terminalManager.stopAll();
    await state.portForwardManager.stopAll();
    await state.dashboardService.stopAll();
    state.wsClient.close();
    state.cliAdapter.close();
    state.helmCliAdapter.close();
    state.inspectService.clearCache();
    state.staging.clear();
    state.writeGate.clearState();
    state.transport.close();
    state.coordinator.clearAll();
    state.authResolver.clearCache();
  });

  state.disposables.push(
    orca.panels.handle('k8s:bootstrap', async (input) => toStrictJson(await handleBootstrap(state, input)))
  );

  state.disposables.push(
    orca.panels.handle('k8s:op', async (input, ctx) => toStrictJson(await handleOperation(state, input, ctx)))
  );

  state.disposables.push(
    orca.panels.handle('k8s:settings.set', async (input) =>
      toStrictJson(await handleSettingsUpdate(state, input))
    )
  );

  state.disposables.push(
    orca.panels.handle('k8s:diagnostics', async () => toStrictJson(handleDiagnostics(state)))
  );

  state.disposables.push(
    orca.settings.onDidChange((event) => {
      if (!PLUGIN_SETTING_KEYS.includes(event.key as keyof PluginSettings)) {
        return;
      }
      const nextRaw: Record<string, unknown> = {
        ...state.settings,
        [event.key]: event.newValue,
      };
      const prevKubeconfig = state.settings.kubeconfigPath;
      const prevSuppress = state.settings.suppressKubeconfigWarnings;
      const prevReadOnly = state.settings.readOnlyMode;
      state.settings = normalizePluginSettings(nextRaw);
      if (!state.settings.enableWatchStream) {
        state.watchManager.stopAll(true);
      }
      if (!prevReadOnly && state.settings.readOnlyMode) {
        state.terminalManager.stopAll();
      }

      const finish = async (): Promise<void> => {
        if (
          state.settings.kubeconfigPath !== prevKubeconfig ||
          state.settings.suppressKubeconfigWarnings !== prevSuppress
        ) {
          state.activeContextOverride = undefined;
          state.activeNamespaceOverride = undefined;
          await reloadSnapshot(state);
        }
        postPanelEvent(orca, 'k8s:settings', { settings: { ...state.settings } });
        broadcastStatus(state);
        await syncStatusBar(state);
      };
      void finish();
    })
  );

  registerCommands(state);
  await syncStatusBar(state);
  logger.info(`Worker activated (API ${orca.api.major}.${orca.api.minor})`, {
    contexts: snapshot.contexts.size,
    activeContext: snapshot.activeContext ?? 'none',
  });
}

export async function deactivate(): Promise<void> {
  const state = runtime;
  if (!state) {
    return;
  }
  runtime = null;

  const cleanups = [...state.cleanups];
  state.cleanups.clear();
  for (const cleanup of cleanups) {
    try {
      await cleanup();
    } catch (error) {
      state.logger.error('cleanup failed during deactivate', { error });
    }
  }

  for (const disposable of state.disposables.splice(0)) {
    try {
      disposable.dispose();
    } catch (error) {
      state.logger.error('dispose failed during deactivate', { error });
    }
  }

  state.activeWatches = 0;
  state.activeLogStreams = 0;
  state.activeTerminals = 0;
  state.activePortForwards = 0;
  state.logger.info('Worker deactivated cleanly.');
}
