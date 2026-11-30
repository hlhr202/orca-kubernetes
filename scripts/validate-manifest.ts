import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MAX_PLUGIN_FILES = 2000;
const MAX_PLUGIN_BYTES = 50 * 1024 * 1024;
const MAX_PANEL_ENTRY_BYTES = 10 * 1024 * 1024;
const MAX_STATIC_ASSET_BYTES = 16 * 1024 * 1024;
const MAX_SOURCE_LINES = 2000;

const ALLOWED_CAPABILITIES = new Set(['storage:own', 'settings:own', 'notifications:show']);
const ALLOWED_TONES = new Set(['neutral', 'accent', 'success', 'warning', 'danger']);
const ALLOWED_ICONS = new Set([
  'activity', 'alert-circle', 'alert-triangle', 'archive', 'arrow-down', 'arrow-left',
  'arrow-right', 'arrow-up', 'bar-chart-3', 'bell', 'blocks', 'book', 'bookmark', 'bot', 'box', 'branch', 'bug', 'calendar',
  'check', 'check-circle', 'chevron-down', 'chevron-left', 'chevron-right', 'chevron-up',
  'clock', 'cloud', 'code', 'command', 'cpu', 'database', 'download', 'edit', 'external-link',
  'eye', 'file', 'filter', 'flame', 'folder', 'git-branch', 'git-commit', 'git-merge',
  'git-pull-request', 'globe', 'hard-drive', 'home', 'info', 'key', 'layers', 'link', 'list',
  'lock', 'package', 'play', 'plus', 'refresh-cw', 'search', 'settings', 'shield',
  'sliders', 'sparkles', 'terminal', 'trash', 'unlock', 'upload', 'user', 'users', 'wrench',
  'x', 'x-circle', 'zap',
]);

const SVG_PATH_RE = /^[Mm][0-9eE.,+\-\sAaCcHhLlMmQqSsTtVvZz]+$/;
const ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

interface Manifest {
  manifestVersion?: unknown;
  pluginApi?: unknown;
  execution?: unknown;
  id?: unknown;
  name?: unknown;
  version?: unknown;
  license?: unknown;
  publisher?: unknown;
  engines?: { orca?: unknown };
  main?: unknown;
  contributes?: {
    panels?: Array<{
      id?: unknown;
      title?: unknown;
      entry?: unknown;
      ui?: unknown;
      icon?: { path?: unknown; viewBox?: unknown; mode?: unknown };
    }>;
    statusBarItems?: Array<{
      id?: unknown;
      text?: unknown;
      icon?: unknown;
      tone?: unknown;
      tooltip?: unknown;
      command?: unknown;
    }>;
    commands?: Array<{ id?: unknown; title?: unknown }>;
    settings?: Array<{
      key?: unknown;
      type?: unknown;
      default?: unknown;
      minimum?: unknown;
      maximum?: unknown;
    }>;
  };
  cover?: { path?: unknown; alt?: unknown };
  screenshots?: Array<{ path?: unknown; alt?: unknown; caption?: unknown; theme?: unknown }>;
  capabilities?: Array<{ kind?: unknown }>;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    fileCount: number;
    totalBytes: number;
    checkedSourceFiles: number;
  };
}

async function walkDir(
  baseDir: string,
  dir: string,
  ignoreNames: Set<string>
): Promise<Array<{ fullPath: string; relPath: string; size: number }>> {
  const entries = await readdir(dir, { withFileTypes: true });
  const results: Array<{ fullPath: string; relPath: string; size: number }> = [];

  for (const entry of entries) {
    if (ignoreNames.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      results.push(...(await walkDir(baseDir, fullPath, ignoreNames)));
    } else if (entry.isFile()) {
      const info = await stat(fullPath);
      results.push({ fullPath, relPath, size: info.size });
    }
  }
  return results;
}

