# Phase 4 — Interactive Container Terminal, Exec, Port Forwarding & Dashboard

> **Status**: Completed  
> **Milestone**: **M4** — Live container PTY, Exec, loopback Port Forward & Dashboard (`+5 → 40 / 63` upstream commands)  
> **Roadmap Ref**: [docs/roadmap.md](./roadmap.md) (Phase 4, `P4.1`–`P4.5`)  
> **Rules Ref**: [docs/rules.md](./rules.md)

---

## 1. Phase Goal

Deliver live container troubleshooting and loopback networking directly from Orca's right sidebar, covering **5 additional VS Code Kubernetes `1.4.1` commands** (`40 / 63` total):
1. **`Terminal` (`extension.vsKubernetesTerminal`)**: Interactive container PTY over direct Kubernetes `exec` WebSocket (`v4.channel.k8s.io` / `v5.channel.k8s.io`, `stdin=true&stdout=true&stderr=true&tty=true`, zero local PTY binary) rendered with bundled `@xterm/xterm` (+ `@xterm/addon-serialize`) styled via `--orca-*` tokens & `editor.readTypography`, 100ms coalesced stdout pushes (`≤ 180 KiB`), bounded scrollback & panel close/reattach persistence while the worker stays alive via `statusBarItems`.
2. **`Exec` (`extension.vsKubernetesExec`)**: Non-interactive command execution bound to exact Pod UID + container using fixed argument arrays (`command: string[]`, zero server-side shell interpolation), returning separated `stdout`, `stderr`, and exact `exitCode` parsed from Kubernetes Channel 3 Status JSON.
3. **`Port Forward` & `Show Sessions` (`extension.vsKubernetesPortForward`, `kubernetes.portForwarding.showSessions`)**: Loopback-only (`127.0.0.1`) TCP forwarding supporting `Pod`, `Service` (resolving backend Pod & `targetPort`), and `Deployment` (requiring explicit user-selected backend Pod—never silently chosen), prefilling only the first declared TCP port (editable), opening one Kubernetes `v4.channel.k8s.io` WebSocket per accepted local TCP connection, reporting readiness only after listener bind, surfacing port conflicts/disconnects/Stop in the `Port Forward Sessions` drawer and Orca Status Bar.
4. **`Dashboard` (`extension.vsKubernetesDashboard`)**: Discovers an actual Kubernetes Dashboard Service in the cluster (never auto-deploying or substituting an unrelated forward), starts a dedicated loopback proxy (`127.0.0.1:0`), and opens via `orca.shell.openExternal` with clear browser-mode degradation.

---

## 2. Exact Modules & Files to Create / Edit

### Dependencies (`package.json`)
- Add `@xterm/xterm` and `@xterm/addon-serialize` inside Docker (`pnpm add -D @xterm/xterm @xterm/addon-serialize`), bundled into `dist/panel.js` and `dist/panel.css` by `scripts/build.ts` (auto-recorded in `THIRD_PARTY_NOTICES.txt`; zero runtime `node_modules`).

### Shared Contracts & i18n (`src/shared/`)
- `src/shared/session-types.ts` — Portable DTOs for Terminal (`TerminalStartRequest`, `TerminalSessionDto`, `TerminalReattachDto`), Exec (`ExecRunRequest`, `ExecRunResult`), Port Forward (`PortForwardTargetInfo`, `PortForwardStartRequest`, `PortForwardSessionDto`), and Dashboard (`DashboardSessionDto`, `DashboardStartResult`).
- `src/shared/tree-types.ts`, `src/protocol.ts` — Add Phase 4 `ExplorerActionId` (`terminal`, `exec`, `portForward`, `dashboard`), `PHASE4_OPS`, and extend `k8s:stream` event kinds (`terminal`, `portforward`).
- `src/shared/locales/en.ts`, `src/shared/locales/zh-cn.ts` — Phase 4 UI strings (Terminal, Exec, Port Forward dialog & sessions drawer, Dashboard, browser degradation notices).

