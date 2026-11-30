import { randomBytes } from 'node:crypto';
import type { Disposable, StatusBarTone } from 'orca/host';
import type { OrcaWorkerApi } from 'orca/worker';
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

const PLUGIN_VERSION = '1.0.0';

type CleanupFn = () => void | Promise<void>;

interface WorkerRuntimeState {
  orca: OrcaWorkerApi;
  startedAt: number;
  identityEpoch: string;
  settings: PluginSettings;
  activeContext?: string;
  activeNamespace?: string;
  connected: boolean;
  activeWatches: number;
  activeLogStreams: number;
  activeTerminals: number;
  activePortForwards: number;
  cacheEntries: number;
  disposables: Disposable[];
  cleanups: Set<CleanupFn>;
}

let runtime: WorkerRuntimeState | null = null;

function createIdentityEpoch(): string {
  return `k8s-${randomBytes(8).toString('hex')}`;
}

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

function buildStatusPayload(state: WorkerRuntimeState): StatusEventPayload {
  return {
    connected: state.connected,
    activeContext: state.activeContext,
    activeNamespace: state.activeNamespace,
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
      state.orca.log(`[kubernetes] statusBar hide failed: ${String(error)}`);
    }
    return;
  }

  const labelParts: string[] = [];
  if (state.activeContext) {
    labelParts.push(state.activeContext);
    if (state.activeNamespace) {
      labelParts.push(`(${state.activeNamespace})`);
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
  } else if (state.connected) {
    tone = 'success';
  }

  const tooltipLines = [
    `Context: ${state.activeContext ?? 'None'}`,
    `Namespace: ${state.activeNamespace ?? 'default'}`,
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
    state.orca.log(`[kubernetes] statusBar update failed: ${String(error)}`);
  }
}

function broadcastStatus(state: WorkerRuntimeState): void {
  state.orca.panels.post('k8s:status', buildStatusPayload(state));
}

function handleBootstrap(
  state: WorkerRuntimeState,
  input: BootstrapRequestInput | undefined
): ApiResponse<BootstrapPayload> {
  if (input?.forceReload) {
    state.identityEpoch = createIdentityEpoch();
  }

  const payload: BootstrapPayload = {
    pluginVersion: PLUGIN_VERSION,
    apiVersion: {
      major: state.orca.api.major,
      minor: state.orca.api.minor,
    },
    identityEpoch: state.identityEpoch,
    settings: { ...state.settings },
    contexts: [],
    activeContext: state.activeContext,
    activeNamespace: state.activeNamespace,
    warnings: [],
    capabilities: {
      statusBar: state.orca.host.has('statusBar.update'),
      notifications: state.orca.host.has('notifications.show'),
    },
  };

  return okResponse(payload, state.identityEpoch);
}

function handleOperation(
  state: WorkerRuntimeState,
  input: OperationRequestInput | undefined
): ApiResponse<unknown> {
  if (!input || typeof input.op !== 'string' || input.op.trim().length === 0) {
    return errorResponse('INVALID_PARAMS', 'Operation name ("op") must be a non-empty string.', undefined, state.identityEpoch);
  }

  if (input.identityEpoch && input.identityEpoch !== state.identityEpoch) {
    return errorResponse(
      'EXPIRED',
      'Client identityEpoch is stale. Refresh explorer state before retrying.',
      { expectedEpoch: state.identityEpoch },
      state.identityEpoch
    );
  }

  if (input.op === 'health.ping') {
    return okResponse({ pong: true, timestamp: Date.now() }, state.identityEpoch);
  }

  return errorResponse(
    'NOT_IMPLEMENTED',
    `Operation "${input.op}" is not implemented in Phase 0.`,
    { op: input.op },
    state.identityEpoch
  );
}

