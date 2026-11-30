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
  CrdCursor,
  ExplorerNodeKind,
  ListContextsResponse,
  NodeInfoRequest,
  ResourceRef,
  TreeBranchRequest,
} from '../shared/tree-types.ts';
import { QueryCoordinator } from './k8s/coordinator.ts';
import { K8sTransport, K8sTransportError } from './k8s/transport.ts';
import { ClustersTreeService } from './k8s/tree-service.ts';
import { AuthResolver, KubeAuthError } from './kubeconfig/auth.ts';
import { KubeconfigLoader, type KubeconfigSnapshot } from './kubeconfig/loader.ts';
import { createWorkerLogger, type WorkerLogger } from './security/logs.ts';
import { redactErrorMessage } from './security/redact.ts';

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
  }
  return next;
}

function buildStatusPayload(state: WorkerRuntimeState): StatusEventPayload {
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
  if (state.settings.readOnlyMode) {
    labelParts.push('RO');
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
      icon: 'server',
      tone,
      tooltip,
      visible: true,
    });
  } catch (error) {
    state.logger.warn('statusBar update failed', { error });
  }
}

function broadcastStatus(state: WorkerRuntimeState): void {
  state.orca.panels.post('k8s:status', buildStatusPayload(state));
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
    input.op === 'clusters.selectContext';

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
        return okResponse({ invalidated }, state.snapshot.identityEpoch);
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

  state.settings = normalized;
  if (kubeconfigChanged) {
    state.activeContextOverride = undefined;
    state.activeNamespaceOverride = undefined;
    await reloadSnapshot(state);
  }

  state.orca.panels.post('k8s:settings', { settings: { ...state.settings } });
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
    activeWatches: state.activeWatches,
    activeLogStreams: state.activeLogStreams,
    activeTerminals: state.activeTerminals,
    activePortForwards: state.activePortForwards,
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
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.refresh,
        timestamp: Date.now(),
      });
      broadcastStatus(state);
      await syncStatusBar(state);
      return { ok: true, identityEpoch: state.snapshot.identityEpoch };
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
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.switchContext,
        timestamp: Date.now(),
      });
      return { ok: true, activeContext: state.snapshot.activeContext };
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.toggleReadOnly, async () => {
      const nextReadOnly = !state.settings.readOnlyMode;
      const result = await handleSettingsUpdate(state, { readOnlyMode: nextReadOnly });
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.toggleReadOnly,
        timestamp: Date.now(),
      });
      return result;
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.clearCache, () => {
      const invalidated = state.coordinator.clearAll();
      state.authResolver.clearCache();
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.clearCache,
        timestamp: Date.now(),
      });
      return { ok: true, invalidated, identityEpoch: state.snapshot.identityEpoch };
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.showPortForwards, () => {
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.showPortForwards,
        timestamp: Date.now(),
      });
      return { ok: true };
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

  // Lazy discovery only: zero authentication or ExecCredential execution during activation!
  const snapshot = await loader.discover({
    settingsKubeconfigPath: settings.kubeconfigPath,
    suppressWarnings: settings.suppressKubeconfigWarnings,
  });

  const state: WorkerRuntimeState = {
    orca,
    logger,
    loader,
    authResolver,
    transport,
    coordinator,
    treeService,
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
  runtime = state;

  state.cleanups.add(() => {
    state.transport.close();
    state.coordinator.clearAll();
    state.authResolver.clearCache();
  });

  state.disposables.push(
    orca.panels.handle('k8s:bootstrap', async (input) => handleBootstrap(state, input))
  );

  state.disposables.push(
    orca.panels.handle('k8s:op', async (input, ctx) => handleOperation(state, input, ctx))
  );

  state.disposables.push(
    orca.panels.handle('k8s:settings.set', async (input) => handleSettingsUpdate(state, input))
  );

  state.disposables.push(
    orca.panels.handle('k8s:diagnostics', async () => handleDiagnostics(state))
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
      state.settings = normalizePluginSettings(nextRaw);

      const finish = async (): Promise<void> => {
        if (
          state.settings.kubeconfigPath !== prevKubeconfig ||
          state.settings.suppressKubeconfigWarnings !== prevSuppress
        ) {
          state.activeContextOverride = undefined;
          state.activeNamespaceOverride = undefined;
          await reloadSnapshot(state);
        }
        orca.panels.post('k8s:settings', { settings: { ...state.settings } });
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
