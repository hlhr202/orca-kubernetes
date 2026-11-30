# Orca Kubernetes

A full-featured **Kubernetes extension for [Orca](https://github.com/stablyai/orca)** (`>=1.4.274`, Manifest v2), migrated from [OpenChamber Kubernetes](https://github.com/hlhr202/Openchamber-Kubernetes) and modeled after the **VS Code Kubernetes (`1.4.1`)** resource tree and operational workflow. Browse clusters through a compact, hierarchical node tree, inspect and diff YAML manifests, stream Pod logs and Watch events, open interactive container terminals and port forwards, and manage Helm repositories and releases directly from Orca's right sidebar—styled natively with your active Orca theme, editor typography, and locale.

> **Project Status**: Foundation & planning stage. See [docs/roadmap.md](./docs/roadmap.md) for the phased migration plan and [docs/rules.md](./docs/rules.md) for mandatory Docker-only development constraints.

## Highlights

- **VS Code Kubernetes-Style Resource Tree**: Compact single-line hierarchical explorer for both **`Clusters`** (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`) and **`Helm Repos`** (`Repository → Chart → Version`) with lazy on-demand expansion, theme-adaptive type icons, semantic workload status indicators, and full keyboard navigation (`role="tree"`).
- **Direct Kubernetes API + Safe CLI Integration**: Uses a Node.js `trusted-worker` for direct HTTPS/TLS/mTLS Kubernetes API access with `PartialObjectMetadataList` negotiation, bounded single-flight caching, and fixed-argument `kubectl`/`helm` adapters when needed—never executing shell strings or auto-installing host tools.
- **Zero Separate Login**: Reuses your existing local kubeconfig (`kubeconfigPath` setting → `$KUBECONFIG` → `~/.kube/config`) with lazy on-demand credential resolution (including `ExecCredential` helpers), multi-context browsing, `readOnlyMode` safety lock, UID/`resourceVersion` freshness checks, and three-layer secret redaction.
- **Full Troubleshooting & Operations**: YAML/JSON manifest viewer & editor, unified/side-by-side LCS hunk Diff, Describe, Explain, Cluster Info, Pod/Job Logs (`Follow` + search + export), Namespace Events & Live Watch streams, Scale / Expose / CronJob Run Now / Apply / Delete, interactive **Container Terminal** (`xterm.js` over Kubernetes WebSocket), **Exec**, **Port Forwarding**, **Dashboard proxy**, and **Helm** lifecycle management.
- **Native Orca Look & Feel**: Built exclusively on Orca's 22 `--orca-*` theme tokens with live Light/Dark switching, `editor.readTypography` sync, responsive `@container` right-sidebar layouts (narrow / split / wide with adjustable splitter), inline theme-colored Kubernetes sidebar icon, live **Status Bar** summary, **Command Palette** actions, `files.saveAs` exports, `shell.openExternal`, and 15 languages with full RTL (`ar`/`he`) support (preserving English tree group names).

## Explorer Node Tree (`Clusters` & `Helm Repos`)

Modeled after **VS Code Kubernetes `1.4.1`**, contexts and Helm repositories appear directly under their view heading without redundant root nodes:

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

- **Isolated HTML Panel (`dist/panel.html`, `dist/panel.js`, `dist/panel.css`)**: Zero external network access (Orca session CSP); renders the resource tree, manifest/diff/logs/describe/events panes, and `xterm.js` container terminal purely via typed `window.orca.plugin.request` and coalesced `orca.panels.post` streams.
- **Trusted Worker (`dist/worker.js`)**: Self-contained zero-runtime-`node_modules` Node.js ESM bundle executing Kubernetes HTTPS/WebSocket/Watch connections, loopback port-forward listeners, kubeconfig/RBAC/write safety gates, and bounded CLI adapters.
- **Minimal Capabilities**: `storage:own` (non-sensitive UI preferences), `settings:own` (plugin settings), and `notifications:show` (optional workload failure alerts).

## Prerequisites

- **Orca `>=1.4.274`** (Manifest v2, Host API `1.10`).
- A valid local **kubeconfig** accessible to your desktop OS user (and any external `ExecCredential` plugin configured by your cluster).
- Optional local CLIs on `PATH` (or configured in plugin Settings): **`kubectl`** (for CLI-assisted operations such as `describe`/`explain`), **`helm`** (for Helm chart authoring and release operations), and optional **`minikube`** (for Minikube context start/stop/status controls). The extension never downloads or installs host binaries.

## Installation (Once Built)

### From Orca Community Plugins / Git URL

1. Open **Orca → Settings → Plugins**.
2. Choose **Add plugin → From Git URL…** and enter:
   `https://github.com/hlhr202/orca-kubernetes`
3. Approve the plugin permissions when prompted and open **Kubernetes** from Orca's right sidebar.

### From a local folder

1. Open **Orca → Settings → Plugins → Add plugin → From a folder…**
2. Select the cloned repository folder (`orca-kubernetes`).
3. Ensure your kubeconfig is configured (or set **Kubeconfig Path** in plugin Settings).

### Validate locally (manual host acceptance)

```sh
orca plugin validate .
```

## Development Workflow

> **Mandatory**: All development, dependency installation, typechecking (`tsgo`), bundling (`esbuild`), validation, and testing run strictly inside **Docker containers** with only this repository mounted. Never run dev commands directly on the host or read host kubeconfigs/secrets. See [docs/rules.md](./docs/rules.md).

```sh
docker compose run --rm dev pnpm install --frozen-lockfile
docker compose run --rm dev pnpm build
docker compose run --rm dev pnpm check
```

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/roadmap.md](./docs/roadmap.md) | Phased implementation roadmap (Phase 0–6), VS Code Kubernetes `1.4.1` tree & command coverage matrix |
| [docs/rules.md](./docs/rules.md) | Mandatory development rules (Docker-only workflow, host/secret isolation, `tsgo` + `esbuild`, ≤2,000-line files) |
| `docs/orca-spec.md` *(Phase 0)* | Orca Platform & Host API `1.10` specification, 22 `--orca-*` tokens, IPC/streaming budgets & offline validation |
| `docs/architect.md` *(Phase 0)* | Runtime architecture, Manifest v2 contract, kubeconfig/write safety guardrails & directory layout |
| `docs/feat_*.md` *(per phase)* | Pre-phase execution plans, DTO contracts, domain test plans & container verification logs |

## Privacy & Security

- No telemetry, analytics, or third-party data collection.
- Local kubeconfigs and cluster credentials are read solely by the desktop worker on demand to authenticate against your configured Kubernetes API servers and are never written to preferences, logs, URLs, or UI storage.
- Secret values are never rendered in tree rows; viewing a Secret key requires explicit selection under your existing Kubernetes RBAC permissions, and logs/errors/exports apply three-layer secret redaction.
- Destructive mutations always require explicit confirmation (with exact target name typing for deletions) and enforce UID/`resourceVersion` freshness checks.

## License

MIT
