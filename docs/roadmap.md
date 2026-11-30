# Orca Kubernetes Extension Roadmap

This roadmap breaks the design and implementation of **orca-kubernetes** into verifiable, incremental stages targeting **Orca `>=1.4.274`** (Host API `1.10`, Manifest v2) and migrating the **VS Code Kubernetes (`1.4.1`)**-modeled resource tree and core operational workflow from `../openchamber-kubernetes-plugin` using the Orca extension architecture and engineering discipline established in `../orca-argocd`.

Reference baselines:
- Orca runtime & engineering reference: `../orca-argocd` (Manifest v2, Host API `1.10`, Docker-only `tsgo` + `esbuild` workflow).
- Kubernetes domain & VS Code `1.4.1` feature baseline: `../openchamber-kubernetes-plugin` (`Clusters` & `Helm Repos` explorer trees, direct HTTPS `PartialObjectMetadataList` transport, safe write gate, xterm container terminal, port forwarding, and Helm lifecycle).
- Mandatory development constraints: [docs/rules.md](./rules.md).

---

## 1. Execution Rules

> All tasks strictly obey [docs/rules.md](./rules.md): **Docker container-only autonomous development, verification & debugging by the agent** (request human assistance only for final acceptance/回测), zero extra host commands or host config modifications, **never reading host Kubernetes, Helm, or cloud secrets/configs**, **TypeScript-only** source/scripts/tests checked with **`tsgo`** (no legacy `tsc`), **domain-consolidated test suites**, **domain-split source files strictly ≤ 2,000 lines**, and **subagent-delegated phase execution + git commit + independent subagent review**.

1. **Pre-Phase Planning, Subagent Execution, Commit & Independent Review**:
   - **Step A — Feature Tracking (`docs/feat_<slug>.md`)**: Before executing **any** phase, the main agent drafts a detailed phase plan and progress tracker at `docs/feat_<slug>.md` (listing exact modules/files to create or edit, API/DTO contracts, domain test plan, risk notes, and task checkboxes).
   - **Step B — Subagent Phase Development**: Immediately after writing `docs/feat_<slug>.md`, invoke a dedicated **development subagent** to implement the phase, update `docs/feat_<slug>.md` with progress and container verification results, and pass all in-container checks—avoiding context bloat in the main agent.
   - **Step C — Phase Commit**: Once the development subagent finishes and verification is green, create a git commit for the completed phase.
   - **Step D — Independent Subagent Review**: Invoke a **new review subagent** (fresh context, separate from the development subagent) to review that commit against the phase's requirements (`docs/feat_<slug>.md`, `docs/roadmap.md`, `docs/rules.md`, and platform specs). Resolve and commit any review findings before starting the next phase.
