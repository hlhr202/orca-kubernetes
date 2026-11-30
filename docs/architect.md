# Architecture Specification (`orca-kubernetes`)

This document defines the runtime architecture, module boundaries, security/write-gate guardrails, and Docker-only build/verification pipeline for **orca-kubernetes** (`Manifest v2`, Host API `1.10`, Orca `>=1.4.274`).

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
  subgraph OrcaFrame["Isolated HTML Panel (dist/panel.html + dist/panel.js + dist/panel.css)"]
    Main["panel/main.ts<br/>Theme / Typography / Locale"]
    Bridge["panel/bridge.ts<br/>PanelBridge (60 KiB guard,<br/>gen + identityEpoch)"]
    UI["panel/ui/*<br/>Tree, SplitView, Dialogs,<br/>Tabs, Table, Toast, DiffView"]
    Main --> Bridge
    Main --> UI
  end

  subgraph OrcaIPC["Orca Host IPC"]
    Req["plugin.request<br/>in ≤ 60 KiB / out ≤ 820 KiB"]
    Push["orca.panels.post<br/>batch ≤ 180 KiB / 100–150 ms"]
  end

  subgraph Worker["Trusted Worker Process (dist/worker.js — Node 22 ESM)"]
    WMain["worker/main.ts<br/>activate / deactivate / Commands / StatusBar"]
    KubeAuth["Kubeconfig & Lazy Auth<br/>(Phase 1)"]
    Transport["Direct HTTPS + PartialObjectMetadataList<br/>& QueryCoordinator (Phase 1)"]
    Security["3-Layer Redaction & Write Gate<br/>(Phases 1 & 3)"]
    Streams["Watch / Log / Terminal WS / PortForward<br/>(Phases 2 & 4)"]
    CLI["Fixed-Arg Helm / Minikube / kubectl Adapters<br/>(Phases 2 & 5)"]
    WMain --> KubeAuth
    WMain --> Transport
    WMain --> Security
    WMain --> Streams
    WMain --> CLI
  end

  subgraph Targets["External Targets (Worker Only; Synthetic Mocks in Docker Tests)"]
    K8sAPI["Kubernetes API Server<br/>(HTTPS / TLS / mTLS / WebSocket)"]
    LocalFS["Kubeconfig & Helm Repo Caches"]
    Loopback["127.0.0.1 TCP Listeners<br/>(Port Forward / Dashboard Proxy)"]
  end

  Bridge <--> Req <--> WMain
  WMain --> Push --> Bridge
  Transport --> K8sAPI
  Streams --> K8sAPI
  Streams --> Loopback
  KubeAuth --> LocalFS
  CLI --> LocalFS
