import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import type { Disposable, HostApi, SettingsApi, SettingsChangeEvent, StorageApi } from 'orca/host';
import type { CommandContext, OrcaWorkerApi, PanelHandleContext } from 'orca/worker';
import {
  COMMAND_IDS,
  PLUGIN_SETTING_KEYS,
  STATUS_BAR_ITEM_ID,
  type ApiResponse,
  type BootstrapPayload,
  type DiagnosticsSummary,
  type PluginSettings,
} from '../src/protocol.ts';
import { validatePlugin } from '../scripts/validate-manifest.ts';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ALL_22_ORCA_TOKENS = [
  '--orca-background',
  '--orca-foreground',
  '--orca-card',
  '--orca-card-foreground',
  '--orca-popover',
  '--orca-popover-foreground',
  '--orca-primary',
  '--orca-primary-foreground',
  '--orca-secondary',
  '--orca-secondary-foreground',
  '--orca-muted',
  '--orca-muted-foreground',
  '--orca-accent',
  '--orca-accent-foreground',
  '--orca-destructive',
  '--orca-destructive-foreground',
  '--orca-border',
  '--orca-input',
  '--orca-ring',
  '--orca-radius',
  '--orca-font-sans',
  '--orca-font-mono',
] as const;

interface MockWorkerHarness {
  orca: OrcaWorkerApi;
  panelHandlers: Map<string, (input: unknown, ctx: PanelHandleContext) => Promise<unknown>>;
  commandHandlers: Map<string, (args: unknown, ctx: CommandContext) => Promise<unknown> | unknown>;
  postedEvents: Array<{ event: string; payload: unknown }>;
  hostCalls: Array<{ method: string; params: unknown }>;
  settingsMap: Map<string, unknown>;
  logs: string[];
  emitSettingChange: (key: string, newValue: unknown) => void;
  disposedCount: () => number;
}

function createMockWorkerApi(): MockWorkerHarness {
  const panelHandlers = new Map<string, (input: unknown, ctx: PanelHandleContext) => Promise<unknown>>();
  const commandHandlers = new Map<string, (args: unknown, ctx: CommandContext) => Promise<unknown> | unknown>();
  const postedEvents: Array<{ event: string; payload: unknown }> = [];
  const hostCalls: Array<{ method: string; params: unknown }> = [];
  const settingsMap = new Map<string, unknown>();
  const storageMap = new Map<string, unknown>();
  const settingListeners = new Set<(event: SettingsChangeEvent) => void>();
  const logs: string[] = [];
  let disposed = 0;

  const trackDisposable = (cleanup?: () => void): Disposable => ({
    dispose: () => {
      disposed += 1;
      cleanup?.();
    },
  });

  const host: HostApi = {
    has: (method: string) => method === 'statusBar.update' || method === 'notifications.show',
    call: async (method: string, params?: unknown) => {
      hostCalls.push({ method, params });
      return undefined as never;
    },
  };

  const settings: SettingsApi = {
    get: async <T = unknown>(key: string) => settingsMap.get(key) as T | undefined,
    set: async (key: string, value: unknown) => {
      settingsMap.set(key, value);
    },
    onDidChange: (handler) => {
      settingListeners.add(handler);
      return trackDisposable(() => settingListeners.delete(handler));
    },
  };

  const storage: StorageApi = {
    get: async <T = unknown>(key: string) => storageMap.get(key) as T | undefined,
    set: async (key: string, value: unknown) => {
      storageMap.set(key, value);
    },
    delete: async (key: string) => {
      storageMap.delete(key);
    },
    keys: async () => [...storageMap.keys()],
    onDidChange: () => trackDisposable(),
  };

  const orca: OrcaWorkerApi = {
    api: { major: 1, minor: 10 },
    host,
    panels: {
      handle: (name: string, handler: (input: unknown, ctx: PanelHandleContext) => Promise<unknown>) => {
        panelHandlers.set(name, handler);
        return trackDisposable(() => panelHandlers.delete(name));
      },
      post: (event: string, payload: unknown) => {
        postedEvents.push({ event, payload });
      },
    } as OrcaWorkerApi['panels'],
    commands: {
      register: (commandId, handler) => {
        commandHandlers.set(commandId, handler);
        return trackDisposable(() => commandHandlers.delete(commandId));
      },
    },
    storage,
    settings,
    log: (message: string) => {
      logs.push(message);
    },
  };

  return {
    orca,
    panelHandlers,
    commandHandlers,
    postedEvents,
    hostCalls,
    settingsMap,
    logs,
    emitSettingChange: (key: string, newValue: unknown) => {
      const oldValue = settingsMap.get(key);
      settingsMap.set(key, newValue);
      for (const listener of settingListeners) {
        listener({ key, oldValue, newValue });
      }
    },
    disposedCount: () => disposed,
  };
}

