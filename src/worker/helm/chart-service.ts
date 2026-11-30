import { randomBytes } from 'node:crypto';
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml, parseAllDocuments, stringify as stringifyYaml } from 'yaml';
import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import type {
  HelmConvertResult,
  HelmDependenciesDto,
  HelmDependencyEntry,
  HelmDryRunDto,
  HelmFetchValuesDto,
  HelmInspectChartDto,
  HelmLintDto,
  HelmLintMessage,
  HelmMutationResult,
  HelmParameteriseResult,
  HelmTemplateDocumentDto,
  HelmTemplateDto,
  HelmTemplatePreviewDto,
  HelmVersionDto,
} from '../../shared/helm-types.ts';
import { K8sTransportError } from '../k8s/transport.ts';
import { isRecord } from '../k8s/tree-projection.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import type { WriteGate } from '../mutations/write-gate.ts';
import { redactErrorMessage } from '../security/redact.ts';
import {
  MAX_CLI_OUTPUT_BYTES,
  MAX_LOCAL_YAML_BYTES,
  assertJsonWithinIpcBudget,
  assertSafeChartName,
  assertSafeChartRef,
  assertSafeCliArg,
  assertSafeNamespace,
  assertSafeReleaseName,
  assertSafeTemplateFileName,
  assertSafeVersion,
  truncateUtf8Text,
  validateLocalPath,
  validatePathInsideBase,
  type HelmCliAdapter,
} from './cli-adapter.ts';
import type { HelmRepoService } from './repo-service.ts';

const MAX_CONVERT_DOCS = 16;
const PARAMETER_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*$/;
const DEP_VERSION_RE = /^[A-Za-z0-9*^~>=<][A-Za-z0-9._+\-*^~>=<|\s,]{0,63}$/;
const REPO_URL_RE = /^(?:https?:\/\/|oci:\/\/|file:\/\/)\S+$/i;

export interface HelmChartServiceOptions {
  cliAdapter: HelmCliAdapter;
  repoService: HelmRepoService;
  writeGate: WriteGate;
  getHelmPath: () => string | undefined;
  homeDir?: string;
  maxIpcResponseBytes?: number;
}

function clampStringFieldToBudget<T extends object, K extends keyof T>(
  dto: T,
  field: K,
  maxBytes: number,
  markTruncated?: (next: T) => T
): T {
  const measure = (candidate: T): number => Buffer.byteLength(JSON.stringify(candidate), 'utf8');
  if (measure(dto) <= maxBytes) {
    return dto;
  }

  const original = String(dto[field] ?? '');
  let cap = Math.max(512, maxBytes - 4096);
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const truncatedVal = truncateUtf8Text(original, cap).text;
    let candidate = { ...dto, [field]: truncatedVal } as T;
    if (markTruncated) candidate = markTruncated(candidate);
    if (measure(candidate) <= maxBytes) {
      return candidate;
    }
    cap = Math.max(128, Math.floor(cap * 0.72));
  }

  let fallback = { ...dto, [field]: '' } as T;
  if (markTruncated) fallback = markTruncated(fallback);
  return fallback;
}

async function writeFileAtomic(targetRealPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetRealPath);
  const tmpName = `.orca-helm-${randomBytes(8).toString('hex')}.tmp`;
  const tmpPath = path.join(dir, tmpName);
  try {
    await writeFile(tmpPath, content, { encoding: 'utf8', mode: 0o644 });
    await rename(tmpPath, targetRealPath);
  } catch (err) {
    await unlink(tmpPath).catch(() => {});
    throw err;
  }
}

function assertValuesByteBudget(valuesYaml: string | undefined): string | undefined {
  if (valuesYaml === undefined) return undefined;
  if (typeof valuesYaml !== 'string') {
    throw new K8sTransportError('INVALID_PARAMS', 'valuesYaml must be a string.', 400);
  }
  if (Buffer.byteLength(valuesYaml, 'utf8') > MAX_LOCAL_YAML_BYTES) {
    throw new K8sTransportError(
      'TOO_LARGE',
      `valuesYaml exceeds the ${Math.floor(MAX_LOCAL_YAML_BYTES / 1024)} KiB limit.`,
      413
    );
  }
  return valuesYaml;
}

function parseDependencyTable(stdout: string): HelmDependencyEntry[] {
  const lines = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const entries: HelmDependencyEntry[] = [];
  for (const line of lines) {
    if (/^NAME\s+VERSION\s+REPOSITORY/i.test(line)) continue;
    if (/^WARNING:/i.test(line)) continue;
    const cols = line.split(/\t+|\s{2,}/).map((c) => c.trim());
    if (cols.length >= 3) {
      entries.push({
        name: cols[0] ?? '',
        version: cols[1] ?? '',
        repository: cols[2] ?? '',
        status: cols[3] ?? 'unknown',
      });
    }
  }
  return entries;
}

