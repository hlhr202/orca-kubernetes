import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ApiErrorCode } from '../../protocol.ts';
import { redactErrorMessage } from '../security/redact.ts';
import type {
  KubeClusterConfig,
  KubeExecConfig,
  KubeUserConfig,
  KubeconfigLoader,
  KubeconfigSnapshot,
} from './loader.ts';

export const DEFAULT_EXEC_TIMEOUT_MS = 15_000;
export const DEFAULT_EXEC_CACHE_TTL_MS = 5 * 60 * 1000;
export const EXEC_EXPIRY_SKEW_MS = 15_000;
const EXEC_MAX_BUFFER_BYTES = 1024 * 1024;

export interface ResolvedClusterAuth {
  server: string;
  ca?: Buffer;
  cert?: Buffer;
  key?: Buffer;
  rejectUnauthorized: boolean;
  headers: Record<string, string>;
  authMethod: 'none' | 'mtls' | 'bearer' | 'token-file' | 'basic' | 'exec';
  cacheKey?: string;
  sourceIdentity: string;
  /** Redaction hints (never logged or returned over IPC). */
  secretValues: string[];
}

export class KubeAuthError extends Error {
  public readonly code: ApiErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(code: ApiErrorCode, message: string, details?: Record<string, unknown>) {
    super(redactErrorMessage(message));
    this.name = 'KubeAuthError';
    this.code = code;
    this.details = details;
  }
}

interface ExecCredentialCacheEntry {
  token?: string;
  cert?: Buffer;
  key?: Buffer;
  expiresAt: number;
}

export interface AuthResolverOptions {
  loader: KubeconfigLoader;
  execTimeoutMs?: number;
  defaultExecCacheTtlMs?: number;
  now?: () => number;
}

function resolveRelativeFile(filePath: string, sourceDir: string): string {
  return path.isAbsolute(filePath) ? filePath : path.resolve(sourceDir, filePath);
}

