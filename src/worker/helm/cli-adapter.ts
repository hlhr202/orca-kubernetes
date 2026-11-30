import { execFile, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmod, lstat, realpath, unlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import { K8sTransportError } from '../k8s/transport.ts';
import type { AuthResolver } from '../kubeconfig/auth.ts';
import { expandHomePath, type KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';

export const DEFAULT_HELM_TIMEOUT_MS = 30_000;
export const DEFAULT_MINIKUBE_TIMEOUT_MS = 45_000;
export const MAX_CLI_OUTPUT_BYTES = 700 * 1024;
export const MAX_LOCAL_YAML_BYTES = 1024 * 1024;

const RELEASE_NAME_RE = /^[a-z0-9](?:[-a-z0-9]{0,51}[a-z0-9])?$/;
const NAMESPACE_RE = /^[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?$/;
const CHART_NAME_RE = /^[a-z0-9](?:[-a-z0-9]{0,62}[a-z0-9])?$/;
const VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/;
const PROFILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const REPO_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const TEMPLATE_FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}\.(?:ya?ml|tpl)$/;
const UNSAFE_ARG_CHAR_RE = /[\0\r\n]/;

export interface HelmCliRunOptions {
  binaryPath?: string;
  cwd?: string;
  env?: Record<string, string | undefined>;
  stdinText?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
  allowNonZeroExit?: boolean;
  extraSecrets?: readonly string[];
  signal?: AbortSignal;
}

export interface HelmCliRunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  truncated: boolean;
  binary: string;
}

export interface LocalPathValidationOptions {
  mustExist?: boolean;
  expectDir?: boolean;
  expectFile?: boolean;
  rejectSymlink?: boolean;
  homeDir?: string;
  maxBytes?: number;
  label?: string;
}

export interface ValidatedLocalPath {
  originalPath: string;
  resolvedPath: string;
  realPath: string;
  exists: boolean;
}

/**
 * Rejects empty values, leading `-` flags (option injection), null bytes, and CR/LF.
 */
export function assertSafeCliArg(value: string, label: string, pattern?: RegExp): string {
  if (typeof value !== 'string') {
    throw new K8sTransportError('INVALID_PARAMS', `${label} must be a non-empty string.`, 400);
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('-') || UNSAFE_ARG_CHAR_RE.test(trimmed)) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      `Invalid ${label} argument: value must not be empty, start with "-", or contain control characters.`,
      400
    );
  }
  if (pattern && !pattern.test(trimmed)) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      `Invalid ${label} argument "${trimmed.slice(0, 64)}".`,
      400
    );
  }
  return trimmed;
}

export function assertSafeReleaseName(name: string): string {
  return assertSafeCliArg(name, 'releaseName', RELEASE_NAME_RE);
}

export function assertSafeNamespace(namespace: string): string {
  return assertSafeCliArg(namespace, 'namespace', NAMESPACE_RE);
}

export function assertSafeChartName(name: string): string {
  return assertSafeCliArg(name, 'chartName', CHART_NAME_RE);
}

export function assertSafeVersion(version: string): string {
  return assertSafeCliArg(version, 'version', VERSION_RE);
}

export function assertSafeProfileName(profile: string): string {
  return assertSafeCliArg(profile, 'profile', PROFILE_RE);
}

export function assertSafeRepoName(repoName: string): string {
  return assertSafeCliArg(repoName, 'repoName', REPO_NAME_RE);
}

export function assertSafeTemplateFileName(fileName: string): string {
  const safe = assertSafeCliArg(fileName, 'templateName', TEMPLATE_FILE_RE);
  if (safe.includes('/') || safe.includes('\\') || safe.includes('..')) {
    throw new K8sTransportError('INVALID_PARAMS', 'templateName must be a plain filename without path separators.', 400);
  }
  return safe;
}