function parseLintOutput(output: string): HelmLintMessage[] {
  const messages: HelmLintMessage[] = [];
  const lineRe = /^\[(INFO|WARNING|ERROR)\]\s+(?:([^:]+):\s+)?(.*)$/;
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    const match = lineRe.exec(line);
    if (match) {
      const severity = match[1] as 'INFO' | 'WARNING' | 'ERROR';
      const msgPath = match[2]?.trim();
      const message = match[3]?.trim() || line;
      messages.push({
        severity,
        ...(msgPath ? { path: msgPath } : {}),
        message,
      });
    }
  }
  return messages;
}

function splitRenderedManifests(yamlText: string): HelmTemplateDocumentDto[] {
  const chunks = yamlText.split(/^---\s*$/m);
  const docs: HelmTemplateDocumentDto[] = [];

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    let source: string | undefined;
    const sourceMatch = /^#\s*Source:\s*(.+)$/m.exec(trimmed);
    if (sourceMatch?.[1]) {
      source = sourceMatch[1].trim();
    }

    let apiVersion: string | undefined;
    let kind: string | undefined;
    let name: string | undefined;
    let namespace: string | undefined;

    try {
      const parsed = parseYaml(trimmed, { prettyErrors: false });
      if (isRecord(parsed)) {
        if (typeof parsed.apiVersion === 'string') apiVersion = parsed.apiVersion;
        if (typeof parsed.kind === 'string') kind = parsed.kind;
        if (isRecord(parsed.metadata)) {
          if (typeof parsed.metadata.name === 'string') name = parsed.metadata.name;
          if (typeof parsed.metadata.namespace === 'string') namespace = parsed.metadata.namespace;
        }
      }
    } catch {
      // keep raw YAML preview even if a rendered chunk contains non-YAML comments
    }

    docs.push({
      index: docs.length,
      source,
      apiVersion,
      kind,
      name,
      namespace,
      yaml: trimmed,
    });
  }

  return docs;
}

function maskTemplateExpressions(input: string): { masked: string; tokens: Map<string, string> } {
  const tokens = new Map<string, string>();
  let idx = 0;
  const masked = input.replace(/\{\{[\s\S]*?\}\}/g, (match) => {
    const key = `__ORCA_HELM_KEEP_${idx}__`;
    idx += 1;
    tokens.set(key, match);
    return `"${key}"`;
  });
  return { masked, tokens };
}

function unmaskTemplateExpressions(input: string, tokens: Map<string, string>): string {
  let out = input;
  for (const [key, expr] of tokens.entries()) {
    const quotedDouble = `"${key}"`;
    const quotedSingle = `'${key}'`;
    out = out.split(quotedDouble).join(expr);
    out = out.split(quotedSingle).join(expr);
    out = out.split(key).join(expr);
  }
  return out;
}

function parsePropertySegments(propertyPath: string): Array<string | number> {
  const trimmed = propertyPath.trim();
  if (!trimmed || UNSAFE_SEGMENT_RE.test(trimmed)) {
    throw new K8sTransportError('INVALID_PARAMS', 'propertyPath must be a non-empty dot-separated YAML path.', 400);
  }
  const rawSegments = trimmed.split('.').map((s) => s.trim());
  if (rawSegments.some((s) => s.length === 0 || s === '__proto__' || s === 'constructor' || s === 'prototype')) {
    throw new K8sTransportError('INVALID_PARAMS', `Invalid propertyPath "${propertyPath}".`, 400);
  }
  return rawSegments.map((seg) => (/^\d+$/.test(seg) ? Number(seg) : seg));
}

const UNSAFE_SEGMENT_RE = /[\0\r\n]/;

function setNestedValue(root: Record<string, unknown>, dotPath: string, value: unknown): void {
  const parts = dotPath.split('.');
  let current: Record<string, unknown> = root;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = parts[i]!;
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      throw new K8sTransportError('INVALID_PARAMS', `Forbidden parameter segment "${key}".`, 400);
    }
    const existing = current[key];
    if (!isRecord(existing)) {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }
  const leafKey = parts[parts.length - 1]!;
  if (leafKey === '__proto__' || leafKey === 'constructor' || leafKey === 'prototype') {
    throw new K8sTransportError('INVALID_PARAMS', `Forbidden parameter segment "${leafKey}".`, 400);
  }
  current[leafKey] = value;
}

/**
 * Implements all 15 Helm chart inspection & authoring commands:
 * - Inspection (8): version, inspectChart, fetchValues, dependencies, template, templatePreview, lint, dryRun
 * - Authoring & Packaging (7): fetch, depUp, create, package, insertDependency, convertToTemplate, parameterise
 */
export class HelmChartService {
  private readonly cliAdapter: HelmCliAdapter;
  private readonly repoService: HelmRepoService;
  private readonly writeGate: WriteGate;
  private readonly getHelmPath: () => string | undefined;
  private readonly homeDir?: string;
  private readonly maxIpcResponseBytes: number;

  constructor(options: HelmChartServiceOptions) {
    this.cliAdapter = options.cliAdapter;
    this.repoService = options.repoService;
    this.writeGate = options.writeGate;
    this.getHelmPath = options.getHelmPath;
    this.homeDir = options.homeDir;
    this.maxIpcResponseBytes = options.maxIpcResponseBytes ?? MAX_RESPONSE_BYTES;
  }

  /* ------------------------------------------------------------------------ */
  /* 8 Inspection & Preview Commands                                          */
  /* ------------------------------------------------------------------------ */

