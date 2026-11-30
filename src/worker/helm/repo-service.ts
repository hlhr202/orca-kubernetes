import { createHash } from 'node:crypto';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import type {
  HelmChartSummary,
  HelmChartVersionSummary,
  HelmRepoSummary,
  HelmReposChildrenRequest,
  HelmReposChildrenResponse,
  HelmReposListResponse,
  HelmReposRefreshResponse,
} from '../../shared/helm-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import { K8sTransportError } from '../k8s/transport.ts';
import { isRecord } from '../k8s/tree-projection.ts';
import { redactErrorMessage, redactUrl } from '../security/redact.ts';
import {
  REPO_NAME_RE,
  assertSafeRepoName,
  truncateUtf8Text,
  type HelmCliAdapter,
} from './cli-adapter.ts';

export const MAX_REPO_CONFIG_BYTES = 1024 * 1024;
export const MAX_REPO_INDEX_BYTES = 8 * 1024 * 1024;

export interface HelmRepoServiceOptions {
  cliAdapter: HelmCliAdapter;
  getHelmPath: () => string | undefined;
  /** Explicit repositories.yaml path override (used in tests; avoids host config reads). */
  repositoryConfigPath?: string;
  /** Explicit read-only Helm repository cache dir override (used in tests). */
  repositoryCacheDir?: string;
  /** Plugin-owned isolated cache directory written ONLY on explicit `Refresh Helm Repos`. */
  isolatedCacheDir?: string;
  env?: Record<string, string | undefined>;
  homeDir?: string;
  platform?: NodeJS.Platform;
  maxConfigBytes?: number;
  maxIndexBytes?: number;
  maxIpcResponseBytes?: number;
}

interface ParsedRepoConfigEntry {
  name: string;
  url: string;
}

interface ParsedChartIndex {
  charts: Map<string, HelmChartVersionSummary[]>;
}

/**
 * Strips a leading `<repoName>/` prefix from a chart key or name per VS Code Kubernetes 1.4.1 contract.
 */
export function stripHelmRepoPrefix(chartName: string, repoName: string): string {
  const prefix = `${repoName}/`;
  if (chartName.startsWith(prefix)) {
    return chartName.slice(prefix.length);
  }
  return chartName;
}

export function resolveDefaultHelmPaths(options: {
  env?: Record<string, string | undefined>;
  homeDir?: string;
  platform?: NodeJS.Platform;
}): { configPath: string; cacheDir: string } {
  const env = options.env ?? process.env;
  const home = options.homeDir ?? homedir();
  const platform = options.platform ?? process.platform;

  const envConfig = env.HELM_REPOSITORY_CONFIG?.trim();
  const envCache = env.HELM_REPOSITORY_CACHE?.trim();

  let defaultConfig: string;
  let defaultCache: string;

  if (platform === 'darwin') {
    defaultConfig = path.join(home, 'Library', 'Preferences', 'helm', 'repositories.yaml');
    defaultCache = path.join(home, 'Library', 'Caches', 'helm', 'repository');
  } else if (platform === 'win32') {
    const appData = env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const localAppData = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    defaultConfig = path.join(appData, 'helm', 'repositories.yaml');
    defaultCache = path.join(localAppData, 'Temp', 'helm', 'repository');
  } else {
    const xdgConfig = env.XDG_CONFIG_HOME || path.join(home, '.config');
    const xdgCache = env.XDG_CACHE_HOME || path.join(home, '.cache');
    defaultConfig = path.join(xdgConfig, 'helm', 'repositories.yaml');
    defaultCache = path.join(xdgCache, 'helm', 'repository');
  }

  return {
    configPath: envConfig ? path.resolve(envConfig) : defaultConfig,
    cacheDir: envCache ? path.resolve(envCache) : defaultCache,
  };
}

