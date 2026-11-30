// Vendored Orca Host API 1.10 Type Declarations (Manifest v2, engines.orca >= 1.4.274)
// Type-only declarations for offline typechecking inside Docker.

declare module 'orca' {
  // Augmented by src/protocol.ts
  export interface PluginRequests {}
  export interface PluginPanelEvents {}
}

declare module 'orca/host' {
  export type HostErrorCode =
    | 'invalid_params'
    | 'conflict'
    | 'not_permitted'
    | 'timeout'
    | 'cancelled'
    | 'too_large'
    | 'unavailable'
    | 'action_failed'
    | 'not_found'
    | 'internal';

  export interface Disposable {
    dispose(): void;
  }

  export type StatusBarTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

  export interface StatusBarUpdateParams {
    id: string;
    text?: string;
    icon?: string;
    tone?: StatusBarTone;
    tooltip?: string;
    visible?: boolean;
  }

  export interface NotificationShowParams {
    title: string;
    body?: string;
  }

  export interface EditorTypography {
    fontFamily?: string;
    fontSize?: number;
    lineHeight?: number;
    fontLigatures?: boolean;
  }

  export interface ThemeChangeEvent {
    colorScheme: 'light' | 'dark';
    themeName?: string;
  }

  export interface HostCallOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
  }

  export interface HostMethods {
    'statusBar.update': { params: StatusBarUpdateParams; result: void };
    'notifications.show': { params: NotificationShowParams; result: void };
    'editor.readTypography': { params?: Record<string, never>; result: EditorTypography };
  }

  export interface HostApi {
    has(method: string): boolean;
    call<K extends keyof HostMethods>(
      method: K,
      params?: HostMethods[K]['params'],
      options?: HostCallOptions
    ): Promise<HostMethods[K]['result']>;
    call<TResult = unknown>(
      method: string,
      params?: unknown,
      options?: HostCallOptions
    ): Promise<TResult>;
  }

  export interface StorageChangeEvent {
    key: string;
    newValue: unknown;
    oldValue: unknown;
  }

  export interface StorageApi {
    get<T = unknown>(key: string): Promise<T | undefined>;
    set(key: string, value: unknown): Promise<void>;
    delete(key: string): Promise<void>;
    keys(): Promise<string[]>;
    onDidChange(handler: (event: StorageChangeEvent) => void): Disposable;
  }

  export interface SettingsChangeEvent {
    key: string;
    newValue: unknown;
    oldValue: unknown;
  }

  export interface SettingsApi {
    get<T = unknown>(key: string): Promise<T | undefined>;
    set(key: string, value: unknown): Promise<void>;
    onDidChange(handler: (event: SettingsChangeEvent) => void): Disposable;
  }
}

declare module 'orca/worker' {
  import type { PluginPanelEvents, PluginRequests } from 'orca';
  import type { Disposable, HostApi, SettingsApi, StorageApi } from 'orca/host';

  export interface PanelRef {
    readonly id: string;
    readonly panelId?: string;
  }

  export interface PanelHandleContext {
    readonly panel: PanelRef;
    readonly signal: AbortSignal;
  }

  export interface CommandContext {
    readonly signal: AbortSignal;
  }

  export interface WorkerPanelsApi {
    handle<K extends keyof PluginRequests>(
      name: K,
      handler: (
        input: PluginRequests[K] extends { input: infer I } ? I : unknown,
        ctx: PanelHandleContext
      ) => Promise<PluginRequests[K] extends { output: infer O } ? O : unknown>
    ): Disposable;
    handle(
      name: string,
      handler: (input: unknown, ctx: PanelHandleContext) => Promise<unknown>
    ): Disposable;
    post<K extends keyof PluginPanelEvents>(
      event: K,
      payload: PluginPanelEvents[K],
      options?: { panel?: string }
    ): void;
    post(event: string, payload: unknown, options?: { panel?: string }): void;
  }

  export interface WorkerCommandsApi {
    register(
      commandId: string,
      handler: (args: unknown, ctx: CommandContext) => Promise<unknown> | unknown
    ): Disposable;
  }

  export interface OrcaWorkerApi {
    readonly api: { readonly major: number; readonly minor: number };
    readonly host: HostApi;
    readonly panels: WorkerPanelsApi;
    readonly commands: WorkerCommandsApi;
    readonly storage: StorageApi;
    readonly settings: SettingsApi;
    log(message: string): void;
  }
}

declare module 'orca/frame' {
  import type { PluginPanelEvents, PluginRequests } from 'orca';
  import type {
    Disposable,
    EditorTypography,
    HostApi,
    SettingsApi,
    StorageApi,
    ThemeChangeEvent,
  } from 'orca/host';

  export interface PluginRequestOptions {
    signal?: AbortSignal;
    timeoutMs?: number;
  }

  export interface PluginClientApi {
    request<K extends keyof PluginRequests>(
      name: K,
      input: PluginRequests[K] extends { input: infer I } ? I : unknown,
      options?: PluginRequestOptions
    ): Promise<PluginRequests[K] extends { output: infer O } ? O : unknown>;
    request<TOutput = unknown>(
      name: string,
      input?: unknown,
      options?: PluginRequestOptions
    ): Promise<TOutput>;
    on<K extends keyof PluginPanelEvents>(
      event: K,
      handler: (payload: PluginPanelEvents[K]) => void
    ): Disposable;
    on<TPayload = unknown>(event: string, handler: (payload: TPayload) => void): Disposable;
  }

  export interface ShellApi {
    openExternal(url: string): Promise<void>;
  }

  export interface SaveAsOptions {
    suggestedName?: string;
    mimeType?: string;
    data: string | ArrayBuffer;
  }

  export interface FilesApi {
    saveAs(options: SaveAsOptions): Promise<boolean | void>;
  }

  export interface OrcaFrameApi {
    readonly api: { readonly major: number; readonly minor: number };
    readonly locale: string;
    readonly host: HostApi;
    readonly plugin: PluginClientApi;
    readonly storage: StorageApi;
    readonly settings: SettingsApi;
    readonly shell?: ShellApi;
    readonly files?: FilesApi;
    on(event: 'theme', handler: (event: ThemeChangeEvent) => void): Disposable;
    on(
      event: 'editor.typography.changed',
      handler: (event: EditorTypography) => void
    ): Disposable;
    on(event: string, handler: (payload: unknown) => void): Disposable;
  }
}

interface Window {
  orca?: import('orca/frame').OrcaFrameApi;
}