### Worker Kubernetes WebSocket & Session Managers (`src/worker/`)
- `src/worker/k8s/ws-client.ts` — Zero-dependency RFC 6455 WebSocket client over Node.js `http`/`https` Upgrade reusing `K8sTransport` TLS/mTLS/CA/auth config, negotiating `v4.channel.k8s.io` / `v5.channel.k8s.io`, strict `101` + `Sec-WebSocket-Accept` verification, strict `3xx` refusal, `401` auth cache invalidation without replay, masked client frames, ping/pong/close handling, and channel-prefixed binary framing helpers.
- `src/worker/sessions/terminal-manager.ts` — `TerminalSessionManager`: verifies Pod exact UID + container + `identityEpoch` + `readOnlyMode` gate, bounded concurrent terminals (`MAX_ACTIVE_TERMINALS = 6`), **100 ms** coalesced `k8s:stream` (`kind: 'terminal'`, `≤ 180 KiB`) output pushes, bounded reattach ring buffer (`256 KiB`), ordered `sendInput` & `resize`, `reattach`, `listSessions`, `closeSession`, `stopAll`.
- `src/worker/sessions/exec-service.ts` — `ExecService`: non-interactive `exec` bound to Pod UID + container + `identityEpoch` + `readOnlyMode` gate, strict fixed `command: string[]` (zero shell interpolation), separated bounded `stdout`/`stderr` with three-layer redaction, Channel 3 Kubernetes `Status` exit code parsing, bounded timeout.
- `src/worker/sessions/portforward-manager.ts` — `PortForwardManager`: `inspectTarget` (Pod / Service / Deployment declared TCP ports + explicit Deployment Pod list), `startForward` (loopback `127.0.0.1` TCP listener, reports success only after bind, `EADDRINUSE`/`EACCES` errors, one `v4.channel.k8s.io` WebSocket per accepted TCP connection with 2-byte port ack stripping, connection/byte counters, Channel 1 error surfacing), `listSessions`, `stopForward`, `stopAll`.
- `src/worker/sessions/dashboard-service.ts` — `DashboardService`: discovers actual Kubernetes Dashboard Service (`kubernetes-dashboard` / `kube-system`, known dashboard labels/names, returns explicit `NOT_FOUND` when absent), starts dedicated loopback HTTP proxy (`127.0.0.1:0`) forwarding via authenticated Kubernetes Service proxy path with three-layer redaction, `status`, `stop`.
- `src/worker/sessions/handlers.ts` & `src/worker/main.ts` — Wire all Phase 4 `k8s:op` handlers, Status Bar updates (`activeTerminals` / `activePortForwards`), `kubernetes.showPortForwards` command, and automatic teardown on `identityEpoch`/context change and `deactivate()`.

### Panel Views (`src/panel/views/`)
- `src/panel/views/terminal-view.ts` — Bundled `@xterm/xterm` + `@xterm/addon-serialize` container terminal view dynamically synced to `--orca-*` CSS variables (`orca.on('theme')`) and `editor.readTypography`, multi-session tabs with distinct terminal icons, container/shell selector, reattach across panel close/reopen, resize observer, explicit Terminate, zero `innerHTML`.
- `src/panel/views/session-dialogs.ts` — Accessible custom dialogs & sessions drawer: `Exec` dialog (fixed argument input + separated stdout/stderr/exitCode viewer), `Port Forward` dialog (Pod/Service first TCP port prefill + Deployment explicit backend Pod selector), `Port Forward Sessions` drawer/tab (`Show Sessions` + Stop + Copy `127.0.0.1:<port>` + Open External), and `Dashboard` launcher (`openExternal` + browser-mode fallback).
- `src/panel/views/inspector-pane.ts`, `src/panel/views/clusters-explorer.ts`, `src/panel/main.ts`, `src/panel/style.css` — Wire all 5 Phase 4 commands into applicable-only tree actions, context menus, toolbar, Command Palette `kubernetes.showPortForwards`, and theme-matched CSS (zero hardcoded hex colors in `src/panel/style.css`).

### Tests (`tests/`)
- `tests/k8s-ws-fixture.ts` — RFC 6455 WebSocket upgrade server helper attached to `tests/k8s-server-fixture.ts` implementing `v4.channel.k8s.io` interactive PTY (`exec` tty echo, resize ack, exit status), non-interactive `exec` (stdout, stderr, zero & non-zero exit codes), `portforward` (2-byte port ack + raw TCP echo + Channel 1 error injection), and Dashboard Service + `/proxy/` endpoint.
- `tests/terminal-portforward.test.ts` — Consolidated domain test suite covering interactive Terminal framing/100ms batching/resize/reattach/UID+readOnly gates/teardown, non-interactive Exec stdout/stderr/exitCode/no-shell-interpolation, Port Forward Pod/Service/Deployment + real `127.0.0.1` TCP round-trip + port conflict + Stop, and Dashboard discovery/proxy/absent `NOT_FOUND`/stop.
- `tests/panel-ui.test.ts` — Add Phase 4 UI tests (Exec dialog, Port Forward dialog prefill + Deployment Pod requirement, Port Forward Sessions drawer, Dashboard `openExternal` + browser-mode fallback).

---

## 3. API & DTO Contracts (`k8s:op`)

