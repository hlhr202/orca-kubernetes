# Orca Kubernetes

A full-featured **Kubernetes & Helm extension for [Orca](https://github.com/stablyai/orca)** (`>=1.4.274`, Manifest v2, Host API `1.10`), migrated from [OpenChamber Kubernetes](https://github.com/hlhr202/Openchamber-Kubernetes) and modeled after the **VS Code Kubernetes (`1.4.1`)** resource tree and operational workflow. Browse clusters through a compact, hierarchical node tree, inspect and diff YAML manifests, stream Pod logs and Watch events, open interactive container terminals and port forwards, and manage Helm repositories and releases directly from Orca's right sidebar—styled natively with your active Orca theme, editor typography, and locale.

> **Project Status**: **Release v1.0.0** — All **63 / 63** in-scope VS Code Kubernetes `1.4.1` commands implemented and verified across Phases 0–6 (see [docs/roadmap.md](./docs/roadmap.md) and [docs/rules.md](./docs/rules.md)).

## Highlights

- **VS Code Kubernetes `1.4.1` Resource Tree**: Compact single-line hierarchical explorer for both **`Clusters`** (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`) and **`Helm Repos`** (`Repository → Chart → Version`) with lazy on-demand expansion, theme-adaptive type icons, semantic workload status indicators, and full keyboard navigation (`role="tree"`, roving `tabindex`).
- **Direct Kubernetes API + Safe CLI Integration**: Runs a self-contained zero-`node_modules` Node.js `trusted-worker` for direct HTTPS/TLS/mTLS Kubernetes API access with `PartialObjectMetadataList` negotiation, bounded single-flight caching, and fixed-argument `kubectl` / `helm` / `minikube` adapters—never executing shell strings or auto-installing host tools.
- **Zero Separate Login**: Reuses your existing local kubeconfig (`settings.kubeconfigPath` → `$KUBECONFIG` → `~/.kube/config`) with lazy on-demand credential resolution (mTLS, bearer token, tokenFile, basic auth, and bounded non-interactive `ExecCredential`), multi-context browsing, `readOnlyMode` safety lock, UID/`resourceVersion` freshness checks, and three-layer secret redaction.
- **Complete Troubleshooting, Operations & Helm Parity (`63 / 63` Commands)**:
  - **Inspection & Live Observation**: YAML/JSON `Load` (UID-pinned refresh), `Get`, `Describe` (API + optional `kubectl`), `Explain`, `Cluster Info`, ConfigMap/Secret on-demand key inspection, Pod/Job `Logs` (`Follow` + search + `files.saveAs` export), Namespace `Events`, and bounded Live `Watch` streams.
  - **Safe Resource & Kubeconfig Mutations**: Live vs. Editing Draft separation (`Save Draft ≠ Apply`), unified & side-by-side LCS hunk `Diff`, `Apply` / `Create` / `Delete` / `Delete Now` (`gracePeriodSeconds=0`), multi-document YAML operations (with chunked >60 KiB IPC staging), `Scale`, `Expose`, `Run CronJob Now`, `Add Key` / `Delete Key`, and atomic locked `Set Kubeconfig` / `Use Context` / `Use Namespace` / `Delete Context` / `Delete Namespace` / `Merge` / `Save Kubeconfig`.
  - **Live Sessions**: Interactive **Container Terminal** (`@xterm/xterm` over Kubernetes `v4/v5.channel.k8s.io` WebSocket with reattach persistence), non-interactive **Exec**, loopback-only **Port Forwarding** (`Pod` / `Service` / `Deployment` with explicit backend Pod selection), and **Kubernetes Dashboard** loopback proxy.
  - **Helm & Minikube**: Read-only `Helm Repos` explorer with isolated cache refresh, all 15 Helm chart inspection/rendering/authoring commands, `Helm Releases` lifecycle (`Get`, `Install`, `Rollback`, `Uninstall` with isolated credential injection), and context-scoped `Minikube` (`Start`, `Stop`, `Status`).
- **Native Orca Look & Feel + 15 Locales & RTL**: Built exclusively on Orca's 22 `--orca-*` theme tokens (zero hardcoded hex colors) with live Light/Dark switching, `editor.readTypography` sync, responsive `@container` right-sidebar layouts (`<560px` narrow / `560–959px` split / `≥960px` wide with adjustable splitter), inline theme-colored Kubernetes sidebar icon, live **Status Bar** summary, **Command Palette** actions, `files.saveAs` exports, `shell.openExternal`, and **15 locales** (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `de`, `es`, `fr`, `pt-BR`, `nl`, `pl`, `tr`, `uk`, `ar`, `he`) with live zero-query locale switching and full RTL (`ar`/`he`) layout mirroring + LTR code/YAML/logs/terminal isolation.

## Explorer Node Tree (`Clusters` & `Helm Repos`)

Modeled after **VS Code Kubernetes `1.4.1`**, contexts and Helm repositories appear directly under their view heading without redundant root nodes. Explorer headings (`Clusters`, `Helm Repos`) and the 8 cluster group names stay in English across all 15 locales:

```text
Clusters
├── <active-context> (expanded)
│   ├── Namespaces
│   │   ├── * default
│   │   └── kube-system
│   ├── Nodes
│   │   └── <node> ──▶ <pods on node (cross-namespace)>
│   ├── Workloads
│   │   ├── Deployments ──▶ <deployment> ──▶ <matching pods>
│   │   ├── StatefulSets ─▶ <statefulset> ─▶ <matching pods>
│   │   ├── DaemonSets ──▶ <daemonset> ──▶ <matching pods>
│   │   ├── Jobs ────────▶ <job> ────────▶ <matching pods>
│   │   ├── CronJobs ────▶ <cronjob>
│   │   └── Pods ────────▶ <pod> ──▶ Status / Readiness & Pod IP leaves
│   ├── Network
│   │   ├── Services ────▶ <service> ────▶ <matching pods>
│   │   ├── Endpoints
│   │   └── Ingress
│   ├── Storage
│   │   ├── Persistent Volumes
│   │   ├── Persistent Volume Claims
│   │   └── Storage Classes
│   ├── Configuration
│   │   ├── Config Maps ─▶ <configmap> ──▶ <data keys only>
│   │   └── Secrets ─────▶ <secret> ─────▶ <data keys only (values masked)>
│   ├── Custom Resources
│   │   └── <CRD plural> ─▶ <instances>
│   └── Helm Releases
│       └── <release> ───▶ <revisions (status & relative time)>
└── <inactive-context> (collapsed)

Helm Repos
└── <repository>
    └── <chart (prefix omitted)>
        └── <version (description & appVersion in tooltip)>
```

## Architecture at a Glance

- **Isolated HTML Panel (`dist/panel.html`, `dist/panel.js`, `dist/panel.css`)**: Zero external network access (Orca session CSP); renders the resource trees, manifest/diff/logs/describe/events/Helm panes, and `xterm.js` container terminal purely via typed `window.orca.plugin.request` and coalesced `orca.panels.post` streams.
- **Trusted Worker (`dist/worker.js`)**: Prebuilt self-contained zero-runtime-`node_modules` Node.js ESM bundle executing Kubernetes HTTPS/WebSocket/Watch connections, loopback port-forward & Dashboard proxies, kubeconfig/RBAC/write safety gates, and bounded CLI adapters.
- **Minimal Capabilities**: `storage:own` (non-sensitive UI preferences), `settings:own` (plugin settings), and `notifications:show` (optional workload failure alerts).

## Prerequisites

- **Orca `>=1.4.274`** (Manifest v2, Host API `1.10`).
- A valid local **kubeconfig** accessible to your desktop OS user (and any external `ExecCredential` plugin configured by your cluster).
- Optional local CLIs on `PATH` (or configured in plugin Settings): **`kubectl`** (optional `describe`/`explain` adapters), **`helm`** (Helm chart inspection/authoring and release lifecycle), and **`minikube`** (Minikube context controls). The extension never downloads or installs host binaries.

## Installation

### From Orca Community Plugins / Git URL

1. Open **Orca → Settings → Plugins**.
2. Choose **Add plugin → From Git URL…** and enter:
   `https://github.com/hlhr202/orca-kubernetes`
3. Approve the plugin permissions (`storage:own`, `settings:own`, `notifications:show`) when prompted and open **Kubernetes** from Orca's right sidebar.

### From a Local Folder

1. Open **Orca → Settings → Plugins → Add plugin → From a folder…**
2. Select the cloned repository folder (`orca-kubernetes`) with prebuilt `dist/` artifacts.
3. Ensure your kubeconfig is configured (or set **Kubeconfig Path** in plugin Settings).

## Development Workflow (Docker-Only)

> **Mandatory**: All development, dependency installation, typechecking (`tsgo`), bundling (`esbuild`), offline validation, and automated testing run strictly inside **Docker containers** with only this repository mounted. Never run dev commands directly on the host or read host kubeconfigs/secrets. See [docs/rules.md](./docs/rules.md).

```sh
docker compose build dev
docker compose run --rm dev pnpm install --frozen-lockfile
docker compose run --rm dev pnpm check
```

`pnpm check` runs:
1. `pnpm typecheck` (`tsgo --noEmit` — TypeScript native preview strict check)
2. `pnpm build` (`esbuild` zero-dependency bundles `dist/worker.js`, `dist/panel.js`, `dist/panel.css`, `dist/panel.html`, and auto-generated `THIRD_PARTY_NOTICES.txt`)
3. `pnpm validate` (offline Manifest v2 schema, capability, bundle cap, and ≤2,000-line rules verification)
4. `pnpm test` (all consolidated domain test suites inside Docker, including mock Kubernetes API/WebSocket servers, synthetic Helm/Minikube shims, VS Code `1.4.1` `V01`–`V14` visual matrix, 15-locale/RTL & accessibility suites, and isolated zero-`node_modules` `dist/worker.js` subprocess smoke test)

## Manual Host-Side Orca Desktop Acceptance Checklist

Once in-container `docker compose run --rm dev pnpm check` passes, perform final host-side verification directly with Orca Desktop:

```sh
# 1. Validate Manifest v2 and bundle limits with the Orca CLI
orca plugin validate .

# 2. Load the built plugin into Orca Desktop in dev mode
orca plugin dev load .

# 3. Capture Light/Dark right-sidebar screenshots for visual review
orca plugin shot .
```

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/roadmap.md](./docs/roadmap.md) | Complete Phase 0–6 roadmap, VS Code Kubernetes `1.4.1` tree & 76-command accounting (`63 / 63` in-scope v1) |
| [docs/rules.md](./docs/rules.md) | Mandatory development rules (Docker-only workflow, host/secret isolation, `tsgo` + `esbuild`, ≤2,000-line files) |
| [docs/orca-spec.md](./docs/orca-spec.md) | Orca Platform & Host API `1.10` specification, 22 `--orca-*` tokens, IPC/streaming budgets & offline validation |
| [docs/architect.md](./docs/architect.md) | Runtime architecture, Manifest v2 contract, kubeconfig/write safety guardrails & directory layout |
| [THIRD_PARTY_NOTICES.txt](./THIRD_PARTY_NOTICES.txt) | Auto-generated licenses for all third-party runtime packages bundled into `dist/` |

## Privacy & Security

- No telemetry, analytics, or third-party data collection.
- Local kubeconfigs and cluster credentials are read solely by the desktop worker on demand to authenticate against your configured Kubernetes API servers and are never written to preferences, logs, URLs, or UI storage.
- Secret values are never rendered in tree rows; viewing a Secret key requires explicit selection under your existing Kubernetes RBAC permissions, and logs/errors/exports apply three-layer secret redaction.
- Destructive mutations always require explicit confirmation (with exact target name typing for deletions) and enforce `readOnlyMode`, `identityEpoch`, and UID/`resourceVersion` freshness checks.

## License

MIT