async function readMaterial(
  inlineBase64: string | undefined,
  filePath: string | undefined,
  sourceDir: string,
  label: string
): Promise<Buffer | undefined> {
  if (inlineBase64) {
    return Buffer.from(inlineBase64, 'base64');
  }
  if (filePath) {
    const resolved = resolveRelativeFile(filePath, sourceDir);
    try {
      return await readFile(resolved);
    } catch (err) {
      throw new KubeAuthError(
        'UNAUTHORIZED',
        `Failed to read ${label} from ${resolved}: ${redactErrorMessage(err)}`
      );
    }
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveExecCommandPath(command: string, sourceDir: string): string {
  if (command.includes('/') || command.includes('\\')) {
    return resolveRelativeFile(command, sourceDir);
  }
  return command;
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) {
    return promise;
  }
  if (signal.aborted) {
    return Promise.reject(new KubeAuthError('CANCELLED', 'ExecCredential plugin was cancelled.'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      reject(new KubeAuthError('CANCELLED', 'ExecCredential plugin was cancelled.'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

function runExecFile(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
  timeoutMs: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      {
        env,
        timeout: timeoutMs,
        maxBuffer: EXEC_MAX_BUFFER_BYTES,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (error) {
          const errObj = error as NodeJS.ErrnoException & { killed?: boolean };
          if (errObj.killed) {
            reject(
              new KubeAuthError(
                'TIMEOUT',
                `ExecCredential plugin "${path.basename(command)}" timed out after ${timeoutMs}ms.`
              )
            );
            return;
          }
          const detail = stderr ? `: ${redactErrorMessage(stderr.trim())}` : '';
          reject(
            new KubeAuthError(
              'UNAUTHORIZED',
              `ExecCredential plugin "${path.basename(command)}" failed${detail}`
            )
          );
          return;
        }
        resolve(stdout);
      }
    );
  });
}

export class AuthResolver {
  private readonly loader: KubeconfigLoader;
  private readonly execTimeoutMs: number;
  private readonly defaultExecCacheTtlMs: number;
  private readonly now: () => number;
  private readonly execCache = new Map<string, ExecCredentialCacheEntry>();
  private readonly execInFlight = new Map<string, Promise<ExecCredentialCacheEntry>>();

  constructor(options: AuthResolverOptions) {
    this.loader = options.loader;
    this.execTimeoutMs = options.execTimeoutMs ?? DEFAULT_EXEC_TIMEOUT_MS;
    this.defaultExecCacheTtlMs = options.defaultExecCacheTtlMs ?? DEFAULT_EXEC_CACHE_TTL_MS;
    this.now = options.now ?? (() => Date.now());
  }

  public invalidate(cacheKey?: string): void {
    if (!cacheKey) return;
    this.execCache.delete(cacheKey);
  }

  public invalidateContext(sourceIdentity: string, userName: string): void {
    this.execCache.delete(`${sourceIdentity}:${userName}`);
  }

  public clearCache(): void {
    this.execCache.clear();
  }

  public cacheSize(): number {
    return this.execCache.size;
  }

  /**
   * Lazily resolves TLS material and authentication headers for a single cluster request.
   * Performs post-auth source identity recheck after any async file/exec resolution.
   */
  public async resolveAuth(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    signal?: AbortSignal
  ): Promise<ResolvedClusterAuth> {
    const context = snapshot.contexts.get(contextName);
    if (!context) {
      throw new KubeAuthError('NOT_FOUND', `Kubernetes context "${contextName}" not found.`);
    }

    const cluster: KubeClusterConfig | undefined = snapshot.clusters.get(context.cluster);
    if (!cluster) {
      throw new KubeAuthError(
        'NOT_FOUND',
        `Cluster "${context.cluster}" referenced by context "${contextName}" not found.`
      );
    }

    let parsedServer: URL;
    try {
      parsedServer = new URL(cluster.server);
    } catch {
      throw new KubeAuthError(
        'INVALID_PARAMS',
        `Cluster "${cluster.name}" has an invalid server URL.`
      );
    }
    if (parsedServer.protocol !== 'https:' && parsedServer.protocol !== 'http:') {
      throw new KubeAuthError(
        'INVALID_PARAMS',
        `Cluster "${cluster.name}" uses unsupported protocol "${parsedServer.protocol}".`
      );
    }

    const user: KubeUserConfig | undefined = context.user
      ? snapshot.users.get(context.user)
      : undefined;

    const secretValues: string[] = [];

    const ca = await readMaterial(
      cluster.certificateAuthorityData,
      cluster.certificateAuthority,
      cluster.sourceDir,
      'certificate-authority'
    );

    let cert: Buffer | undefined;
    let key: Buffer | undefined;
    const headers: Record<string, string> = {};
    let authMethod: ResolvedClusterAuth['authMethod'] = 'none';
    let cacheKey: string | undefined;

    if (user) {
      cert = await readMaterial(
        user.clientCertificateData,
        user.clientCertificate,
        user.sourceDir,
        'client-certificate'
      );
      key = await readMaterial(
        user.clientKeyData,
        user.clientKey,
        user.sourceDir,
        'client-key'
      );
      if (cert && key) {
        authMethod = 'mtls';
      }

      if (user.exec) {
        cacheKey = `${snapshot.sourceIdentity}:${user.name}`;
        const execCred = await this.resolveExecCredential(
          cacheKey,
          user.exec,
          user.sourceDir,
          cluster,
          signal
        );
        if (execCred.token) {
          headers.Authorization = `Bearer ${execCred.token}`;
          secretValues.push(execCred.token);
        }
        if (execCred.cert && execCred.key) {
          cert = execCred.cert;
          key = execCred.key;
        }
        authMethod = 'exec';
      } else if (user.tokenFile) {
        const resolvedTokenFile = resolveRelativeFile(user.tokenFile, user.sourceDir);
        let tokenContent: string;
        try {
          tokenContent = (await readFile(resolvedTokenFile, 'utf8')).trim();
        } catch (err) {
          throw new KubeAuthError(
            'UNAUTHORIZED',
            `Failed to read tokenFile "${resolvedTokenFile}": ${redactErrorMessage(err)}`
          );
        }
        if (!tokenContent) {
          throw new KubeAuthError(
            'UNAUTHORIZED',
            `tokenFile "${resolvedTokenFile}" is empty.`
          );
        }
        headers.Authorization = `Bearer ${tokenContent}`;
        secretValues.push(tokenContent);
        authMethod = 'token-file';
      } else if (user.token) {
        headers.Authorization = `Bearer ${user.token}`;
        secretValues.push(user.token);
        authMethod = 'bearer';
      } else if (user.username !== undefined && user.password !== undefined) {
        const encoded = Buffer.from(`${user.username}:${user.password}`, 'utf8').toString('base64');
        headers.Authorization = `Basic ${encoded}`;
        if (user.password) secretValues.push(user.password);
        secretValues.push(encoded);
        authMethod = 'basic';
      }
    }

    // Always verify source identity after resolving TLS/credential material
    const stillValid = await this.loader.verifySourceIdentity(snapshot);
    if (!stillValid) {
      if (cacheKey) {
        this.execCache.delete(cacheKey);
      }
      throw new KubeAuthError(
        'EXPIRED',
        'Kubeconfig source changed during authentication. Refresh explorer state before retrying.'
      );
    }

    return {
      server: cluster.server.replace(/\/+$/, ''),
      ca,
      cert,
      key,
      rejectUnauthorized: !cluster.insecureSkipTlsVerify,
      headers,
      authMethod,
      cacheKey,
      sourceIdentity: snapshot.sourceIdentity,
      secretValues,
    };
  }

  private async resolveExecCredential(
    cacheKey: string,
    execCfg: KubeExecConfig,
    sourceDir: string,
    cluster: KubeClusterConfig,
    signal?: AbortSignal
  ): Promise<ExecCredentialCacheEntry> {
    if (execCfg.interactiveMode === 'Always') {
      throw new KubeAuthError(
        'UNAUTHORIZED',
        'Interactive-only ExecCredential plugins (interactiveMode: Always) are not supported in non-interactive worker mode.'
      );
    }

    if (signal?.aborted) {
      throw new KubeAuthError('CANCELLED', 'ExecCredential plugin was cancelled.');
    }

    const nowMs = this.now();
    const cached = this.execCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached;
    }

    const existingFlight = this.execInFlight.get(cacheKey);
    if (existingFlight) {
      return raceWithAbort(existingFlight, signal);
    }

    // Decouple shared single-flight execFile from caller AbortSignal so cancelling
    // caller A never aborts caller B sharing the same in-flight ExecCredential call.
    const promise = (async (): Promise<ExecCredentialCacheEntry> => {
      const apiVersion = execCfg.apiVersion ?? 'client.authentication.k8s.io/v1';
      const execInfo: Record<string, unknown> = {
        apiVersion,
        kind: 'ExecCredential',
        spec: {
          interactive: false,
          ...(execCfg.provideClusterInfo
            ? {
                cluster: {
                  server: cluster.server,
                  ...(cluster.insecureSkipTlsVerify ? { insecureSkipTLSVerify: true } : {}),
                },
              }
            : {}),
        },
      };

      const env: NodeJS.ProcessEnv = {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        LANG: process.env.LANG,
        KUBERNETES_EXEC_INFO: JSON.stringify(execInfo),
      };
      if (execCfg.env) {
        for (const item of execCfg.env) {
          env[item.name] = item.value;
        }
      }

      const command = resolveExecCommandPath(execCfg.command, sourceDir);
      const args = execCfg.args ?? [];
      const stdout = await runExecFile(command, args, env, this.execTimeoutMs);

      let parsed: unknown;
      try {
        parsed = JSON.parse(stdout);
      } catch {
        throw new KubeAuthError(
          'UNAUTHORIZED',
          `ExecCredential plugin "${path.basename(command)}" returned invalid JSON.`
        );
      }

      if (!isRecord(parsed) || parsed.kind !== 'ExecCredential' || !isRecord(parsed.status)) {
        throw new KubeAuthError(
          'UNAUTHORIZED',
          `ExecCredential plugin "${path.basename(command)}" did not return a valid ExecCredential status.`
        );
      }

      const status = parsed.status;
      const token =
        typeof status.token === 'string' && status.token.trim().length > 0
          ? status.token.trim()
          : undefined;
      const certData =
        typeof status.clientCertificateData === 'string' && status.clientCertificateData.trim().length > 0
          ? Buffer.from(status.clientCertificateData, 'utf8')
          : undefined;
      const keyData =
        typeof status.clientKeyData === 'string' && status.clientKeyData.trim().length > 0
          ? Buffer.from(status.clientKeyData, 'utf8')
          : undefined;

      if (!token && !(certData && keyData)) {
        throw new KubeAuthError(
          'UNAUTHORIZED',
          `ExecCredential plugin "${path.basename(command)}" returned neither token nor client certificate data.`
        );
      }

      const currentNow = this.now();
      let expiresAt = currentNow + this.defaultExecCacheTtlMs;
      if (typeof status.expirationTimestamp === 'string') {
        const parsedExp = Date.parse(status.expirationTimestamp);
        if (Number.isFinite(parsedExp)) {
          expiresAt = Math.min(expiresAt, parsedExp - EXEC_EXPIRY_SKEW_MS);
        }
      }

      const entry: ExecCredentialCacheEntry = {
        token,
        cert: certData,
        key: keyData,
        expiresAt,
      };

      if (expiresAt > currentNow) {
        this.execCache.set(cacheKey, entry);
      }
      return entry;
    })();

    this.execInFlight.set(cacheKey, promise);
    const cleanupFlight = (): void => {
      if (this.execInFlight.get(cacheKey) === promise) {
        this.execInFlight.delete(cacheKey);
      }
    };
    promise.then(cleanupFlight, cleanupFlight);

    return raceWithAbort(promise, signal);
  }
}