| Operation (`op`) | Gate | Input `params` | Output `data` |
| --- | --- | --- | --- |
| `terminal.start` | `readOnlyMode` + `identityEpoch` + Pod UID | `{ context, namespace, podName, podUid, container, command?, cols?, rows? }` | `TerminalSessionDto` |
| `terminal.input` | Active session owner | `{ sessionId, data }` | `{ accepted: boolean }` |
| `terminal.resize` | Active session owner | `{ sessionId, cols, rows }` | `{ resized: boolean }` |
| `terminal.reattach` | Active session owner | `{ sessionId }` | `TerminalReattachDto` |
| `terminal.list` | Read | `{ context? }` | `{ sessions: TerminalSessionDto[] }` |
| `terminal.close` | Active session owner | `{ sessionId }` | `{ closed: boolean }` |
| `exec.run` | `readOnlyMode` + `identityEpoch` + Pod UID | `{ context, namespace, podName, podUid, container, command: string[], timeoutMs? }` | `ExecRunResult` |
| `portforward.inspectTarget` | Read | `{ context, resource }` | `PortForwardTargetInfo` |
| `portforward.start` | `identityEpoch` + target UID | `{ context, resource, remotePort, localPort?, backendPodName?, backendPodUid? }` | `PortForwardSessionDto` |
| `portforward.list` | Read | `{ context? }` | `{ sessions: PortForwardSessionDto[] }` |
| `portforward.stop` | Active session owner | `{ sessionId }` | `{ stopped: boolean }` |
| `dashboard.start` | `identityEpoch` | `{ context }` | `DashboardStartResult` |
| `dashboard.status` | Read | `{ context? }` | `{ session: DashboardSessionDto \| null }` |
| `dashboard.stop` | Active session owner | `{ sessionId? }` | `{ stopped: boolean }` |

---

## 4. Risk Notes & Guardrails

- **Zero Local PTY Binary**: The interactive PTY runs inside the target container over Kubernetes `exec` WebSocket (`tty=true`). Never depend on `node-pty` or native addons.
- **Loopback-Only Listeners**: Both `PortForwardManager` and `DashboardService` MUST bind strictly to `'127.0.0.1'`—never `'0.0.0.0'` or `::`.
- **No Silent Deployment Pod Choice**: `Port Forward` on a `Deployment` MUST require explicit `backendPodName` (and verify its UID); calling `portforward.start` for a Deployment without `backendPodName` rejects with `INVALID_PARAMS`.
- **Zero Hardcoded Hex Colors in `src/panel/style.css`**: Keep `src/panel/style.css` 100% `--orca-*` + `oklch()`/`color-mix()`. Import `@xterm/xterm/css/xterm.css` cleanly in `scripts/build.ts` (or bundle via panel CSS import) while `tests/packaging.test.ts` verifies `src/panel/style.css` has zero hex literals.
- **File Size Limit**: Keep every authored `.ts`/`.css` file strictly ≤ 2,000 lines (note: `src/panel/style.css` is currently 1,661 lines — split panel CSS into modular imported partials like `src/panel/styles/base.css`, `src/panel/styles/tree.css`, `src/panel/styles/views.css` imported by `src/panel/style.css` if it approaches 1,850 lines!).

---

## 5. Task Checklist

- [x] **P4.1** Install `@xterm/xterm` & `@xterm/addon-serialize` inside Docker; implement `src/shared/session-types.ts`, `src/worker/k8s/ws-client.ts`, and `src/worker/sessions/terminal-manager.ts`
- [x] **P4.2** Implement `src/worker/sessions/exec-service.ts` (fixed argument arrays, separated stdout/stderr/exitCode, redaction)
- [x] **P4.3** Implement `src/worker/sessions/portforward-manager.ts` (Pod/Service/Deployment target inspection, loopback `127.0.0.1` listener, per-connection `v4.channel.k8s.io` WebSocket, conflict/disconnect/Stop lifecycle)
- [x] **P4.4** Implement `src/worker/sessions/dashboard-service.ts` (Dashboard Service discovery + loopback proxy) and wire all Phase 4 worker handlers & Status Bar updates
- [x] **P4.5** Implement `src/panel/views/terminal-view.ts` (`@xterm/xterm` styled with `--orca-*` & `editor.readTypography`) and `src/panel/views/session-dialogs.ts` (`Exec`, `Port Forward`, `Port Forward Sessions` drawer, `Dashboard` + browser degradation), author `tests/k8s-ws-fixture.ts` & `tests/terminal-portforward.test.ts` + extend `tests/panel-ui.test.ts`, and pass `docker compose run --rm dev pnpm check`

---

## 6. Container Verification Log

