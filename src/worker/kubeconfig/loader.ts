import { createHmac, randomBytes } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { ContextSummary, KubeconfigWarning } from '../../shared/tree-types.ts';
import { redactErrorMessage } from '../security/redact.ts';

export interface KubeExecEnvVar {
  name: string;
  value: string;
}

export interface KubeExecConfig {
  apiVersion?: string;
  command: string;
  args?: string[];
  env?: KubeExecEnvVar[];
  interactiveMode?: string;
  provideClusterInfo?: boolean;
}

export interface KubeClusterConfig {
  name: string;
  server: string;
  certificateAuthority?: string;
  certificateAuthorityData?: string;
  insecureSkipTlsVerify?: boolean;
  sourcePath: string;
  sourceDir: string;
}

export interface KubeUserConfig {
  name: string;
  token?: string;
  tokenFile?: string;
  username?: string;
  password?: string;
  clientCertificate?: string;
  clientCertificateData?: string;
  clientKey?: string;
  clientKeyData?: string;
  exec?: KubeExecConfig;
  sourcePath: string;
  sourceDir: string;
}

export interface KubeContextConfig {
  name: string;
  cluster: string;
  user: string;
  namespace?: string;
  sourcePath: string;
  sourceDir: string;
}

export interface KubeconfigSourceMeta {
  path: string;
  exists: boolean;
  mtimeMs: number;
  size: number;
}

export interface KubeconfigSnapshot {
  discoveryMode: 'settings' | 'env' | 'default';
  candidatePaths: string[];
  sources: KubeconfigSourceMeta[];
  existingSources: string[];
  currentContext?: string;
  activeContext?: string;
  activeNamespace?: string;
  contexts: Map<string, KubeContextConfig>;
  clusters: Map<string, KubeClusterConfig>;
  users: Map<string, KubeUserConfig>;
  warnings: KubeconfigWarning[];
  sourceIdentity: string;
  identityEpoch: string;
}

export interface DiscoverKubeconfigOptions {
  settingsKubeconfigPath?: string;
  env?: Record<string, string | undefined>;
  homeDir?: string;
  delimiter?: string;
  suppressWarnings?: boolean;
  activeContextOverride?: string;
  activeNamespaceOverride?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function expandHomePath(rawPath: string, homeDir: string): string {
  if (rawPath === '~') {
    return homeDir;
  }
  if (rawPath.startsWith('~/') || rawPath.startsWith('~\\')) {
    return path.join(homeDir, rawPath.slice(2));
  }
  return rawPath;
}

export function splitKubeconfigPaths(
  raw: string,
  homeDir: string = homedir(),
  delimiter: string = path.delimiter
): string[] {
  if (!raw || typeof raw !== 'string') {
    return [];
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(delimiter)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const expanded = path.resolve(expandHomePath(trimmed, homeDir));
    if (!seen.has(expanded)) {
      seen.add(expanded);
      out.push(expanded);
    }
  }
  return out;
}

export function isMinikubeContext(
  contextName: string,
  clusterName?: string,
  server?: string
): boolean {
  const ctxLower = contextName.toLowerCase();
  const clusterLower = (clusterName ?? '').toLowerCase();
  if (
    ctxLower === 'minikube' ||
    ctxLower.startsWith('minikube-') ||
    clusterLower === 'minikube' ||
    clusterLower.startsWith('minikube-')
  ) {
    return true;
  }
  if (server && /192\.168\.49\.\d+/.test(server)) {
    return true;
  }
  return false;
}

function parseExecConfig(raw: unknown): KubeExecConfig | undefined {
  if (!isRecord(raw)) return undefined;
  const command = asNonEmptyString(raw.command);
  if (!command) return undefined;

  const args = Array.isArray(raw.args)
    ? raw.args.filter((item): item is string => typeof item === 'string')
    : undefined;

  let env: KubeExecEnvVar[] | undefined;
  if (Array.isArray(raw.env)) {
    env = [];
    for (const entry of raw.env) {
      if (isRecord(entry) && typeof entry.name === 'string' && typeof entry.value === 'string') {
        env.push({ name: entry.name, value: entry.value });
      }
    }
  }

  return {
    apiVersion: asNonEmptyString(raw.apiVersion),
    command,
    args,
    env,
    interactiveMode: asNonEmptyString(raw.interactiveMode),
    provideClusterInfo: raw.provideClusterInfo === true,
  };
}

export class KubeconfigLoader {
  private readonly hmacKey: Buffer;

  constructor(hmacKey?: Buffer) {
    this.hmacKey = hmacKey ?? randomBytes(32);
  }

  public computeSourceIdentity(sources: ReadonlyArray<KubeconfigSourceMeta>): string {
    const hmac = createHmac('sha256', this.hmacKey);
    for (const src of sources) {
      hmac.update(`${src.path}|${src.exists ? '1' : '0'}|${src.mtimeMs}|${src.size}\n`);
    }
    return hmac.digest('hex').slice(0, 24);
  }

