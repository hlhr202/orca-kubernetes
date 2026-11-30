# Orca Platform Specification (`orca-kubernetes`)

This document freezes the **Orca Plugin Platform (Manifest v2, Host API `1.10`, `engines.orca >= 1.4.274`)** contracts, runtime limits, CSS theme tokens, CSP/sandbox constraints, IPC/streaming budgets, right-sidebar responsive rules, and offline container-validation strategy for **orca-kubernetes**. All development runs strictly inside Docker per [docs/rules.md](./rules.md) without host access to Orca binaries or host credentials.

---

## 1. Plugin Identity & Manifest v2 Contract (`orca-plugin.json`)

### 1.1 Identity Defaults
- `manifestVersion`: `2` (const)
- `pluginApi`: `1` (const)
- `execution`: `"trusted-worker"`
- `id`: `"kubernetes"` (kebab-case, ≤ 64 chars)
- `name`: `"Kubernetes"`
- `version`: `"1.0.0"`
- `license`: `"MIT"`
- `engines`: `{ "orca": ">=1.4.274" }` (required for inline single-`<path>` panel icons; `statusBarItems` requires `>=1.4.248`)
- `publisher`: **Omit** (deprecated since `1.4.246`; Orca derives publisher from repository metadata or `local` for dev loads)
- `main`: `"dist/worker.js"` (prebuilt self-contained Node 22 ESM bundle; zero runtime `node_modules`)

### 1.2 Hard Package & Asset Caps
| Constraint | Limit |
| --- | --- |
| Total files in plugin folder | ≤ **2,000 files** (never commit `node_modules/`) |
| Total plugin folder size | ≤ **50 MiB** |
| Panel `entry` file size | ≤ **10 MiB** |
| Served static asset (`html`/`js`/`css`/`json`/`svg`/`wasm`) | ≤ **16 MiB** |
| `orca plugin install` behavior | Copies committed files and hashes everything except `.git/`; **does NOT run `npm install`** |

### 1.3 `contributes` Specification

1. **`panels` (1 right-sidebar HTML panel)**:
   - `id`: `"kubernetes"`
   - `title`: `"Kubernetes"`
   - `entry`: `"dist/panel.html"`
   - `ui`: `"html"`
   - `icon`: Inline single-`<path>` 24×24 Kubernetes helm-wheel SVG icon rendered in Orca's active theme color:
     - `viewBox`: `"0 0 24 24"`
     - `mode`: `"fill"`
     - `path`: starts with `M`/`m`, length 1–4,096 chars, strictly matches `/^[Mm][0-9eE.,+\-\sAaCcHhLlMmQqSsTtVvZz]+$/`.

2. **`statusBarItems` (1 item; keeps `trusted-worker` alive for active streams/terminals/port-forwards)**:
   - `id`: `"kubernetes-status"`
   - `text`: `"Kubernetes"` (≤ 64 chars; updated dynamically via `statusBar.update`)
   - `icon`: `"blocks"` (valid Orca built-in `IconName`)
   - `tone`: `"neutral"` (`"neutral" | "accent" | "success" | "warning" | "danger"`)
   - `tooltip`: `"Kubernetes active context, namespace, and session summary"` (≤ 256 chars)
   - `command`: `"kubernetes.refresh"`

3. **`commands` (5 worker-handled commands)**:
   - `kubernetes.refresh` — Refresh Explorer (`Clusters` & `Helm Repos`) and status bar summary
   - `kubernetes.switchContext` — Prompt / switch active Kubernetes context
   - `kubernetes.toggleReadOnly` — Toggle `readOnlyMode` safety lock
   - `kubernetes.clearCache` — Clear worker query cache across all scopes
   - `kubernetes.showPortForwards` — Focus the Port Forward Sessions drawer