2. **Incremental & Verifiable**: Every phase ships a runnable, tested increment inside Docker with strict TypeScript (`tsgo --noEmit`), automated domain tests, and offline manifest/rules validation passing.
3. **Zero Runtime `node_modules`**: `orca plugin install` does not run `npm install`; `dist/worker.js` and `dist/panel.{html,js,css}` must be prebuilt self-contained `esbuild` outputs (within Orca's 2,000-file / 50 MiB plugin cap and 10 MiB entry / 16 MiB static asset cap).
4. **Orca IPC Budgets Enforced by Design**:
   - `plugin.request`: input ≤ 64 KiB (chunk large YAML/Apply payloads > 60 KiB explicitly), output ≤ 1 MiB (enforce ≤ 820 KiB safe worker DTO projection), timeout ≤ 120s (default 30s).
   - `orca.panels.post`: payload ≤ 256 KiB, rate ≤ 200 posts / 10s — all Watch, Pod Log, Event, and interactive Terminal streams must coalesce/batch (100–150ms, ≤ 180 KiB/batch) and support cursor/resync recovery.
5. **VS Code Kubernetes `1.4.1` Tree Fidelity & Native Orca Theme**:
   - Preserve the exact `Clusters` & `Helm Repos` node hierarchy, ordering, expansion rules, compact single-line geometry, English group names, and applicable-only actions. Never replace the tree with cards or flat lists.
   - Panel CSS must consume Orca's 22 `--orca-*` tokens, `light`/`dark` class, and `editor.readTypography`—no hardcoded surface/text hex colors.
6. **Test Isolation**: All automated read, write, streaming, terminal, port-forward, and Helm tests run strictly inside Docker against the in-repo Mock Kubernetes API Server (`127.0.0.1:0`), synthetic temporary kubeconfigs, and synthetic CLI shims—never accessing host credentials or real clusters.

---

## 2. Phase Overview (63 / 76 Upstream Commands In-Scope for v1)

> All **76** upstream VS Code Kubernetes `1.4.1` commands are explicitly accounted for in Section 5: **63** core high-utility commands in v1 (Phases 1–5), **10** heavy IDE/cloud/daemon workflows explicitly deferred to **Post-v1 / Out of Scope**, and **3** upstream internal/`Clouds`-view commands excluded.

| Phase | Goal | v1 Command Coverage | Feature Tracker | Milestone |
| --- | --- | :---: | --- | --- |
| **Phase 0** | Engineering skeleton, Orca spec/architecture docs, Manifest v2, dual zero-dep build, `--orca-*` theme & Tree UI kit | 0 / 63 | `docs/feat_phase0_foundation.md` | **M0**: Loadable themed Orca panel + worker + accessible Tree primitive |
| **Phase 1** | Kubeconfig discovery, direct HTTPS + `PartialObjectMetadataList` transport & complete VS Code Kubernetes `1.4.1` `Clusters` Tree | 3 / 63 | `docs/feat_phase1_explorer_tree.md` | **M1**: Full hierarchical Kubernetes Explorer Tree in Orca |
| **Phase 2** | Resource inspection (`Load`/`Get`/`Describe`/`Explain`/`Cluster Info`), Secret/ConfigMap keys, Pod/Job Logs, Events & Live Watch | 15 / 63 | `docs/feat_phase2_inspect_logs_watch.md` | **M2**: Complete read-only inspection & live observation console |
| **Phase 3** | Shared write gate, YAML Diff/Apply/Create/Delete, Scale/Expose/CronJob/ConfigKey & Kubeconfig/Context/Namespace management | 35 / 63 | `docs/feat_phase3_mutations_kubeconfig.md` | **M3**: Safe resource & kubeconfig read/write parity |
| **Phase 4** | Interactive Container Terminal (`xterm.js` over K8s WebSocket), non-interactive Exec, Port Forwarding & Dashboard proxy | 40 / 63 | `docs/feat_phase4_terminal_portforward.md` | **M4**: Live container PTY, Exec, loopback Port Forward & Dashboard |
| **Phase 5** | `Helm Repos` tree, Helm Chart inspection/authoring, `Helm Releases` lifecycle & Minikube context controls | 63 / 63 | `docs/feat_phase5_helm_minikube.md` | **M5**: Full Helm parity & Minikube controls |
| **Phase 6** | VS Code `1.4.1` visual matrix (`V01`–`V14`), multi-theme/responsive audit, 15-locale i18n/RTL, accessibility & release gates | 63 / 63 | `docs/feat_phase6_polish_release.md` | **M6**: Release-ready Orca extension |

---

## 3. Target Explorer Tree Structure (VS Code Kubernetes `1.4.1` Contract)

Both `Clusters` and `Helm Repos` place root rows (contexts / repositories) directly under the view heading—never adding a redundant root node. Group labels stay in English (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`); the rest of the UI follows `orca.locale`.

### 3.1 `Clusters` Tree (Active Context Only; Inactive Contexts Cannot Expand)

| Order | Group | Children & Expansion Rules |
| :---: | --- | --- |
| 1 | `Namespaces` | Namespace leaves; current namespace prefixed with `* ` |
| 2 | `Nodes` | Node → Pods running on that node across all namespaces |
| 3 | `Workloads` | `Deployments`, `StatefulSets`, `DaemonSets`, `Jobs` (each expands directly to matching Pods via valid selectors—no extra `Pods` level; invalid selector never returns all Pods), `CronJobs` (no intermediate `Jobs` level), `Pods` (expands to 2 informational leaves: Status/Readiness count leaf + Pod IP leaf) |
| 4 | `Network` | `Services` (expands directly to matching Pods via valid selector), `Endpoints`, `Ingress` |
| 5 | `Storage` | `Persistent Volumes`, `Persistent Volume Claims`, `Storage Classes` |
| 6 | `Configuration` | `Config Maps`, `Secrets` (expanding an object shows data keys only; values never enter tree rows) |
| 7 | `Custom Resources` | Plural CRD type label (same-named types distinguished in tooltips, no extra API-group level) → Instances (UID/RV & served GVR verified, continuation pagination) |
| 8 | `Helm Releases` | Release → Revision leaves (showing status and relative time in row description; values never enter tree rows) |

### 3.2 `Helm Repos` Tree

- `Repository` → `Chart` (omitting repository prefix in label) → `Version` leaves (description and `appVersion` in tooltip).
- Expanding reads existing local index files without network downloads; missing indexes are reported explicitly; explicit Refresh writes only to an isolated cache.

### 3.3 VS Code IDE vs. Orca Right-Sidebar Platform Boundaries

Because Orca plugins run as isolated right-sidebar HTML panels + `trusted-worker` (Host API `1.10`) without VS Code text-editor LSP, Marketplace extension injection, or workspace-folder binding APIs:
- **YAML Language Service (Autocomplete / Hover / Snippets)**: Not registered into an external editor; covered inside the panel via syntax-highlighted YAML/JSON editing, `Explain` schema documentation, and `Helm Lint` / `Template Preview`.
- **Workspace File Operations (`Apply File`, `Create File`, `Delete Uri`, Helm chart authoring)**: Adapted for Orca via in-panel multi-document YAML paste/upload/editor buffers, `orca.files.saveAs` exports, and explicit user-specified local file/chart paths validated by `trusted-worker` (real path, symlink, and lock checks).
- **Third-Party Extension API (`vscode-kubernetes-tools-api`) & `Clouds` View**: Excluded by design; Orca plugins remain self-contained and isolated.

---

## 4. Detailed Tasks

### Phase 0 — Engineering Foundation, Manifest v2 & Orca Theme / Tree UI Kit

- [x] **P0.1 Platform & Architecture Specs**: Author `docs/orca-spec.md` (freezing Orca Host API `1.10`, 22 `--orca-*` tokens, CSP/sandbox rules, IPC/streaming limits, and offline container validation) and `docs/architect.md` (worker/panel split, Manifest v2 contract, kubeconfig/write guardrails, and directory layout).
- [x] **P0.2 Container Toolchain**: Initialize `Dockerfile` / `compose.yaml` (container-only dev environment per [rules.md](./rules.md)), `package.json` (`@typescript/native-preview` `tsgo` + `esbuild`, no legacy `tsc`), `tsconfig.json` (strict mode + vendored `types/orca/index.d.ts` Host API `1.10` typings), `.gitignore`, `.gitattributes`, and `LICENSE`.
- [x] **P0.3 Manifest v2 (`orca-plugin.json`)**: Author `orca-plugin.json` (`manifestVersion: 2`, `pluginApi: 1`, `execution: "trusted-worker"`, `id: "kubernetes"`, `name: "Kubernetes"`, `engines.orca: ">=1.4.274"`, `main: "dist/worker.js"`, right-sidebar panel `dist/panel.html` with inline single-`<path>` theme-colored Kubernetes SVG icon, `statusBarItems` `kubernetes-status` keeping worker alive for active sessions, `commands` (`kubernetes.refresh`, `kubernetes.switchContext`, `kubernetes.toggleReadOnly`, `kubernetes.clearCache`, `kubernetes.showPortForwards`), `settings` (`kubeconfigPath`, `kubectlPath`, `helmPath`, `readOnlyMode`, `suppressKubeconfigWarnings`, `autoRefreshSeconds`, `enableWatchStream`, `statusBarEnabled`, `notifyOnWorkloadFailure`), and minimal 3 capabilities: `storage:own`, `settings:own`, `notifications:show`).
- [x] **P0.4 Build & Offline Validation Scripts**: Build `scripts/build.ts` (`esbuild` dual zero-dep bundling for `dist/worker.js` Node ESM and `dist/panel.js` browser IIFE + `dist/panel.html` & `dist/panel.css`, metafile external-import verification, auto-generated `THIRD_PARTY_NOTICES.txt`) and `scripts/validate-manifest.ts` (in-container JSON schema, capability scan, 2,000-line source rule check, and file count/size cap enforcement).
- [x] **P0.5 Typed IPC & Lifecycle**: Define `src/protocol.ts` (`declare module 'orca'` merging `PluginRequests` & `PluginPanelEvents`), `src/worker/main.ts` (`export default async function activate(orca)` + `deactivate()` tearing down HTTP/WS/Watch/PortForward/CLI resources), and `src/panel/main.ts` / `src/panel/bridge.ts` (generation-based stale-response guard + `identityEpoch` boundary reset).
- [x] **P0.6 Orca Theme & Accessible Tree/UI Primitives**: Build `src/panel/index.html`, `src/panel/style.css` (100% `--orca-*` 22 tokens, `light`/`dark` semantic status & diff colors, `editor.readTypography` live sync, `@container` narrow `<560px` / split `560–959px` / wide `≥960px` responsive layout, RTL logical properties), and zero-dependency UI primitives (`src/panel/ui/`): accessible `Tree` (`role="tree"`, roving tabindex, compact single-line rows, measured chevron/icon/label/description/inline-action alignment, edge-flipping context menu & tooltip), `SplitView` (pointer drag + keyboard arrows, default ~30/70, min widths), `Modal`/`Confirm`/`Editor` dialogs (Escape + focus trap), `Tabs`, `Table`, `Toast`, `DiffView`.
- [x] **P0.7 Gate**: All in-container checks (`pnpm typecheck`, `pnpm build`, `pnpm validate`, `pnpm test`) pass cleanly; `tests/packaging.test.ts` validates manifest, bundle isolation, and ≤ 2,000-line rule.

---

### Phase 1 — Kubeconfig Discovery, Direct HTTPS/Metadata Transport & Full `Clusters` Explorer Tree (3 / 63 Commands)

- [x] **P1.1 Kubeconfig Discovery & Lazy Auth**: Implement kubeconfig parser and ordered multi-file merging (`settings.kubeconfigPath` → `$KUBECONFIG` → `~/.kube/config`, never falling back to `~/.kube/config` when `$KUBECONFIG` is explicitly set and missing), `suppressKubeconfigWarnings` support, `identityEpoch` HMAC source fingerprinting, and lazy on-demand credential resolution (client cert/key, bearer token, tokenFile, basic auth, and bounded non-interactive `ExecCredential` execution with short-lived in-memory cache + single-flight sharing + 401 cache invalidation without replaying failed requests). Selecting a kubeconfig source never triggers authentication.
- [x] **P1.2 Direct Kubernetes HTTPS Transport & Metadata Negotiation**: Implement Node.js HTTPS/TLS/mTLS Kubernetes client supporting:
  - `PartialObjectMetadataList` negotiation for the 13 eligible built-in list types plus CRD definitions and CRD instances (2,000,000-byte receive budget, projected identity fields only, never N+1 per-object GETs).
  - Full lists for `Pod`, `Deployment`, and `Service` where workload status, readiness, or declared ports are required.
  - Strict `3xx` redirect refusal, no silent transport fallback on TLS/HTTP error, `QueryCoordinator` (LRU cache, single-flight coalescing, bounded concurrency/queue/cooldowns, manual read priority), and worker-side 820 KiB IPC DTO projection.
  - Three-layer secret redaction (`src/worker/security/`: `kubernetes.ts`, `redact.ts`, `logs.ts`).
- [x] **P1.3 Complete `Clusters` Tree Model & Projection**: Implement worker tree endpoints and panel tree renderer covering all 8 groups in exact VS Code Kubernetes `1.4.1` order:
  - Root context rows (active context expands; inactive contexts stay collapsed).
  - `Namespaces` (`* ` marker on current namespace).
  - `Nodes` → Pods scheduled on node (`fieldSelector=spec.nodeName=...` across namespaces).
  - `Workloads`: `Deployments`, `StatefulSets`, `DaemonSets`, `Jobs` (expanding directly to matching Pods via validated selectors), `CronJobs`, `Pods` (Status/Readiness + IP leaves).
  - `Network`: `Services` (expanding directly to matching Pods via validated selector), `Endpoints`, `Ingress`.
  - `Storage`: `Persistent Volumes`, `Persistent Volume Claims`, `Storage Classes`.
  - `Configuration`: `Config Maps`, `Secrets` (keys-only expansion; zero secret values in tree DTOs).
  - `Custom Resources`: plural type labels with tooltip disambiguation, CRD UID/RV & live GVR discovery verification before listing instances, recheck after listing, and explicit `Load more` continuation pagination bound to query & list `resourceVersion`.
  - `Helm Releases`: bounded parsing of Helm release Secrets (`owner=helm`) per namespace into `Release → Revision` nodes with status & relative time (values never exposed in tree).
- [x] **P1.4 Tree Interaction, Icons & Orca Native Integration**:
  - Single-click select + keyboard origin; chevron / double-click / `ArrowRight` expand (no text selection on double-click; spinner only on admitted reads); distinct `loading` / `empty` / `failed` / `stale` row states.
  - Theme-adaptive resource type icons + semantic Deployment/Pod/Helm status icons & colors (derived solely from already-fetched fields—zero extra queries).
  - Baseline tree toolbar & node actions: `Refresh Explorer`, `Refresh Branch`, `Collapse All`, `Copy Name` (raw resource/context/key/release name via `execCommand('copy')` on user gesture), `Show Info`.
  - Wire `statusBar.update` (`kubernetes-status` showing active context/namespace & health/session summary), Command Palette actions, `storage:own` non-sensitive UI preferences, and `orca.locale` i18n framework (`en` + `zh-CN` baseline).
- [x] **P1.5 Gate**: Build in-repo Mock Kubernetes API Server (`tests/k8s-server-fixture.ts`) supporting TLS, `PartialObjectMetadataList`, CRD discovery/pagination, and synthetic kubeconfigs; pass consolidated `tests/kubeconfig-auth.test.ts`, `tests/explorer-tree.test.ts`, and `tests/panel-ui.test.ts` inside Docker.

---

### Phase 2 — Resource Inspection, Describe, Explain, Pod Logs, Events & Live Watch (+12 → 15 / 63 Commands)

- [ ] **P2.1 Manifest & Inspection Views**:
  - `Load`: Syntax-highlighted YAML/JSON live document viewer with word-wrap, copy, `orca.files.saveAs` export, and UID-pinned `Refresh` (never silently following a same-named replacement or overwriting an unsaved editing draft).
  - `Get`: Compact tabular/metadata summary view.
  - `Describe` + `Describe.Refresh`: Structured concise resource description (metadata, spec highlights, conditions, container states, related events) with optional `kubectl describe` adapter fallback.
  - `Cluster Info` & `Explain`: Cluster API version/endpoint summary and OpenAPI/kubectl schema field documentation viewer.
- [ ] **P2.2 ConfigMap & Secret Key Inspection**:
  - Fetch data content only when a specific key leaf is selected (`LoadConfigMapData` / Secret key view).
  - View Secret key under existing RBAC permissions without a redundant confirmation modal (with masked toggle & explicit copy); clearly distinguish empty values, absent keys, binary/non-text bytes, and base64 decode errors.
- [ ] **P2.3 Pod & Job Logs Streaming**:
  - Container selector (app / init / ephemeral containers) and Pod selector for Job/Deployment logs.
  - Baseline log options (`tailLines`, `sinceSeconds`, `timestamps`, `previous` option inside the log panel—no separate previous-log menu entry), `Follow` streaming, search/filter, line wrap, explicit copy, and `orca.files.saveAs` export.
  - Worker `LogSessionManager`: ring buffer + 150ms coalesced `orca.panels.post` batches (≤ 180 KiB/batch, ≤ ~7 posts/s), cursor catch-up, disconnect/truncation/EOF states, and automatic teardown on scope/context change.
- [ ] **P2.4 Namespace Events & Live Watch Manager**:
  - `Show Events` & `Follow Events` preserving counts, timestamps, ordering, and expiry state.
  - `Add Watch` / `Delete Watch` on branches or individual objects starting from a valid list `resourceVersion`, with worker-side `WatchStreamManager` (bounded consumers, coalesced diffs over `orca.panels.post`, reconnect backoff, optional `notifications.show` when `notifyOnWorkloadFailure` is enabled). Never watch all branches indiscriminately.
- [ ] **P2.5 Gate**: Pass consolidated `tests/inspect-logs-watch.test.ts` covering UID-pinned refresh, Secret key decoding/redaction, log batching/rate-limit budgets, and Watch coalescing/reconnect/cancellation against the Mock Kubernetes API Server inside Docker.

---

### Phase 3 — Resource Editing, Diff/Apply, Workload Operations & Kubeconfig Management (+20 → 35 / 63 Commands)

- [ ] **P3.1 Shared Worker Write Gate**:
  - Centralized mutation pipeline enforcing `readOnlyMode` (`403 FORBIDDEN`), `identityEpoch` verification (`410 EXPIRED`), fresh target UID + `resourceVersion` check (`409 RESOURCE_CHANGED`), strict runtime input schema validation, zero automatic retries on writes, explicit confirmation token binding, and immediate scope cache invalidation on confirmed success.
- [ ] **P3.2 Manifest Editing, Diff, Apply, Create & Delete**:
  - Strict separation of Live Document, Editing Draft, and Exported File (`Save Draft` ≠ `Apply`).
  - Client-side YAML/JSON LCS Hunk `Diff` (unified & side-by-side at `≥ 960px`) without triggering write dry-runs.
  - `Apply` (permitted server-side / strategic / merge patch per object type), `Create`, `Delete` (exact resource name confirmation), and `Delete Now` (`gracePeriodSeconds=0`, explicitly distinct from force delete).
  - Multi-document `Apply File` / `Create File` / `Delete Uri` (via in-panel multi-doc YAML paste/upload/editor or explicit worker-validated file path; up to 16 documents, ≤ 1 MiB each, per-document preview, chunked IPC transfer for > 60 KiB edits, and per-operation outcome reporting).
- [ ] **P3.3 Workload & Configuration Mutations**:
  - `Scale` (`Deployments`, `StatefulSets`, `ReplicaSets`, `Jobs`, `ReplicationControllers`) with replica count validation and target confirmation.
  - `Run CronJob Now` (creates manual Job bound to CronJob template & UID).
  - `Expose` (creates Service targeting `Deployments`, `Pods`, or `Services` with validated port/targetPort/type).
  - `Add Key` / `Delete Key` on ConfigMaps and Secrets preserving all sibling keys, checking overwrite conflicts before confirmation, and never echoing Secret values into logs.
- [ ] **P3.4 Kubeconfig, Context & Namespace Management**:
  - `Set Kubeconfig` (manage explicit ordered kubeconfig source paths in `settings.kubeconfigPath` / `storage:own`; never store file contents).
  - `Use Context` (updates only `current-context` in first existing source file; menu click is explicit intent; verified readback before refreshing).
  - `Use Namespace` (updates only the file defining the active context; no-op when already selected; reopens previously open built-in lists in order without reusing stale rows, cursors, or watches).
  - `Delete Context` (checks shared cluster/user references before removal), `Delete Namespace` (reports partial/dependent steps separately), `Merge into Kubeconfig`, and `Save Kubeconfig` (real path, symlink, mtime/version, and plugin-local lock verified).
- [ ] **P3.5 Gate**: Pass consolidated `tests/mutations-kubeconfig.test.ts` verifying write-gate enforcement, `readOnlyMode`, stale UID/`identityEpoch` rejection, multi-doc Apply chunking, and atomic synthetic kubeconfig writes inside Docker.

---

### Phase 4 — Interactive Container Terminal, Exec, Port Forwarding & Dashboard (+5 → 40 / 63 Commands)

- [ ] **P4.1 Interactive Container Terminal (`Terminal`)**:
  - Worker `TerminalSessionManager`: connects directly to Kubernetes `exec` WebSocket subresource (`v4.channel.k8s.io` / `v5.channel.k8s.io`, `stdin=true&stdout=true&stderr=true&tty=true`) bound to exact Pod UID + container (PTY runs inside the target container; zero local PTY binary).
  - Panel terminal view: bundles `@xterm/xterm` (+ `@xterm/addon-serialize` for bounded reattach snapshot) styled with `--orca-*` theme variables, `editor.readTypography`, and distinct terminal session icons, sending ordered input & resize events over `plugin.request` and receiving 100ms coalesced stdout chunks via `orca.panels.post`.
  - Session persistence across panel close/reattach while worker stays alive via `statusBarItems`, bounded scrollback, explicit termination, and clean teardown on auth/target invalidation.
- [ ] **P4.2 Non-Interactive `Exec`**:
  - Bound to Pod UID + container; executes fixed argument arrays (zero server-side shell interpolation); separates stdout, stderr, and exit code cleanly.
- [ ] **P4.3 Port Forwarding (`Port Forward` & `Show Sessions`)**:
  - Supports `Pod`, `Service` (resolving backend via `spec.ports[].port`), and `Deployment` (explicit user-selected backend Pod—never silently chosen).
  - Prefills only the first declared TCP port on the exact Pod/Service (editable; manual entry if none declared); never auto-starts or runs preliminary discovery requests.
  - Worker `PortForwardManager`: binds loopback-only TCP listener (`127.0.0.1`) and opens one Kubernetes `v4.channel.k8s.io` WebSocket per accepted local TCP connection; reports success only after listener is ready; surfaces port conflicts, disconnects, and explicit Stop results in the `Port Forward Sessions` drawer and Orca Status Bar.
- [ ] **P4.4 Kubernetes Dashboard Proxy**:
  - Discovers an actual Dashboard Service in the cluster and starts a dedicated loopback proxy; opens URL via `orca.shell.openExternal` (with clear feature-detect degradation when running in browser mode or when Dashboard is absent—never auto-deploying Dashboard or substituting an unrelated forward).
- [ ] **P4.5 Gate**: Pass consolidated `tests/terminal-portforward.test.ts` testing mock `v4.channel.k8s.io` WebSocket PTY framing, resize/reattach, Exec stderr/exit codes, loopback TCP port-forward round-trip, and Dashboard proxy lifecycle inside Docker.

---

### Phase 5 — Helm Repositories, Charts, Releases & Minikube Controls (+23 → 63 / 63 Commands)

- [ ] **P5.1 `Helm Repos` Explorer Tree**:
  - Read local Helm `repositories.yaml` and cached index YAML files read-only into `Repository → Chart (prefix stripped) → Version` nodes (tooltips show description & `appVersion`).
  - Report missing indexes explicitly without downloading on expand; explicit `Refresh Helm Repos` updates only an isolated cache without mutating user repository configuration.
- [ ] **P5.2 Helm Chart Inspection & Authoring (15 Commands)**:
  - Fixed-argument Helm CLI adapter (`settings.helmPath` or `helm` on `PATH`; reports missing/incompatible binary cleanly without auto-install).
  - Inspection & preview: `Version`, `Inspect Chart`, `Dependencies`, `Fetch Values` (`orca.files.saveAs`), `Template`, `Template Preview`, `Lint`, `Dry Run`.
  - Chart authoring & packaging (targeting user-specified local chart directory or in-panel buffer with path/link/byte-budget validation): `Fetch`, `Dep Up`, `Create`, `Package`, `Insert Dependency`, `Convert to Template`, `Parameterise`.
- [ ] **P5.3 Helm Release Lifecycle (`Helm Releases` Tree)**:
  - `Get` exact revision manifest/notes/values (masked/on-demand, never leaked into tree rows).
  - `Install` (from chart/version + values editor), `Rollback` (to specific revision), and `Uninstall` (exact release name confirmation; no separate Upgrade command).
  - Server-side Helm writes pass credentials via restricted child process environment (and restricted temp public-CA file only if required)—never writing credential-bearing kubeconfigs to regular files.
- [ ] **P5.4 Minikube Context Controls (3 Commands)**:
  - `Minikube Start`, `Minikube Stop`, `Minikube Status` shown only on applicable Minikube context nodes via fixed-argument `minikube` CLI adapter (reports missing `minikube` cleanly without auto-installing; no cluster creation wizard).
- [ ] **P5.5 Gate**: Pass consolidated `tests/helm.test.ts` using synthetic Helm repository indexes, synthetic release Secrets, and synthetic Helm/Minikube CLI shims inside Docker.

---

### Phase 6 — VS Code `1.4.1` Visual Matrix, Multi-Theme/Responsive Polish, 15-Locale i18n/RTL & Release Gates

- [ ] **P6.1 VS Code Kubernetes `1.4.1` Visual & Geometry Verification (`V01`–`V14`)**:
  - Automated in-container DOM/layout verification across synthetic presentation fixtures covering `V01` (contexts/root chevrons), `V02` (default 8 groups & order), `V03` (`* ` current namespace), `V04` (deep Node/Controller/Service → Pod alignment), `V05` (Pod status/readiness/IP), `V06` (ConfigMap/Secret keys only, zero values), `V07` (CRDs & tooltips), `V08` (Helm releases/revisions), `V09` (Helm repos/charts/versions), `V10` (hover/selection/focus/actions), `V11` (inline/context menus), `V12` (truncation, deep nesting, narrow/split/wide splitter), `V13` (`loading`/`empty`/`failed`/`stale`), and `V14` (Light/Dark contrast, i18n, ARIA).
- [ ] **P6.2 Full 15-Locale Localization & RTL**:
  - Expand modular locale catalogs (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `de`, `es`, `fr`, `pt-BR`, `nl`, `pl`, `tr`, `uk`, `ar`, `he`) with single-pass `{0}` opaque interpolation, live `orca.locale` switching (zero redundant cluster queries), English tree group names preserved, and full RTL layout mirroring (`ar`/`he`) with LTR code/YAML/logs/terminal panes.
- [ ] **P6.3 Accessibility & Keyboard UX**:
  - Verify `role="tree"` / `role="treeitem"`, roving tabindex, arrow-key expand/collapse, `Collapse All`, keyboard splitter resize, modal focus trap/Escape, high-contrast `:focus-visible` outlines, and zero runtime errors.
- [ ] **P6.4 Packaging & Release Gate**:
  - Finalize `README.md`, `THIRD_PARTY_NOTICES.txt`, isolated bundle smoke test inside Docker (running `dist/worker.js` in a clean container without `node_modules`), full in-container `pnpm check`, and document manual user-side Orca Desktop acceptance steps (`orca plugin validate .`, `orca plugin dev load .`, `orca plugin shot .`).

---

## 5. Complete VS Code Kubernetes (`1.4.1`) 76-Command Coverage Matrix

### 5.1 In-Scope v1 Commands (63 / 63)

#### Explorer & Navigation (Phase 1 — 3 upstream + TreeView built-ins)
- [x] `Clusters` tree (active & inactive contexts, 8 ordered groups, lazy branch loading, `Collapse All`, `Refresh Branch`)
- [x] `extension.vsKubernetesRefreshExplorer` (`Refresh Explorer`)
- [x] `extension.vsKubernetesCopy` (`Copy Name`)
- [x] `extension.showInfoMessage` (`Show Info`)

#### Inspection, Logs, Events & Watch (Phase 2 — 12)
- [ ] `extension.vsKubernetesLoad` (`Load`)
- [ ] `extension.vsKubernetesGet` (`Get`)
- [ ] `extension.vsKubernetesDescribe` (`Describe`)
- [ ] `extension.vsKubernetesDescribe.Refresh` (`Describe Refresh`)
- [ ] `extension.vsKubernetesLoadConfigMapData` (`Load ConfigMap / Secret Key`)
- [ ] `extension.vsKubernetesLogs` (`Logs` & `Follow`)
- [ ] `extension.vsKubernetesShowEvents` (`Show Events`)
- [ ] `extension.vsKubernetesFollowEvents` (`Follow Events`)
- [ ] `extension.vsKubernetesExplain` (`Explain`)
- [ ] `extension.vsKubernetesClusterInfo` (`Cluster Info`)
- [ ] `extension.vsKubernetesAddWatch` (`Add Watch`)
- [ ] `extension.vsKubernetesDeleteWatch` (`Delete Watch`)

#### Resource, Document & Kubeconfig Operations (Phase 3 — 20)
- [ ] `editor.k8s-resource.save` (`Save Draft`)
- [ ] `extension.vsKubernetesDiff` (`Diff`)
- [ ] `extension.vsKubernetesApply` (`Apply`)
- [ ] `extension.vsKubernetesApplyFile` (`Apply File` — in-panel multi-doc YAML / path input)
- [ ] `extension.vsKubernetesCreate` (`Create`)
- [ ] `extension.vsKubernetesCreateFile` (`Create File` — in-panel multi-doc YAML / path input)
- [ ] `extension.vsKubernetesDelete` (`Delete`)
- [ ] `extension.vsKubernetesDeleteNow` (`Delete Now`, `gracePeriodSeconds=0`)
- [ ] `extension.vsKubernetesDeleteUri` (`Delete File / URI`)
- [ ] `extension.vsKubernetesScale` (`Scale` — Deployment, StatefulSet, ReplicaSet, Job, ReplicationController)
- [ ] `extension.vsKubernetesExpose` (`Expose` — Deployment, Pod, Service)
- [ ] `extension.vsKubernetesCronJobRunNow` (`Run CronJob Now`)
- [ ] `extension.vsKubernetesAddFile` (`Add ConfigMap / Secret Key`)
- [ ] `extension.vsKubernetesDeleteFile` (`Delete ConfigMap / Secret Key`)
- [ ] `extension.vsKubernetesUseContext` (`Use Context`)
- [ ] `extension.vsKubernetesDeleteContext` (`Delete Context`)
- [ ] `extension.vsKubernetesUseNamespace` (`Use Namespace`)
- [ ] `extension.vsKubernetesUseKubeconfig` (`Set Kubeconfig`)
- [ ] `kubernetes.cloudExplorer.mergeIntoKubeconfig` (`Merge into Kubeconfig`)
- [ ] `kubernetes.cloudExplorer.saveKubeconfig` (`Save Kubeconfig`)

#### Terminal, Exec, Port Forward & Dashboard (Phase 4 — 5)
- [ ] `extension.vsKubernetesTerminal` (`Terminal` — interactive PTY via K8s WebSocket + `xterm.js`)
- [ ] `extension.vsKubernetesExec` (`Exec` — non-interactive command execution)
- [ ] `extension.vsKubernetesPortForward` (`Port Forward` — Pod / Service / Deployment loopback forward)
- [ ] `kubernetes.portForwarding.showSessions` (`Show Port Forward Sessions`)
- [ ] `extension.vsKubernetesDashboard` (`Dashboard` — loopback proxy + `openExternal`)

#### Helm & Minikube (Phase 5 — 23)
- [ ] `extension.vsKubernetesRefreshHelmRepoExplorer` (`Helm Repos` tree & `Refresh Helm Repos`)
- [ ] `extension.helmGet` (`Helm Get` — release revision manifest/notes/values)
- [ ] `extension.helmInstall` (`Helm Install`)
- [ ] `extension.helmRollback` (`Helm Rollback`)
- [ ] `extension.helmUninstall` (`Helm Uninstall`)
- [ ] `extension.helmVersion` (`Helm Version`)
- [ ] `extension.helmInspectChart` (`Helm Inspect Chart`)
- [ ] `extension.helmFetchValues` (`Helm Fetch Values`)
- [ ] `extension.helmDependencies` (`Helm Dependencies`)
- [ ] `extension.helmFetch` (`Helm Fetch`)
- [ ] `extension.helmTemplate` (`Helm Template`)
- [ ] `extension.helmTemplatePreview` (`Helm Template Preview`)
- [ ] `extension.helmLint` (`Helm Lint`)
- [ ] `extension.helmDryRun` (`Helm Dry Run`)
- [ ] `extension.helmDepUp` (`Helm Dependency Update`)
- [ ] `extension.helmCreate` (`Helm Create`)
- [ ] `extension.helmPackage` (`Helm Package`)
- [ ] `extension.helmInsertReq` (`Helm Insert Dependency`)
- [ ] `extension.helmConvertToTemplate` (`Helm Convert to Template`)
- [ ] `extension.helmParameterise` (`Helm Parameterise`)
- [ ] `extension.vsMinikubeStart` (`Minikube Start`)
- [ ] `extension.vsMinikubeStop` (`Minikube Stop`)
- [ ] `extension.vsMinikubeStatus` (`Minikube Status`)

---

### 5.2 Post-v1 / Explicitly Out of Scope for v1 (10 Commands)

Deferred intentionally to keep `orca-kubernetes` v1 focused on high-utility right-sidebar cluster exploration, troubleshooting, operations, terminal/forwarding, and Helm without heavy IDE debugger / cloud-provider / local-daemon coupling:
- **Cloud Provider Onboarding (2)**: `extension.vsKubernetesCreateCluster`, `extension.vsKubernetesConfigureFromCluster`
- **IDE Debugger / DAP Workflows (4)**: `extension.vsKubernetesDebug`, `extension.vsKubernetesDebugAttach`, `extension.vsKubernetesRemoveDebug`, `extension.vsKubernetesSelectPod`
- **Telepresence Local Tunnel (2)**: `extension.vsKubernetesDebugLocalTunnel`, `extension.vsKubernetesFindLocalTunnelDebugProviders`
- **Workspace Image Build/Run & Git Checkout (2)**: `extension.vsKubernetesRun`, `extension.vsKubernetesSync`

### 5.3 Permanently Excluded Upstream Commands (3 Commands)

- `extension.vsKubernetesDebounceActivation` — VS Code internal activation debounce no-op.
- `extension.vsKubernetesRefreshCloudExplorer` — Belongs to excluded `Clouds` view.
- `kubernetes.cloudExplorer.findProviders` — VS Code Marketplace search for `Clouds` providers.