  public computeIdentityEpoch(
    discoveryMode: KubeconfigSnapshot['discoveryMode'],
    sourceIdentity: string,
    activeContext?: string,
    activeNamespace?: string
  ): string {
    const hmac = createHmac('sha256', this.hmacKey);
    hmac.update(`mode=${discoveryMode}\n`);
    hmac.update(`src=${sourceIdentity}\n`);
    hmac.update(`ctx=${activeContext ?? ''}\n`);
    hmac.update(`ns=${activeNamespace ?? ''}\n`);
    return `k8s-${hmac.digest('hex').slice(0, 24)}`;
  }

  /**
   * Re-stats the kubeconfig candidate paths from a snapshot and verifies whether
   * any source file appeared, disappeared, or changed mtime/size.
   */
  public async verifySourceIdentity(snapshot: KubeconfigSnapshot): Promise<boolean> {
    const freshMeta: KubeconfigSourceMeta[] = [];
    for (const candidate of snapshot.candidatePaths) {
      try {
        const info = await stat(candidate);
        freshMeta.push({
          path: candidate,
          exists: info.isFile(),
          mtimeMs: Math.trunc(info.mtimeMs),
          size: info.size,
        });
      } catch {
        freshMeta.push({
          path: candidate,
          exists: false,
          mtimeMs: 0,
          size: 0,
        });
      }
    }
    return this.computeSourceIdentity(freshMeta) === snapshot.sourceIdentity;
  }