function fitNodesToBudget(
  nodes: ExplorerNodeDto[],
  warning: string | undefined,
  maxBytes: number
): HelmReposChildrenResponse {
  const measure = (list: ExplorerNodeDto[], warn?: string): number =>
    Buffer.byteLength(JSON.stringify(warn ? { nodes: list, warning: warn } : { nodes: list }), 'utf8');

  if (measure(nodes, warning) <= maxBytes) {
    return warning ? { nodes, warning } : { nodes };
  }

  const truncWarning =
    warning ??
    `Helm Repos listing truncated to stay within the ${Math.floor(maxBytes / 1024)} KiB IPC budget.`;

  let low = 0;
  let high = nodes.length;
  let best = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (measure(nodes.slice(0, mid), truncWarning) <= maxBytes) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return { nodes: nodes.slice(0, best), warning: truncWarning };
}

function fitReposListResponseToBudget(
  response: HelmReposListResponse,
  maxBytes: number
): HelmReposListResponse {
  const measure = (candidate: HelmReposListResponse): number =>
    Buffer.byteLength(JSON.stringify(candidate), 'utf8');

  if (measure(response) <= maxBytes) {
    return response;
  }

  const truncWarning = `Helm Repos list truncated to stay within the ${Math.floor(maxBytes / 1024)} KiB IPC budget.`;
  const baseWarnings = response.warnings.includes(truncWarning)
    ? response.warnings
    : [...response.warnings, truncWarning];

  let low = 0;
  let high = Math.min(response.repos.length, response.nodes.length);
  let best = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate: HelmReposListResponse = {
      ...response,
      repos: response.repos.slice(0, mid),
      nodes: response.nodes.slice(0, mid),
      warnings: baseWarnings,
    };
    if (measure(candidate) <= maxBytes) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return {
    ...response,
    repos: response.repos.slice(0, best),
    nodes: response.nodes.slice(0, best),
    warnings: baseWarnings,
  };
}

/**
 * Read-only local Helm Repositories explorer service with isolated refresh cache.
 * - Reads `repositories.yaml` and `<repo>-index.yaml` strictly read-only on list/expand.
 * - NEVER downloads indexes on expand; missing indexes are surfaced explicitly.
 * - `refreshRepos()` writes exclusively to an isolated plugin cache directory, never mutating
 *   the user's `repositories.yaml` or `~/.cache/helm`.
 */
export class HelmRepoService {
  private readonly cliAdapter: HelmCliAdapter;
  private readonly getHelmPath: () => string | undefined;
  private readonly repositoryConfigPathOverride?: string;
  private readonly repositoryCacheDirOverride?: string;
  private readonly isolatedCacheDir: string;
  private readonly env: Record<string, string | undefined>;
  private readonly homeDir?: string;
  private readonly platform?: NodeJS.Platform;
  private readonly maxConfigBytes: number;
  private readonly maxIndexBytes: number;
  private readonly maxIpcResponseBytes: number;

  private isolatedCachePopulated = false;

  constructor(options: HelmRepoServiceOptions) {
    this.cliAdapter = options.cliAdapter;
    this.getHelmPath = options.getHelmPath;
    this.repositoryConfigPathOverride = options.repositoryConfigPath;
    this.repositoryCacheDirOverride = options.repositoryCacheDir;
    this.env = options.env ?? process.env;
    this.homeDir = options.homeDir;
    this.platform = options.platform;
    this.maxConfigBytes = options.maxConfigBytes ?? MAX_REPO_CONFIG_BYTES;
    this.maxIndexBytes = options.maxIndexBytes ?? MAX_REPO_INDEX_BYTES;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;

    if (options.isolatedCacheDir) {
      this.isolatedCacheDir = path.resolve(options.isolatedCacheDir);
    } else {
      const cfgHash = createHash('sha256')
        .update(this.getConfigPath())
        .digest('hex')
        .slice(0, 12);
      this.isolatedCacheDir = path.join(tmpdir(), 'orca-kubernetes-helm-cache', cfgHash);
    }
  }

  public getConfigPath(): string {
    if (this.repositoryConfigPathOverride) {
      return path.resolve(this.repositoryConfigPathOverride);
    }
    return resolveDefaultHelmPaths({
      env: this.env,
      homeDir: this.homeDir,
      platform: this.platform,
    }).configPath;
  }

  public getReadOnlyCacheDir(): string {
    if (this.repositoryCacheDirOverride) {
      return path.resolve(this.repositoryCacheDirOverride);
    }
    return resolveDefaultHelmPaths({
      env: this.env,
      homeDir: this.homeDir,
      platform: this.platform,
    }).cacheDir;
  }

