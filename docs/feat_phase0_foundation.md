# Phase 0 — Engineering Foundation, Manifest v2 & Orca Theme / Tree UI Kit

> **Status**: Completed  
> **Milestone**: **M0** — Loadable themed Orca panel + worker + accessible Tree primitive  
> **Roadmap Ref**: [docs/roadmap.md](./roadmap.md) (Phase 0, `P0.1`–`P0.7`)  
> **Rules Ref**: [docs/rules.md](./rules.md)

---

## 1. Phase Goal

Establish the complete, Docker-only TypeScript engineering foundation for **orca-kubernetes** targeting **Orca `>=1.4.274`** (Manifest v2, Host API `1.10`):
1. Freeze platform & architecture specifications (`docs/orca-spec.md`, `docs/architect.md`).
2. Stand up the reproducible Docker development container (`Dockerfile`, `compose.yaml`) with `tsgo` (`@typescript/native-preview`) + `esbuild` + `tsx` + `node:test` + `happy-dom` (zero legacy `tsc`, zero host toolchain execution).
3. Author a valid Manifest v2 (`orca-plugin.json`) with inline single-`<path>` theme-colored Kubernetes wheel SVG icon, `statusBarItems`, 5 commands, 9 settings, and the minimal 3 capabilities (`storage:own`, `settings:own`, `notifications:show`).
4. Build dual zero-dependency `esbuild` pipelines (`dist/worker.js` Node 22 ESM, `dist/panel.js` browser ES2022 IIFE, `dist/panel.css`, `dist/panel.html`, `THIRD_PARTY_NOTICES.txt`) and an offline in-container manifest/rules validator (`scripts/validate-manifest.ts`).
5. Implement the typed IPC protocol (`src/protocol.ts`), worker lifecycle (`src/worker/main.ts`), panel bridge (`src/panel/bridge.ts`), Orca `--orca-*` theme & `@container`/RTL stylesheet (`src/panel/style.css`), and accessible zero-dependency UI kit (`Tree`, `SplitView`, `Modal`/`Confirm`/`Editor` dialogs, `Tabs`, `Table`, `Toast`, `DiffView`).
6. Verify all checks inside Docker via `pnpm check` (`typecheck` + `build` + `validate` + `test`).

---

## 2. Exact Modules & Files to Create

### Specs & Repo Scaffolding
- `docs/orca-spec.md` — Orca Manifest v2, Host API `1.10`, 22 `--orca-*` CSS variables, CSP/sandbox rules, IPC/streaming budgets (`64 KiB` / `1 MiB` / `256 KiB` / `200 posts / 10s`), right-sidebar `@container` & RTL rules, offline container validation strategy.
- `docs/architect.md` — System diagram (Panel ↔ Worker ↔ K8s API / WebSocket / CLI adapters), kubeconfig/auth/transport/write-gate/redaction guardrails, directory layout, Docker-only workflow.
- `Dockerfile` — `node:22-bookworm-slim` + `corepack` `pnpm@10.12.1`.
- `compose.yaml` — `dev` service mounting ONLY `.:/workspace`, named volumes `orca_k8s_node_modules` and `orca_k8s_pnpm_store`, isolated `/tmp/orca-k8s-home` `HOME` and `XDG_CONFIG_HOME`, zero host mounts/privileged/host-net.
- `package.json` — `"type": "module"`, scripts (`typecheck`, `build`, `validate`, `test`, `check`), devDependencies (`@types/node`, `@typescript/native-preview`, `esbuild`, `happy-dom`, `tsx`, `yaml`).
- `tsconfig.json` — strict ES2023 + DOM, `moduleResolution: "Bundler"`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `isolatedModules`, `noEmit`.
- `types/orca/index.d.ts` — vendored Host API `1.10` typings (`orca`, `orca/host`, `orca/worker`, `orca/frame`, `Window.orca`).
- `orca-plugin.json` — Manifest v2 with Kubernetes single-`<path>` 24x24 icon, `kubernetes-status` status bar item, 5 commands, 9 settings, 3 capabilities.
- `.gitignore`, `.gitattributes`, `LICENSE` (MIT).

