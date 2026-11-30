import type { ExplorerNodeDto } from './tree-types.ts';

/* -------------------------------------------------------------------------- */
/* Helm Repositories Explorer (`Helm Repos` Tree)                             */
/* -------------------------------------------------------------------------- */

export interface HelmRepoSummary {
  name: string;
  url: string;
  indexExists: boolean;
  indexPath: string;
  chartCount?: number;
  warning?: string;
}

export interface HelmChartSummary {
  repoName: string;
  /** Chart name with `<repo>/` prefix omitted. */
  name: string;
  fullName: string;
  latestVersion: string;
  appVersion?: string;
  description?: string;
  versionCount: number;
}

export interface HelmChartVersionSummary {
  repoName: string;
  chartName: string;
  fullName: string;
  version: string;
  appVersion?: string;
  description?: string;
  created?: string;
  deprecated?: boolean;
}

export interface HelmReposListResponse {
  repos: HelmRepoSummary[];
  cacheDir: string;
  warnings: string[];
  nodes: ExplorerNodeDto[];
}

export interface HelmReposChildrenRequest {
  nodeId: string;
  nodeKind: 'root' | 'helm-repo' | 'helm-chart';
  repoName?: string;
  chartName?: string;
}

export interface HelmReposChildrenResponse {
  nodes: ExplorerNodeDto[];
  warning?: string;
}

export interface HelmReposRefreshResponse {
  refreshed: boolean;
  cacheDir: string;
  repos: HelmRepoSummary[];
  nodes: ExplorerNodeDto[];
  output?: string;
  warnings?: string[];
}

/* -------------------------------------------------------------------------- */
/* Helm Chart Inspection & Authoring (15 Commands)                            */
/* -------------------------------------------------------------------------- */

export interface HelmVersionDto {
  version: string;
  raw: string;
  binary: string;
}

export interface HelmInspectChartDto {
  chartRef: string;
  version?: string;
  chartYaml: string;
  truncated: boolean;
}

export interface HelmFetchValuesDto {
  chartRef: string;
  version?: string;
  valuesYaml: string;
  truncated: boolean;
}

export interface HelmDependencyEntry {
  name: string;
  version: string;
  repository: string;
  status: string;
}

export interface HelmDependenciesDto {
  chartDir: string;
  dependencies: HelmDependencyEntry[];
  raw: string;
}

export interface HelmTemplateDto {
  yaml: string;
  truncated: boolean;
}

export interface HelmTemplateDocumentDto {
  index: number;
  source?: string;
  apiVersion?: string;
  kind?: string;
  name?: string;
  namespace?: string;
  yaml: string;
}

export interface HelmTemplatePreviewDto {
  releaseName: string;
  chartRef: string;
  version?: string;
  namespace?: string;
  documents: HelmTemplateDocumentDto[];
  rawYaml: string;
  truncated: boolean;
}

export interface HelmLintMessage {
  severity: 'INFO' | 'WARNING' | 'ERROR';
  path?: string;
  message: string;
}

export interface HelmLintDto {
  chartDir: string;
  passed: boolean;
  exitCode: number;
  messages: HelmLintMessage[];
  output: string;
  truncated: boolean;
}

export interface HelmDryRunDto {
  context: string;
  namespace: string;
  releaseName: string;
  chartRef: string;
  version?: string;
  output: string;
  truncated: boolean;
}

export interface HelmMutationResult {
  action:
    | 'fetch'
    | 'depUp'
    | 'create'
    | 'package'
    | 'insertDependency'
    | 'install'
    | 'rollback'
    | 'uninstall';
  ok: boolean;
  target: string;
  output: string;
  message: string;
  path?: string;
  truncated?: boolean;
}

export interface HelmConvertResult {
  templateYaml: string;
  replacements: number;
  writtenPath?: string;
  message: string;
}

export interface HelmParameteriseResult {
  templateYaml: string;
  valuesYaml: string;
  propertyPath: string;
  parameterName: string;
  writtenTemplatePath?: string;
  writtenValuesPath?: string;
  message: string;
}

/* -------------------------------------------------------------------------- */
/* Helm Release Lifecycle (`Helm Releases`)                                   */
/* -------------------------------------------------------------------------- */

export interface HelmReleaseDetailDto {
  context: string;
  namespace: string;
  releaseName: string;
  revision: number;
  status: string;
  updated?: string;
  description?: string;
  chart?: string;
  appVersion?: string;
  manifest: string;
  notes: string;
  valuesYaml: string;
  truncated: boolean;
}

/* -------------------------------------------------------------------------- */
/* Minikube Context Controls (3 Commands)                                     */
/* -------------------------------------------------------------------------- */

export interface MinikubeStatusDto {
  context: string;
  profile: string;
  running: boolean;
  host?: string;
  kubelet?: string;
  apiserver?: string;
  kubeconfig?: string;
  raw: string;
}

export interface MinikubeActionResult {
  action: 'start' | 'stop';
  context: string;
  profile: string;
  ok: boolean;
  output: string;
  message: string;
}