async function handleSettingsUpdate(
  state: WorkerRuntimeState,
  patch: Partial<PluginSettings> | undefined
): Promise<ApiResponse<PluginSettings>> {
  if (!patch || typeof patch !== 'object') {
    return errorResponse('INVALID_PARAMS', 'Settings update payload must be an object.', undefined, state.identityEpoch);
  }

  const allowedKeys = new Set<string>(PLUGIN_SETTING_KEYS);
  const nextRaw: Record<string, unknown> = { ...state.settings };
  const updatedKeys: Array<keyof PluginSettings> = [];

  for (const [key, value] of Object.entries(patch)) {
    if (!allowedKeys.has(key)) {
      return errorResponse(
        'INVALID_PARAMS',
        `Unknown setting key "${key}".`,
        { key },
        state.identityEpoch
      );
    }
    nextRaw[key] = value;
    updatedKeys.push(key as keyof PluginSettings);
  }

  const normalized = normalizePluginSettings(nextRaw);
  const kubeconfigChanged = normalized.kubeconfigPath !== state.settings.kubeconfigPath;

  for (const key of updatedKeys) {
    await state.orca.settings.set(key, normalized[key]);
  }

  state.settings = normalized;
  if (kubeconfigChanged) {
    state.identityEpoch = createIdentityEpoch();
  }

  state.orca.panels.post('k8s:settings', { settings: { ...state.settings } });
  broadcastStatus(state);
  await syncStatusBar(state);

  return okResponse({ ...state.settings }, state.identityEpoch);
}

function handleDiagnostics(state: WorkerRuntimeState): ApiResponse<DiagnosticsSummary> {
  const summary: DiagnosticsSummary = {
    pluginVersion: PLUGIN_VERSION,
    uptimeMs: Math.max(0, Date.now() - state.startedAt),
    identityEpoch: state.identityEpoch,
    readOnlyMode: state.settings.readOnlyMode,
    activeWatches: state.activeWatches,
    activeLogStreams: state.activeLogStreams,
    activeTerminals: state.activeTerminals,
    activePortForwards: state.activePortForwards,
    cacheEntries: state.cacheEntries,
    registeredCleanups: state.cleanups.size,
  };
  return okResponse(summary, state.identityEpoch);
}

function registerCommands(state: WorkerRuntimeState): void {
  const { orca } = state;

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.refresh, async () => {
      state.identityEpoch = createIdentityEpoch();
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.refresh,
        timestamp: Date.now(),
      });
      broadcastStatus(state);
      await syncStatusBar(state);
      return { ok: true, identityEpoch: state.identityEpoch };
    })
  );

  state.disposables.push(
    orca.commands.register(COMMAND_IDS.switchContext, () => {
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.switchContext,
        timestamp: Date.now(),
      });
      return { ok: true };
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
      state.cacheEntries = 0;
      state.identityEpoch = createIdentityEpoch();
      orca.panels.post('k8s:command', {
        commandId: COMMAND_IDS.clearCache,
        timestamp: Date.now(),
      });
      return { ok: true, identityEpoch: state.identityEpoch };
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

  const settings = await loadSettings(orca);
  const state: WorkerRuntimeState = {
    orca,
    startedAt: Date.now(),
    identityEpoch: createIdentityEpoch(),
    settings,
    connected: false,
    activeWatches: 0,
    activeLogStreams: 0,
    activeTerminals: 0,
    activePortForwards: 0,
    cacheEntries: 0,
    disposables: [],
    cleanups: new Set(),
  };
  runtime = state;

  state.disposables.push(
    orca.panels.handle('k8s:bootstrap', async (input) => handleBootstrap(state, input))
  );

  state.disposables.push(
    orca.panels.handle('k8s:op', async (input) => handleOperation(state, input))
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
      state.settings = normalizePluginSettings(nextRaw);
      if (state.settings.kubeconfigPath !== prevKubeconfig) {
        state.identityEpoch = createIdentityEpoch();
      }
      orca.panels.post('k8s:settings', { settings: { ...state.settings } });
      broadcastStatus(state);
      void syncStatusBar(state);
    })
  );

  registerCommands(state);
  await syncStatusBar(state);
  orca.log(`[kubernetes] Worker activated (API ${orca.api.major}.${orca.api.minor})`);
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
      state.orca.log(`[kubernetes] cleanup failed during deactivate: ${String(error)}`);
    }
  }

  for (const disposable of state.disposables.splice(0)) {
    try {
      disposable.dispose();
    } catch (error) {
      state.orca.log(`[kubernetes] dispose failed during deactivate: ${String(error)}`);
    }
  }

  state.activeWatches = 0;
  state.activeLogStreams = 0;
  state.activeTerminals = 0;
  state.activePortForwards = 0;
  state.cacheEntries = 0;
  state.orca.log('[kubernetes] Worker deactivated cleanly.');
}
