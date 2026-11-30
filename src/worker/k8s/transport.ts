import http, { type ClientRequest, type IncomingMessage } from 'node:http';
import https from 'node:https';
import { createGunzip, createInflate } from 'node:zlib';
import type { ApiErrorCode } from '../../protocol.ts';
import type { AuthResolver, ResolvedClusterAuth } from '../kubeconfig/auth.ts';
import { KubeAuthError } from '../kubeconfig/auth.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactUrl } from '../security/redact.ts';

export const MAX_K8S_RESPONSE_BYTES = 2_000_000;
export const DEFAULT_K8S_REQUEST_TIMEOUT_MS = 20_000;

export const PARTIAL_OBJECT_METADATA_ACCEPT =
  'application/json;as=PartialObjectMetadataList;v=v1;g=meta.k8s.io, application/json;as=PartialObjectMetadataList;v=v1beta1;g=meta.k8s.io, application/json';

export const PARTIAL_METADATA_ELIGIBLE_BUILTINS: ReadonlySet<string> = new Set([
  'namespaces',
  'nodes',
  'statefulsets',
  'daemonsets',
  'jobs',
  'cronjobs',
  'endpoints',
  'ingresses',
  'persistentvolumes',
  'persistentvolumeclaims',
  'storageclasses',
  'configmaps',
  'secrets',
]);

export const FULL_LIST_BUILTINS: ReadonlySet<string> = new Set([
  'pods',
  'deployments',
  'services',
]);

export class K8sTransportError extends Error {
  public readonly code: ApiErrorCode;
  public readonly statusCode?: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: ApiErrorCode,
    message: string,
    statusCode?: number,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'K8sTransportError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export interface K8sRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  accept?: string;
  preferPartialMetadata?: boolean;
  maxBytes?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  budgetStage?: string;
}

export interface K8sMutateOptions {
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  contentType?: string;
  accept?: string;
  maxBytes?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  extraSecrets?: readonly string[];
}

export interface K8sJsonResponse<T> {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  data: T;
  bytesReceived: number;
  isPartialMetadata: boolean;
}

export interface K8sStreamOptions {
  path: string;
  query?: Record<string, string | number | boolean | undefined>;
  accept?: string;
  connectTimeoutMs?: number;
  signal?: AbortSignal;
  /**
   * When true, `signal` only cancels connection/auth/header establishment and is detached
   * once `openStream()` resolves (for long-lived `follow` / `watch` streams whose lifetime
   * extends beyond the initiating RPC request).
   */
  detachSignalOnResolve?: boolean;
}

export interface K8sStreamHandle {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  stream: NodeJS.ReadableStream;
  secretValues: readonly string[];
  close: () => void;
}

export interface K8sTransportConfig {
  authResolver: AuthResolver;
  defaultTimeoutMs?: number;
  maxResponseBytes?: number;
}

