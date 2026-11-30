import type { OrcaFrameApi, PluginRequestOptions, SaveAsOptions } from 'orca/frame';
import type { Disposable } from 'orca/host';
import type { PluginPanelEvents, PluginRequests } from 'orca';
import {
  MAX_REQUEST_BYTES,
  errorResponse,
  type ApiResponse,
  type BootstrapPayload,
  type BootstrapRequestInput,
  type DiagnosticsSummary,
  type OperationRequestInput,
  type PluginSettings,
} from '../protocol.ts';

const encoder = new TextEncoder();

export interface ScopedRequestOptions extends PluginRequestOptions {
  /** Logical request scope for stale-response suppression (e.g. 'bootstrap', 'tree:pods'). */
  scope?: string;
  /** If true, reject stale responses when identityEpoch changes mid-flight. */
  bindEpoch?: boolean;
}

export interface StaleGuardedResult<T> {
  stale: boolean;
  generation: number;
  response: ApiResponse<T>;
}

export function measureJsonBytes(
  payload: unknown
): { ok: true; bytes: number; clean: unknown } | { ok: false; error: string } {
  try {
    const serialized = JSON.stringify(payload ?? {});
    if (serialized === undefined) {
      return { ok: false, error: 'Payload cannot be serialized to JSON.' };
    }
    return {
      ok: true,
      bytes: encoder.encode(serialized).byteLength,
      clean: JSON.parse(serialized) as unknown,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export class PanelBridge {
  private readonly orca: OrcaFrameApi | undefined;
  private localeOverride: string | undefined;
  private generation = 0;
  private readonly scopeGenerations = new Map<string, number>();
  private identityEpoch: string | undefined;
  private readonly epochListeners = new Set<(nextEpoch: string | undefined, prevEpoch: string | undefined) => void>();

  constructor(orca?: OrcaFrameApi) {
    this.orca = orca ?? (typeof window !== 'undefined' ? window.orca : undefined);
  }

  public isConnectedToHost(): boolean {
    return this.orca !== undefined;
  }

  public getLocale(): string {
    return this.localeOverride ?? this.orca?.locale ?? 'en';
  }

  public setLocale(nextLocale: string): void {
    this.localeOverride = nextLocale;
  }

  public getGeneration(): number {
    return this.generation;
  }

  public getIdentityEpoch(): string | undefined {
    return this.identityEpoch;
  }

  public bumpGeneration(scope?: string): number {
    this.generation += 1;
    if (scope) {
      this.scopeGenerations.set(scope, this.generation);
    } else {
      this.scopeGenerations.clear();
    }
    return this.generation;
  }

  public resetBoundary(nextEpoch?: string): void {
    const prev = this.identityEpoch;
    this.identityEpoch = nextEpoch;
    this.bumpGeneration();
    if (prev !== nextEpoch) {
      for (const listener of this.epochListeners) {
        listener(nextEpoch, prev);
      }
    }
  }

  public onEpochChange(
    listener: (nextEpoch: string | undefined, prevEpoch: string | undefined) => void
  ): Disposable {
    this.epochListeners.add(listener);
    return {
      dispose: () => {
        this.epochListeners.delete(listener);
      },
    };
  }

  public canOpenExternal(): boolean {
    return typeof this.orca?.shell?.openExternal === 'function';
  }

  public async openExternal(url: string): Promise<boolean> {
    if (!this.orca?.shell?.openExternal) {
      return false;
    }
    await this.orca.shell.openExternal(url);
    return true;
  }

  public canSaveAs(): boolean {
    return typeof this.orca?.files?.saveAs === 'function';
  }

  public async saveAs(options: SaveAsOptions): Promise<boolean> {
    if (!this.orca?.files?.saveAs) {
      return false;
    }
    const result = await this.orca.files.saveAs(options);
    return result !== false;
  }

  public onEvent<K extends keyof PluginPanelEvents>(
    event: K,
    handler: (payload: PluginPanelEvents[K]) => void
  ): Disposable {
    if (!this.orca) {
      return { dispose: () => {} };
    }
    return this.orca.plugin.on(event, handler);
  }

  public async requestRaw<K extends keyof PluginRequests>(
    name: K,
    input: PluginRequests[K]['input'],
    options?: ScopedRequestOptions
  ): Promise<StaleGuardedResult<unknown>> {
    const scope = options?.scope ?? String(name);
    const reqGen = this.bumpGeneration(scope);
    const startEpoch = this.identityEpoch;

    const measured = measureJsonBytes(input);
    if (!measured.ok) {
      return {
        stale: false,
        generation: reqGen,
        response: errorResponse('INVALID_PARAMS', `Invalid IPC request payload: ${measured.error}`),
      };
    }

    if (measured.bytes > MAX_REQUEST_BYTES) {
      return {
        stale: false,
        generation: reqGen,
        response: errorResponse(
          'TOO_LARGE',
          `IPC request "${String(name)}" is ${measured.bytes} bytes, exceeding the ${MAX_REQUEST_BYTES}-byte safe ceiling.`,
          { bytes: measured.bytes, limit: MAX_REQUEST_BYTES }
        ),
      };
    }

    if (!this.orca) {
      return {
        stale: false,
        generation: reqGen,
        response: errorResponse('UNAVAILABLE', 'Orca frame runtime (window.orca) is not available.'),
      };
    }

    try {
      const reqOptions: PluginRequestOptions = {};
      if (options?.signal !== undefined) reqOptions.signal = options.signal;
      if (options?.timeoutMs !== undefined) reqOptions.timeoutMs = options.timeoutMs;
      const hasOptions = reqOptions.signal !== undefined || reqOptions.timeoutMs !== undefined;

      const response = (await this.orca.plugin.request(
        name,
        measured.clean as PluginRequests[K]['input'],
        hasOptions ? reqOptions : undefined
      )) as ApiResponse<unknown>;

      const latestScopeGen = this.scopeGenerations.get(scope);
      const generationSuperseded = latestScopeGen !== reqGen;
      const epochSuperseded =
        Boolean(options?.bindEpoch) &&
        startEpoch !== undefined &&
        this.identityEpoch !== startEpoch;

      if (generationSuperseded || epochSuperseded) {
        return {
          stale: true,
          generation: reqGen,
          response: errorResponse('EXPIRED', 'Stale response discarded after newer request or epoch reset.'),
        };
      }

      if (response && typeof response === 'object' && 'identityEpoch' in response && response.identityEpoch) {
        const canAdoptEpoch =
          name === 'k8s:bootstrap' || (name === 'k8s:settings.set' && response.ok);
        if (this.identityEpoch === undefined) {
          this.identityEpoch = response.identityEpoch;
        } else if (this.identityEpoch !== response.identityEpoch && canAdoptEpoch) {
          const prev = this.identityEpoch;
          this.identityEpoch = response.identityEpoch;
          this.bumpGeneration();
          for (const listener of this.epochListeners) {
            listener(response.identityEpoch, prev);
          }
        }
      }

      return { stale: false, generation: reqGen, response };
    } catch (error) {
      const latestScopeGen = this.scopeGenerations.get(scope);
      const stale = latestScopeGen !== reqGen;
      return {
        stale,
        generation: reqGen,
        response: errorResponse(
          'INTERNAL_ERROR',
          error instanceof Error ? error.message : String(error)
        ),
      };
    }
  }

  public async bootstrap(
    input: BootstrapRequestInput = {},
    options?: ScopedRequestOptions
  ): Promise<StaleGuardedResult<BootstrapPayload>> {
    return (await this.requestRaw('k8s:bootstrap', input, {
      scope: 'bootstrap',
      ...options,
    })) as StaleGuardedResult<BootstrapPayload>;
  }

  public async op<T = unknown>(
    input: OperationRequestInput,
    options?: ScopedRequestOptions
  ): Promise<StaleGuardedResult<T>> {
    const payload: OperationRequestInput = {
      ...input,
      identityEpoch: input.identityEpoch ?? this.identityEpoch,
    };
    return (await this.requestRaw('k8s:op', payload, {
      scope: options?.scope ?? `op:${input.op}`,
      bindEpoch: options?.bindEpoch ?? true,
      signal: options?.signal,
      timeoutMs: options?.timeoutMs,
    })) as StaleGuardedResult<T>;
  }

  public async updateSettings(
    patch: Partial<PluginSettings>,
    options?: ScopedRequestOptions
  ): Promise<StaleGuardedResult<PluginSettings>> {
    return (await this.requestRaw('k8s:settings.set', patch, {
      scope: 'settings.set',
      ...options,
    })) as StaleGuardedResult<PluginSettings>;
  }

  public async diagnostics(
    options?: ScopedRequestOptions
  ): Promise<StaleGuardedResult<DiagnosticsSummary>> {
    return (await this.requestRaw('k8s:diagnostics', {}, {
      scope: 'diagnostics',
      ...options,
    })) as StaleGuardedResult<DiagnosticsSummary>;
  }
}
