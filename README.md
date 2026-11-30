# Orca Kubernetes

A full-featured **Kubernetes & Helm extension for [Orca](https://github.com/stablyai/orca)** (`>=1.4.274`, Manifest v2, Host API `1.10`), designed specifically around the familiar workflow and user experience of **[VS Code Kubernetes](https://github.com/vscode-kubernetes-tools/vscode-kubernetes-tools)** (`vscode-kubernetes-tools`, `1.4.1`). Browse clusters through a compact hierarchical node tree, inspect and diff YAML manifests, stream Pod logs and Watch events, open interactive container terminals and loopback port forwards, and manage Helm repositories and releases directly from Orca's right sidebar—styled natively with your active Orca theme, editor typography, and locale.

> **Designed for VS Code Kubernetes users**: Every part of the explorer layout, interaction model, and operational flow—from the exact `Clusters` and `Helm Repos` tree hierarchy, 8-group ordering, `* ` active namespace marker, and controller/Service → Pod expansion to right-click context actions (`Load`, `Describe`, `Logs`, `Follow`, `Diff`, `Apply`, `Scale`, `Terminal`, `Port Forward`, `Helm`)—is modeled directly after the `vscode-kubernetes-tools` experience so you can switch to Orca with zero re-learning curve.

## Previews

![Orca Kubernetes Dark — Explorer Tree & YAML Manifest](images/dark-explorer-yaml.png)
![Orca Kubernetes Dark — Live Streaming Pod Logs](images/dark-logs.png)
![Orca Kubernetes Light — Helm Repos & Structured Describe](images/light-describe.png)
![Orca Kubernetes Light — Side-by-Side YAML Hunk Diff](images/light-diff.png)

## Highlights

- **VS Code Kubernetes `1.4.1` Explorer Tree (`Clusters` & `Helm Repos`)**: Compact single-line hierarchical explorer with lazy on-demand expansion, theme-adaptive type icons, semantic workload status indicators, edge-flipping context menus, and full keyboard accessibility (`role="tree"`, roving `tabindex`).
- **Direct Kubernetes API + Safe CLI Integration**: Self-contained zero-`node_modules` Node.js `trusted-worker` for direct HTTPS/TLS/mTLS Kubernetes API access with `PartialObjectMetadataList` negotiation, bounded single-flight caching, and fixed-argument `kubectl` / `helm` / `minikube` adapters—never executing shell strings or auto-installing host binaries.
- **Zero Separate Login & Defense-in-Depth**: Reuses your existing local kubeconfig (`kubeconfigPath` setting → `$KUBECONFIG` → `~/.kube/config`) with lazy on-demand credential resolution (mTLS, bearer token, `tokenFile`, basic auth, and bounded non-interactive `ExecCredential`), multi-context browsing, `readOnlyMode` safety lock, UID/`resourceVersion` freshness checks, and three-layer secret redaction.
- **Native Orca Look & Feel + 15 Locales & RTL**: Built exclusively on Orca's 22 `--orca-*` theme tokens (zero hardcoded hex colors) with live Light/Dark switching, `editor.readTypography` sync, responsive `@container` layouts with an adjustable splitter, inline theme-colored Kubernetes sidebar icon, live **Status Bar** summary, **Command Palette** actions, `files.saveAs` exports, `shell.openExternal`, and **15 locales** (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `de`, `es`, `fr`, `pt-BR`, `nl`, `pl`, `tr`, `uk`, `ar`, `he`) with live zero-query locale switching and full RTL (`ar`/`he`) layout mirroring.

## Command Coverage (`63 / 63` In-Scope VS Code Kubernetes `1.4.1` Commands)

| Area | Commands | Capabilities |
| --- | :---: | --- |
| **Explorer & Navigation** | **3** | `Clusters` 8-group tree (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`), `Refresh Explorer`, `Refresh Branch`, `Collapse All`, `Copy Name`, `Show Info` |
| **Inspection, Logs, Events & Watch** | **12** | `Load` (YAML/JSON + UID-pinned refresh), `Get`, `Describe` & `Describe Refresh` (API + optional `kubectl`), `Load ConfigMap / Secret Key` (masked toggle + binary/decode states), Pod/Job `Logs` & `Follow` (`150ms` coalesced batches, search, export), `Show Events` & `Follow Events`, `Explain` (OpenAPI + `kubectl` fallback), `Cluster Info`, `Add Watch` & `Delete Watch` |
| **Editing, Diff, Workloads & Kubeconfig** | **20** | Live vs. Draft separation (`Save Draft ≠ Apply`), unified & side-by-side LCS hunk `Diff`, `Apply`, `Create`, `Delete`, `Delete Now` (`gracePeriodSeconds=0`), multi-doc `Apply File` / `Create File` / `Delete File` (chunked >60 KiB IPC staging), `Scale`, `Expose`, `Run CronJob Now`, `Add Key` / `Delete Key`, atomic locked `Use Context`, `Delete Context` (shared-ref check), `Use Namespace`, `Set Kubeconfig`, `Merge into Kubeconfig`, `Save Kubeconfig` |
| **Terminal, Exec, Port Forward & Dashboard** | **5** | Interactive Container `Terminal` (`@xterm/xterm` over Kubernetes `v4`/`v5.channel.k8s.io` WebSocket with panel reattach), fixed-argv `Exec` (stdout/stderr/exitCode), loopback-only `Port Forward` (`Pod`/`Service`/`Deployment` with explicit Pod picker), `Show Port Forward Sessions`, hardened `Dashboard` loopback proxy |
| **Helm & Minikube** | **23** | `Helm Repos` tree & isolated-cache `Refresh Helm Repos`, `Helm Get` / `Install` / `Rollback` / `Uninstall` (env-isolated credentials), `Version`, `Inspect Chart`, `Fetch Values`, `Dependencies`, `Fetch`, `Template`, `Template Preview`, `Lint`, `Dry Run`, `Dep Up`, `Create`, `Package`, `Insert Dependency`, `Convert to Template`, `Parameterise`, context-scoped `Minikube Start` / `Stop` / `Status` |
| **Total** | **63** | **100% of in-scope v1 operational & troubleshooting commands** |

## Explorer Hierarchy (`Clusters` & `Helm Repos`)

Contexts and Helm repositories appear directly under their view heading without redundant root nodes. View headings (`Clusters`, `Helm Repos`) and the 8 cluster group names stay in English across all 15 locales:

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

## Prerequisites

- **Orca `>=1.4.274`** (Manifest v2, Host API `1.10`).
- A valid local **kubeconfig** accessible to your desktop OS user (and any external `ExecCredential` plugin configured by your cluster).
- Optional local CLIs on `PATH` (or configured in plugin Settings): **`kubectl`** (optional `describe`/`explain` fallback), **`helm`** (Helm chart authoring & release operations), and **`minikube`** (Minikube context controls). The extension never downloads or installs host binaries.

## Installation

### From Orca Community Plugins / Git URL

1. Open **Orca → Settings → Plugins**.
2. Search for **Kubernetes** in the catalog, or choose **Add plugin → From Git URL…** and enter:
   `https://github.com/hlhr202/orca-kubernetes`
3. Approve the minimal plugin permissions (`storage:own`, `settings:own`, `notifications:show`) when prompted and open **Kubernetes** from Orca's right sidebar.

### From a Local Folder

1. Open **Orca → Settings → Plugins → Add plugin → From a folder…**
2. Select the cloned repository folder (`orca-kubernetes`).
3. Ensure your kubeconfig is configured (or set **Kubeconfig Path** in plugin Settings).

### Validate Locally

```sh
orca plugin validate .
```

## Development Workflow (Docker-Only)

All development, dependency installation, typechecking (`tsgo`), bundling (`esbuild`), validation, and testing run strictly inside **Docker containers** with only this repository mounted (see [docs/rules.md](./docs/rules.md)):

```sh
docker compose build dev
docker compose run --rm dev pnpm install --frozen-lockfile
docker compose run --rm dev pnpm check
```

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/architect.md](./docs/architect.md) | Runtime architecture, Manifest v2 contract, kubeconfig/write safety guardrails & directory layout |
| [docs/orca-spec.md](./docs/orca-spec.md) | Orca Platform & Host API `1.10` specification, 22 `--orca-*` tokens, IPC/streaming budgets & offline validation |
| [docs/roadmap.md](./docs/roadmap.md) | Phased implementation roadmap (Phase 0–6) and complete 76-command VS Code Kubernetes `1.4.1` accounting |
| [docs/rules.md](./docs/rules.md) | Mandatory development rules (Docker-only workflow, host/secret isolation, `tsgo` + `esbuild`, ≤2,000-line files) |
| [docs/feat_phase0_foundation.md](./docs/feat_phase0_foundation.md) – [docs/feat_phase6_polish_release.md](./docs/feat_phase6_polish_release.md) | Per-phase execution plans and container verification logs |
| [THIRD_PARTY_NOTICES.txt](./THIRD_PARTY_NOTICES.txt) | Auto-generated licenses for all third-party runtime packages bundled into `dist/` |

## Privacy & Security

- No telemetry, analytics, or third-party data collection.
- Local kubeconfigs and cluster credentials are read solely by the desktop worker on demand to authenticate against your configured Kubernetes API servers and are never written to preferences, logs, URLs, or UI storage.
- Secret values are never rendered in tree rows; viewing a Secret key requires explicit selection under your existing Kubernetes RBAC permissions, and logs/errors/exports apply three-layer secret redaction.
- Destructive mutations always require explicit confirmation (with exact target name typing for deletions) and enforce `readOnlyMode`, `identityEpoch`, and UID/`resourceVersion` freshness checks.

## License

MIT