  public getIsolatedCacheDir(): string {
    return this.isolatedCacheDir;
  }

  /**
   * Returns read-only Helm CLI repo config/cache flags when a local `repositories.yaml` exists,
   * preferring the isolated refresh cache if populated.
   */
  public async getRepoCliFlags(): Promise<string[]> {
    const configPath = this.getConfigPath();
    try {
      const info = await stat(configPath);
      if (!info.isFile()) return [];
    } catch {
      return [];
    }

    const cacheDir = this.isolatedCachePopulated
      ? this.isolatedCacheDir
      : this.getReadOnlyCacheDir();

    return ['--repository-config', configPath, '--repository-cache', cacheDir];
  }

  public async listRepos(): Promise<HelmReposListResponse> {
    const { entries, warnings } = await this.readRepositoriesConfig();
    const repos: HelmRepoSummary[] = [];

    for (const entry of entries) {
      const resolved = await this.resolveIndexFile(entry.name);
      if (!resolved.exists) {
        repos.push({
          name: entry.name,
          url: entry.url,
          indexExists: false,
          indexPath: resolved.indexPath,
          warning: `Index file "${entry.name}-index.yaml" is missing. Click Refresh Helm Repos to update the isolated cache.`,
        });
      } else {
        repos.push({
          name: entry.name,
          url: entry.url,
          indexExists: true,
          indexPath: resolved.indexPath,
        });
      }
    }

    const nodes = this.buildRepoRootNodes(repos);
    const activeCacheDir = this.isolatedCachePopulated
      ? this.isolatedCacheDir
      : this.getReadOnlyCacheDir();

    return fitReposListResponseToBudget(
      {
        repos,
        cacheDir: activeCacheDir,
        warnings,
        nodes,
      },
      this.maxIpcResponseBytes
    );
  }