```

---

## 2. Core Architectural Boundaries

### 2.1 Strict Worker vs. Panel Split
- **Panel (`src/panel/`)**: Pure UI presentation, accessibility, local state, keyboard navigation, and IPC client (`PanelBridge`). Zero network access, zero filesystem access, zero secrets cached in `storage:own`, zero Node.js imports, zero external runtime dependencies.
- **Worker (`src/worker/`)**: Owns all kubeconfig discovery, TLS/mTLS HTTPS requests, `PartialObjectMetadataList` negotiation, `QueryCoordinator` caching/single-flight coalescing, secret redaction, write-gate verification, streaming ring buffers, WebSocket PTY sessions, loopback TCP port-forwarding, and fixed-argument CLI adapters (`helm`, `minikube`, optional `kubectl`).
- **Shared Contract (`src/protocol.ts`)**: Single source of truth augmenting `declare module 'orca'` (`PluginRequests`, `PluginPanelEvents`) plus IPC budget constants, settings schema/normalization, error codes, and DTO envelopes.

### 2.2 Generation & `identityEpoch` Staleness Isolation
- Whenever kubeconfig files, active context, or credentials change, the worker derives a new HMAC-backed `identityEpoch` fingerprint (never containing raw credentials).
- `PanelBridge` tracks both monotonic request generations (`generation`) and the current `identityEpoch`. Any out-of-order response from an earlier generation or superseded `identityEpoch` is dropped cleanly so stale rows, logs, or manifests never bleed across contexts.

### 2.3 Kubeconfig, Auth & Transport Guardrails (Phase 1+)
- Ordered multi-file discovery: `settings.kubeconfigPath` → `$KUBECONFIG` → `~/.kube/config` (never falling back to `~/.kube/config` if `$KUBECONFIG` is explicitly set and points to missing files).
- **Lazy auth**: Selecting a kubeconfig source or rendering inactive context rows never triggers `ExecCredential` or network calls.
- **Metadata-first listing**: Uses `PartialObjectMetadataList` for the 13 eligible built-in resource kinds + CRDs/CRD instances (2 MiB receive budget, projected identity fields only) and full lists only for `Pod`, `Deployment`, and `Service` where status/readiness/ports are required.
- **Transport safety**: Refuses all `3xx` redirects (`REDIRECT_REFUSED`); never silently downgrades TLS or falls back across transports on HTTP/TLS errors.

### 2.4 Security, Redaction & Shared Write Gate (Phases 1–5)
- **Three-layer secret redaction**: Kubernetes Secret `data`/`stringData` scrubbing, token/cert/key pattern redaction on errors/diagnostics, and log-line credential redaction. Secret values never enter tree DTOs.
- **Shared write gate**: Every mutation passes a centralized worker pipeline checking:
  1. `readOnlyMode` (`403 FORBIDDEN`)
  2. Current `identityEpoch` (`410 EXPIRED`)
  3. Fresh target UID + `resourceVersion` (`409 RESOURCE_CHANGED`)
  4. Strict runtime input schema validation (`INVALID_PARAMS`)
  5. Explicit user confirmation token (exact resource name typing for destructive deletions)
  6. Zero automatic retries on writes; immediate scope cache invalidation on confirmed success.

### 2.5 Resource Lifecycle & Teardown
- `src/worker/main.ts` maintains a deterministic cleanup registry (`registerCleanup(fn)`).
- On `deactivate()`, every registered cleanup callback (active Watch streams, Log sessions, Terminal WebSockets, PortForward TCP servers, Dashboard proxies, timers, command/panel/settings disposables) is awaited/closed cleanly with bounded error isolation so the worker exits with zero dangling handles.

---

## 3. Repository Layout

```text
orca-kubernetes/
├── Dockerfile                    # node:22-bookworm-slim + corepack pnpm@10.12.1
├── compose.yaml                  # Isolated dev container (workspace-only mount)
├── orca-plugin.json              # Orca Manifest v2 contract
├── package.json                  # tsgo + esbuild + tsx + happy-dom scripts
├── tsconfig.json                 # Strict TS config (tsgo --noEmit)
├── THIRD_PARTY_NOTICES.txt       # Auto-generated by scripts/build.ts
├── docs/
│   ├── rules.md                  # Mandatory development rules
│   ├── roadmap.md                # Phased roadmap (63/76 v1 command matrix)
│   ├── orca-spec.md              # Frozen Orca Host API 1.10 & UI spec
│   ├── architect.md              # Architecture & module boundaries (this file)
│   └── feat_phase*.md            # Per-phase plans & container verification logs
├── types/
│   └── orca/index.d.ts           # Vendored Orca Host API 1.10 type declarations
├── scripts/
│   ├── build.ts                  # Dual esbuild zero-dep bundler + metafile gate
│   └── validate-manifest.ts      # Offline Manifest v2 + rules.md validator
├── src/
│   ├── protocol.ts               # Typed IPC channels, budgets, settings, DTOs
│   ├── worker/
│   │   └── main.ts               # activate/deactivate, commands, statusBar, IPC
│   └── panel/
│       ├── index.html            # Strict CSP panel shell
│       ├── style.css             # 22 --orca-* tokens, oklch/color-mix, @container, RTL
│       ├── bridge.ts             # PanelBridge (60 KiB guard, generation/epoch)
│       ├── main.ts               # Panel bootstrapper, theme/typography/locale sync
│       └── ui/
│           ├── dom.ts            # Safe DOM helpers, execCommand copy, LiveAnnouncer
│           ├── icons.ts          # Crisp inline 16px SVG icon factory
│           ├── tree.ts           # VS Code K8s 1.4.1 accessible Tree widget
│           ├── split-view.ts     # Resizable two-pane SplitView (pointer + keyboard)
│           ├── dialog.ts         # Modal, ConfirmDialog, EditorDialog (focus trap)
│           └── primitives.ts     # Tabs, Table, ToastManager, DiffView, Empty/Error
├── dist/                         # Prebuilt self-contained bundles (worker.js, panel.*)
└── tests/                        # Domain-consolidated node:test suites
    ├── packaging.test.ts         # Manifest, bundle isolation, worker lifecycle, CSS/rules
    └── panel-ui.test.ts          # happy-dom UI primitives & PanelBridge tests
```

---

## 4. Docker-Only Build & Verification Workflow

All toolchain commands execute strictly inside Docker (`compose.yaml`):

```bash
docker compose build dev
docker compose run --rm dev pnpm install
docker compose run --rm dev pnpm check
```

`pnpm check` runs sequentially:
1. `pnpm typecheck` (`tsgo --noEmit`) — strict native TypeScript checking (zero legacy `tsc`).
2. `pnpm build` (`tsx scripts/build.ts`) — dual `esbuild` compilation:
   - `dist/worker.js` (Node 22 ESM, only Node built-ins allowed as externals)
   - `dist/panel.js` (browser ES2022 IIFE, zero externals)
   - `dist/panel.css` & `dist/panel.html`
   - `THIRD_PARTY_NOTICES.txt` from esbuild metafiles
3. `pnpm validate` (`tsx scripts/validate-manifest.ts`) — offline Manifest v2, SVG icon, capability, asset cap, TS-only, and 2,000-line validation.
4. `pnpm test` (`node --import tsx --test tests/*.test.ts`) — domain-consolidated unit, packaging, and `happy-dom` UI verification suites.