4. **`settings` (9 native Orca Settings entries; requires `settings:own`)**:
   | Key | Type | Default | Constraints / Purpose |
   | --- | --- | --- | --- |
   | `kubeconfigPath` | `string` | `""` | Optional ordered kubeconfig path override (delimiter-separated); empty uses `$KUBECONFIG` → `~/.kube/config` |
   | `kubectlPath` | `string` | `""` | Optional override for `kubectl` CLI binary path (used only for optional describe/explain adapters) |
   | `helmPath` | `string` | `""` | Optional override for `helm` CLI binary path |
   | `readOnlyMode` | `boolean` | `false` | When `true`, worker blocks all cluster/kubeconfig/Helm mutations (`FORBIDDEN`) |
   | `suppressKubeconfigWarnings` | `boolean` | `false` | Suppresses non-fatal kubeconfig parsing/merge warnings |
   | `autoRefreshSeconds` | `integer` | `0` | `0`–`300`; `0` disables periodic background refresh |
   | `enableWatchStream` | `boolean` | `true` | Enables explicit on-demand Kubernetes Watch streams |
   | `statusBarEnabled` | `boolean` | `true` | Show/hide active context & session summary in Orca's status bar |
   | `notifyOnWorkloadFailure` | `boolean` | `false` | Emit desktop alert (`notifications.show`) when a watched workload fails or degrades |

### 1.4 Minimal `capabilities` (3 total)
- `{ "kind": "storage:own" }` — non-sensitive UI preferences (tree density, last view, splitter ratio; **never** kubeconfig contents, tokens, or secrets)
- `{ "kind": "settings:own" }` — plugin settings listed above
- `{ "kind": "notifications:show" }` — optional workload failure notifications

*(Host methods requiring **no** capability: `plugin.request`, `statusBar.update`, `shell.openExternal`, `files.saveAs`, `editor.readTypography`, `events.subscribe` for `editor.typography.changed`.)*

---

## 2. Trusted Worker Runtime Contract (`orca/worker`)

### 2.1 Entrypoint & Lifecycle
- **Default export required**: `export default async function activate(orca: OrcaWorkerApi): Promise<void>`.
- **Graceful teardown**: `export async function deactivate(): Promise<void>` MUST close all active HTTP/TLS agents, WebSocket terminal sessions, Watch streams, Pod log streams, loopback TCP port-forward listeners, Dashboard proxies, child CLI processes, timers, and registered disposables.
- `orca/worker` is **type-only** (`import type { OrcaWorkerApi } from 'orca/worker'`); runtime import fails startup.
- Because `contributes.statusBarItems` is declared, Orca starts the worker on plugin enable and keeps it alive while enabled—allowing active container terminals and loopback port-forwards to survive panel close/reopen until explicitly terminated or deactivated.
- Runs as a separate Node.js 22 process (`node:http`, `node:https`, `node:tls`, `node:net`, `node:child_process`, `node:fs/promises`, `node:crypto`, `node:os`, `node:path`).

### 2.2 Worker Host APIs
- `orca.panels.handle(name, async (input, { panel, signal }) => output)` — returns structured `ApiResponse<T>` JSON envelopes (`{ ok: true, data, identityEpoch? }` or `{ ok: false, error: { code, message, details? }, identityEpoch? }`).
- `orca.panels.post(event, payload, { panel? })` — fire-and-forget push to all open panels or a targeted `panel.id`.
- `orca.host.call('statusBar.update', params)` — always guarded with `orca.host.has('statusBar.update')`.
- `orca.host.call('notifications.show', params)` — requires `notifications:show` capability and user opt-in (`notifyOnWorkloadFailure`).
- `orca.commands.register(commandId, handler)` — registers all 5 manifest commands.
- `orca.storage` & `orca.settings` — persistent non-sensitive preferences and settings.
- `orca.log(message)` — structured, redacted diagnostic logs only (zero tokens, PEM keys, kubeconfig secrets, or Secret data values).

---

## 3. Isolated HTML Panel Contract (`window.orca` / `orca/frame`)