  public async getChildren(req: HelmReposChildrenRequest): Promise<HelmReposChildrenResponse> {
    if (req.nodeKind === 'root') {
      const list = await this.listRepos();
      return fitNodesToBudget(list.nodes, list.warnings[0], this.maxIpcResponseBytes);
    }

    if (req.nodeKind === 'helm-repo') {
      const repoName = assertSafeRepoName(req.repoName ?? this.extractIdPart(req.nodeId, 'helm-repo:'));
      const { entries } = await this.readRepositoriesConfig();
      const repoEntry = entries.find((e) => e.name === repoName);
      if (!repoEntry) {
        throw new K8sTransportError('NOT_FOUND', `Helm repository "${repoName}" was not found.`, 404);
      }

      const indexInfo = await this.resolveIndexFile(repoName);
      if (!indexInfo.exists) {
        return {
          nodes: [],
          warning: `Repository index "${repoName}-index.yaml" is missing locally (no automatic download on expand). Use Refresh Helm Repos to fetch into the isolated cache.`,
        };
      }

      const parsed = await this.readRepoIndex(repoName, indexInfo.indexPath);
      const summaries: HelmChartSummary[] = [];
      for (const [chartLabel, versions] of parsed.charts.entries()) {
        const latest = versions[0];
        if (!latest) continue;
        summaries.push({
          repoName,
          name: chartLabel,
          fullName: `${repoName}/${chartLabel}`,
          latestVersion: latest.version,
          appVersion: latest.appVersion,
          description: latest.description,
          versionCount: versions.length,
        });
      }
      summaries.sort((a, b) => a.name.localeCompare(b.name));

      const chartNodes: ExplorerNodeDto[] = summaries.map((chart) => ({
        id: `helm-chart:${repoName}:${chart.name}`,
        kind: 'helm-chart',
        label: chart.name,
        copyValue: chart.fullName,
        description: chart.latestVersion,
        tooltip: [
          `${chart.fullName} (${chart.latestVersion})`,
          chart.appVersion ? `App Version: ${chart.appVersion}` : '',
          chart.description ? chart.description : '',
        ]
          .filter(Boolean)
          .join('\n'),
        icon: 'helm',
        tone: 'neutral',
        expandable: true,
        context: '',
        resource: {
          kind: 'HelmChart',
          name: chart.name,
          repoName,
          chartName: chart.name,
          chartRef: chart.fullName,
          chartVersion: chart.latestVersion,
          appVersion: chart.appVersion,
          description: chart.description,
          repositoryUrl: repoEntry.url,
        },
        actions: [
          'helmInspectChart',
          'helmFetchValues',
          'helmTemplate',
          'helmTemplatePreview',
          'helmDryRun',
          'helmInstall',
          'helmFetch',
          'helmInsertReq',
          'copy-name',
        ],
      }));

      return fitNodesToBudget(chartNodes, undefined, this.maxIpcResponseBytes);
    }

    if (req.nodeKind === 'helm-chart') {
      const repoName = assertSafeRepoName(req.repoName ?? '');
      const rawChartName = (req.chartName ?? '').trim();
      if (!rawChartName) {
        throw new K8sTransportError('INVALID_PARAMS', 'helm.repos.getChildren requires chartName for helm-chart.', 400);
      }
      const chartLabel = stripHelmRepoPrefix(rawChartName, repoName);

      const { entries } = await this.readRepositoriesConfig();
      const repoEntry = entries.find((e) => e.name === repoName);
      const indexInfo = await this.resolveIndexFile(repoName);
      if (!indexInfo.exists) {
        return {
          nodes: [],
          warning: `Repository index "${repoName}-index.yaml" is missing locally. Use Refresh Helm Repos to update the isolated cache.`,
        };
      }

      const parsed = await this.readRepoIndex(repoName, indexInfo.indexPath);
      const versions = parsed.charts.get(chartLabel) ?? [];
      const versionNodes: ExplorerNodeDto[] = versions.map((ver) => {
        const tooltipLines = [
          `${ver.fullName} · ${ver.version}`,
          ver.appVersion ? `App Version: ${ver.appVersion}` : '',
          ver.description ? ver.description : '',
          ver.deprecated ? 'Deprecated' : '',
        ].filter(Boolean);

        return {
          id: `helm-chart-version:${repoName}:${chartLabel}:${ver.version}`,
          kind: 'helm-chart-version',
          label: ver.version,
          copyValue: `${ver.fullName}:${ver.version}`,
          description: ver.appVersion ? `app ${ver.appVersion}` : undefined,
          tooltip: tooltipLines.join('\n'),
          icon: 'file',
          tone: ver.deprecated ? 'warning' : 'neutral',
          expandable: false,
          context: '',
          resource: {
            kind: 'HelmChartVersion',
            name: ver.version,
            repoName,
            chartName: chartLabel,
            chartRef: ver.fullName,
            chartVersion: ver.version,
            appVersion: ver.appVersion,
            description: ver.description,
            repositoryUrl: repoEntry?.url,
          },
          actions: [
            'helmInspectChart',
            'helmFetchValues',
            'helmTemplate',
            'helmTemplatePreview',
            'helmDryRun',
            'helmInstall',
            'helmFetch',
            'helmInsertReq',
            'copy-name',
          ],
        };
      });

      return fitNodesToBudget(versionNodes, undefined, this.maxIpcResponseBytes);
    }

    throw new K8sTransportError(
      'INVALID_PARAMS',
      `Unsupported Helm Repos nodeKind "${String(req.nodeKind)}".`,
      400
    );
  }