  public async version(signal?: AbortSignal): Promise<HelmVersionDto> {
    const res = await this.cliAdapter.runHelm(['version', '--short'], {
      binaryPath: this.getHelmPath(),
      signal,
    });
    const raw = (res.stdout || res.stderr).trim();
    const version = raw.split(/\r?\n/)[0]?.trim() || raw;
    return {
      version,
      raw,
      binary: res.binary,
    };
  }

  public async inspectChart(
    params: { chartRef: string; version?: string },
    signal?: AbortSignal
  ): Promise<HelmInspectChartDto> {
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : undefined;
    const repoFlags = await this.repoService.getRepoCliFlags();

    const args = ['show', 'chart', chartRef, ...repoFlags];
    if (version) {
      args.push('--version', version);
    }

    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      signal,
    });

    return clampStringFieldToBudget(
      {
        chartRef,
        version,
        chartYaml: res.stdout,
        truncated: res.truncated,
      },
      'chartYaml',
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }

  public async fetchValues(
    params: { chartRef: string; version?: string },
    signal?: AbortSignal
  ): Promise<HelmFetchValuesDto> {
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : undefined;
    const repoFlags = await this.repoService.getRepoCliFlags();

    const args = ['show', 'values', chartRef, ...repoFlags];
    if (version) {
      args.push('--version', version);
    }

    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      signal,
    });

    return clampStringFieldToBudget(
      {
        chartRef,
        version,
        valuesYaml: res.stdout,
        truncated: res.truncated,
      },
      'valuesYaml',
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }

  public async dependencies(
    params: { chartDir: string },
    signal?: AbortSignal
  ): Promise<HelmDependenciesDto> {
    const chartTarget = await validateLocalPath(params.chartDir, {
      mustExist: true,
      expectDir: true,
      rejectSymlink: true,
      homeDir: this.homeDir,
      label: 'chartDir',
    });

    const res = await this.cliAdapter.runHelm(['dependency', 'list', chartTarget.realPath], {
      binaryPath: this.getHelmPath(),
      signal,
    });

    let dto: HelmDependenciesDto = {
      chartDir: chartTarget.realPath,
      dependencies: parseDependencyTable(res.stdout),
      raw: res.stdout,
    };
    dto = clampStringFieldToBudget(dto, 'raw', this.maxIpcResponseBytes);
    while (
      dto.dependencies.length > 0 &&
      Buffer.byteLength(JSON.stringify(dto), 'utf8') > this.maxIpcResponseBytes
    ) {
      dto = {
        ...dto,
        dependencies: dto.dependencies.slice(0, Math.floor(dto.dependencies.length / 2)),
      };
    }
    return dto;
  }

  public async template(
    params: {
      releaseName: string;
      chartRef: string;
      version?: string;
      namespace?: string;
      valuesYaml?: string;
    },
    signal?: AbortSignal
  ): Promise<HelmTemplateDto> {
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : undefined;
    const namespace = params.namespace ? assertSafeNamespace(params.namespace) : undefined;
    const valuesYaml = assertValuesByteBudget(params.valuesYaml);
    const repoFlags = await this.repoService.getRepoCliFlags();

    const args = ['template', releaseName, chartRef, ...repoFlags];
    if (version) args.push('--version', version);
    if (namespace) args.push('--namespace', namespace);
    if (valuesYaml && valuesYaml.trim().length > 0) {
      args.push('-f', '-');
    }

    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      stdinText: valuesYaml && valuesYaml.trim().length > 0 ? valuesYaml : undefined,
      signal,
    });

    return clampStringFieldToBudget(
      {
        yaml: res.stdout,
        truncated: res.truncated,
      },
      'yaml',
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }

  public async templatePreview(
    params: {
      releaseName: string;
      chartRef: string;
      version?: string;
      namespace?: string;
      valuesYaml?: string;
    },
    signal?: AbortSignal
  ): Promise<HelmTemplatePreviewDto> {
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : undefined;
    const namespace = params.namespace ? assertSafeNamespace(params.namespace) : undefined;

    const rendered = await this.template(params, signal);
    let documents = splitRenderedManifests(rendered.yaml);
    let rawYaml = rendered.yaml;
    let truncated = rendered.truncated;

    // Enforce safe 820 KiB serialized IPC DTO budget (handles JSON escape expansion cleanly)
    const maxBudget = this.maxIpcResponseBytes;
    const measure = (): number =>
      Buffer.byteLength(
        JSON.stringify({ releaseName, chartRef, version, namespace, documents, rawYaml, truncated }),
        'utf8'
      );

    if (measure() > maxBudget) {
      truncated = true;
      let rawCap = Math.max(512, Math.floor((maxBudget - 4096) * 0.45));
      for (let attempt = 0; attempt < 16 && measure() > maxBudget; attempt += 1) {
        rawYaml = truncateUtf8Text(rawYaml, rawCap).text;
        while (documents.length > 1 && measure() > maxBudget) {
          documents = documents.slice(0, Math.max(1, Math.floor(documents.length * 0.75)));
        }
        if (documents.length === 1 && measure() > maxBudget) {
          documents = [
            {
              ...documents[0]!,
              yaml: truncateUtf8Text(documents[0]!.yaml, Math.max(256, Math.floor(rawCap * 0.7))).text,
            },
          ];
        }
        rawCap = Math.max(256, Math.floor(rawCap * 0.7));
      }
      if (measure() > maxBudget) {
        documents = [];
        rawYaml = '';
      }
    }

    return {
      releaseName,
      chartRef,
      version,
      namespace,
      documents,
      rawYaml,
      truncated,
    };
  }

  public async lint(
    params: { chartDir: string; valuesYaml?: string },
    signal?: AbortSignal
  ): Promise<HelmLintDto> {
    const chartTarget = await validateLocalPath(params.chartDir, {
      mustExist: true,
      expectDir: true,
      rejectSymlink: true,
      homeDir: this.homeDir,
      label: 'chartDir',
    });
    const valuesYaml = assertValuesByteBudget(params.valuesYaml);

    const args = ['lint', chartTarget.realPath];
    if (valuesYaml && valuesYaml.trim().length > 0) {
      args.push('-f', '-');
    }

    const res = await this.cliAdapter.runHelm(args, {
      binaryPath: this.getHelmPath(),
      stdinText: valuesYaml && valuesYaml.trim().length > 0 ? valuesYaml : undefined,
      allowNonZeroExit: true,
      signal,
    });

    const combined = [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join('\n');
    const bounded = truncateUtf8Text(combined, MAX_CLI_OUTPUT_BYTES);
    const messages = parseLintOutput(bounded.text);

    let dto: HelmLintDto = {
      chartDir: chartTarget.realPath,
      passed: res.exitCode === 0,
      exitCode: res.exitCode,
      messages,
      output: bounded.text,
      truncated: res.truncated || bounded.truncated,
    };
    dto = clampStringFieldToBudget(dto, 'output', this.maxIpcResponseBytes, (d) => ({
      ...d,
      truncated: true,
    }));
    while (
      dto.messages.length > 0 &&
      Buffer.byteLength(JSON.stringify(dto), 'utf8') > this.maxIpcResponseBytes
    ) {
      dto = {
        ...dto,
        messages: dto.messages.slice(0, Math.floor(dto.messages.length / 2)),
        truncated: true,
      };
    }
    return dto;
  }

  public async dryRun(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      namespace: string;
      releaseName: string;
      chartRef: string;
      version?: string;
      valuesYaml?: string;
    },
    signal?: AbortSignal
  ): Promise<HelmDryRunDto> {
    const context = assertSafeCliArg(params.context, 'context');
    const namespace = assertSafeNamespace(params.namespace);
    const releaseName = assertSafeReleaseName(params.releaseName);
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : undefined;
    const valuesYaml = assertValuesByteBudget(params.valuesYaml);
    const repoFlags = await this.repoService.getRepoCliFlags();

    const args = ['install', '--dry-run', '--debug', releaseName, chartRef, '--namespace', namespace, ...repoFlags];
    if (version) args.push('--version', version);
    if (valuesYaml && valuesYaml.trim().length > 0) {
      args.push('-f', '-');
    }

    const res = await this.cliAdapter.runHelmWithClusterAuth(snapshot, context, args, {
      binaryPath: this.getHelmPath(),
      stdinText: valuesYaml && valuesYaml.trim().length > 0 ? valuesYaml : undefined,
      signal,
    });

    return clampStringFieldToBudget(
      {
        context,
        namespace,
        releaseName,
        chartRef,
        version,
        output: res.stdout || res.stderr,
        truncated: res.truncated,
      },
      'output',
      this.maxIpcResponseBytes,
      (d) => ({ ...d, truncated: true })
    );
  }

  /* ------------------------------------------------------------------------ */
  /* 7 Authoring & Packaging Commands (Write-Gated + Path/Symlink Validated)  */
  /* ------------------------------------------------------------------------ */

  public async fetch(
    params: {
      chartRef: string;
      version?: string;
      destinationDir: string;
      untar?: boolean;
      confirmed?: boolean;
      clientEpoch?: string;
    },
    signal?: AbortSignal
  ): Promise<HelmMutationResult> {
    const chartRef = assertSafeChartRef(params.chartRef);
    const version = params.version ? assertSafeVersion(params.version) : undefined;
    const rawDest = assertSafeCliArg(params.destinationDir, 'destinationDir');

    return this.writeGate.execute({
      op: 'helm.fetch',
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `fetch:${chartRef}:${rawDest}`,
      targetLabel: `Helm Fetch ${chartRef} -> ${rawDest}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const dest = await validateLocalPath(rawDest, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: 'destinationDir',
        });
        const repoFlags = await this.repoService.getRepoCliFlags();
        const args = ['pull', chartRef, '--destination', dest.realPath, ...repoFlags];
        if (version) args.push('--version', version);
        if (params.untar) args.push('--untar');

        const res = await this.cliAdapter.runHelm(args, {
          binaryPath: this.getHelmPath(),
          signal,
        });

        return clampStringFieldToBudget(
          {
            action: 'fetch',
            ok: true,
            target: chartRef,
            path: dest.realPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Fetched "${chartRef}" into ${dest.realPath}.`,
          },
          'output',
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      },
    });
  }

  public async depUp(
    params: { chartDir: string; confirmed?: boolean; clientEpoch?: string },
    signal?: AbortSignal
  ): Promise<HelmMutationResult> {
    const rawDir = assertSafeCliArg(params.chartDir, 'chartDir');

    return this.writeGate.execute({
      op: 'helm.depUp',
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `depUp:${rawDir}`,
      targetLabel: `Helm Dependency Update ${rawDir}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: 'chartDir',
        });
        await validatePathInsideBase(chartDir.realPath, 'Chart.yaml', {
          mustExist: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: 'Chart.yaml',
        });

        const repoFlags = await this.repoService.getRepoCliFlags();
        const res = await this.cliAdapter.runHelm(
          ['dependency', 'update', chartDir.realPath, ...repoFlags],
          {
            binaryPath: this.getHelmPath(),
            signal,
          }
        );

        return clampStringFieldToBudget(
          {
            action: 'depUp',
            ok: true,
            target: chartDir.realPath,
            path: chartDir.realPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Updated Helm chart dependencies in ${chartDir.realPath}.`,
          },
          'output',
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      },
    });
  }

  public async create(
    params: { parentDir: string; chartName: string; confirmed?: boolean; clientEpoch?: string },
    signal?: AbortSignal
  ): Promise<HelmMutationResult> {
    const rawParent = assertSafeCliArg(params.parentDir, 'parentDir');
    const chartName = assertSafeChartName(params.chartName);

    return this.writeGate.execute({
      op: 'helm.create',
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `create:${rawParent}:${chartName}`,
      targetLabel: `Helm Create ${chartName} in ${rawParent}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const parent = await validateLocalPath(rawParent, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: 'parentDir',
        });

        const targetPath = path.join(parent.realPath, chartName);
        let exists = false;
        try {
          await lstat(targetPath);
          exists = true;
        } catch {
          exists = false;
        }
        if (exists) {
          throw new K8sTransportError(
            'CONFLICT',
            `Target chart directory already exists: ${targetPath}`,
            409
          );
        }

        const res = await this.cliAdapter.runHelm(['create', targetPath], {
          binaryPath: this.getHelmPath(),
          signal,
        });

        return clampStringFieldToBudget(
          {
            action: 'create',
            ok: true,
            target: chartName,
            path: targetPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Created Helm chart "${chartName}" at ${targetPath}.`,
          },
          'output',
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      },
    });
  }

  public async packageChart(
    params: { chartDir: string; destinationDir?: string; confirmed?: boolean; clientEpoch?: string },
    signal?: AbortSignal
  ): Promise<HelmMutationResult> {
    const rawChartDir = assertSafeCliArg(params.chartDir, 'chartDir');
    const rawDestDir = params.destinationDir?.trim()
      ? assertSafeCliArg(params.destinationDir, 'destinationDir')
      : undefined;

    return this.writeGate.execute({
      op: 'helm.package',
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `package:${rawChartDir}:${rawDestDir ?? ''}`,
      targetLabel: `Helm Package ${rawChartDir}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: 'chartDir',
        });
        await validatePathInsideBase(chartDir.realPath, 'Chart.yaml', {
          mustExist: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: 'Chart.yaml',
        });

        const args = ['package', chartDir.realPath];
        let destRealPath = chartDir.realPath;
        if (rawDestDir) {
          const dest = await validateLocalPath(rawDestDir, {
            mustExist: true,
            expectDir: true,
            rejectSymlink: true,
            homeDir: this.homeDir,
            label: 'destinationDir',
          });
          destRealPath = dest.realPath;
          args.push('--destination', dest.realPath);
        }

        const res = await this.cliAdapter.runHelm(args, {
          binaryPath: this.getHelmPath(),
          cwd: destRealPath,
          signal,
        });

        return clampStringFieldToBudget(
          {
            action: 'package',
            ok: true,
            target: chartDir.realPath,
            path: destRealPath,
            output: res.stdout || res.stderr,
            truncated: res.truncated,
            message: `Packaged Helm chart from ${chartDir.realPath}.`,
          },
          'output',
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      },
    });
  }

  /**
   * Atomically updates `Chart.yaml` dependencies without any shell execution, preventing duplicates.
   */
  public async insertDependency(params: {
    chartDir: string;
    name: string;
    version: string;
    repository: string;
    confirmed?: boolean;
    clientEpoch?: string;
  }): Promise<HelmMutationResult> {
    const rawChartDir = assertSafeCliArg(params.chartDir, 'chartDir');
    const name = assertSafeChartName(params.name);
    const version = assertSafeCliArg(params.version, 'version', DEP_VERSION_RE);
    const repository = assertSafeCliArg(params.repository, 'repository', REPO_URL_RE);

    return this.writeGate.execute({
      op: 'helm.insertDependency',
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `insertDep:${rawChartDir}:${name}`,
      targetLabel: `Insert Dependency ${name}@${version} into ${rawChartDir}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: 'chartDir',
        });
        const chartYaml = await validatePathInsideBase(chartDir.realPath, 'Chart.yaml', {
          mustExist: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: 'Chart.yaml',
        });

        const rawContent = await readFile(chartYaml.realPath, 'utf8');
        let parsed: unknown;
        try {
          parsed = parseYaml(rawContent, { prettyErrors: false });
        } catch (err) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Failed to parse Chart.yaml: ${redactErrorMessage(err)}`,
            400
          );
        }

        if (!isRecord(parsed)) {
          throw new K8sTransportError('INVALID_PARAMS', 'Chart.yaml must be a YAML mapping.', 400);
        }

        const existingDeps = Array.isArray(parsed.dependencies) ? parsed.dependencies : [];
        const duplicate = existingDeps.some(
          (dep) =>
            isRecord(dep) &&
            dep.name === name &&
            (dep.repository === repository || !dep.repository)
        );
        if (duplicate) {
          throw new K8sTransportError(
            'CONFLICT',
            `Dependency "${name}" (${repository}) already exists in Chart.yaml.`,
            409
          );
        }

        const nextDeps = [...existingDeps, { name, version, repository }];
        const nextDoc: Record<string, unknown> = {
          ...parsed,
          dependencies: nextDeps,
        };

        const serialized = stringifyYaml(nextDoc, { lineWidth: 0 });
        await writeFileAtomic(chartYaml.realPath, serialized);

        return clampStringFieldToBudget(
          {
            action: 'insertDependency',
            ok: true,
            target: `${name}@${version}`,
            path: chartYaml.realPath,
            output: serialized,
            message: `Added dependency "${name}" (${version}) to ${chartYaml.realPath}.`,
          },
          'output',
          this.maxIpcResponseBytes,
          (d) => ({ ...d, truncated: true })
        );
      },
    });
  }

  /**
   * Converts a Kubernetes YAML buffer or validated local file into a Helm template
   * with `{{ .Release.Name }}` / `{{ .Release.Namespace }}` scaffolding.
   * When `writeFile` is true, enforces WriteGate (`readOnlyMode` 403) and symlink/path checks.
   */
  public async convertToTemplate(params: {
    yaml?: string;
    filePath?: string;
    chartDir?: string;
    templateName?: string;
    writeFile?: boolean;
    confirmed?: boolean;
    clientEpoch?: string;
  }): Promise<HelmConvertResult> {
    const performTransform = async (): Promise<{ templateYaml: string; replacements: number }> => {
      let sourceYaml = '';
      if (typeof params.yaml === 'string' && params.yaml.trim().length > 0) {
        if (Buffer.byteLength(params.yaml, 'utf8') > MAX_LOCAL_YAML_BYTES) {
          throw new K8sTransportError('TOO_LARGE', 'Input YAML exceeds the 1 MiB byte budget.', 413);
        }
        sourceYaml = params.yaml;
      } else if (typeof params.filePath === 'string' && params.filePath.trim().length > 0) {
        const validatedFile = await validateLocalPath(params.filePath, {
          mustExist: true,
          expectFile: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          homeDir: this.homeDir,
          label: 'filePath',
        });
        sourceYaml = await readFile(validatedFile.realPath, 'utf8');
      } else {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          'convertToTemplate requires either a non-empty yaml buffer or filePath.',
          400
        );
      }

      const parsedDocs = parseAllDocuments(sourceYaml);
      const nonEmptyDocs = parsedDocs.filter((d) => d.contents !== null);
      if (nonEmptyDocs.length === 0) {
        throw new K8sTransportError('INVALID_PARAMS', 'Input YAML contains no valid Kubernetes manifests.', 400);
      }
      if (nonEmptyDocs.length > MAX_CONVERT_DOCS) {
        throw new K8sTransportError(
          'TOO_LARGE',
          `Input contains ${nonEmptyDocs.length} YAML documents (max ${MAX_CONVERT_DOCS}).`,
          413
        );
      }

      const tokens = new Map<string, string>();
      let tokenIdx = 0;
      const makeToken = (expr: string): string => {
        const key = `__ORCA_CONV_${tokenIdx}__`;
        tokenIdx += 1;
        tokens.set(key, expr);
        return key;
      };

      let replacements = 0;
      const renderedDocs: string[] = [];

      for (const doc of nonEmptyDocs) {
        if (doc.errors.length > 0) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Invalid YAML document: ${doc.errors[0]?.message ?? 'parse error'}`,
            400
          );
        }
        const obj = doc.toJS() as unknown;
        if (!isRecord(obj)) {
          throw new K8sTransportError('INVALID_PARAMS', 'Each Kubernetes manifest must be a YAML object.', 400);
        }

        const cloned = structuredClone(obj) as Record<string, unknown>;
        if (!isRecord(cloned.metadata)) {
          cloned.metadata = {};
        }
        const meta = cloned.metadata as Record<string, unknown>;

        if (typeof meta.name === 'string' && meta.name.trim().length > 0) {
          const origName = meta.name.trim();
          meta.name = makeToken(
            nonEmptyDocs.length === 1
              ? `{{ .Release.Name }}`
              : `{{ .Release.Name }}-${origName}`
          );
          replacements += 1;
        } else {
          meta.name = makeToken('{{ .Release.Name }}');
          replacements += 1;
        }

        if (typeof meta.namespace === 'string' && meta.namespace.trim().length > 0) {
          meta.namespace = makeToken('{{ .Release.Namespace }}');
          replacements += 1;
        } else if (cloned.kind !== 'Namespace' && cloned.kind !== 'ClusterRole' && cloned.kind !== 'ClusterRoleBinding') {
          meta.namespace = makeToken('{{ .Release.Namespace }}');
          replacements += 1;
        }

        const labels = isRecord(meta.labels) ? { ...meta.labels } : {};
        if (!('app.kubernetes.io/managed-by' in labels)) {
          labels['app.kubernetes.io/managed-by'] = makeToken('{{ .Release.Service }}');
          replacements += 1;
        }
        if (!('app.kubernetes.io/instance' in labels)) {
          labels['app.kubernetes.io/instance'] = makeToken('{{ .Release.Name }}');
          replacements += 1;
        }
        meta.labels = labels;

        const outYaml = unmaskTemplateExpressions(stringifyYaml(cloned, { lineWidth: 0 }), tokens);
        renderedDocs.push(outYaml.trimEnd());
      }

      return {
        templateYaml: `${renderedDocs.join('\n---\n')}\n`,
        replacements,
      };
    };

    if (!params.writeFile) {
      const { templateYaml, replacements } = await performTransform();
      const result: HelmConvertResult = {
        templateYaml,
        replacements,
        message: `Converted YAML into Helm template (${replacements} template expression(s)).`,
      };
      assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);
      return result;
    }

    const rawChartDir = assertSafeCliArg(params.chartDir ?? '', 'chartDir');
    const templateName = assertSafeTemplateFileName(params.templateName ?? 'template.yaml');

    return this.writeGate.execute({
      op: 'helm.convertToTemplate',
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `convert:${rawChartDir}:${templateName}`,
      targetLabel: `Convert to Template -> ${rawChartDir}/templates/${templateName}`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: 'chartDir',
        });

        const { templateYaml, replacements } = await performTransform();

        const templatesDir = path.join(chartDir.realPath, 'templates');
        try {
          const tStat = await lstat(templatesDir);
          if (tStat.isSymbolicLink() || !tStat.isDirectory()) {
            throw new K8sTransportError(
              'FORBIDDEN',
              'Chart templates directory must be a regular non-symlink directory.',
              403
            );
          }
        } catch (err) {
          if (err instanceof K8sTransportError) throw err;
          await mkdir(templatesDir, { recursive: false });
        }

        const outTarget = await validatePathInsideBase(
          chartDir.realPath,
          path.join('templates', templateName),
          {
            mustExist: false,
            expectFile: true,
            rejectSymlink: true,
            label: 'template file',
          }
        );

        const result: HelmConvertResult = {
          templateYaml,
          replacements,
          writtenPath: outTarget.realPath,
          message: `Wrote Helm template (${replacements} replacements) to ${outTarget.realPath}.`,
        };
        assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);

        await writeFileAtomic(outTarget.realPath, templateYaml);
        return result;
      },
    });
  }

  /**
   * Extracts a YAML property at `propertyPath` into `values.yaml` under `parameterName`
   * and replaces the property in the template with `{{ .Values.<parameterName> }}`.
   */
  public async parameterise(params: {
    templateYaml: string;
    valuesYaml?: string;
    chartDir?: string;
    templateRelPath?: string;
    propertyPath: string;
    parameterName: string;
    writeFile?: boolean;
    confirmed?: boolean;
    clientEpoch?: string;
  }): Promise<HelmParameteriseResult> {
    const propertyPath = assertSafeCliArg(params.propertyPath, 'propertyPath');
    const parameterName = assertSafeCliArg(params.parameterName, 'parameterName', PARAMETER_NAME_RE);

    if (typeof params.templateYaml !== 'string' || !params.templateYaml.trim()) {
      throw new K8sTransportError('INVALID_PARAMS', 'templateYaml must be a non-empty string.', 400);
    }
    if (Buffer.byteLength(params.templateYaml, 'utf8') > MAX_LOCAL_YAML_BYTES) {
      throw new K8sTransportError('TOO_LARGE', 'templateYaml exceeds the 1 MiB byte budget.', 413);
    }
    assertValuesByteBudget(params.valuesYaml);

    const runTransform = (existingValuesText?: string): { templateYaml: string; valuesYaml: string } => {
      const segments = parsePropertySegments(propertyPath);
      const { masked, tokens } = maskTemplateExpressions(params.templateYaml);

      let parsedTemplate: unknown;
      try {
        parsedTemplate = parseYaml(masked, { prettyErrors: false });
      } catch (err) {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          `Failed to parse templateYaml: ${redactErrorMessage(err)}`,
          400
        );
      }

      if (!isRecord(parsedTemplate)) {
        throw new K8sTransportError('INVALID_PARAMS', 'templateYaml must parse into a YAML mapping.', 400);
      }

      // Traverse to parent container of propertyPath
      let cursor: unknown = parsedTemplate;
      for (let i = 0; i < segments.length - 1; i += 1) {
        const seg = segments[i]!;
        if (typeof seg === 'number') {
          if (!Array.isArray(cursor) || seg < 0 || seg >= cursor.length) {
            throw new K8sTransportError(
              'NOT_FOUND',
              `Property path "${propertyPath}" not found at index ${seg}.`,
              404
            );
          }
          cursor = cursor[seg];
        } else {
          if (!isRecord(cursor) || !(seg in cursor)) {
            throw new K8sTransportError(
              'NOT_FOUND',
              `Property path "${propertyPath}" not found at key "${seg}".`,
              404
            );
          }
          cursor = cursor[seg];
        }
      }

      const leaf = segments[segments.length - 1]!;
      let extractedValue: unknown;
      const exprSentinel = '__ORCA_PARAM_EXPR__';
      tokens.set(exprSentinel, `{{ .Values.${parameterName} }}`);

      if (typeof leaf === 'number') {
        if (!Array.isArray(cursor) || leaf < 0 || leaf >= cursor.length) {
          throw new K8sTransportError(
            'NOT_FOUND',
            `Property path "${propertyPath}" not found at index ${leaf}.`,
            404
          );
        }
        extractedValue = cursor[leaf];
        cursor[leaf] = exprSentinel;
      } else {
        if (!isRecord(cursor) || !(leaf in cursor)) {
          throw new K8sTransportError(
            'NOT_FOUND',
            `Property path "${propertyPath}" not found at key "${leaf}".`,
            404
          );
        }
        extractedValue = cursor[leaf];
        cursor[leaf] = exprSentinel;
      }

      // Parse existing values.yaml (if any) and merge extracted value
      let valuesObj: Record<string, unknown> = {};
      const baseValues = existingValuesText ?? params.valuesYaml ?? '';
      if (baseValues.trim().length > 0) {
        let parsedVals: unknown;
        try {
          parsedVals = parseYaml(baseValues, { prettyErrors: false });
        } catch (err) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Failed to parse valuesYaml: ${redactErrorMessage(err)}`,
            400
          );
        }
        if (isRecord(parsedVals)) {
          valuesObj = { ...parsedVals };
        }
      }

      // Unmask extracted value if it was a string token
      const cleanExtracted =
        typeof extractedValue === 'string'
          ? unmaskTemplateExpressions(extractedValue, tokens)
          : extractedValue;
      setNestedValue(valuesObj, parameterName, cleanExtracted);

      const nextTemplateYaml = unmaskTemplateExpressions(
        stringifyYaml(parsedTemplate, { lineWidth: 0 }),
        tokens
      );
      const nextValuesYaml = stringifyYaml(valuesObj, { lineWidth: 0 });

      return {
        templateYaml: nextTemplateYaml,
        valuesYaml: nextValuesYaml,
      };
    };

    if (!params.writeFile) {
      const { templateYaml, valuesYaml } = runTransform();
      const result: HelmParameteriseResult = {
        templateYaml,
        valuesYaml,
        propertyPath,
        parameterName,
        message: `Parameterised "${propertyPath}" as {{ .Values.${parameterName} }}.`,
      };
      assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);
      return result;
    }

    const rawChartDir = assertSafeCliArg(params.chartDir ?? '', 'chartDir');
    const rawRelPath = assertSafeCliArg(params.templateRelPath ?? '', 'templateRelPath');

    return this.writeGate.execute({
      op: 'helm.parameterise',
      clientEpoch: params.clientEpoch,
      requireEpoch: false,
      dedupeKey: `parameterise:${rawChartDir}:${rawRelPath}:${parameterName}`,
      targetLabel: `Parameterise ${rawRelPath} (${propertyPath} -> ${parameterName})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      run: async () => {
        const chartDir = await validateLocalPath(rawChartDir, {
          mustExist: true,
          expectDir: true,
          rejectSymlink: true,
          homeDir: this.homeDir,
          label: 'chartDir',
        });

        const templateFile = await validatePathInsideBase(chartDir.realPath, rawRelPath, {
          mustExist: false,
          expectFile: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: 'templateRelPath',
        });

        const valuesFile = await validatePathInsideBase(chartDir.realPath, 'values.yaml', {
          mustExist: false,
          expectFile: true,
          rejectSymlink: true,
          maxBytes: MAX_LOCAL_YAML_BYTES,
          label: 'values.yaml',
        });

        let diskValuesText = params.valuesYaml;
        if (diskValuesText === undefined && valuesFile.exists) {
          diskValuesText = await readFile(valuesFile.realPath, 'utf8');
        }

        const { templateYaml, valuesYaml } = runTransform(diskValuesText);

        const result: HelmParameteriseResult = {
          templateYaml,
          valuesYaml,
          propertyPath,
          parameterName,
          writtenTemplatePath: templateFile.realPath,
          writtenValuesPath: valuesFile.realPath,
          message: `Parameterised "${propertyPath}" -> {{ .Values.${parameterName} }} and updated ${templateFile.realPath} & ${valuesFile.realPath}.`,
        };
        assertJsonWithinIpcBudget(result, this.maxIpcResponseBytes);

        await writeFileAtomic(templateFile.realPath, templateYaml);
        await writeFileAtomic(valuesFile.realPath, valuesYaml);
        return result;
      },
    });
  }
}