### Scripts
- `scripts/build.ts` — dual `esbuild` bundler with metafile external-import assertions and auto-generated `THIRD_PARTY_NOTICES.txt`.
- `scripts/validate-manifest.ts` — offline Manifest v2, SVG path, capability, folder/asset cap, TS-only, and ≤ 2,000-line validator.

### Source (`src/`)
- `src/protocol.ts` — `declare module 'orca'` (`PluginRequests`, `PluginPanelEvents`), IPC budget constants, `PluginSettings`, `ApiErrorCode`, `ApiResponse<T>`, `BootstrapPayload`, `DiagnosticsSummary`, stream event envelopes.
- `src/worker/main.ts` — `export default async function activate(orca)` & `export async function deactivate()`, resource teardown registry, settings loader/normalizer, 5 command registrations, `statusBar.update` helper, IPC handlers (`k8s:bootstrap`, `k8s:op`, `k8s:settings.set`, `k8s:diagnostics`).
- `src/panel/index.html` — strict CSP HTML shell (`<div id="app" class="k8s-root">`, `./panel.css`, `./panel.js`).
- `src/panel/style.css` — 100% `--orca-*` 22 tokens, `html.light`/`html.dark` semantic Kubernetes status & diff accents via `oklch`/`color-mix` (zero hardcoded hex colors), `editor.readTypography` custom properties, `@container` narrow (`<560px`) / split (`560–959px`) / wide (`≥960px`) layouts, RTL logical properties, compact single-line VS Code Kubernetes `1.4.1` tree row geometry.
- `src/panel/bridge.ts` — `PanelBridge` (strict JSON serialization, 60 KiB payload check, generation stale-response guard, `identityEpoch` boundary reset, feature-detected `openExternal` / `saveAs`).
- `src/panel/ui/dom.ts` — safe DOM element builder (`h`, `text`, `clear`), synchronous `execCommand('copy')` clipboard helper, accessible live region helper.
- `src/panel/ui/icons.ts` — crisp inline 16px SVG icon registry (chevrons, cluster/context, namespaces, nodes, workloads, network, storage, config, CRD, helm, status badges, actions).
- `src/panel/ui/tree.ts` — accessible `Tree` widget (`role="tree"` / `role="treeitem"`, roving `tabindex`, `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight`/`Home`/`End`/`Enter`/`Space`, single-click select, chevron & double-click expand without text selection, `loading`/`empty`/`failed`/`stale` states, inline hover/focus actions, edge-flipping context menu & tooltip).
- `src/panel/ui/split-view.ts` — resizable two-pane `SplitView` (pointer drag + keyboard arrows/Home/End, default ~30/70, clamped min widths).
- `src/panel/ui/dialog.ts` — accessible `Modal`, `ConfirmDialog` (optional exact target name typing verification), `EditorDialog` with Escape & focus trap.
- `src/panel/ui/primitives.ts` — `Tabs`, `Table`, `Toast`, `DiffView` (unified + side-by-side at `≥960px`), empty/error state components.
- `src/panel/main.ts` — panel bootstrapper syncing `orca.on('theme')`, `editor.readTypography`, `orca.locale` + RTL `dir`, mounting the themed `SplitView` + `Tree` shell and handling worker events.

### Tests (`tests/`)
- `tests/packaging.test.ts` — validates `orca-plugin.json` via `validatePlugin()`, verifies built `dist/` bundle sizes & zero unexpected externals, tests `dist/worker.js` activation/deactivation & IPC handlers against a mock `OrcaWorkerApi`, checks ≤ 2,000-line ceiling and zero hardcoded hex colors in `src/panel/style.css`.
- `tests/panel-ui.test.ts` — `happy-dom` tests for `Tree` (ARIA roles, roving tabindex, keyboard expand/collapse/navigation, context menu edge-flip, loading/empty/failed/stale states), `SplitView` (pointer/keyboard resize + min clamping), `Modal`/`ConfirmDialog` (Escape + focus trap + exact-name confirmation), `Tabs`, `Table`, `Toast`, `DiffView`, and `PanelBridge` (60 KiB guard, generation/epoch invalidation).

