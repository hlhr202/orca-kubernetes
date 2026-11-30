import { createRequire as __orcaCreateRequire } from 'node:module'; const require = __orcaCreateRequire(import.meta.url);

// src/worker/main.ts
import { randomBytes } from "node:crypto";

// src/protocol.ts
var MAX_REQUEST_BYTES = 60 * 1024;
var MAX_RESPONSE_BYTES = 820 * 1024;
var MAX_PUSH_BATCH_BYTES = 180 * 1024;
var STATUS_BAR_ITEM_ID = "kubernetes-status";
var COMMAND_IDS = {
  refresh: "kubernetes.refresh",
  switchContext: "kubernetes.switchContext",
  toggleReadOnly: "kubernetes.toggleReadOnly",
  clearCache: "kubernetes.clearCache",
  showPortForwards: "kubernetes.showPortForwards"
};
var DEFAULT_PLUGIN_SETTINGS = Object.freeze({
  kubeconfigPath: "",
  kubectlPath: "",
  helmPath: "",
  readOnlyMode: false,
  suppressKubeconfigWarnings: false,
  autoRefreshSeconds: 0,
  enableWatchStream: true,
  statusBarEnabled: true,
  notifyOnWorkloadFailure: false
});
var PLUGIN_SETTING_KEYS = Object.freeze([
  "kubeconfigPath",
  "kubectlPath",
  "helmPath",
  "readOnlyMode",
  "suppressKubeconfigWarnings",
  "autoRefreshSeconds",
  "enableWatchStream",
  "statusBarEnabled",
  "notifyOnWorkloadFailure"
]);
function normalizePluginSettings(raw) {
  const autoRefreshRaw = typeof raw.autoRefreshSeconds === "number" && Number.isFinite(raw.autoRefreshSeconds) ? Math.trunc(raw.autoRefreshSeconds) : DEFAULT_PLUGIN_SETTINGS.autoRefreshSeconds;
  return {
    kubeconfigPath: typeof raw.kubeconfigPath === "string" ? raw.kubeconfigPath.trim() : DEFAULT_PLUGIN_SETTINGS.kubeconfigPath,
    kubectlPath: typeof raw.kubectlPath === "string" ? raw.kubectlPath.trim() : DEFAULT_PLUGIN_SETTINGS.kubectlPath,
    helmPath: typeof raw.helmPath === "string" ? raw.helmPath.trim() : DEFAULT_PLUGIN_SETTINGS.helmPath,
    readOnlyMode: typeof raw.readOnlyMode === "boolean" ? raw.readOnlyMode : DEFAULT_PLUGIN_SETTINGS.readOnlyMode,
    suppressKubeconfigWarnings: typeof raw.suppressKubeconfigWarnings === "boolean" ? raw.suppressKubeconfigWarnings : DEFAULT_PLUGIN_SETTINGS.suppressKubeconfigWarnings,
    autoRefreshSeconds: Math.min(300, Math.max(0, autoRefreshRaw)),
    enableWatchStream: typeof raw.enableWatchStream === "boolean" ? raw.enableWatchStream : DEFAULT_PLUGIN_SETTINGS.enableWatchStream,
    statusBarEnabled: typeof raw.statusBarEnabled === "boolean" ? raw.statusBarEnabled : DEFAULT_PLUGIN_SETTINGS.statusBarEnabled,
    notifyOnWorkloadFailure: typeof raw.notifyOnWorkloadFailure === "boolean" ? raw.notifyOnWorkloadFailure : DEFAULT_PLUGIN_SETTINGS.notifyOnWorkloadFailure
  };
}
function okResponse(data, identityEpoch) {
  return identityEpoch ? { ok: true, data, identityEpoch } : { ok: true, data };
}
function errorResponse(code, message, details, identityEpoch) {
  const error = details ? { code, message, details } : { code, message };
  return identityEpoch ? { ok: false, error, identityEpoch } : { ok: false, error };
}