export async function validatePlugin(rootDir: string = ROOT_DIR): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const manifestPath = path.join(rootDir, 'orca-plugin.json');
  let manifest: Manifest;
  try {
    const raw = await readFile(manifestPath, 'utf8');
    manifest = JSON.parse(raw) as Manifest;
  } catch (err) {
    return {
      ok: false,
      errors: [`Failed to read/parse orca-plugin.json: ${String(err)}`],
      warnings,
      stats: { fileCount: 0, totalBytes: 0, checkedSourceFiles: 0 },
    };
  }

  // 1. Core Manifest v2 checks
  if (manifest.manifestVersion !== 2) errors.push('manifestVersion must be 2');
  if (manifest.pluginApi !== 1) errors.push('pluginApi must be 1');
  if (manifest.execution !== 'trusted-worker') errors.push('execution must be "trusted-worker"');
  if (typeof manifest.id !== 'string' || !ID_RE.test(manifest.id)) {
    errors.push('id must be kebab-case <= 64 chars');
  }
  if (typeof manifest.name !== 'string' || manifest.name.length === 0) {
    errors.push('name must be a non-empty string');
  }
  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+/.test(manifest.version)) {
    errors.push('version must be semver');
  }
  if ('publisher' in manifest && manifest.publisher !== undefined) {
    errors.push('publisher field is deprecated and must be omitted');
  }
  if (manifest.engines?.orca !== '>=1.4.274') {
    errors.push('engines.orca must be ">=1.4.274"');
  }
  if (manifest.main !== 'dist/worker.js') {
    errors.push('main must be "dist/worker.js"');
  }

  // 2. Panels
  const panels = manifest.contributes?.panels ?? [];
  if (panels.length !== 1) {
    errors.push(`Expected 1 panel, found ${panels.length}`);
  }
  for (const panel of panels) {
    if (panel.ui !== 'html') errors.push(`Panel ${String(panel.id)} must use ui: "html"`);
    if (typeof panel.entry !== 'string' || panel.entry.length === 0) {
      errors.push(`Panel ${String(panel.id)} missing entry`);
    } else {
      const entryFull = path.join(rootDir, panel.entry);
      try {
        const info = await stat(entryFull);
        if (info.size > MAX_PANEL_ENTRY_BYTES) {
          errors.push(`Panel entry ${panel.entry} exceeds 10 MiB limit`);
        }
      } catch {
        errors.push(`Panel entry file missing: ${panel.entry}`);
      }
    }
    const iconPath = panel.icon?.path;
    if (
      typeof iconPath !== 'string' ||
      iconPath.length < 1 ||
      iconPath.length > 4096 ||
      !SVG_PATH_RE.test(iconPath)
    ) {
      errors.push(`Panel ${String(panel.id)} icon.path must be a valid single SVG path (1..4096 chars)`);
    }
    if (panel.icon?.viewBox !== '0 0 24 24') {
      errors.push(`Panel ${String(panel.id)} icon.viewBox must be "0 0 24 24"`);
    }
    if (panel.icon?.mode !== 'fill' && panel.icon?.mode !== 'stroke') {
      errors.push(`Panel ${String(panel.id)} icon.mode must be "fill" or "stroke"`);
    }
  }

  // 3. Commands
  const commandIds = new Set<string>();
  for (const cmd of manifest.contributes?.commands ?? []) {
    if (typeof cmd.id !== 'string' || cmd.id.length === 0) {
      errors.push('Command missing id');
    } else if (commandIds.has(cmd.id)) {
      errors.push(`Duplicate command id "${cmd.id}"`);
    } else {
      commandIds.add(cmd.id);
    }
    if (typeof cmd.title !== 'string' || cmd.title.length === 0) {
      errors.push(`Command ${String(cmd.id)} missing title`);
    }
  }

  // 4. Status bar items
  for (const item of manifest.contributes?.statusBarItems ?? []) {
    if (typeof item.id !== 'string' || item.id.length === 0) {
      errors.push('statusBarItem missing id');
    }
    if (typeof item.text !== 'string' || item.text.length > 64) {
      errors.push(`statusBarItem ${String(item.id)} text must be <= 64 chars`);
    }
    if (typeof item.tooltip !== 'string' || item.tooltip.length > 256) {
      errors.push(`statusBarItem ${String(item.id)} tooltip must be <= 256 chars`);
    }
    if (typeof item.icon !== 'string' || !ALLOWED_ICONS.has(item.icon)) {
      errors.push(`statusBarItem ${String(item.id)} uses invalid icon "${String(item.icon)}"`);
    }
    if (typeof item.tone !== 'string' || !ALLOWED_TONES.has(item.tone)) {
      errors.push(`statusBarItem ${String(item.id)} uses invalid tone "${String(item.tone)}"`);
    }
    if (typeof item.command === 'string' && !commandIds.has(item.command)) {
      errors.push(`statusBarItem ${String(item.id)} references unknown command "${item.command}"`);
    }
  }

  // 5. Settings
  const settingKeys = new Set<string>();
  for (const setting of manifest.contributes?.settings ?? []) {
    if (typeof setting.key !== 'string' || setting.key.length === 0) {
      errors.push('Setting missing key');
    } else if (settingKeys.has(setting.key)) {
      errors.push(`Duplicate setting key "${setting.key}"`);
    } else {
      settingKeys.add(setting.key);
    }
    if (!['string', 'boolean', 'integer', 'number'].includes(String(setting.type))) {
      errors.push(`Setting ${String(setting.key)} has invalid type "${String(setting.type)}"`);
    }
  }

  // 6. Capabilities & Catalog Media
  const declaredCaps = new Set<string>();
  for (const cap of manifest.capabilities ?? []) {
    if (typeof cap.kind !== 'string' || !ALLOWED_CAPABILITIES.has(cap.kind)) {
      errors.push(`Unexpected capability "${String(cap.kind)}"`);
    } else {
      declaredCaps.add(cap.kind);
    }
  }

  if (manifest.cover?.path) {
    try {
      await stat(path.join(rootDir, String(manifest.cover.path)));
    } catch {
      errors.push(`Missing cover image: ${String(manifest.cover.path)}`);
    }
  }
  for (const shot of manifest.screenshots ?? []) {
    if (typeof shot.path !== 'string' || !shot.path) {
      errors.push('Screenshot entry missing path');
    } else {
      try {
        await stat(path.join(rootDir, shot.path));
      } catch {
        errors.push(`Missing screenshot image: ${shot.path}`);
      }
    }
  }

  // 7. Built artifact checks & folder limits
  for (const requiredDist of ['dist/worker.js', 'dist/panel.js', 'dist/panel.css', 'dist/panel.html']) {
    try {
      const info = await stat(path.join(rootDir, requiredDist));
      if (info.size > MAX_STATIC_ASSET_BYTES) {
        errors.push(`${requiredDist} exceeds 16 MiB static asset limit`);
      }
    } catch {
      errors.push(`Missing built artifact: ${requiredDist}`);
    }
  }

  const allFiles = await walkDir(rootDir, rootDir, new Set(['.git', 'node_modules', '.pnpm-store']));
  const fileCount = allFiles.length;
  const totalBytes = allFiles.reduce((acc, f) => acc + f.size, 0);
  if (fileCount > MAX_PLUGIN_FILES) {
    errors.push(`Plugin folder has ${fileCount} files (limit: ${MAX_PLUGIN_FILES})`);
  }
  if (totalBytes > MAX_PLUGIN_BYTES) {
    errors.push(`Plugin folder size ${totalBytes} bytes exceeds 50 MiB limit`);
  }

  // 8. rules.md compliance: TS-only authored code, <= 2000 lines, capability usage scan
  let checkedSourceFiles = 0;
  for (const file of allFiles) {
    const isAuthoredDir =
      file.relPath.startsWith('src/') ||
      file.relPath.startsWith('scripts/') ||
      file.relPath.startsWith('tests/');
    if (!isAuthoredDir) continue;

    if (/\.(js|mjs|cjs)$/.test(file.relPath)) {
      errors.push(`rules.md violation: JavaScript source file not allowed: ${file.relPath}`);
    }

    if (/\.(ts|css|html)$/.test(file.relPath)) {
      checkedSourceFiles += 1;
      const content = await readFile(file.fullPath, 'utf8');
      const lineCount = content.split('\n').length;
      if (lineCount > MAX_SOURCE_LINES) {
        errors.push(
          `rules.md violation: ${file.relPath} has ${lineCount} lines (limit: ${MAX_SOURCE_LINES})`
        );
      }

      if (file.relPath.startsWith('src/') && file.relPath.endsWith('.ts')) {
        if (content.includes("call('notifications.show'") && !declaredCaps.has('notifications:show')) {
          errors.push(`${file.relPath} calls notifications.show without notifications:show capability`);
        }
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: { fileCount, totalBytes, checkedSourceFiles },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  validatePlugin()
    .then((result) => {
      if (!result.ok) {
        console.error('Manifest/package validation FAILED:');
        for (const err of result.errors) {
          console.error(`  - ${err}`);
        }
        process.exitCode = 1;
        return;
      }
      console.log(
        `Manifest/package validation PASSED (${result.stats.fileCount} files, ${(
          result.stats.totalBytes / 1024
        ).toFixed(1)} KiB total, ${result.stats.checkedSourceFiles} source files checked).`
      );
    })
    .catch((err: unknown) => {
      console.error('Validation crashed:', err);
      process.exitCode = 1;
    });
}