---

## 3. API & DTO Contracts (`src/protocol.ts`)

### IPC Budgets
- `MAX_REQUEST_BYTES = 60 * 1024` (safe ceiling below Orca's 64 KiB request cap)
- `MAX_RESPONSE_BYTES = 820 * 1024` (safe ceiling below Orca's 1 MiB response cap)
- `MAX_PUSH_BATCH_BYTES = 180 * 1024` (safe ceiling below Orca's 256 KiB push cap)
- `PUSH_BATCH_INTERVAL_MS = 150` (logs/events/watch coalescing, ≤ ~7 posts/s)
- `TERMINAL_BATCH_INTERVAL_MS = 100` (terminal output coalescing, ≤ 10 posts/s)

### Settings Contract (`PluginSettings`)
```ts
export interface PluginSettings {
  kubeconfigPath: string;
  kubectlPath: string;
  helmPath: string;
  readOnlyMode: boolean;
  suppressKubeconfigWarnings: boolean;
  autoRefreshSeconds: number;
  enableWatchStream: boolean;
  statusBarEnabled: boolean;
  notifyOnWorkloadFailure: boolean;
}
```

### Standard Envelope (`ApiResponse<T>`)
```ts
export type ApiErrorCode =
  | 'INVALID_PARAMS'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'RESOURCE_CHANGED'
  | 'EXPIRED'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'TOO_LARGE'
  | 'UNAVAILABLE'
  | 'REDIRECT_REFUSED'
  | 'NOT_IMPLEMENTED'
  | 'INTERNAL_ERROR';

export type ApiResponse<T> =
  | { ok: true; data: T; identityEpoch?: string }
  | { ok: false; error: { code: ApiErrorCode; message: string; details?: Record<string, unknown> }; identityEpoch?: string };
```

### Request Channels (`PluginRequests`)
- `'k8s:bootstrap'`: `{ context?: string; forceReload?: boolean } -> ApiResponse<BootstrapPayload>`
- `'k8s:op'`: `{ op: string; context?: string; namespace?: string; identityEpoch?: string; params?: Record<string, unknown> } -> ApiResponse<unknown>`
- `'k8s:settings.set'`: `Partial<PluginSettings> -> ApiResponse<PluginSettings>`
- `'k8s:diagnostics'`: `Record<string, never> -> ApiResponse<DiagnosticsSummary>`

### Push Events (`PluginPanelEvents`)
- `'k8s:status'`: `{ connected: boolean; activeContext?: string; activeNamespace?: string; readOnlyMode: boolean; activePortForwards: number; activeTerminals: number }`
- `'k8s:command'`: `{ commandId: string; timestamp: number }`
- `'k8s:settings'`: `{ settings: PluginSettings }`
- `'k8s:stream'`: `{ streamId: string; kind: 'log' | 'watch' | 'events' | 'terminal'; seq: number; items?: unknown[]; text?: string; done?: boolean; truncated?: boolean; error?: string }`

---

## 4. Risk Notes & Guardrails

- **Kubernetes SVG icon path**: Must be a single valid `<path>` (`viewBox="0 0 24 24"`, `mode: "fill"`), matching `/^[Mm][0-9eE.,+\-\sAaCcHhLlMmQqSsTtVvZz]+$/`, ≤ 4,096 chars.
- **Zero hardcoded hex colors**: `src/panel/style.css` must rely strictly on `--orca-*` tokens plus `oklch()` / `color-mix()` under `html.light` / `html.dark` so Orca theme changes apply seamlessly. Automated test in `tests/packaging.test.ts` will assert zero `#rgb`/`#rrggbb` literals in `src/panel/style.css`.
- **Worker bundle self-containment**: `dist/worker.js` must allow only Node built-in modules as externals; `dist/panel.js` must allow zero externals.
- **CSP compliance**: Panel code must never call `eval`, `new Function`, `fetch`, `WebSocket`, `EventSource`, `alert`, `confirm`, `prompt`, or `navigator.clipboard`, and must never inject untrusted text via `innerHTML`.

---

## 5. Task Checklist

- [x] **P0.1** Author `docs/orca-spec.md` and `docs/architect.md`
- [x] **P0.2** Create `Dockerfile`, `compose.yaml`, `package.json`, `tsconfig.json`, `types/orca/index.d.ts`, `.gitignore`, `.gitattributes`, `LICENSE`
- [x] **P0.3** Author `orca-plugin.json` (Manifest v2, inline K8s icon, statusBar, 5 commands, 9 settings, 3 capabilities)
- [x] **P0.4** Implement `scripts/build.ts` and `scripts/validate-manifest.ts`
- [x] **P0.5** Implement `src/protocol.ts`, `src/worker/main.ts`, `src/panel/bridge.ts`, `src/panel/main.ts`
- [x] **P0.6** Implement `src/panel/index.html`, `src/panel/style.css`, and `src/panel/ui/` (`dom.ts`, `icons.ts`, `tree.ts`, `split-view.ts`, `dialog.ts`, `primitives.ts`)
- [x] **P0.7** Implement `tests/packaging.test.ts` & `tests/panel-ui.test.ts`; run `docker compose run --rm dev pnpm install` and `docker compose run --rm dev pnpm check` until 100% green

---

## 6. Container Verification Log

Executed strictly inside Docker (`compose.yaml` `dev` service, `node:22-bookworm-slim` + `pnpm@10.12.1`):

```text
$ docker compose build dev
Image orca-kubernetes-dev Built

$ docker compose run --rm dev pnpm install
devDependencies:
+ @types/node 22.20.7
+ @typescript/native-preview 7.0.0-dev.20260707.2
+ esbuild 0.25.12
+ happy-dom 17.6.3
+ tsx 4.23.15
+ yaml 2.9.1
Done in 4.5s using pnpm v10.12.1

$ docker compose run --rm dev pnpm check
> orca-kubernetes@1.0.0 typecheck /workspace
> tsgo --noEmit

> orca-kubernetes@1.0.0 build /workspace
> tsx scripts/build.ts
Build succeeded:
  dist/worker.js  (12.9 KiB)
  dist/panel.js   (60.2 KiB)
  dist/panel.css  (21.2 KiB)
  dist/panel.html (0.4 KiB)
  THIRD_PARTY_NOTICES.txt (0 bundled packages)

> orca-kubernetes@1.0.0 validate /workspace
> tsx scripts/validate-manifest.ts
Manifest/package validation PASSED (37 files, 399.6 KiB total, 16 source files checked).

> orca-kubernetes@1.0.0 test /workspace
> node --import tsx --test tests/*.test.ts
ℹ tests 12
ℹ suites 2
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

### Post-Review Hardening Verification

After addressing independent review findings (`PanelBridge` global generation & settings epoch adoption, RTL physical popup positioning & icon flipping, `Tree` button/dblclick/Tab handling, `Dockerfile`/`compose.yaml` Corepack & pnpm store caching, broadened CSP static checks, `Tabs` instance-scoped IDs, `Table` focus restoration, and `computeLineDiff` prefix/suffix trimming + DP cell cap):

```text
$ docker compose build dev
Image orca-kubernetes-dev Built

$ docker compose run --rm dev pnpm install --frozen-lockfile
Lockfile is up to date, resolution step is skipped
Already up to date
Done in 327ms using pnpm v10.12.1

$ docker compose run --rm dev pnpm check
> tsgo --noEmit (0 errors)
> tsx scripts/build.ts:
  dist/worker.js  (12.9 KiB)
  dist/panel.js   (60.9 KiB)
  dist/panel.css  (21.3 KiB)
  dist/panel.html (0.4 KiB)
  THIRD_PARTY_NOTICES.txt (0 bundled packages)
> tsx scripts/validate-manifest.ts:
  Manifest/package validation PASSED (37 files, 407.0 KiB total, 16 source files checked).
> node --import tsx --test tests/*.test.ts:
  tests 12, suites 2, pass 12, fail 0
```