// src/worker/main.ts
var PLUGIN_VERSION = "1.0.0";
var runtime = null;
function createIdentityEpoch() {
  return `k8s-${randomBytes(8).toString("hex")}`;
}
function registerCleanup(fn) {
  if (!runtime) {
    return () => {
    };
  }
  const cleanups = runtime.cleanups;
  cleanups.add(fn);
  return () => {
    cleanups.delete(fn);
  };
}
async function loadSettings(orca) {
  const raw = {};
  for (const key of PLUGIN_SETTING_KEYS) {
    try {
      raw[key] = await orca.settings.get(key);
    } catch {
      raw[key] = DEFAULT_PLUGIN_SETTINGS[key];
    }
  }
  return normalizePluginSettings(raw);
}
function buildStatusPayload(state) {
  return {
    connected: state.connected,
    activeContext: state.activeContext,
    activeNamespace: state.activeNamespace,
    readOnlyMode: state.settings.readOnlyMode,
    activePortForwards: state.activePortForwards,
    activeTerminals: state.activeTerminals
  };
}
async function syncStatusBar(state) {
  if (!state.orca.host.has("statusBar.update")) {
    return;
  }
  if (!state.settings.statusBarEnabled) {
    try {
      await state.orca.host.call("statusBar.update", {
        id: STATUS_BAR_ITEM_ID,
        visible: false
      });
    } catch (error) {
      state.orca.log(`[kubernetes] statusBar hide failed: ${String(error)}`);
    }
    return;
  }
  const labelParts = [];
  if (state.activeContext) {
    labelParts.push(state.activeContext);
    if (state.activeNamespace) {
      labelParts.push(`(${state.activeNamespace})`);
    }
  } else {
    labelParts.push("Kubernetes");
  }
  if (state.settings.readOnlyMode) {
    labelParts.push("RO");
  }
  if (state.activePortForwards > 0) {
    labelParts.push(`PF:${state.activePortForwards}`);
  }
  const rawText = labelParts.join(" ");
  const text = rawText.length > 64 ? `${rawText.slice(0, 61)}...` : rawText;
  let tone = "neutral";
  if (state.settings.readOnlyMode) {
    tone = "warning";
  } else if (state.connected) {
    tone = "success";
  }
  const tooltipLines = [
    `Context: ${state.activeContext ?? "None"}`,
    `Namespace: ${state.activeNamespace ?? "default"}`,
    `Mode: ${state.settings.readOnlyMode ? "Read-Only" : "Read/Write"}`,
    `Sessions: ${state.activeTerminals} terminal(s), ${state.activePortForwards} port-forward(s)`
  ];
  const rawTooltip = tooltipLines.join(" | ");
  const tooltip = rawTooltip.length > 256 ? `${rawTooltip.slice(0, 253)}...` : rawTooltip;
  try {
    await state.orca.host.call("statusBar.update", {
      id: STATUS_BAR_ITEM_ID,
      text,
      icon: "server",
      tone,
      tooltip,
      visible: true
    });
  } catch (error) {
    state.orca.log(`[kubernetes] statusBar update failed: ${String(error)}`);
  }
}
function broadcastStatus(state) {
  state.orca.panels.post("k8s:status", buildStatusPayload(state));
}
function handleBootstrap(state, input) {
  if (input?.forceReload) {
    state.identityEpoch = createIdentityEpoch();
  }
  const payload = {
    pluginVersion: PLUGIN_VERSION,
    apiVersion: {
      major: state.orca.api.major,
      minor: state.orca.api.minor
    },
    identityEpoch: state.identityEpoch,
    settings: { ...state.settings },
    contexts: [],
    activeContext: state.activeContext,
    activeNamespace: state.activeNamespace,
    warnings: [],
    capabilities: {
      statusBar: state.orca.host.has("statusBar.update"),
      notifications: state.orca.host.has("notifications.show")
    }
  };
  return okResponse(payload, state.identityEpoch);
}
function handleOperation(state, input) {
  if (!input || typeof input.op !== "string" || input.op.trim().length === 0) {
    return errorResponse("INVALID_PARAMS", 'Operation name ("op") must be a non-empty string.', void 0, state.identityEpoch);
  }
  if (input.identityEpoch && input.identityEpoch !== state.identityEpoch) {
    return errorResponse(
      "EXPIRED",
      "Client identityEpoch is stale. Refresh explorer state before retrying.",
      { expectedEpoch: state.identityEpoch },
      state.identityEpoch
    );
  }
  if (input.op === "health.ping") {
    return okResponse({ pong: true, timestamp: Date.now() }, state.identityEpoch);
  }
  return errorResponse(
    "NOT_IMPLEMENTED",
    `Operation "${input.op}" is not implemented in Phase 0.`,
    { op: input.op },
    state.identityEpoch
  );
}
async function handleSettingsUpdate(state, patch) {
  if (!patch || typeof patch !== "object") {
    return errorResponse("INVALID_PARAMS", "Settings update payload must be an object.", void 0, state.identityEpoch);
  }
  const allowedKeys = new Set(PLUGIN_SETTING_KEYS);
  const nextRaw = { ...state.settings };
  const updatedKeys = [];
  for (const [key, value] of Object.entries(patch)) {
    if (!allowedKeys.has(key)) {
      return errorResponse(
        "INVALID_PARAMS",
        `Unknown setting key "${key}".`,
        { key },
        state.identityEpoch
      );
    }
    nextRaw[key] = value;
    updatedKeys.push(key);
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
  state.orca.panels.post("k8s:settings", { settings: { ...state.settings } });
  broadcastStatus(state);
  await syncStatusBar(state);
  return okResponse({ ...state.settings }, state.identityEpoch);
}
function handleDiagnostics(state) {
  const summary = {
    pluginVersion: PLUGIN_VERSION,
    uptimeMs: Math.max(0, Date.now() - state.startedAt),
    identityEpoch: state.identityEpoch,
    readOnlyMode: state.settings.readOnlyMode,
    activeWatches: state.activeWatches,
    activeLogStreams: state.activeLogStreams,
    activeTerminals: state.activeTerminals,
    activePortForwards: state.activePortForwards,
    cacheEntries: state.cacheEntries,
    registeredCleanups: state.cleanups.size
  };
  return okResponse(summary, state.identityEpoch);
}
function registerCommands(state) {
  const { orca } = state;
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.refresh, async () => {
      state.identityEpoch = createIdentityEpoch();
      orca.panels.post("k8s:command", {
        commandId: COMMAND_IDS.refresh,
        timestamp: Date.now()
      });
      broadcastStatus(state);
      await syncStatusBar(state);
      return { ok: true, identityEpoch: state.identityEpoch };
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.switchContext, () => {
      orca.panels.post("k8s:command", {
        commandId: COMMAND_IDS.switchContext,
        timestamp: Date.now()
      });
      return { ok: true };
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.toggleReadOnly, async () => {
      const nextReadOnly = !state.settings.readOnlyMode;
      const result = await handleSettingsUpdate(state, { readOnlyMode: nextReadOnly });
      orca.panels.post("k8s:command", {
        commandId: COMMAND_IDS.toggleReadOnly,
        timestamp: Date.now()
      });
      return result;
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.clearCache, () => {
      state.cacheEntries = 0;
      state.identityEpoch = createIdentityEpoch();
      orca.panels.post("k8s:command", {
        commandId: COMMAND_IDS.clearCache,
        timestamp: Date.now()
      });
      return { ok: true, identityEpoch: state.identityEpoch };
    })
  );
  state.disposables.push(
    orca.commands.register(COMMAND_IDS.showPortForwards, () => {
      orca.panels.post("k8s:command", {
        commandId: COMMAND_IDS.showPortForwards,
        timestamp: Date.now()
      });
      return { ok: true };
    })
  );
}
async function activate(orca) {
  if (runtime) {
    await deactivate();
  }
  const settings = await loadSettings(orca);
  const state = {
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
    cleanups: /* @__PURE__ */ new Set()
  };
  runtime = state;
  state.disposables.push(
    orca.panels.handle("k8s:bootstrap", async (input) => handleBootstrap(state, input))
  );
  state.disposables.push(
    orca.panels.handle("k8s:op", async (input) => handleOperation(state, input))
  );
  state.disposables.push(
    orca.panels.handle("k8s:settings.set", async (input) => handleSettingsUpdate(state, input))
  );
  state.disposables.push(
    orca.panels.handle("k8s:diagnostics", async () => handleDiagnostics(state))
  );
  state.disposables.push(
    orca.settings.onDidChange((event) => {
      if (!PLUGIN_SETTING_KEYS.includes(event.key)) {
        return;
      }
      const nextRaw = {
        ...state.settings,
        [event.key]: event.newValue
      };
      const prevKubeconfig = state.settings.kubeconfigPath;
      state.settings = normalizePluginSettings(nextRaw);
      if (state.settings.kubeconfigPath !== prevKubeconfig) {
        state.identityEpoch = createIdentityEpoch();
      }
      orca.panels.post("k8s:settings", { settings: { ...state.settings } });
      broadcastStatus(state);
      void syncStatusBar(state);
    })
  );
  registerCommands(state);
  await syncStatusBar(state);
  orca.log(`[kubernetes] Worker activated (API ${orca.api.major}.${orca.api.minor})`);
}
async function deactivate() {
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
  state.orca.log("[kubernetes] Worker deactivated cleanly.");
}
export {
  deactivate,
  activate as default,
  registerCleanup
};