function buildTargetUrl(
  serverBase: string,
  reqPath: string,
  query?: Record<string, string | number | boolean | undefined>
): URL {
  const normalizedPath = reqPath.startsWith('/') ? reqPath : `/${reqPath}`;
  const url = new URL(`${serverBase}${normalizedPath}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined) continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url;
}

function mapStatusToErrorCode(statusCode: number): ApiErrorCode {
  if (statusCode >= 300 && statusCode < 400) return 'REDIRECT_REFUSED';
  if (statusCode === 400 || statusCode === 422) return 'INVALID_PARAMS';
  if (statusCode === 401) return 'UNAUTHORIZED';
  if (statusCode === 403) return 'FORBIDDEN';
  if (statusCode === 404) return 'NOT_FOUND';
  if (statusCode === 409) return 'CONFLICT';
  if (statusCode === 410) return 'EXPIRED';
  if (statusCode === 413) return 'TOO_LARGE';
  if (statusCode === 408 || statusCode === 504) return 'TIMEOUT';
  return 'UNAVAILABLE';
}

function extractK8sStatusMessage(rawBody: string, statusCode: number): string {
  try {
    const parsed = JSON.parse(rawBody) as { message?: unknown; reason?: unknown };
    if (typeof parsed.message === 'string' && parsed.message.trim().length > 0) {
      return parsed.message.trim();
    }
    if (typeof parsed.reason === 'string' && parsed.reason.trim().length > 0) {
      return `${parsed.reason.trim()} (HTTP ${statusCode})`;
    }
  } catch {
    // non-JSON response body
  }
  const snippet = rawBody.trim().slice(0, 240);
  return snippet ? `HTTP ${statusCode}: ${snippet}` : `Kubernetes API returned HTTP ${statusCode}`;
}

export class K8sTransport {
  private readonly authResolver: AuthResolver;
  private readonly defaultTimeoutMs: number;
  private readonly maxResponseBytes: number;
  private readonly activeRequests = new Set<ClientRequest>();

  constructor(config: K8sTransportConfig) {
    this.authResolver = config.authResolver;
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? DEFAULT_K8S_REQUEST_TIMEOUT_MS;
    this.maxResponseBytes = config.maxResponseBytes ?? MAX_K8S_RESPONSE_BYTES;
  }

  public close(): void {
    for (const req of this.activeRequests) {
      try {
        req.destroy(new Error('Transport closed'));
      } catch {
        // ignore destroy error
      }
    }
    this.activeRequests.clear();
  }

  /**
   * Resolves TLS/mTLS & authentication headers for a context using the shared AuthResolver.
   * Used by Kubernetes WebSocket subresource clients and the loopback Dashboard proxy.
   */
  public async resolveAuth(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    signal?: AbortSignal
  ): Promise<ResolvedClusterAuth> {
    try {
      return await this.authResolver.resolveAuth(snapshot, contextName, signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(err.code, err.message, undefined, err.details);
      }
      throw new K8sTransportError('UNAUTHORIZED', redactErrorMessage(err));
    }
  }

  public invalidateAuth(cacheKey?: string): void {
    this.authResolver.invalidate(cacheKey);
  }

  public async requestJson<T>(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    options: K8sRequestOptions
  ): Promise<K8sJsonResponse<T>> {
    let auth: ResolvedClusterAuth;
    try {
      auth = await this.authResolver.resolveAuth(snapshot, contextName, options.signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(err.code, err.message, undefined, err.details);
      }
      throw new K8sTransportError('UNAUTHORIZED', redactErrorMessage(err));
    }

    const url = buildTargetUrl(auth.server, options.path, options.query);
    const maxBytes = options.maxBytes ?? this.maxResponseBytes;
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const acceptHeader =
      options.accept ??
      (options.preferPartialMetadata ? PARTIAL_OBJECT_METADATA_ACCEPT : 'application/json');

    const headers: Record<string, string> = {
      Accept: acceptHeader,
      'Accept-Encoding': 'gzip, deflate',
      'User-Agent': 'orca-kubernetes/1.0.0',
      ...auth.headers,
    };

    const raw = await this.executeRequest(url, auth, {
      method: options.method ?? 'GET',
      headers,
      maxBytes,
      timeoutMs,
      signal: options.signal,
      budgetStage: options.budgetStage,
    });

    if (raw.statusCode === 401) {
      // Strictly invalidate cached credentials WITHOUT replaying the failed request
      this.authResolver.invalidate(auth.cacheKey);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        auth.secretValues
      );
      throw new K8sTransportError('UNAUTHORIZED', msg, 401, {
        endpoint: redactUrl(url.toString()),
      });
    }

    if (raw.statusCode < 200 || raw.statusCode >= 300) {
      const code = mapStatusToErrorCode(raw.statusCode);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        auth.secretValues
      );
      throw new K8sTransportError(code, msg, raw.statusCode, {
        endpoint: redactUrl(url.toString()),
        ...(options.budgetStage ? { budgetStage: options.budgetStage } : {}),
      });
    }

    let parsed: T;
    try {
      parsed = JSON.parse(raw.body) as T;
    } catch {
      throw new K8sTransportError(
        'UNAVAILABLE',
        `Kubernetes API returned invalid JSON for ${redactUrl(url.toString())}`,
        raw.statusCode
      );
    }

    const kind =
      typeof parsed === 'object' && parsed !== null && 'kind' in parsed
        ? String((parsed as { kind?: unknown }).kind)
        : '';

    return {
      statusCode: raw.statusCode,
      headers: raw.headers,
      data: parsed,
      bytesReceived: raw.bytesReceived,
      isPartialMetadata: kind === 'PartialObjectMetadataList' || kind === 'PartialObjectMetadata',
    };
  }

  /**
   * Executes a single non-retried Kubernetes write request (`POST` / `PUT` / `PATCH` / `DELETE`)
   * with explicit `Content-Type`, strict `3xx` redirect refusal, `401` credential cache invalidation
   * WITHOUT replaying the write, and three-layer secret redaction on all errors/URLs.
   */
  public async requestMutate<T = Record<string, unknown>>(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    options: K8sMutateOptions
  ): Promise<K8sJsonResponse<T>> {
    const extraSecrets = options.extraSecrets ?? [];
    let auth: ResolvedClusterAuth;
    try {
      auth = await this.authResolver.resolveAuth(snapshot, contextName, options.signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(
          err.code,
          redactErrorMessage(err.message, extraSecrets),
          undefined,
          err.details
        );
      }
      throw new K8sTransportError('UNAUTHORIZED', redactErrorMessage(err, extraSecrets));
    }

    const allSecrets =
      extraSecrets.length > 0 ? [...auth.secretValues, ...extraSecrets] : auth.secretValues;
    const url = buildTargetUrl(auth.server, options.path, options.query);
    const maxBytes = options.maxBytes ?? this.maxResponseBytes;
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;

    let bodyBuffer: Buffer | undefined;
    let contentType = options.contentType;
    if (options.body !== undefined) {
      if (Buffer.isBuffer(options.body)) {
        bodyBuffer = options.body;
        contentType = contentType ?? 'application/octet-stream';
      } else if (typeof options.body === 'string') {
        bodyBuffer = Buffer.from(options.body, 'utf8');
        contentType = contentType ?? 'application/yaml';
      } else {
        bodyBuffer = Buffer.from(JSON.stringify(options.body), 'utf8');
        contentType = contentType ?? 'application/json';
      }
    }

    const headers: Record<string, string> = {
      Accept: options.accept ?? 'application/json',
      'Accept-Encoding': 'gzip, deflate',
      'User-Agent': 'orca-kubernetes/1.0.0',
      ...auth.headers,
      ...(contentType ? { 'Content-Type': contentType } : {}),
      ...(bodyBuffer ? { 'Content-Length': String(bodyBuffer.byteLength) } : {}),
    };

    // Zero automatic retries on writes!
    const raw = await this.executeRequest(url, auth, {
      method: options.method,
      headers,
      body: bodyBuffer,
      maxBytes,
      timeoutMs,
      signal: options.signal,
      extraSecrets: allSecrets,
    });

    if (raw.statusCode === 401) {
      // Strictly invalidate cached credentials WITHOUT replaying the failed write
      this.authResolver.invalidate(auth.cacheKey);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        allSecrets
      );
      throw new K8sTransportError('UNAUTHORIZED', msg, 401, {
        endpoint: redactUrl(url.toString()),
      });
    }

    if (raw.statusCode < 200 || raw.statusCode >= 300) {
      const code = mapStatusToErrorCode(raw.statusCode);
      const msg = redactErrorMessage(
        extractK8sStatusMessage(raw.body, raw.statusCode),
        allSecrets
      );
      throw new K8sTransportError(code, msg, raw.statusCode, {
        endpoint: redactUrl(url.toString()),
      });
    }

    let parsed: T;
    if (!raw.body.trim()) {
      parsed = {} as T;
    } else {
      try {
        parsed = JSON.parse(raw.body) as T;
      } catch {
        throw new K8sTransportError(
          'UNAVAILABLE',
          `Kubernetes API returned invalid JSON for ${redactUrl(url.toString())}`,
          raw.statusCode
        );
      }
    }

    return {
      statusCode: raw.statusCode,
      headers: raw.headers,
      data: parsed,
      bytesReceived: raw.bytesReceived,
      isPartialMetadata: false,
    };
  }

  /**
   * Opens a direct HTTPS/TLS/mTLS streaming response (used by Pod Logs and Watch streams).
   * Enforces strict 3xx refusal, 401 auth cache invalidation without replay, and deterministic
   * request/response/decompressor teardown on close, error, or AbortSignal.
   */
  public async openStream(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    options: K8sStreamOptions
  ): Promise<K8sStreamHandle> {
    let auth: ResolvedClusterAuth;
    try {
      auth = await this.authResolver.resolveAuth(snapshot, contextName, options.signal);
    } catch (err) {
      if (err instanceof KubeAuthError) {
        throw new K8sTransportError(err.code, err.message, undefined, err.details);
      }
      throw new K8sTransportError('UNAUTHORIZED', redactErrorMessage(err));
    }

    const url = buildTargetUrl(auth.server, options.path, options.query);
    const connectTimeoutMs = options.connectTimeoutMs ?? this.defaultTimeoutMs;
    const headers: Record<string, string> = {
      Accept: options.accept ?? 'application/json',
      'Accept-Encoding': 'gzip, deflate',
      'User-Agent': 'orca-kubernetes/1.0.0',
      ...auth.headers,
    };

    return new Promise<K8sStreamHandle>((resolve, reject) => {
      if (options.signal?.aborted) {
        reject(new K8sTransportError('CANCELLED', 'Kubernetes API stream was cancelled.'));
        return;
      }

      let settled = false;
      let closed = false;
      let activeRes: IncomingMessage | undefined;
      let activeDecompressor: ReturnType<typeof createGunzip> | ReturnType<typeof createInflate> | undefined;

      const isHttps = url.protocol === 'https:';
      const requestFn = isHttps ? https.request : http.request;

      const reqOptions: https.RequestOptions = {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        headers,
        agent: false,
        ...(isHttps
          ? {
              ca: auth.ca,
              cert: auth.cert,
              key: auth.key,
              rejectUnauthorized: auth.rejectUnauthorized,
            }
          : {}),
      };

      const closeHandle = (): void => {
        if (closed) return;
        closed = true;
        clearTimeout(connectTimer);
        options.signal?.removeEventListener('abort', onAbort);
        this.activeRequests.delete(req);

        if (activeDecompressor) {
          try {
            activeRes?.unpipe(activeDecompressor);
            activeDecompressor.destroy();
          } catch {
            // ignore destroy error
          }
          activeDecompressor = undefined;
        }
        if (activeRes) {
          try {
            activeRes.destroy();
          } catch {
            // ignore destroy error
          }
          activeRes = undefined;
        }
        try {
          req.destroy();
        } catch {
          // ignore destroy error
        }
      };

      const rejectOnce = (err: K8sTransportError): void => {
        if (settled) return;
        settled = true;
        closeHandle();
        reject(err);
      };

      const req = requestFn(reqOptions, (res: IncomingMessage) => {
        clearTimeout(connectTimer);
        activeRes = res;
        const statusCode = res.statusCode ?? 0;

        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          rejectOnce(
            new K8sTransportError(
              'REDIRECT_REFUSED',
              `Kubernetes API server returned HTTP ${statusCode} redirect, which is refused.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }

        if (statusCode < 200 || statusCode >= 300) {
          const errChunks: Buffer[] = [];
          let errBytes = 0;
          const MAX_ERR_BODY = 64 * 1024;
          const encoding = String(res.headers['content-encoding'] ?? '').toLowerCase().trim();
          let errStream: NodeJS.ReadableStream = res;
          if (encoding === 'gzip') {
            const gunzip = createGunzip();
            activeDecompressor = gunzip;
            res.on('error', () => {
              // handled by gunzip / close
            });
            res.pipe(gunzip);
            errStream = gunzip;
          } else if (encoding === 'deflate') {
            const inflate = createInflate();
            activeDecompressor = inflate;
            res.on('error', () => {
              // handled by inflate / close
            });
            res.pipe(inflate);
            errStream = inflate;
          }

          errStream.on('data', (chunk: Buffer | string) => {
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            if (errBytes < MAX_ERR_BODY) {
              const take = Math.min(buf.byteLength, MAX_ERR_BODY - errBytes);
              errChunks.push(buf.subarray(0, take));
              errBytes += take;
            }
          });
          const finalizeHttpError = (): void => {
            const body = Buffer.concat(errChunks, errBytes).toString('utf8');
            if (statusCode === 401) {
              this.authResolver.invalidate(auth.cacheKey);
              rejectOnce(
                new K8sTransportError(
                  'UNAUTHORIZED',
                  redactErrorMessage(extractK8sStatusMessage(body, statusCode), auth.secretValues),
                  401,
                  { endpoint: redactUrl(url.toString()) }
                )
              );
              return;
            }
            rejectOnce(
              new K8sTransportError(
                mapStatusToErrorCode(statusCode),
                redactErrorMessage(extractK8sStatusMessage(body, statusCode), auth.secretValues),
                statusCode,
                { endpoint: redactUrl(url.toString()) }
              )
            );
          };
          errStream.once('end', finalizeHttpError);
          errStream.once('error', finalizeHttpError);
          return;
        }

        const encoding = String(res.headers['content-encoding'] ?? '').toLowerCase().trim();
        let outputStream: NodeJS.ReadableStream = res;
        if (encoding === 'gzip') {
          const gunzip = createGunzip();
          activeDecompressor = gunzip;
          res.on('error', (err: Error) => {
            gunzip.destroy(err);
          });
          res.pipe(gunzip);
          outputStream = gunzip;
        } else if (encoding === 'deflate') {
          const inflate = createInflate();
          activeDecompressor = inflate;
          res.on('error', (err: Error) => {
            inflate.destroy(err);
          });
          res.pipe(inflate);
          outputStream = inflate;
        }

        if (options.detachSignalOnResolve) {
          options.signal?.removeEventListener('abort', onAbort);
        }

        outputStream.once('close', () => {
          this.activeRequests.delete(req);
          options.signal?.removeEventListener('abort', onAbort);
        });
        outputStream.once('end', () => {
          this.activeRequests.delete(req);
          options.signal?.removeEventListener('abort', onAbort);
        });

        settled = true;
        resolve({
          statusCode,
          headers: res.headers,
          stream: outputStream,
          secretValues: auth.secretValues,
          close: closeHandle,
        });
      });

      this.activeRequests.add(req);

      const onAbort = (): void => {
        if (!settled) {
          rejectOnce(new K8sTransportError('CANCELLED', 'Kubernetes API stream was cancelled.'));
        } else {
          closeHandle();
        }
      };
      options.signal?.addEventListener('abort', onAbort, { once: true });

      const connectTimer = setTimeout(() => {
        rejectOnce(
          new K8sTransportError(
            'TIMEOUT',
            `Kubernetes API stream timed out connecting after ${connectTimeoutMs}ms.`
          )
        );
      }, connectTimeoutMs);

      req.on('error', (err: Error) => {
        if (closed) return;
        if (!settled) {
          const msg = redactErrorMessage(err, auth.secretValues);
          rejectOnce(
            new K8sTransportError(
              'UNAVAILABLE',
              `Kubernetes API stream failed (${redactUrl(url.toString())}): ${msg}`
            )
          );
        } else if (activeDecompressor) {
          activeDecompressor.destroy(err);
        } else if (activeRes) {
          activeRes.destroy(err);
        }
      });

      req.end();
    });
  }

  private executeRequest(
    url: URL,
    auth: ResolvedClusterAuth,
    params: {
      method: string;
      headers: Record<string, string>;
      body?: Buffer;
      maxBytes: number;
      timeoutMs: number;
      signal?: AbortSignal;
      budgetStage?: string;
      extraSecrets?: readonly string[];
    }
  ): Promise<{
    statusCode: number;
    headers: http.IncomingHttpHeaders;
    body: string;
    bytesReceived: number;
  }> {
    return new Promise((resolve, reject) => {
      if (params.signal?.aborted) {
        reject(new K8sTransportError('CANCELLED', 'Kubernetes API request was cancelled.'));
        return;
      }

      let settled = false;
      let activeRes: IncomingMessage | undefined;
      let activeDecompressor: ReturnType<typeof createGunzip> | ReturnType<typeof createInflate> | undefined;

      const teardownStreams = (): void => {
        if (activeDecompressor) {
          try {
            activeRes?.unpipe(activeDecompressor);
            activeDecompressor.destroy();
          } catch {
            // ignore stream destroy error
          }
          activeDecompressor = undefined;
        }
        if (activeRes) {
          try {
            activeRes.destroy();
          } catch {
            // ignore response destroy error
          }
          activeRes = undefined;
        }
      };

      const finishError = (err: K8sTransportError): void => {
        if (settled) return;
        settled = true;
        teardownStreams();
        cleanup();
        reject(err);
      };

      const finishOk = (value: {
        statusCode: number;
        headers: http.IncomingHttpHeaders;
        body: string;
        bytesReceived: number;
      }): void => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      };

      const isHttps = url.protocol === 'https:';
      const requestFn = isHttps ? https.request : http.request;

      const reqOptions: https.RequestOptions = {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: params.method,
        headers: params.headers,
        agent: false,
        ...(isHttps
          ? {
              ca: auth.ca,
              cert: auth.cert,
              key: auth.key,
              rejectUnauthorized: auth.rejectUnauthorized,
            }
          : {}),
      };

      const req = requestFn(reqOptions, (res: IncomingMessage) => {
        activeRes = res;
        const statusCode = res.statusCode ?? 0;

        // Strict 3xx redirect refusal
        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          req.destroy();
          finishError(
            new K8sTransportError(
              'REDIRECT_REFUSED',
              `Kubernetes API server returned HTTP ${statusCode} redirect, which is refused.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }

        const contentLengthHeader = res.headers['content-length'];
        if (typeof contentLengthHeader === 'string') {
          const declaredLength = Number(contentLengthHeader);
          if (Number.isFinite(declaredLength) && declaredLength > params.maxBytes) {
            req.destroy();
            finishError(
              new K8sTransportError(
                'TOO_LARGE',
                `Kubernetes API response (${declaredLength} bytes) exceeds the ${params.maxBytes}-byte receive budget.`,
                statusCode,
                {
                  limit: params.maxBytes,
                  received: declaredLength,
                  ...(params.budgetStage ? { budgetStage: params.budgetStage } : {}),
                }
              )
            );
            return;
          }
        }

        const encoding = String(res.headers['content-encoding'] ?? '').toLowerCase().trim();
        let stream: NodeJS.ReadableStream = res;
        if (encoding === 'gzip') {
          const gunzip = createGunzip();
          activeDecompressor = gunzip;
          res.on('error', (err: Error) => {
            req.destroy();
            finishError(
              new K8sTransportError(
                'UNAVAILABLE',
                `Failed reading Kubernetes API response: ${redactErrorMessage(err, params.extraSecrets ?? auth.secretValues)}`,
                statusCode
              )
            );
          });
          res.pipe(gunzip);
          stream = gunzip;
        } else if (encoding === 'deflate') {
          const inflate = createInflate();
          activeDecompressor = inflate;
          res.on('error', (err: Error) => {
            req.destroy();
            finishError(
              new K8sTransportError(
                'UNAVAILABLE',
                `Failed reading Kubernetes API response: ${redactErrorMessage(err, params.extraSecrets ?? auth.secretValues)}`,
                statusCode
              )
            );
          });
          res.pipe(inflate);
          stream = inflate;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        stream.on('data', (chunk: Buffer | string) => {
          if (settled) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buf.byteLength;
          if (totalBytes > params.maxBytes) {
            req.destroy();
            finishError(
              new K8sTransportError(
                'TOO_LARGE',
                `Kubernetes API response exceeded the ${params.maxBytes}-byte receive budget.`,
                statusCode,
                {
                  limit: params.maxBytes,
                  received: totalBytes,
                  ...(params.budgetStage ? { budgetStage: params.budgetStage } : {}),
                }
              )
            );
            return;
          }
          chunks.push(buf);
        });

        stream.on('error', (err: Error) => {
          req.destroy();
          finishError(
            new K8sTransportError(
              'UNAVAILABLE',
              `Failed reading Kubernetes API response: ${redactErrorMessage(err, params.extraSecrets ?? auth.secretValues)}`,
              statusCode
            )
          );
        });

        stream.on('end', () => {
          const body = Buffer.concat(chunks, totalBytes).toString('utf8');
          finishOk({
            statusCode,
            headers: res.headers,
            body,
            bytesReceived: totalBytes,
          });
        });
      });

      this.activeRequests.add(req);

      const onAbort = (): void => {
        req.destroy();
        finishError(new K8sTransportError('CANCELLED', 'Kubernetes API request was cancelled.'));
      };
      params.signal?.addEventListener('abort', onAbort, { once: true });

      const timer = setTimeout(() => {
        req.destroy();
        finishError(
          new K8sTransportError(
            'TIMEOUT',
            `Kubernetes API request timed out after ${params.timeoutMs}ms.`
          )
        );
      }, params.timeoutMs);

      const cleanup = (): void => {
        clearTimeout(timer);
        params.signal?.removeEventListener('abort', onAbort);
        this.activeRequests.delete(req);
      };

      req.on('error', (err: Error) => {
        if (settled) return;
        const msg = redactErrorMessage(err, params.extraSecrets ?? auth.secretValues);
        finishError(
          new K8sTransportError(
            'UNAVAILABLE',
            `Kubernetes API request failed (${redactUrl(url.toString())}): ${msg}`
          )
        );
      });

      if (params.body && params.body.byteLength > 0) {
        req.write(params.body);
      }
      req.end();
    });
  }
}