  /**
   * Explicitly refreshes Helm repository indexes strictly into `isolatedCacheDir`
   * using `--repository-config <readonlyConfig> --repository-cache <isolatedCacheDir>`.
   * NEVER mutates the user's `repositories.yaml` or `~/.cache/helm`.
   */
  public async refreshRepos(signal?: AbortSignal): Promise<HelmReposRefreshResponse> {
    const configPath = this.getConfigPath();
    let configExists = false;
    try {
      const info = await stat(configPath);
      configExists = info.isFile();
    } catch {
      configExists = false;
    }

    if (!configExists) {
      return {
        refreshed: false,
        cacheDir: this.isolatedCacheDir,
        repos: [],
        nodes: [],
        warnings: [`Helm repositories.yaml not found at ${configPath}.`],
      };
    }

    await mkdir(this.isolatedCacheDir, { recursive: true, mode: 0o700 });

    const res = await this.cliAdapter.runHelm(
      [
        'repo',
        'update',
        '--repository-config',
        configPath,
        '--repository-cache',
        this.isolatedCacheDir,
      ],
      {
        binaryPath: this.getHelmPath(),
        signal,
      }
    );

    this.isolatedCachePopulated = true;
    const listed = await this.listRepos();
    let output = res.stdout.trim() || res.stderr.trim();
    const buildRefresh = (
      reposList: HelmRepoSummary[],
      nodesList: ExplorerNodeDto[],
      outText: string,
      warns: string[]
    ): HelmReposRefreshResponse => ({
      refreshed: true,
      cacheDir: this.isolatedCacheDir,
      repos: reposList,
      nodes: nodesList,
      output: outText,
      warnings: warns.length > 0 ? warns : undefined,
    });

    let candidate = buildRefresh(listed.repos, listed.nodes, output, listed.warnings);
    if (Buffer.byteLength(JSON.stringify(candidate), 'utf8') > this.maxIpcResponseBytes) {
      output = truncateUtf8Text(output, Math.min(32 * 1024, Math.floor(this.maxIpcResponseBytes / 4))).text;
      const fitted = fitReposListResponseToBudget(
        listed,
        Math.max(8 * 1024, this.maxIpcResponseBytes - Buffer.byteLength(output, 'utf8') - 4096)
      );
      candidate = buildRefresh(fitted.repos, fitted.nodes, output, fitted.warnings);
    }
    return candidate;
  }

  private buildRepoRootNodes(repos: HelmRepoSummary[]): ExplorerNodeDto[] {
    return repos.map((repo) => ({
      id: `helm-repo:${repo.name}`,
      kind: 'helm-repo',
      label: repo.name,
      copyValue: repo.name,
      description: repo.indexExists ? repo.url : 'Index missing',
      tooltip: repo.indexExists
        ? `${repo.name}\n${repo.url}`
        : `${repo.name}\n${repo.url}\n${repo.warning ?? 'Index file missing'}`,
      icon: 'helm-repo',
      tone: repo.indexExists ? 'neutral' : 'warning',
      expandable: true,
      state: repo.indexExists ? 'idle' : 'stale',
      stateMessage: repo.warning,
      context: '',
      resource: {
        kind: 'HelmRepository',
        name: repo.name,
        repoName: repo.name,
        repositoryUrl: repo.url,
        indexExists: repo.indexExists,
      },
      actions: ['refresh-branch', 'copy-name'],
    }));
  }

  private extractIdPart(nodeId: string, prefix: string): string {
    return nodeId.startsWith(prefix) ? nodeId.slice(prefix.length) : nodeId;
  }

  private async resolveIndexFile(repoName: string): Promise<{ exists: boolean; indexPath: string }> {
    const fileName = `${repoName}-index.yaml`;
    const isolatedPath = path.join(this.isolatedCacheDir, fileName);
    if (this.isolatedCachePopulated) {
      try {
        const info = await stat(isolatedPath);
        if (info.isFile()) {
          return { exists: true, indexPath: isolatedPath };
        }
      } catch {
        // fall through to read-only cache
      }
    }

    const readOnlyPath = path.join(this.getReadOnlyCacheDir(), fileName);
    try {
      const info = await stat(readOnlyPath);
      if (info.isFile()) {
        return { exists: true, indexPath: readOnlyPath };
      }
    } catch {
      // missing
    }

    return { exists: false, indexPath: this.isolatedCachePopulated ? isolatedPath : readOnlyPath };
  }