### 3.1 `window.orca` Surface
Injected by Orca before `dist/panel.js` executes:
- `orca.api`: `{ readonly major: number; readonly minor: number }`
- `orca.locale`: BCP-47 UI locale string (e.g., `"en-US"`, `"zh-CN"`, `"ar"`, `"he"`)
- `orca.host.has(method)` / `orca.host.call(method, params, { signal })`
- `orca.on(event, handler) => Disposable` (`'theme'`, `'editor.typography.changed'`)
- `orca.plugin.request(name, input, { signal?, timeoutMs? })` / `orca.plugin.on(event, handler)`
- `orca.storage` / `orca.settings`
- `orca.shell?.openExternal(url)` — desktop isolated frames only; feature-detect before rendering Dashboard / external links
- `orca.files?.saveAs({ suggestedName?, mimeType?, data })` — desktop isolated frames only (≤ 64 MiB, refuses executables); feature-detect before rendering YAML/Log/Values export buttons

### 3.2 CSP & Sandbox Restrictions (Mandatory)
Desktop isolated webview origin (`orca-plugin-frame://<key>/`) enforces strict CSP and session-level network isolation:
- **Zero panel network access**: `fetch`, `WebSocket`, `EventSource`, CDN links, and `localhost` HTTP requests are blocked in the panel. **100% of Kubernetes HTTPS/WebSocket/Log/Watch/CLI traffic runs in the worker and crosses `orca.plugin.request` / `orca.panels.post`.**
- **No dynamic code execution**: `eval()` and `new Function()` are strictly forbidden.
- **No native browser dialogs**: `alert()`, `confirm()`, and `prompt()` are disabled; all confirmations use accessible in-DOM `Modal` / `ConfirmDialog` components.
- **Clipboard**: `navigator.clipboard` is denied; copy actions MUST call `document.execCommand('copy')` synchronously inside a user gesture handler using an offscreen `<textarea>`.
- **XSS prevention**: Never interpolate untrusted cluster/resource/log/Helm strings via `innerHTML`. Build all DOM nodes via safe `document.createElement` / `textContent` helpers (`src/panel/ui/dom.ts`).

---

## 4. Panel ↔ Worker IPC Limits & Streaming Budgets

| Channel | Orca Hard Limit | `orca-kubernetes` Safe Ceiling | Mandatory Rule |
| --- | --- | --- | --- |
| `plugin.request` input | **≤ 64 KiB** JSON | `MAX_REQUEST_BYTES = 60 KiB` | Panel bridge validates serialized UTF-8 byte length before sending; large multi-doc YAML/Apply payloads (> 60 KiB) use explicit chunked transfer |
| `plugin.request` output | **≤ 1 MiB** JSON | `MAX_RESPONSE_BYTES = 820 KiB` | Worker enforces DTO projection & pagination (e.g. CRD continuation tokens, PartialObjectMetadataList) rather than returning unbounded multi-MB payloads |
| `plugin.request` timeout | Default **30 s**, max **120 s** | Request-specific timeout | Long-running operations (Helm dry-run, exec) pass explicit `timeoutMs` ≤ 120,000 ms and wire `AbortSignal` |
| `orca.panels.post` | **≤ 256 KiB** JSON, **200 posts / 10 s** | `MAX_PUSH_BATCH_BYTES = 180 KiB`; `150 ms` (logs/events/watch, ≤ ~7/s) & `100 ms` (terminal, ≤ 10/s) | Never post per log line, per watch frame, or per PTY byte; coalesce in worker ring buffers with sequence numbers (`seq`) and cursor catch-up |

---

## 5. Orca Theme, Typography & Responsive Layout Specification

### 5.1 Complete Stable `--orca-*` CSS Variables (All 22 Tokens)
Orca injects and live-updates **only** these 22 CSS variables across themes:

| Category | CSS Custom Properties |
| --- | --- |
| **Surfaces & Text** | `--orca-background`, `--orca-foreground`, `--orca-card`, `--orca-card-foreground`, `--orca-popover`, `--orca-popover-foreground` |
| **Brand & Controls** | `--orca-primary`, `--orca-primary-foreground`, `--orca-secondary`, `--orca-secondary-foreground`, `--orca-muted`, `--orca-muted-foreground`, `--orca-accent`, `--orca-accent-foreground`, `--orca-destructive`, `--orca-destructive-foreground` |
| **Chrome & Geometry** | `--orca-border`, `--orca-input`, `--orca-ring`, `--orca-radius` |
| **Typography** | `--orca-font-sans`, `--orca-font-mono` |