export function assertSafeChartRef(chartRef: string): string {
  const safe = assertSafeCliArg(chartRef, 'chartRef');
  if (/\s/.test(safe) || /[;&|`$<>]/.test(safe)) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      'Invalid chartRef: whitespace and shell metacharacters are not allowed.',
      400
    );
  }
  return safe;
}

export function assertSafeBinaryPath(binaryPath: string, toolLabel: string): string {
  const safe = assertSafeCliArg(binaryPath, `${toolLabel}Path`);
  if (safe.length > 512) {
    throw new K8sTransportError('INVALID_PARAMS', `${toolLabel} binary path is too long.`, 400);
  }
  return safe;
}

export function truncateUtf8Text(
  text: string,
  maxBytes: number
): { text: string; truncated: boolean } {
  const buf = Buffer.from(text, 'utf8');
  if (buf.byteLength <= maxBytes) {
    return { text, truncated: false };
  }
  const suffix = '\n... [truncated to stay within safe IPC byte budget]';
  const suffixBytes = Buffer.byteLength(suffix, 'utf8');
  const limit = Math.max(0, maxBytes - suffixBytes);
  let slice = buf.subarray(0, limit).toString('utf8');
  // Strip any incomplete trailing UTF-8 replacement character
  while (slice.endsWith('\uFFFD')) {
    slice = slice.slice(0, -1);
  }
  return { text: `${slice}${suffix}`, truncated: true };
}

export function assertJsonWithinIpcBudget(
  payload: unknown,
  maxBytes: number = MAX_RESPONSE_BYTES
): number {
  const bytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  if (bytes > maxBytes) {
    throw new K8sTransportError(
      'TOO_LARGE',
      `Serialized response (${bytes} bytes) exceeded the ${Math.floor(maxBytes / 1024)} KiB IPC budget.`,
      413
    );
  }
  return bytes;
}

/**
 * Validates local filesystem paths for Helm authoring/inspection:
 * - Rejects leading `-`, null bytes, CR/LF
 * - Optionally refuses symlinks via `lstat`
 * - Resolves realpath on existing targets or nearest existing parent
 * - Optionally enforces max file size
 */
export async function validateLocalPath(
  rawPath: string,
  options: LocalPathValidationOptions = {}
): Promise<ValidatedLocalPath> {
  const label = options.label ?? 'path';
  const safeRaw = assertSafeCliArg(rawPath, label);
  const home = options.homeDir ?? homedir();
  const resolvedPath = path.resolve(expandHomePath(safeRaw, home));

  let info;
  try {
    info = await lstat(resolvedPath);
  } catch {
    if (options.mustExist) {
      throw new K8sTransportError('NOT_FOUND', `${label} does not exist: ${resolvedPath}`, 404);
    }
    const parentDir = path.dirname(resolvedPath);
    let realParent: string;
    try {
      const parentLstat = await lstat(parentDir);
      if (options.rejectSymlink && parentLstat.isSymbolicLink()) {
        throw new K8sTransportError(
          'FORBIDDEN',
          `Refusing to write inside symlinked parent directory for ${label}.`,
          403
        );
      }
      realParent = await realpath(parentDir);
    } catch (err) {
      if (err instanceof K8sTransportError) throw err;
      throw new K8sTransportError('NOT_FOUND', `Parent directory for ${label} does not exist: ${parentDir}`, 404);
    }
    return {
      originalPath: safeRaw,
      resolvedPath,
      realPath: path.join(realParent, path.basename(resolvedPath)),
      exists: false,
    };
  }

  if (options.rejectSymlink && info.isSymbolicLink()) {
    throw new K8sTransportError('FORBIDDEN', `Refusing to access symlinked ${label}: ${resolvedPath}`, 403);
  }

  const realTarget = await realpath(resolvedPath);
  const realStat = info.isSymbolicLink() ? await lstat(realTarget) : info;

  if (options.expectDir && !realStat.isDirectory()) {
    throw new K8sTransportError('INVALID_PARAMS', `${label} must be a directory: ${resolvedPath}`, 400);
  }
  if (options.expectFile && !realStat.isFile()) {
    throw new K8sTransportError('INVALID_PARAMS', `${label} must be a regular file: ${resolvedPath}`, 400);
  }
  if (options.maxBytes !== undefined && realStat.isFile() && realStat.size > options.maxBytes) {
    throw new K8sTransportError(
      'TOO_LARGE',
      `${label} (${realStat.size} bytes) exceeds the ${Math.floor(options.maxBytes / 1024)} KiB limit.`,
      413
    );
  }

  return {
    originalPath: safeRaw,
    resolvedPath,
    realPath: realTarget,
    exists: true,
  };
}

function escapesBaseDir(rel: string): boolean {
  return rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel);
}

/**
 * Ensures `relPath` resolves strictly inside `baseRealDir` without `..` traversal or symlink escape.
 */
export async function validatePathInsideBase(
  baseRealDir: string,
  relPath: string,
  options: {
    mustExist?: boolean;
    expectFile?: boolean;
    rejectSymlink?: boolean;
    maxBytes?: number;
    label?: string;
  } = {}
): Promise<ValidatedLocalPath> {
  const label = options.label ?? 'relative path';
  const safeRel = assertSafeCliArg(relPath, label);
  if (path.isAbsolute(safeRel)) {
    throw new K8sTransportError('INVALID_PARAMS', `${label} must be relative to the chart directory.`, 400);
  }
  const joined = path.resolve(baseRealDir, safeRel);
  const relativeCheck = path.relative(baseRealDir, joined);
  if (escapesBaseDir(relativeCheck)) {
    throw new K8sTransportError('FORBIDDEN', `${label} escapes the chart directory.`, 403);
  }

  const validated = await validateLocalPath(joined, {
    mustExist: options.mustExist,
    expectFile: options.expectFile ?? options.mustExist,
    rejectSymlink: options.rejectSymlink ?? true,
    maxBytes: options.maxBytes,
    label,
  });

  const realRel = path.relative(baseRealDir, validated.realPath);
  if (escapesBaseDir(realRel)) {
    throw new K8sTransportError('FORBIDDEN', `${label} resolves outside the chart directory.`, 403);
  }

  return validated;
}

export interface HelmCliAdapterOptions {
  authResolver?: AuthResolver;
  baseEnv?: Record<string, string | undefined>;
  tempDir?: string;
}

/**
 * Safe fixed-argument `execFile` (`shell: false`) adapter for `helm` and `minikube`.
 * - Rejects leading-`-` option injection and null bytes.
 * - Reports missing binaries cleanly as `UNAVAILABLE` without auto-installing.
 * - Isolates server-side Helm credentials via restricted child env (`HELM_KUBEAPISERVER`,
 *   `HELM_KUBETOKEN`, `HELM_KUBEINSECURE_SKIP_TLS_VERIFY`, optional ephemeral `0o600`
 *   public-CA-only `HELM_KUBECAFILE` deleted in `finally {}`, or existing read-only `KUBECONFIG`
 *   for file-backed mTLS). NEVER writes tokens, private keys, or credential-bearing kubeconfigs
 *   to temp files.
 * - Streams `valuesYaml` over stdin (`-f -`), NEVER writing values to temp files.
 */
export class HelmCliAdapter {
  private readonly authResolver?: AuthResolver;
  private readonly baseEnv: Record<string, string | undefined>;
  private readonly tempDir: string;
  private readonly activeChildren = new Set<ChildProcess>();

  constructor(options: HelmCliAdapterOptions = {}) {
    this.authResolver = options.authResolver;
    this.baseEnv = options.baseEnv ?? process.env;
    this.tempDir = options.tempDir ?? tmpdir();
  }

  public close(): void {
    for (const child of this.activeChildren) {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore termination errors
      }
    }
    this.activeChildren.clear();
  }

  public async runHelm(args: string[], options: HelmCliRunOptions = {}): Promise<HelmCliRunResult> {
    const binary = options.binaryPath?.trim()
      ? assertSafeBinaryPath(options.binaryPath, 'helm')
      : 'helm';
    return this.runBinary('helm', binary, args, {
      ...options,
      timeoutMs: options.timeoutMs ?? DEFAULT_HELM_TIMEOUT_MS,
    });
  }

  public async runMinikube(args: string[], options: HelmCliRunOptions = {}): Promise<HelmCliRunResult> {
    const binary = options.binaryPath?.trim()
      ? assertSafeBinaryPath(options.binaryPath, 'minikube')
      : 'minikube';
    return this.runBinary('minikube', binary, args, {
      ...options,
      timeoutMs: options.timeoutMs ?? DEFAULT_MINIKUBE_TIMEOUT_MS,
    });
  }

  /**
   * Executes a server-side Helm command (`dryRun`, `install`, `rollback`, `uninstall`)
   * with strict credential isolation:
   * - Token / exec-token / none: passes `HELM_KUBEAPISERVER`, `HELM_KUBETOKEN`,
   *   `HELM_KUBEINSECURE_SKIP_TLS_VERIFY`, and public CA via existing file or ephemeral `0o600` CA-only PEM.
   * - File-backed mTLS: passes existing read-only `KUBECONFIG` + `--kube-context <context>` ONLY if
   *   `snapshot.existingSources.length > 0`.
   * - NEVER writes bearer tokens, private keys, or credential-bearing kubeconfigs to temp files.
   */
  public async runHelmWithClusterAuth(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    args: string[],
    options: HelmCliRunOptions = {}
  ): Promise<HelmCliRunResult> {
    const safeContext = assertSafeCliArg(contextName, 'context');
    const ctx = snapshot.contexts.get(safeContext);
    if (!ctx) {
      throw new K8sTransportError('NOT_FOUND', `Kubernetes context "${safeContext}" not found.`, 404);
    }
    const cluster = snapshot.clusters.get(ctx.cluster);
    if (!cluster) {
      throw new K8sTransportError(
        'NOT_FOUND',
        `Cluster "${ctx.cluster}" referenced by context "${safeContext}" not found.`,
        404
      );
    }
    const user = ctx.user ? snapshot.users.get(ctx.user) : undefined;

    const childEnv: Record<string, string | undefined> = { ...(options.env ?? {}) };
    const finalArgs = [...args];
    const extraSecrets: string[] = [...(options.extraSecrets ?? [])];
    let tempCaFile: string | undefined;

    const usesFileBackedMtls = Boolean(
      user && (user.clientCertificate || user.clientKey || user.clientCertificateData || user.clientKeyData)
    );
    const usesBasicAuth = Boolean(user && user.username !== undefined && user.password !== undefined);
    // Neutralizes client-go default fallback to `$HOME/.kube/config` on env-var auth paths.
    const isolatedEmptyKubeconfig = path.join(this.tempDir, 'orca-k8s-no-kubeconfig');

    try {
      if (this.authResolver) {
        const resolved = await this.authResolver.resolveAuth(snapshot, safeContext, options.signal);
        for (const s of resolved.secretValues) {
          if (s) extraSecrets.push(s);
        }

        const authHeader = resolved.headers.Authorization;
        const isBasic = Boolean(authHeader && authHeader.startsWith('Basic '));

        if (resolved.cert && resolved.key) {
          // NEVER write private keys or credential-bearing kubeconfigs to temp files!
          if (snapshot.existingSources.length === 0) {
            throw new K8sTransportError(
              'UNAVAILABLE',
              'mTLS client private keys are never written to temporary files; provide a file-backed kubeconfig for server-side Helm operations.',
              503
            );
          }
          childEnv.KUBECONFIG = snapshot.existingSources.join(path.delimiter);
          finalArgs.push('--kube-context', safeContext);
        } else if (isBasic) {
          // Basic auth is not supported via HELM_KUBETOKEN; fail closed unless a file-backed kubeconfig exists.
          if (snapshot.existingSources.length === 0) {
            throw new K8sTransportError(
              'UNAVAILABLE',
              'Basic authentication credentials are never written to temporary files; provide a file-backed kubeconfig for server-side Helm operations.',
              503
            );
          }
          childEnv.KUBECONFIG = snapshot.existingSources.join(path.delimiter);
          finalArgs.push('--kube-context', safeContext);
        } else {
          // Restricted env-var isolation: neutralize KUBECONFIG so client-go never reads ~/.kube/config!
          childEnv.KUBECONFIG = isolatedEmptyKubeconfig;
          childEnv.HELM_KUBEAPISERVER = resolved.server;
          if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.slice('Bearer '.length).trim();
            if (token) {
              childEnv.HELM_KUBETOKEN = token;
              extraSecrets.push(token);
            }
          }

          if (!resolved.rejectUnauthorized) {
            childEnv.HELM_KUBEINSECURE_SKIP_TLS_VERIFY = 'true';
          } else if (cluster.certificateAuthority) {
            const caPath = path.isAbsolute(cluster.certificateAuthority)
              ? cluster.certificateAuthority
              : path.resolve(cluster.sourceDir, cluster.certificateAuthority);
            childEnv.HELM_KUBECAFILE = caPath;
          } else if (resolved.ca) {
            // Ephemeral exclusive-create 0o600 temp file containing ONLY the public CA certificate PEM
            tempCaFile = path.join(this.tempDir, `orca-helm-ca-${randomBytes(12).toString('hex')}.crt`);
            await writeFile(tempCaFile, resolved.ca, { mode: 0o600, flag: 'wx' });
            await chmod(tempCaFile, 0o600);
            childEnv.HELM_KUBECAFILE = tempCaFile;
          }
        }
      } else if (usesFileBackedMtls || usesBasicAuth) {
        if (snapshot.existingSources.length === 0) {
          throw new K8sTransportError(
            'UNAVAILABLE',
            'File-backed kubeconfig sources are required for mTLS/Basic auth server-side Helm commands.',
            503
          );
        }
        childEnv.KUBECONFIG = snapshot.existingSources.join(path.delimiter);
        finalArgs.push('--kube-context', safeContext);
      } else {
        childEnv.KUBECONFIG = isolatedEmptyKubeconfig;
        childEnv.HELM_KUBEAPISERVER = cluster.server.replace(/\/+$/, '');
        if (user?.token) {
          childEnv.HELM_KUBETOKEN = user.token;
          extraSecrets.push(user.token);
        }
        if (cluster.insecureSkipTlsVerify) {
          childEnv.HELM_KUBEINSECURE_SKIP_TLS_VERIFY = 'true';
        }
      }

      return await this.runHelm(finalArgs, {
        ...options,
        env: childEnv,
        extraSecrets,
      });
    } finally {
      if (tempCaFile) {
        await unlink(tempCaFile).catch(() => {
          // ignore cleanup failure
        });
      }
    }
  }

  private buildMinimalEnv(overrides?: Record<string, string | undefined>): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {};
    for (const key of ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TMPDIR', 'TEMP', 'TMP']) {
      if (this.baseEnv[key] !== undefined) {
        env[key] = this.baseEnv[key];
      }
    }
    if (overrides) {
      for (const [k, v] of Object.entries(overrides)) {
        if (v === undefined) {
          delete env[k];
        } else {
          env[k] = v;
        }
      }
    }
    return env;
  }

  private runBinary(
    tool: 'helm' | 'minikube',
    binary: string,
    args: string[],
    options: HelmCliRunOptions
  ): Promise<HelmCliRunResult> {
    const timeoutMs = options.timeoutMs ?? DEFAULT_HELM_TIMEOUT_MS;
    const maxBytes = options.maxOutputBytes ?? MAX_CLI_OUTPUT_BYTES;
    const extraSecrets = options.extraSecrets ?? [];

    if (options.signal?.aborted) {
      return Promise.reject(new K8sTransportError('CANCELLED', `${tool} command was cancelled.`));
    }

    const env = this.buildMinimalEnv(options.env);

    return new Promise<HelmCliRunResult>((resolve, reject) => {
      let settled = false;
      const finishError = (err: K8sTransportError): void => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener('abort', onAbort);
        reject(err);
      };

      const finishOk = (res: HelmCliRunResult): void => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener('abort', onAbort);
        resolve(res);
      };

      const child = execFile(
        binary,
        args,
        {
          cwd: options.cwd,
          env,
          timeout: timeoutMs,
          maxBuffer: maxBytes * 2,
          windowsHide: true,
          shell: false,
        },
        (error, stdout, stderr) => {
          this.activeChildren.delete(child);
          const rawStdout = redactText(String(stdout ?? ''), extraSecrets);
          const rawStderr = redactText(String(stderr ?? ''), extraSecrets);
          const boundedStdout = truncateUtf8Text(rawStdout, maxBytes);
          const boundedStderr = truncateUtf8Text(rawStderr, Math.min(maxBytes, 128 * 1024));

          if (error) {
            const errObj = error as NodeJS.ErrnoException & {
              killed?: boolean;
              signal?: string;
              code?: string | number;
            };
            if (options.signal?.aborted) {
              finishError(new K8sTransportError('CANCELLED', `${tool} command was cancelled.`));
              return;
            }
            if (errObj.code === 'ENOENT' || errObj.code === 'EACCES') {
              const hint =
                tool === 'helm'
                  ? 'Configure settings.helmPath or install helm on PATH.'
                  : 'Install minikube on PATH to manage local Minikube contexts.';
              finishError(
                new K8sTransportError(
                  'UNAVAILABLE',
                  `${tool} binary "${binary}" is not available. ${hint}`,
                  503,
                  { tool, binary, reason: errObj.code }
                )
              );
              return;
            }
            if (errObj.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') {
              finishError(
                new K8sTransportError(
                  'TOO_LARGE',
                  `${tool} output exceeded the ${Math.floor(maxBytes / 1024)} KiB output limit.`,
                  413
                )
              );
              return;
            }
            if (errObj.killed) {
              finishError(
                new K8sTransportError(
                  'TIMEOUT',
                  `${tool} command timed out after ${timeoutMs}ms.`,
                  504
                )
              );
              return;
            }

            const exitCode = typeof errObj.code === 'number' ? errObj.code : 1;
            if (options.allowNonZeroExit) {
              finishOk({
                stdout: boundedStdout.text,
                stderr: boundedStderr.text,
                exitCode,
                truncated: boundedStdout.truncated || boundedStderr.truncated,
                binary,
              });
              return;
            }

            const detail =
              boundedStderr.text.trim() ||
              boundedStdout.text.trim() ||
              redactErrorMessage(error, extraSecrets);
            finishError(
              new K8sTransportError(
                'UNAVAILABLE',
                `${tool} exited with code ${exitCode}: ${detail}`,
                undefined,
                { tool, exitCode }
              )
            );
            return;
          }

          finishOk({
            stdout: boundedStdout.text,
            stderr: boundedStderr.text,
            exitCode: 0,
            truncated: boundedStdout.truncated || boundedStderr.truncated,
            binary,
          });
        }
      );

      this.activeChildren.add(child);

      if (child.stdin) {
        child.stdin.on('error', () => {
          // ignore EPIPE if child exits before reading full stdin
        });
        if (options.stdinText !== undefined) {
          child.stdin.end(options.stdinText, 'utf8');
        } else {
          child.stdin.end();
        }
      }

      const onAbort = (): void => {
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
        finishError(new K8sTransportError('CANCELLED', `${tool} command was cancelled.`));
      };
      options.signal?.addEventListener('abort', onAbort, { once: true });
    });
  }
}