  private async readRepositoriesConfig(): Promise<{
    entries: ParsedRepoConfigEntry[];
    warnings: string[];
  }> {
    const configPath = this.getConfigPath();
    const warnings: string[] = [];

    let info;
    try {
      info = await stat(configPath);
    } catch {
      return { entries: [], warnings };
    }

    if (!info.isFile()) {
      warnings.push(`Helm repository config is not a regular file: ${configPath}`);
      return { entries: [], warnings };
    }

    if (info.size > this.maxConfigBytes) {
      warnings.push(
        `Helm repositories.yaml (${info.size} bytes) exceeds the ${Math.floor(this.maxConfigBytes / 1024)} KiB limit.`
      );
      return { entries: [], warnings };
    }

    let raw: string;
    try {
      raw = await readFile(configPath, 'utf8');
    } catch (err) {
      warnings.push(`Failed to read Helm repositories.yaml: ${redactErrorMessage(err)}`);
      return { entries: [], warnings };
    }

    if (!raw.trim()) {
      return { entries: [], warnings };
    }

    let parsed: unknown;
    try {
      parsed = parseYaml(raw, { prettyErrors: false });
    } catch (err) {
      warnings.push(`Failed to parse Helm repositories.yaml: ${redactErrorMessage(err)}`);
      return { entries: [], warnings };
    }

    if (!isRecord(parsed) || !Array.isArray(parsed.repositories)) {
      return { entries: [], warnings };
    }

    const entries: ParsedRepoConfigEntry[] = [];
    const seen = new Set<string>();
    for (const item of parsed.repositories) {
      if (!isRecord(item)) continue;
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
      if (!name || !rawUrl) continue;
      if (!REPO_NAME_RE.test(name)) {
        warnings.push(`Skipped Helm repository with invalid name "${name.slice(0, 64)}".`);
        continue;
      }
      if (seen.has(name)) continue;
      // Intentionally ignore username/password/certFile/keyFile/caFile and redact embedded URL credentials!
      seen.add(name);
      entries.push({ name, url: redactUrl(rawUrl) });
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));
    return { entries, warnings };
  }

  private async readRepoIndex(repoName: string, indexPath: string): Promise<ParsedChartIndex> {
    let info;
    try {
      info = await stat(indexPath);
    } catch {
      throw new K8sTransportError(
        'NOT_FOUND',
        `Helm repository index "${repoName}-index.yaml" was not found.`,
        404
      );
    }

    if (!info.isFile()) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `Helm repository index "${repoName}-index.yaml" is not a regular file.`,
        400
      );
    }

    if (info.size > this.maxIndexBytes) {
      throw new K8sTransportError(
        'TOO_LARGE',
        `Helm repository index "${repoName}-index.yaml" (${info.size} bytes) exceeds the ${Math.floor(this.maxIndexBytes / (1024 * 1024))} MiB safety limit.`,
        413
      );
    }

    let raw: string;
    try {
      raw = await readFile(indexPath, 'utf8');
    } catch (err) {
      throw new K8sTransportError(
        'UNAVAILABLE',
        `Failed to read Helm index "${repoName}-index.yaml": ${redactErrorMessage(err)}`
      );
    }

    let parsed: unknown;
    try {
      parsed = parseYaml(raw, { prettyErrors: false });
    } catch (err) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `Failed to parse Helm index "${repoName}-index.yaml": ${redactErrorMessage(err)}`,
        400
      );
    }

    const charts = new Map<string, HelmChartVersionSummary[]>();
    if (!isRecord(parsed) || !isRecord(parsed.entries)) {
      return { charts };
    }

    for (const [rawKey, rawVersions] of Object.entries(parsed.entries)) {
      if (!Array.isArray(rawVersions)) continue;
      const chartLabel = stripHelmRepoPrefix(rawKey.trim(), repoName);
      if (!chartLabel) continue;

      const versions: HelmChartVersionSummary[] = [];
      for (const entry of rawVersions) {
        if (!isRecord(entry)) continue;
        const version = typeof entry.version === 'string' ? entry.version.trim() : '';
        if (!version) continue;
        const entryName =
          typeof entry.name === 'string' && entry.name.trim()
            ? stripHelmRepoPrefix(entry.name.trim(), repoName)
            : chartLabel;

        versions.push({
          repoName,
          chartName: entryName,
          fullName: `${repoName}/${entryName}`,
          version,
          appVersion:
            typeof entry.appVersion === 'string' && entry.appVersion.trim()
              ? entry.appVersion.trim()
              : undefined,
          description:
            typeof entry.description === 'string' && entry.description.trim()
              ? entry.description.trim().slice(0, 280)
              : undefined,
          created: typeof entry.created === 'string' ? entry.created : undefined,
          deprecated: entry.deprecated === true,
        });
      }

      if (versions.length > 0) {
        charts.set(chartLabel, versions);
      }
    }

    return { charts };
  }
}