- **Command**: `docker compose run --rm dev pnpm check`
- **Typecheck (`tsgo --noEmit`)**: PASSED (0 errors)
- **Build (`tsx scripts/build.ts` / `esbuild`)**: PASSED (0 warnings)
  - `dist/worker.js`: 736.4 KiB (Node 22 ESM, Node built-ins only)
  - `dist/panel.js`: 824.3 KiB (Browser ES2022 IIFE, zero externals; bundles `@xterm/xterm@6.0.0` + `@xterm/addon-serialize@0.14.0`)
  - `dist/panel.css`: 42.6 KiB (bundles `@xterm/xterm/css/xterm.css` + `src/panel/styles/sessions.css`; zero hardcoded hex literals in authored CSS)
  - `dist/panel.html`: 0.4 KiB
  - `THIRD_PARTY_NOTICES.txt`: 3 bundled packages (`@xterm/addon-serialize@0.14.0`, `@xterm/xterm@6.0.0`, `yaml@2.9.1`)
- **Offline Manifest & Rules Validation (`tsx scripts/validate-manifest.ts`)**: PASSED (96 files, 3201.7 KiB total, 71 source files checked; all authored `.ts`/`.css`/`.html` files ≤ 2,000 lines, `tests/panel-ui.test.ts` refactored to 1,675 lines via `tests/panel-test-helpers.ts`)
- **Test Suites (`node --import tsx --test tests/*.test.ts`)**: **43 / 43 tests PASSED across 7 / 7 suites** (0 failures, 0 skipped):
  - `tests/explorer-tree.test.ts`: 6 / 6 PASS
  - `tests/inspect-logs-watch.test.ts`: 6 / 6 PASS
  - `tests/kubeconfig-auth.test.ts`: 4 / 4 PASS
  - `tests/mutations-kubeconfig.test.ts`: 5 / 5 PASS
  - `tests/packaging.test.ts`: 6 / 6 PASS
  - `tests/panel-ui.test.ts`: 10 / 10 PASS (including Phase 4 Terminal reattach/serialization, Exec dialog, Port Forward prefill + Deployment Pod selection gate, Port Forward Sessions drawer & `kubernetes.showPortForwards`, Dashboard desktop `openExternal` + browser-mode fallback)
  - `tests/terminal-portforward.test.ts`: 6 / 6 PASS (`K8sWsClient` RFC 6455/mTLS/3xx/401/Ping-Pong/graceful Close flush, `TerminalSessionManager` 100ms batching/serialized JSON ANSI budget guard/resize/reattach/UID+runtime `readOnlyMode` gates/exitCode/cap, `ExecService` fixed argv/stdout+stderr/serialized JSON ANSI budget guard/exitCode/redaction/timeout, `PortForwardManager` Pod/Service/Deployment + real `127.0.0.1` TCP & half-closed TCP round-trips + `EADDRINUSE` conflict + Channel 1 error + Stop, `DashboardService` absent `NOT_FOUND`/discovery/SSRF & traversal rejection/DNS-rebinding `Host` validation/`Cookie`+`Origin`+`Referer`+`X-Forwarded-*` stripping/hardened 3xx redirect sanitization/stop, and Worker main required `identityEpoch`/runtime `readOnlyMode` terminal teardown/Status Bar/Diagnostics/deactivate)

### Post-Review Security & Reliability Hardening Applied
- **Dashboard SSRF / Path Traversal Prevention**: Normalized `serverUrl` + `expectedPrefix`, rejected raw and multi-pass percent-encoded dot-segments (`..`, `%2e%2e`, `%2e.`, `.%2e`) and backslashes (`\`, `%5c`) with `400`, and enforced `targetUrl.origin === serverUrl.origin` + exact prefix boundary (`403`) before opening any upstream request.
- **Dashboard DNS-Rebinding, Header Stripping & 3xx Hardening**: Enforced strict `Host` validation (`127.0.0.1:<port>` / `localhost:<port>`, `403` otherwise), stripped inbound `Cookie`, `Origin`, `Referer`, and `X-Forwarded-*` headers, and hardened `3xx` `Location` rewriting (refusing `${proxyPrefix}//evil.example`, `/\evil.example`, and external targets with `502`).
- **Runtime `readOnlyMode` Terminal Enforcement**: Added `readOnlyMode` check inside `TerminalSessionManager.sendInput()` (`403 FORBIDDEN`) and immediately call `terminalManager.stopAll()` when `readOnlyMode` flips to `true` via `k8s:settings.set` or `orca.settings.onDidChange`.
- **Serialized JSON Budget Guards, Half-Closed TCP, Graceful WS Close & Strict Epoch**: Enforced serialized JSON byte budgets under 6x ANSI `\x1b` escape expansion in both `TerminalSessionManager` (`≤ 180 KiB`) and `ExecService` (`≤ 820 KiB`), enabled `allowHalfOpen: true` without premature close on `socket.on('end')` in `PortForwardManager`, deferred `finalizeClose()` in `K8sWsConnection.close()` until Close frame flush/close/timer, required non-empty matching `identityEpoch` on `terminal.start`, `exec.run`, `portforward.start`, and `dashboard.start`, and extracted shared panel mock helpers into `tests/panel-test-helpers.ts`.
