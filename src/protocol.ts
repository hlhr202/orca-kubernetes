import type {
  ContextSummary,
  ExplorerNodeDto,
  KubeconfigWarning,
} from './shared/tree-types.ts';

export const MAX_REQUEST_BYTES = 60 * 1024;
export const MAX_RESPONSE_BYTES = 820 * 1024;
export const MAX_PUSH_BATCH_BYTES = 180 * 1024;
export const PUSH_BATCH_INTERVAL_MS = 150;
export const TERMINAL_BATCH_INTERVAL_MS = 100;

export const PLUGIN_ID = 'kubernetes';
export const STATUS_BAR_ITEM_ID = 'kubernetes-status';

export const COMMAND_IDS = {
  refresh: 'kubernetes.refresh',
  switchContext: 'kubernetes.switchContext',
  toggleReadOnly: 'kubernetes.toggleReadOnly',
  clearCache: 'kubernetes.clearCache',
  showPortForwards: 'kubernetes.showPortForwards',
} as const;

export type CommandId = (typeof COMMAND_IDS)[keyof typeof COMMAND_IDS];

export interface PluginSettings {
  kubeconfigPath: string;
  kubectlPath: string;
  helmPath: string;
  readOnlyMode: boolean;
  suppressKubeconfigWarnings: boolean;
  autoRefreshSeconds: number;
  enableWatchStream: boolean;
  statusBarEnabled: boolean;
  notifyOnWorkloadFailure: boolean;
}

export const DEFAULT_PLUGIN_SETTINGS: Readonly<PluginSettings> = Object.freeze({
  kubeconfigPath: '',
  kubectlPath: '',
  helmPath: '',
  readOnlyMode: false,
  suppressKubeconfigWarnings: false,
  autoRefreshSeconds: 0,
  enableWatchStream: true,
  statusBarEnabled: true,
  notifyOnWorkloadFailure: false,
});

export const PLUGIN_SETTING_KEYS: ReadonlyArray<keyof PluginSettings> = Object.freeze([
  'kubeconfigPath',
  'kubectlPath',
  'helmPath',
  'readOnlyMode',
  'suppressKubeconfigWarnings',
  'autoRefreshSeconds',
  'enableWatchStream',
  'statusBarEnabled',
  'notifyOnWorkloadFailure',
]);

export function normalizePluginSettings(raw: Partial<Record<string, unknown>>): PluginSettings {
  const autoRefreshRaw =
    typeof raw.autoRefreshSeconds === 'number' && Number.isFinite(raw.autoRefreshSeconds)
      ? Math.trunc(raw.autoRefreshSeconds)
      : DEFAULT_PLUGIN_SETTINGS.autoRefreshSeconds;

  return {
    kubeconfigPath:
      typeof raw.kubeconfigPath === 'string'
        ? raw.kubeconfigPath.trim()
        : DEFAULT_PLUGIN_SETTINGS.kubeconfigPath,
    kubectlPath:
      typeof raw.kubectlPath === 'string'
        ? raw.kubectlPath.trim()
        : DEFAULT_PLUGIN_SETTINGS.kubectlPath,
    helmPath:
      typeof raw.helmPath === 'string'
        ? raw.helmPath.trim()
        : DEFAULT_PLUGIN_SETTINGS.helmPath,
    readOnlyMode:
      typeof raw.readOnlyMode === 'boolean'
        ? raw.readOnlyMode
        : DEFAULT_PLUGIN_SETTINGS.readOnlyMode,
    suppressKubeconfigWarnings:
      typeof raw.suppressKubeconfigWarnings === 'boolean'
        ? raw.suppressKubeconfigWarnings
        : DEFAULT_PLUGIN_SETTINGS.suppressKubeconfigWarnings,
    autoRefreshSeconds: Math.min(300, Math.max(0, autoRefreshRaw)),
    enableWatchStream:
      typeof raw.enableWatchStream === 'boolean'
        ? raw.enableWatchStream
        : DEFAULT_PLUGIN_SETTINGS.enableWatchStream,
    statusBarEnabled:
      typeof raw.statusBarEnabled === 'boolean'
        ? raw.statusBarEnabled
        : DEFAULT_PLUGIN_SETTINGS.statusBarEnabled,
    notifyOnWorkloadFailure:
      typeof raw.notifyOnWorkloadFailure === 'boolean'
        ? raw.notifyOnWorkloadFailure
        : DEFAULT_PLUGIN_SETTINGS.notifyOnWorkloadFailure,
  };
}

export type ApiErrorCode =
  | 'INVALID_PARAMS'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'RESOURCE_CHANGED'
  | 'EXPIRED'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'TOO_LARGE'
  | 'UNAVAILABLE'
  | 'REDIRECT_REFUSED'
  | 'NOT_IMPLEMENTED'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  code: ApiErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export type ApiResponse<T> =
  | { ok: true; data: T; identityEpoch?: string }
  | { ok: false; error: ApiErrorBody; identityEpoch?: string };

export type KubeContextSummary = ContextSummary;

export interface BootstrapPayload {
  pluginVersion: string;
  apiVersion: { major: number; minor: number };
  identityEpoch: string;
  settings: PluginSettings;
  contexts: KubeContextSummary[];
  activeContext?: string;
  activeNamespace?: string;
  warnings: string[];
  kubeconfigSources?: string[];
  kubeconfigWarnings?: KubeconfigWarning[];
  rootNodes?: ExplorerNodeDto[];
  capabilities: {
    statusBar: boolean;
    notifications: boolean;
  };
}