### 5.2 Theme, Status & Typography Rules
1. **Zero hardcoded hex colors**: `src/panel/style.css` MUST contain **zero** `#rgb`/`#rrggbb`/`#rrggbbaa` color literals. Every surface, text, border, button, modal, and focus ring consumes `--orca-*` tokens.
2. **Semantic Kubernetes accents**: Status badges (`Ready`/`Running`, `Progressing`/`Pending`, `Warning`/`Suspended`, `Failed`/`CrashLoopBackOff`, `Stale`), resource kind tints, YAML syntax tokens, and Diff added/removed rows derive exclusively from `oklch()` and `color-mix()` calibrated under `html.dark` and `html.light`.
3. **Live theme switching**: Subscribe to `orca.on('theme', ({ colorScheme }) => ...)` and toggle `html.light` / `html.dark` in place without clearing state or triggering cluster re-queries.
4. **Editor typography sync**: On startup, call `orca.host.call('editor.readTypography')` (when `orca.host.has('editor.readTypography')`) and listen to `orca.on('editor.typography.changed')`, updating `--k8s-code-font`, `--k8s-code-size`, `--k8s-code-line-height`, and `--k8s-code-ligatures` on `:root` for YAML, Diff, Logs, Explain, and Terminal panes.

### 5.3 Right-Sidebar Responsive Breakpoints (`@container`) & RTL
Because Orca panels render inside the resizable right sidebar, `src/panel/style.css` uses a root CSS container (`container-name: k8s-panel; container-type: inline-size;`):
- **Narrow (`< 560px`)**: Single-column drill-down (`Tree` ↔ `Detail` view with compact sticky back button); toolbar wraps cleanly without horizontal overflow.
- **Split (`560px – 959px`)**: Resizable two-pane `SplitView` (default ~30% explorer tree / 70% detail workspace, clamped minimum pane widths, pointer drag + keyboard arrows); Diff renders unified.
- **Wide (`≥ 960px`)**: Resizable `SplitView` with expanded inspector grids and side-by-side `DiffView` option.
- **RTL Support**: Detect RTL locales (`ar`, `he`, `fa`, `ur`), set `document.documentElement.dir = 'rtl'`, use CSS logical properties (`padding-inline`, `margin-inline`, `inset-inline`, `border-inline-end`) throughout, and isolate `<pre>`, YAML, JSON, Diff, Logs, and Terminal panes with `direction: ltr; unicode-bidi: plaintext`.

### 5.4 VS Code Kubernetes `1.4.1` Explorer Tree Geometry
- Compact single-line tree rows (`height: 24px`, `padding-inline`, strict `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`).
- Consistent horizontal anatomy: indent guides → 16px disclosure chevron (or spacer for leaves) → 16px resource/status icon → primary label → muted inline description (e.g. status/age) → right-aligned hover/focus inline action buttons.
- English group labels (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`) remain untranslated across locales; chrome, dialogs, tooltips, and error states follow `orca.locale`.

---

## 6. Offline In-Container Validation Strategy

Because Docker containers mount **only** this repository:
1. **Vendored Typings (`types/orca/index.d.ts`)**: Self-contained Host API `1.10` declarations checked offline via `tsgo --noEmit`.
2. **Offline Manifest & Rules Validator (`scripts/validate-manifest.ts`)**: Executed on every `pnpm check` inside Docker to verify Manifest v2 schema, `engines.orca`, single-`<path>` SVG icon regex & length, `statusBarItems`, 5 commands, 9 settings, 3 capabilities, static capability usage scan, dist bundle existence/size caps, folder file/byte caps, TypeScript-only authored code, and the 2,000-line ceiling per source file.
3. **Manual Host Acceptance**: Running `orca plugin validate .`, `orca plugin dev load .`, or `orca plugin shot .` on the desktop host is strictly a manual post-verification step performed by the human user.