const execFileAsync = promisify(execFile);

async function listFilesByExt(dir: string, ext: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFilesByExt(full, ext)));
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      files.push(full);
    }
  }
  return files;
}

async function listTsFiles(dir: string): Promise<string[]> {
  return listFilesByExt(dir, '.ts');
}

function assertStrictJsonValue(value: unknown, pathLabel = 'root'): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return;
  }
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${pathLabel} must be a finite JSON number`);
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertStrictJsonValue(value[i], `${pathLabel}[${i}]`);
    }
    return;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    assert.ok(proto === Object.prototype || proto === null, `${pathLabel} must be a plain object`);
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      assert.notEqual(v, undefined, `${pathLabel}.${k} must not be undefined (Orca strict JSON)`);
      assertStrictJsonValue(v, `${pathLabel}.${k}`);
    }
    return;
  }
  assert.fail(`${pathLabel} has non-JSON type ${typeof value}`);
}

describe('Packaging, Manifest v2, Rules & Built Worker Verification', () => {
  it('passes offline Manifest v2 and rules validation', async () => {
    const result = await validatePlugin(ROOT_DIR);
    assert.deepEqual(result.errors, []);
    assert.equal(result.ok, true);
    assert.ok(result.stats.checkedSourceFiles > 0);
  });

  it('declares exact Manifest v2 identity, 5 commands, 9 settings, and 3 minimal capabilities', async () => {
    const raw = await readFile(path.join(ROOT_DIR, 'orca-plugin.json'), 'utf8');
    const manifest = JSON.parse(raw) as {
      manifestVersion: number;
      pluginApi: number;
      execution: string;
      id: string;
      name: string;
      engines: { orca: string };
      main: string;
      contributes: {
        panels: Array<{ id: string; entry: string; ui: string; icon: { viewBox: string; mode: string; path: string } }>;
        statusBarItems: Array<{ id: string; command: string }>;
        commands: Array<{ id: string }>;
        settings: Array<{ key: string }>;
      };
      capabilities: Array<{ kind: string }>;
    };

    assert.equal(manifest.manifestVersion, 2);
    assert.equal(manifest.pluginApi, 1);
    assert.equal(manifest.execution, 'trusted-worker');
    assert.equal(manifest.id, 'kubernetes');
    assert.equal(manifest.name, 'Kubernetes');
    assert.equal((manifest as { version?: string }).version, '1.0.0');
    const pkgJson = JSON.parse(await readFile(path.join(ROOT_DIR, 'package.json'), 'utf8')) as { version?: string };
    assert.equal(pkgJson.version, '1.0.0');
    assert.equal(manifest.engines.orca, '>=1.4.274');
    assert.equal(manifest.main, 'dist/worker.js');
    assert.equal(manifest.contributes.panels.length, 1);
    assert.equal(manifest.contributes.panels[0]?.icon.viewBox, '0 0 24 24');
    assert.equal(manifest.contributes.panels[0]?.icon.mode, 'fill');
    assert.equal(manifest.contributes.statusBarItems.length, 1);
    assert.equal(manifest.contributes.statusBarItems[0]?.id, STATUS_BAR_ITEM_ID);
    assert.equal(manifest.contributes.commands.length, 5);
    assert.deepEqual(
      manifest.contributes.commands.map((c) => c.id),
      Object.values(COMMAND_IDS)
    );
    assert.equal(manifest.contributes.settings.length, 9);
    assert.deepEqual(
      manifest.contributes.settings.map((s) => s.key),
      [...PLUGIN_SETTING_KEYS]
    );
    assert.deepEqual(
      manifest.capabilities.map((c) => c.kind),
      ['storage:own', 'settings:own', 'notifications:show']
    );
  });

  it('produces self-contained dist bundles and THIRD_PARTY_NOTICES.txt', async () => {
    for (const artifact of ['dist/worker.js', 'dist/panel.js', 'dist/panel.css', 'dist/panel.html', 'THIRD_PARTY_NOTICES.txt']) {
      const info = await stat(path.join(ROOT_DIR, artifact));
      assert.ok(info.size > 0, `${artifact} must be non-empty`);
    }

    const notices = await readFile(path.join(ROOT_DIR, 'THIRD_PARTY_NOTICES.txt'), 'utf8');
    assert.ok(notices.includes('THIRD-PARTY SOFTWARE NOTICES'), 'THIRD_PARTY_NOTICES.txt header present');
    assert.ok(notices.includes('yaml@'), 'THIRD_PARTY_NOTICES.txt lists bundled yaml');
    assert.ok(notices.includes('@xterm/xterm@'), 'THIRD_PARTY_NOTICES.txt lists bundled @xterm/xterm');

    const panelJs = await readFile(path.join(ROOT_DIR, 'dist/panel.js'), 'utf8');
    assert.equal(/\bimport\s+.*from\s+['"]/.test(panelJs), false, 'dist/panel.js must be a self-contained browser IIFE');
  });

  it('enforces all 22 --orca-* tokens, zero hex colors across all authored CSS, @container breakpoints, and RTL/LTR rules', async () => {
    const cssFiles = await listFilesByExt(path.join(ROOT_DIR, 'src/panel'), '.css');
    assert.ok(cssFiles.length >= 3, 'Expected at least 3 authored CSS files under src/panel');

    let combinedCss = '';
    for (const cssFile of cssFiles) {
      const content = await readFile(cssFile, 'utf8');
      const rel = path.relative(ROOT_DIR, cssFile);
      const hexMatches = content.match(/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g);
      assert.equal(hexMatches, null, `Found forbidden hardcoded hex colors in ${rel}: ${String(hexMatches)}`);
      combinedCss += `\n${content}`;
    }

    for (const token of ALL_22_ORCA_TOKENS) {
      assert.ok(combinedCss.includes(token), `Missing required Orca CSS token: ${token}`);
    }

    assert.ok(combinedCss.includes('html.light'), 'style.css must calibrate html.light');
    assert.ok(combinedCss.includes('html.dark'), 'style.css must calibrate html.dark');
    assert.ok(combinedCss.includes('oklch('), 'style.css must use oklch() for semantic accents');
    assert.ok(combinedCss.includes('color-mix('), 'style.css must use color-mix() for semantic surfaces');
    assert.ok(combinedCss.includes('@container k8s-panel (max-width: 559px)'));
    assert.ok(combinedCss.includes('@container k8s-panel (min-width: 560px) and (max-width: 959px)'));
    assert.ok(combinedCss.includes('@container k8s-panel (min-width: 960px)'));
    assert.ok(combinedCss.includes('direction: ltr;'));
    assert.ok(combinedCss.includes('unicode-bidi: plaintext;'));
  });

  it('enforces strict panel CSP & security hygiene (zero innerHTML, eval, dialogs, navigator.clipboard)', async () => {
    const panelFiles = await listTsFiles(path.join(ROOT_DIR, 'src/panel'));
    assert.ok(panelFiles.length >= 6);

    const forbiddenPatterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'innerHTML', regex: /\.innerHTML\b/ },
      { label: 'outerHTML', regex: /\.outerHTML\b/ },
      { label: 'insertAdjacentHTML', regex: /\.insertAdjacentHTML\b/ },
      { label: 'document.write', regex: /\bdocument\.write\b/ },
      { label: 'eval()', regex: /\beval\s*\(/ },
      { label: 'new Function', regex: /\bnew\s+Function\b/ },
      { label: 'fetch()', regex: /\bfetch\s*\(/ },
      { label: 'new WebSocket', regex: /\bnew\s+WebSocket\b/ },
      { label: 'new EventSource', regex: /\bnew\s+EventSource\b/ },
      { label: 'alert()', regex: /\b(?:window\.)?alert\s*\(/ },
      { label: 'confirm()', regex: /\b(?:window\.)?confirm\s*\(/ },
      { label: 'prompt()', regex: /\b(?:window\.)?prompt\s*\(/ },
      { label: 'navigator.clipboard', regex: /navigator\.clipboard/ },
    ];

    for (const filePath of panelFiles) {
      const content = await readFile(filePath, 'utf8');
      const rel = path.relative(ROOT_DIR, filePath);
      for (const check of forbiddenPatterns) {
        assert.equal(check.regex.test(content), false, `Forbidden ${check.label} found in ${rel}`);
      }
    }
  });

  it('activates, handles IPC & commands, and cleanly deactivates built dist/worker.js', async () => {
    const workerUrl = `${pathToFileURL(path.join(ROOT_DIR, 'dist/worker.js')).href}?t=${Date.now()}`;
    const workerMod = (await import(workerUrl)) as {
      default: (orca: OrcaWorkerApi) => Promise<void>;
      deactivate: () => Promise<void>;
    };

    assert.equal(typeof workerMod.default, 'function');
    assert.equal(typeof workerMod.deactivate, 'function');

    const harness = createMockWorkerApi();
    await workerMod.default(harness.orca);

    assert.equal(harness.panelHandlers.size, 4);
    assert.equal(harness.commandHandlers.size, 5);
    assert.ok(harness.hostCalls.some((c) => c.method === 'statusBar.update'));

    const ctx: PanelHandleContext = {
      panel: { id: 'p-1', panelId: 'kubernetes' },
      signal: new AbortController().signal,
    };

    // Bootstrap
    const bootstrapFn = harness.panelHandlers.get('k8s:bootstrap');
    assert.ok(bootstrapFn);
    const bootRes = (await bootstrapFn({}, ctx)) as ApiResponse<BootstrapPayload>;
    assertStrictJsonValue(bootRes, 'k8s:bootstrap');
    assert.equal(bootRes.ok, true);
    if (!bootRes.ok) throw new Error('expected ok bootstrap');
    const epoch = bootRes.data.identityEpoch;
    assert.ok(epoch.startsWith('k8s-'));
    assert.equal(bootRes.data.settings.readOnlyMode, false);

    // k8s:op health.ping + stale epoch rejection + unknown op
    const opFn = harness.panelHandlers.get('k8s:op');
    assert.ok(opFn);
    const pingRes = (await opFn({ op: 'health.ping', identityEpoch: epoch }, ctx)) as ApiResponse<{ pong: boolean }>;
    assertStrictJsonValue(pingRes, 'k8s:op(health.ping)');
    assert.equal(pingRes.ok, true);
    if (pingRes.ok) assert.equal(pingRes.data.pong, true);

    const staleRes = (await opFn({ op: 'health.ping', identityEpoch: 'k8s-stale' }, ctx)) as ApiResponse<unknown>;
    assertStrictJsonValue(staleRes, 'k8s:op(stale)');
    assert.equal(staleRes.ok, false);
    if (!staleRes.ok) assert.equal(staleRes.error.code, 'EXPIRED');

    const unimplRes = (await opFn({ op: 'pods.list', identityEpoch: epoch }, ctx)) as ApiResponse<unknown>;
    assertStrictJsonValue(unimplRes, 'k8s:op(unimpl)');
    assert.equal(unimplRes.ok, false);
    if (!unimplRes.ok) assert.equal(unimplRes.error.code, 'NOT_IMPLEMENTED');

    // k8s:settings.set clamping & unknown key rejection
    const settingsFn = harness.panelHandlers.get('k8s:settings.set');
    assert.ok(settingsFn);
    const setRes = (await settingsFn({ readOnlyMode: true, autoRefreshSeconds: 999 }, ctx)) as ApiResponse<PluginSettings>;
    assertStrictJsonValue(setRes, 'k8s:settings.set');
    assert.equal(setRes.ok, true);
    if (setRes.ok) {
      assert.equal(setRes.data.readOnlyMode, true);
      assert.equal(setRes.data.autoRefreshSeconds, 300);
    }

    for (const posted of harness.postedEvents) {
      assertStrictJsonValue(posted.payload, `panels.post(${posted.event})`);
    }

    const badSetRes = (await settingsFn({ unknownKey: true }, ctx)) as ApiResponse<PluginSettings>;
    assert.equal(badSetRes.ok, false);
    if (!badSetRes.ok) assert.equal(badSetRes.error.code, 'INVALID_PARAMS');

    // Toggle Read-Only command
    const toggleCmd = harness.commandHandlers.get(COMMAND_IDS.toggleReadOnly);
    assert.ok(toggleCmd);
    await toggleCmd({}, { signal: new AbortController().signal });
    assert.equal(harness.settingsMap.get('readOnlyMode'), false);
    assert.ok(harness.postedEvents.some((e) => e.event === 'k8s:command'));

    // Diagnostics
    const diagFn = harness.panelHandlers.get('k8s:diagnostics');
    assert.ok(diagFn);
    const diagRes = (await diagFn({}, ctx)) as ApiResponse<DiagnosticsSummary>;
    assert.equal(diagRes.ok, true);
    if (diagRes.ok) {
      assert.equal(diagRes.data.pluginVersion, '1.0.0');
      assert.equal(diagRes.data.activeTerminals, 0);
      assert.equal(diagRes.data.activePortForwards, 0);
    }

    // Deactivate disposes all handlers and listeners cleanly
    await workerMod.deactivate();
    assert.equal(harness.panelHandlers.size, 0);
    assert.equal(harness.commandHandlers.size, 0);
    assert.ok(harness.disposedCount() >= 10);
  });

  it('executes built dist/worker.js in a clean zero-node_modules tmpdir subprocess', async () => {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'orca-k8s-zero-nm-'));
    try {
      const isolatedWorkerPath = path.join(tmpDir, 'worker.js');
      await copyFile(path.join(ROOT_DIR, 'dist/worker.js'), isolatedWorkerPath);

      const smokeScript = `
        import assert from 'node:assert/strict';
        import { pathToFileURL } from 'node:url';
        import path from 'node:path';

        const workerMod = await import(pathToFileURL(path.resolve('./worker.js')).href);
        assert.equal(typeof workerMod.default, 'function');
        assert.equal(typeof workerMod.deactivate, 'function');

        const handlers = new Map();
        const noopDispose = () => ({ dispose() {} });
        const mockOrca = {
          api: { major: 1, minor: 10 },
          host: { has: () => false, call: async () => undefined },
          panels: {
            handle: (name, fn) => { handlers.set(name, fn); return { dispose: () => handlers.delete(name) }; },
            post: () => {},
          },
          commands: { register: () => noopDispose() },
          storage: { get: async () => undefined, set: async () => {}, delete: async () => {}, keys: async () => [], onDidChange: () => noopDispose() },
          settings: { get: async () => undefined, set: async () => {}, onDidChange: () => noopDispose() },
          log: () => {},
        };

        await workerMod.default(mockOrca);
        const diagFn = handlers.get('k8s:diagnostics');
        assert.ok(diagFn, 'k8s:diagnostics handler must be registered');
        const res = await diagFn({}, { panel: { id: 'smoke-1', panelId: 'kubernetes' }, signal: new AbortController().signal });
        assert.equal(res.ok, true);
        assert.equal(res.data.pluginVersion, '1.0.0');
        await workerMod.deactivate();
        assert.equal(handlers.size, 0);
        console.log(JSON.stringify({ ok: true, pluginVersion: res.data.pluginVersion }));
      `;

      const { stdout } = await execFileAsync(
        process.execPath,
        ['--input-type=module', '-e', smokeScript],
        {
          cwd: tmpDir,
          env: {
            PATH: process.env.PATH ?? '',
            HOME: tmpDir,
            NODE_PATH: '',
            KUBECONFIG: path.join(tmpDir, 'nonexistent-kubeconfig.yaml'),
          },
          timeout: 15_000,
        }
      );

      const parsed = JSON.parse(stdout.trim()) as { ok: boolean; pluginVersion: string };
      assert.equal(parsed.ok, true);
      assert.equal(parsed.pluginVersion, '1.0.0');
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  });
});