export interface DiagnosticsSummary {
  pluginVersion: string;
  uptimeMs: number;
  identityEpoch: string;
  readOnlyMode: boolean;
  activeWatches: number;
  activeLogStreams: number;
  activeTerminals: number;
  activePortForwards: number;
  cacheEntries: number;
  registeredCleanups: number;
}

export interface BootstrapRequestInput {
  context?: string;
  forceReload?: boolean;
}

export interface OperationRequestInput {
  op: string;
  context?: string;
  namespace?: string;
  identityEpoch?: string;
  params?: Record<string, unknown>;
}

export interface StatusEventPayload {
  connected: boolean;
  activeContext?: string;
  activeNamespace?: string;
  readOnlyMode: boolean;
  activePortForwards: number;
  activeTerminals: number;
}

export interface CommandEventPayload {
  commandId: string;
  timestamp: number;
}

export interface SettingsEventPayload {
  settings: PluginSettings;
}

export interface StreamEventPayload {
  streamId: string;
  kind: 'log' | 'watch' | 'events' | 'terminal' | 'portforward';
  seq: number;
  items?: unknown[];
  lines?: string[];
  text?: string;
  status?: string;
  resourceVersion?: string;
  exitCode?: number;
  expired?: boolean;
  done?: boolean;
  truncated?: boolean;
  error?: string;
  identityEpoch?: string;
}

export const PHASE2_OPS = Object.freeze([
  'inspect.load',
  'inspect.get',
  'inspect.describe',
  'inspect.clusterInfo',
  'inspect.explain',
  'inspect.loadConfigKey',
  'logs.targets',
  'logs.start',
  'logs.catchup',
  'logs.stop',
  'events.list',
  'events.follow',
  'watch.add',
  'watch.delete',
  'watch.list',
] as const);

export type Phase2OpName = (typeof PHASE2_OPS)[number];

export const PHASE3_OPS = Object.freeze([
  'mutations.uploadChunk',
  'mutations.previewMultiDoc',
  'mutations.apply',
  'mutations.create',
  'mutations.delete',
  'mutations.applyMultiDoc',
  'mutations.createMultiDoc',
  'mutations.deleteMultiDoc',
  'mutations.scale',
  'mutations.expose',
  'mutations.runCronJobNow',
  'mutations.addConfigKey',
  'mutations.deleteConfigKey',
  'mutations.deleteNamespace',
  'kubeconfig.setPaths',
  'kubeconfig.useContext',
  'kubeconfig.useNamespace',
  'kubeconfig.planDeleteContext',
  'kubeconfig.deleteContext',
  'kubeconfig.merge',
  'kubeconfig.save',
] as const);

export type Phase3OpName = (typeof PHASE3_OPS)[number];

export const PHASE4_OPS = Object.freeze([
  'terminal.start',
  'terminal.input',
  'terminal.resize',
  'terminal.reattach',
  'terminal.list',
  'terminal.close',
  'exec.run',
  'portforward.inspectTarget',
  'portforward.start',
  'portforward.list',
  'portforward.stop',
  'dashboard.start',
  'dashboard.status',
  'dashboard.stop',
] as const);

export type Phase4OpName = (typeof PHASE4_OPS)[number];

export const PHASE5_OPS = Object.freeze([
  'helm.repos.list',
  'helm.repos.getChildren',
  'helm.repos.refresh',
  'helm.version',
  'helm.inspectChart',
  'helm.fetchValues',
  'helm.dependencies',
  'helm.template',
  'helm.templatePreview',
  'helm.lint',
  'helm.dryRun',
  'helm.fetch',
  'helm.depUp',
  'helm.create',
  'helm.package',
  'helm.insertDependency',
  'helm.convertToTemplate',
  'helm.parameterise',
  'helm.release.get',
  'helm.release.install',
  'helm.release.rollback',
  'helm.release.uninstall',
  'minikube.status',
  'minikube.start',
  'minikube.stop',
] as const);

export type Phase5OpName = (typeof PHASE5_OPS)[number];

export const MAX_UPLOAD_CHUNK_BYTES = 60 * 1024;

export function okResponse<T>(data: T, identityEpoch?: string): ApiResponse<T> {
  return identityEpoch ? { ok: true, data, identityEpoch } : { ok: true, data };
}

export function errorResponse<T = never>(
  code: ApiErrorCode,
  message: string,
  details?: Record<string, unknown>,
  identityEpoch?: string
): ApiResponse<T> {
  const error: ApiErrorBody = details ? { code, message, details } : { code, message };
  return identityEpoch ? { ok: false, error, identityEpoch } : { ok: false, error };
}

declare module 'orca' {
  export interface PluginRequests {
    'k8s:bootstrap': {
      input: BootstrapRequestInput;
      output: ApiResponse<BootstrapPayload>;
    };
    'k8s:op': {
      input: OperationRequestInput;
      output: ApiResponse<unknown>;
    };
    'k8s:settings.set': {
      input: Partial<PluginSettings>;
      output: ApiResponse<PluginSettings>;
    };
    'k8s:diagnostics': {
      input: Record<string, never>;
      output: ApiResponse<DiagnosticsSummary>;
    };
  }

  export interface PluginPanelEvents {
    'k8s:status': StatusEventPayload;
    'k8s:command': CommandEventPayload;
    'k8s:settings': SettingsEventPayload;
    'k8s:stream': StreamEventPayload;
  }
}