  /**
   * Discovers and merges kubeconfig files strictly lazily:
   * NEVER reads client keys, certs, tokenFiles, or runs ExecCredential plugins.
   */
  public async discover(options: DiscoverKubeconfigOptions = {}): Promise<KubeconfigSnapshot> {
    const env = options.env ?? process.env;
    const homeDir = options.homeDir ?? homedir();
    const delimiter = options.delimiter ?? path.delimiter;

    let discoveryMode: KubeconfigSnapshot['discoveryMode'];
    let candidatePaths: string[];

    const settingsPathRaw = options.settingsKubeconfigPath?.trim() ?? '';
    const envKubeconfigRaw = env.KUBECONFIG?.trim() ?? '';

    if (settingsPathRaw.length > 0) {
      discoveryMode = 'settings';
      candidatePaths = splitKubeconfigPaths(settingsPathRaw, homeDir, delimiter);
    } else if (envKubeconfigRaw.length > 0) {
      // Explicit KUBECONFIG must NEVER fall back to ~/.kube/config when missing.
      discoveryMode = 'env';
      candidatePaths = splitKubeconfigPaths(envKubeconfigRaw, homeDir, delimiter);
    } else {
      discoveryMode = 'default';
      candidatePaths = [path.resolve(path.join(homeDir, '.kube', 'config'))];
    }

    const sources: KubeconfigSourceMeta[] = [];
    const existingSources: string[] = [];
    const warnings: KubeconfigWarning[] = [];
    const contexts = new Map<string, KubeContextConfig>();
    const clusters = new Map<string, KubeClusterConfig>();
    const users = new Map<string, KubeUserConfig>();
    let currentContext: string | undefined;

    for (const filePath of candidatePaths) {
      let info;
      try {
        info = await stat(filePath);
      } catch {
        sources.push({ path: filePath, exists: false, mtimeMs: 0, size: 0 });
        if (discoveryMode !== 'default') {
          warnings.push({
            code: 'KUBECONFIG_MISSING',
            message: `Kubeconfig file not found: ${filePath}`,
            source: filePath,
          });
        }
        continue;
      }

      if (!info.isFile()) {
        sources.push({ path: filePath, exists: false, mtimeMs: 0, size: 0 });
        warnings.push({
          code: 'KUBECONFIG_NOT_FILE',
          message: `Kubeconfig path is not a regular file: ${filePath}`,
          source: filePath,
        });
        continue;
      }

      sources.push({
        path: filePath,
        exists: true,
        mtimeMs: Math.trunc(info.mtimeMs),
        size: info.size,
      });
      existingSources.push(filePath);

      let rawContent: string;
      try {
        rawContent = await readFile(filePath, 'utf8');
      } catch (err) {
        warnings.push({
          code: 'KUBECONFIG_READ_ERROR',
          message: `Failed to read kubeconfig ${filePath}: ${redactErrorMessage(err)}`,
          source: filePath,
        });
        continue;
      }

      if (!rawContent.trim()) {
        continue;
      }

      let parsed: unknown;
      try {
        parsed = parseYaml(rawContent);
      } catch (err) {
        warnings.push({
          code: 'KUBECONFIG_PARSE_ERROR',
          message: `Failed to parse kubeconfig ${filePath}: ${redactErrorMessage(err)}`,
          source: filePath,
        });
        continue;
      }

      if (!isRecord(parsed)) {
        warnings.push({
          code: 'KUBECONFIG_INVALID_ROOT',
          message: `Kubeconfig ${filePath} did not parse into an object.`,
          source: filePath,
        });
        continue;
      }

      const sourceDir = path.dirname(filePath);

      // First non-empty current-context wins
      if (!currentContext) {
        const fileCurrent = asNonEmptyString(parsed['current-context']);
        if (fileCurrent) {
          currentContext = fileCurrent;
        }
      }

      // First cluster definition wins
      if (Array.isArray(parsed.clusters)) {
        for (const item of parsed.clusters) {
          if (!isRecord(item)) continue;
          const name = asNonEmptyString(item.name);
          const clusterObj = isRecord(item.cluster) ? item.cluster : undefined;
          const server = clusterObj ? asNonEmptyString(clusterObj.server) : undefined;
          if (!name || !clusterObj || !server) continue;
          if (clusters.has(name)) continue;

          clusters.set(name, {
            name,
            server,
            certificateAuthority: asNonEmptyString(clusterObj['certificate-authority']),
            certificateAuthorityData: asNonEmptyString(clusterObj['certificate-authority-data']),
            insecureSkipTlsVerify: clusterObj['insecure-skip-tls-verify'] === true,
            sourcePath: filePath,
            sourceDir,
          });
        }
      }

      // First user definition wins (store raw references ONLY, do not read/exec!)
      if (Array.isArray(parsed.users)) {
        for (const item of parsed.users) {
          if (!isRecord(item)) continue;
          const name = asNonEmptyString(item.name);
          const userObj = isRecord(item.user) ? item.user : {};
          if (!name) continue;
          if (users.has(name)) continue;

          users.set(name, {
            name,
            token: asNonEmptyString(userObj.token),
            tokenFile: asNonEmptyString(userObj.tokenFile),
            username: asNonEmptyString(userObj.username),
            password: typeof userObj.password === 'string' ? userObj.password : undefined,
            clientCertificate: asNonEmptyString(userObj['client-certificate']),
            clientCertificateData: asNonEmptyString(userObj['client-certificate-data']),
            clientKey: asNonEmptyString(userObj['client-key']),
            clientKeyData: asNonEmptyString(userObj['client-key-data']),
            exec: parseExecConfig(userObj.exec),
            sourcePath: filePath,
            sourceDir,
          });
        }
      }

      // First context definition wins
      if (Array.isArray(parsed.contexts)) {
        for (const item of parsed.contexts) {
          if (!isRecord(item)) continue;
          const name = asNonEmptyString(item.name);
          const ctxObj = isRecord(item.context) ? item.context : undefined;
          if (!name || !ctxObj) continue;
          if (contexts.has(name)) continue;

          contexts.set(name, {
            name,
            cluster: asNonEmptyString(ctxObj.cluster) ?? '',
            user: asNonEmptyString(ctxObj.user) ?? '',
            namespace: asNonEmptyString(ctxObj.namespace),
            sourcePath: filePath,
            sourceDir,
          });
        }
      }
    }

    if (
      (discoveryMode === 'settings' || discoveryMode === 'env') &&
      existingSources.length === 0 &&
      candidatePaths.length > 0 &&
      !warnings.some((w) => w.code === 'KUBECONFIG_NONE_FOUND')
    ) {
      warnings.push({
        code: 'KUBECONFIG_NONE_FOUND',
        message: `None of the configured kubeconfig paths exist (${candidatePaths.join(', ')}).`,
      });
    }

    // Resolve active context: explicit override (if present) -> current-context (if present) -> undefined
    let activeContext: string | undefined;
    if (options.activeContextOverride && contexts.has(options.activeContextOverride)) {
      activeContext = options.activeContextOverride;
    } else if (currentContext && contexts.has(currentContext)) {
      activeContext = currentContext;
    } else if (currentContext && contexts.size > 0) {
      warnings.push({
        code: 'CURRENT_CONTEXT_MISSING',
        message: `current-context "${currentContext}" was not found in merged contexts.`,
      });
    }

    const activeCtxObj = activeContext ? contexts.get(activeContext) : undefined;
    const activeNamespace =
      options.activeNamespaceOverride ?? activeCtxObj?.namespace ?? (activeContext ? 'default' : undefined);

    const sourceIdentity = this.computeSourceIdentity(sources);
    const identityEpoch = this.computeIdentityEpoch(
      discoveryMode,
      sourceIdentity,
      activeContext,
      activeNamespace
    );

    return {
      discoveryMode,
      candidatePaths,
      sources,
      existingSources,
      currentContext,
      activeContext,
      activeNamespace,
      contexts,
      clusters,
      users,
      warnings: options.suppressWarnings ? [] : warnings,
      sourceIdentity,
      identityEpoch,
    };
  }

  public summarizeContexts(snapshot: KubeconfigSnapshot): ContextSummary[] {
    const out: ContextSummary[] = [];
    for (const ctx of snapshot.contexts.values()) {
      const cluster = snapshot.clusters.get(ctx.cluster);
      const isCurrent = snapshot.activeContext === ctx.name;
      out.push({
        name: ctx.name,
        cluster: ctx.cluster || undefined,
        user: ctx.user || undefined,
        namespace: (isCurrent ? snapshot.activeNamespace : undefined) ?? ctx.namespace ?? 'default',
        server: cluster?.server,
        isCurrent,
        isMinikube: isMinikubeContext(ctx.name, ctx.cluster, cluster?.server),
        sourcePath: ctx.sourcePath,
      });
    }
    return out;
  }
}
