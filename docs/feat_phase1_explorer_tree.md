# Phase 1 — Kubeconfig Discovery, Direct HTTPS/Metadata Transport & Full `Clusters` Explorer Tree

> **Status**: Completed  
> **Milestone**: **M1** — Full hierarchical Kubernetes Explorer Tree in Orca (`3 / 63` upstream commands + TreeView built-ins)  
> **Roadmap Ref**: [docs/roadmap.md](./roadmap.md) (Phase 1, `P1.1`–`P1.5`)  
> **Rules Ref**: [docs/rules.md](./rules.md)

---

## 1. Phase Goal

Deliver real, zero-login Kubernetes cluster browsing in Orca's right sidebar with exact **VS Code Kubernetes `1.4.1`** `Clusters` tree fidelity:
1. Ordered multi-file kubeconfig discovery & merging (`settings.kubeconfigPath` → `$KUBECONFIG` → `~/.kube/config`) with lazy on-demand credential resolution (mTLS, bearer token, `tokenFile`, basic auth, bounded non-interactive `ExecCredential`).
2. Direct Node.js HTTPS/TLS/mTLS Kubernetes transport with `PartialObjectMetadataList` negotiation for the 13 eligible built-in lists + CRDs, 2,000,000-byte receive budget, strict `3xx` redirect refusal, `QueryCoordinator` (LRU cache + single-flight + bounded concurrency + manual priority), worker-side 820 KiB IPC DTO projection, and three-layer secret redaction.
3. Exact VS Code Kubernetes `1.4.1` 8-group `Clusters` tree (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`) with exact hierarchy, ordering, selector validation, CRD live-discovery/UID/RV verification + continuation pagination, Helm release secret parsing, and zero secret values in tree rows.
4. Interactive panel explorer (`Refresh Explorer`, `Refresh Branch`, `Collapse All`, `Copy Name`, `Show Info`), theme-adaptive icons & semantic Deployment/Pod/Helm status badges, live Orca Status Bar summary, Command Palette actions, `storage:own` non-sensitive UI preferences, and `en` + `zh-CN` i18n (preserving English tree group names).
5. In-repo Mock Kubernetes API Server (`127.0.0.1:0`) and consolidated domain tests passing 100% inside Docker.

---

## 2. Exact Modules & Files to Create / Edit

### Shared Contracts & i18n (`src/shared/`)
- `src/shared/tree-types.ts` — Portable DTO types for `Clusters` tree nodes (`ExplorerNodeDto`, `ExplorerNodeKind`, `NodeStatusTone`, `ExplorerActionId`, `ResourceRef`, `CrdCursor`, `TreeBranchRequest`, `TreeBranchResponse`, `ContextSummary`, `KubeconfigWarning`, `NodeInfoSummary`).
- `src/shared/i18n.ts` — Single-pass `{0}` opaque interpolation, `resolveLocale(tag)`, `t(locale, key, ...args)`, `isRtlLocale(locale)`.
- `src/shared/locales/en.ts` — Complete English UI catalog (Phase 1 explorer, status bar, errors, warnings, info pane).
- `src/shared/locales/zh-cn.ts` — Complete Simplified Chinese UI catalog (tree group labels remain English per VS Code `1.4.1` contract).

### Worker Security (`src/worker/security/`)
- `src/worker/security/kubernetes.ts` — Kubernetes object/Secret sanitizer (`data`/`stringData` redaction, `kubectl.kubernetes.io/last-applied-configuration` Secret redaction, token/cert field scrubbing).
- `src/worker/security/redact.ts` — General string/object/header/URL secret redactor (Bearer tokens, Basic auth, PEM private keys, kubeconfig inline keys, query tokens).
- `src/worker/security/logs.ts` — Structured redacted worker logger (`createWorkerLogger`) wrapping `orca.log`.

### Worker Kubeconfig & Auth (`src/worker/kubeconfig/`)
- `src/worker/kubeconfig/loader.ts` — Multi-file kubeconfig discovery (`settings.kubeconfigPath` → `$KUBECONFIG` → `~/.kube/config`, never falling back to `~/.kube/config` when `$KUBECONFIG` is explicitly set and missing), Kubernetes merge rules (first definition wins for contexts/clusters/users/current-context), `suppressKubeconfigWarnings`, `identityEpoch` HMAC-SHA256 fingerprint over source paths/mtimes/sizes/active context/namespace, zero credential resolution during discovery.
- `src/worker/kubeconfig/auth.ts` — Lazy on-demand credential resolver (`resolveAuthForContext`): CA/client cert/key (data or file relative to defining kubeconfig dir), per-request `insecure-skip-tls-verify`, static `token`, `tokenFile`, basic `username`/`password`, bounded non-interactive `ExecCredential` (`execFile`, timeout, short-lived in-memory cache honoring `expirationTimestamp`, single-flight coalescing, `401` cache invalidation without replay, post-auth source epoch recheck).

### Worker Kubernetes Transport, Coordinator & Tree Projection (`src/worker/k8s/`)
- `src/worker/k8s/transport.ts` — Direct Node.js HTTPS/HTTP/TLS/mTLS Kubernetes REST client: `PartialObjectMetadataList` negotiation, `MAX_K8S_RESPONSE_BYTES = 2_000_000`, strict `3xx` redirect refusal (`REDIRECT_REFUSED`), no silent transport fallback, `401` auth cache invalidation without replay, typed error mapping with three-layer redaction.
- `src/worker/k8s/coordinator.ts` — `QueryCoordinator`: bounded LRU cache, single-flight coalescing, bounded concurrency (`maxInFlight = 6`), bounded queue (`maxQueued = 48`), manual-priority scheduling, per-scope failure cooldowns, scope/global invalidation.
- `src/worker/k8s/selectors.ts` — Validated Kubernetes label selector serialization (`matchLabels` + `matchExpressions` for controllers; `spec.selector` map for Services; rejects empty/invalid selectors so they never match all Pods).
- `src/worker/k8s/helm-secrets.ts` — Bounded read-only Helm v3 release Secret decoder (`owner=helm`), strict gunzip byte limit (`MAX_HELM_INFLATED_BYTES = 2 * 1024 * 1024`), extracts only revision metadata (release, revision, status, updated, chart, appVersion, description) — zero values/manifests in tree DTOs.
- `src/worker/k8s/tree-service.ts` — Complete VS Code Kubernetes `1.4.1` `Clusters` tree projection:
  - Root contexts (active context expandable; inactive contexts non-expandable).
  - 8 ordered groups (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`).
  - `Namespaces` (`* ` prefix on active namespace).
  - `Nodes` → Pods scheduled on node (`fieldSelector=spec.nodeName=...` across all namespaces).
  - `Workloads`: `Deployments`, `StatefulSets`, `DaemonSets`, `Jobs` (each expands directly to matching Pods via validated selector), `CronJobs` (leaf), `Pods` (2 informational leaves: Status/Readiness count + Pod IP).
  - `Network`: `Services` (expands directly to matching Pods via validated selector), `Endpoints`, `Ingress`.
  - `Storage`: `Persistent Volumes`, `Persistent Volume Claims`, `Storage Classes`.
  - `Configuration`: `Config Maps`, `Secrets` (keys-only expansion; zero values in tree DTOs).
  - `Custom Resources`: plural CRD type label (tooltip disambiguates same-named CRDs via `group/version`, no extra API-group level) → verify CRD exact UID + `resourceVersion` + live served GVR via `/apis/<group>/<version>` discovery + scope + `listKind` → list instances via `PartialObjectMetadataList` → recheck CRD definition after listing → explicit `Load more` continuation node bound to query + list `resourceVersion` + expiry (distinguishing definition-list, single-object verification, and instance-list budget failures).
  - `Helm Releases`: Release → Revision leaves (status + relative time in description).
  - Worker-side IPC DTO size fitting (`≤ 820 KiB`).

### Protocol, Worker & Panel Wiring
- `src/protocol.ts` — Extend `BootstrapPayload` (contexts, activeContext, activeNamespace, kubeconfigSources, kubeconfigWarnings) and `k8s:op` operations (`clusters.listContexts`, `clusters.getChildren`, `clusters.getNodeInfo`, `clusters.refresh`, `clusters.clearCache`).
- `src/worker/main.ts` — Wire `KubeconfigLoader`, `AuthResolver`, `K8sTransport`, `QueryCoordinator`, `ClustersTreeService`, live `statusBar.update` (active context/namespace + readOnly indicator), and Command Palette actions (`kubernetes.refresh`, `kubernetes.switchContext`, `kubernetes.toggleReadOnly`, `kubernetes.clearCache`).
- `src/panel/views/clusters-explorer.ts` — Interactive `Clusters` tree view & `Show Info` detail pane (toolbar with `Refresh Explorer` / `Collapse All`, lazy expansion with spinner only on admitted reads, semantic Deployment/Pod/Helm status icons, applicable-only inline & context actions including `Refresh Branch`, `Copy Name`, `Show Info`, `Load more` pagination trigger, `storage:own` splitter ratio persistence, `en`/`zh-CN` i18n).
- `src/panel/main.ts`, `src/panel/style.css`, `src/panel/ui/icons.ts` — Mount `ClustersExplorer`, wire worker commands/status/settings events, add status badge & info pane styles (zero hardcoded hex colors).

### Tests (`tests/`)
- `tests/k8s-server-fixture.ts` — In-repo Mock Kubernetes API Server (`127.0.0.1:0`, self-signed TLS/mTLS, `PartialObjectMetadataList` negotiation, API discovery, CRD pagination/drift/budget errors, Pod selectors, ConfigMap/Secret objects, Helm release Secrets, `3xx`/`401` simulation, synthetic kubeconfig & `ExecCredential` script generator in ephemeral container temp dirs).
- `tests/kubeconfig-auth.test.ts` — Consolidated kubeconfig discovery/merge, lazy auth, `ExecCredential` cache/single-flight/401 invalidation, HTTPS/mTLS transport, `3xx` refusal, 2 MB receive budget, three-layer redaction tests.
- `tests/explorer-tree.test.ts` — Consolidated 8-group `Clusters` tree tests (exact ordering, active/inactive contexts, `* ` namespace, Nodes/Controllers/Services → Pods, invalid selector safety, Pods → Status/IP leaves, ConfigMap/Secret keys-only zero-value guarantee, CRD UID/RV/discovery verification + recheck + `Load more` cursor binding + 3 budget failure modes, Helm releases/revisions zero-value guarantee, `QueryCoordinator` caching/single-flight, 820 KiB IPC DTO cap).
- `tests/panel-ui.test.ts` — Add `ClustersExplorer` UI tests (`Refresh Explorer`, `Refresh Branch`, `Collapse All`, `Copy Name`, `Show Info`, `en`/`zh-CN` i18n preserving English group names).

---

## 3. API & DTO Contracts (`k8s:op`)

| Operation (`op`) | Input `params` | Output `data` |
| --- | --- | --- |
| `clusters.listContexts` | `{ forceReload?: boolean }` | `{ contexts: ContextSummary[]; activeContext?: string; activeNamespace?: string; sources: string[]; warnings: KubeconfigWarning[] }` |
| `clusters.getChildren` | `{ nodeId: string; nodeKind: ExplorerNodeKind; context: string; namespace?: string; resource?: ResourceRef; cursor?: CrdCursor; forceRefresh?: boolean }` | `{ nodes: ExplorerNodeDto[]; stale?: boolean; truncated?: boolean; warning?: string; listResourceVersion?: string; fetchedAt: number }` |
| `clusters.getNodeInfo` | `{ nodeId: string; nodeKind: ExplorerNodeKind; context: string; namespace?: string; resource?: ResourceRef }` | `NodeInfoSummary` |
| `clusters.refresh` | `{ context?: string; scopeKey?: string }` | `{ invalidated: number; identityEpoch: string }` |
| `clusters.clearCache` | `{}` | `{ invalidated: number }` |

### Eligible `PartialObjectMetadataList` Types (13 Built-In + 2 CRD)
- Built-in (13): `namespaces`, `nodes`, `statefulsets`, `daemonsets`, `jobs`, `cronjobs`, `endpoints`, `ingresses`, `persistentvolumes`, `persistentvolumeclaims`, `storageclasses`, `configmaps`, `secrets`.
- CRD (2): `customresourcedefinitions`, CRD instances.
- Full-list retained (3): `pods`, `deployments`, `services`.

---

## 4. Risk Notes & Guardrails

- **Zero host kubeconfig access in tests**: Every test in `tests/kubeconfig-auth.test.ts` and `tests/explorer-tree.test.ts` creates an ephemeral temp directory inside Docker with synthetic TLS certs, synthetic kubeconfigs, and synthetic `ExecCredential` shell/node scripts, and cleans it up in `after()`.
- **Invalid selectors never return all Pods**: If a Deployment/StatefulSet/DaemonSet/Job/Service has an empty or malformed selector, `buildLabelSelector` returns `{ valid: false, reason }` and `getChildren` returns an explicit empty/warning state instead of querying `/pods` unfiltered.
- **Zero Secret values in tree DTOs**: `Configuration → Secrets → <secret>` fetches the single Secret on demand, extracts `Object.keys(data)` + `Object.keys(stringData)` sorted alphabetically, and discards all values immediately before constructing `ExplorerNodeDto`.
- **File size limit**: Keep every single source/test file well under 2,000 lines (aim for 200–700 lines per module).

---

## 5. Task Checklist

- [x] **P1.1** Implement kubeconfig discovery/merge (`src/worker/kubeconfig/loader.ts`) and lazy auth + `ExecCredential` (`src/worker/kubeconfig/auth.ts`)
- [x] **P1.2** Implement three-layer secret redaction (`src/worker/security/*`), direct HTTPS/TLS/mTLS + `PartialObjectMetadataList` transport (`src/worker/k8s/transport.ts`), and `QueryCoordinator` (`src/worker/k8s/coordinator.ts`)
- [x] **P1.3** Implement validated selectors (`selectors.ts`), bounded Helm release secret parser (`helm-secrets.ts`), and complete 8-group `Clusters` tree projection (`tree-service.ts`, `tree-projection.ts`, `crd-service.ts`) + `src/shared/tree-types.ts`
- [x] **P1.4** Implement `en` + `zh-CN` i18n (`src/shared/i18n.ts`, `src/shared/locales/*`), `ClustersExplorer` panel view (`src/panel/views/clusters-explorer.ts`), worker/status-bar/command/storage integration, and `Refresh Explorer` / `Refresh Branch` / `Collapse All` / `Copy Name` / `Show Info`
- [x] **P1.5** Implement `tests/k8s-server-fixture.ts`, `tests/kubeconfig-auth.test.ts`, `tests/explorer-tree.test.ts`, extend `tests/panel-ui.test.ts`, and verify 100% pass with `docker compose run --rm dev pnpm check`

---

## 6. Container Verification Log

- **Command**: `docker compose run --rm dev pnpm check`
- **Typecheck (`tsgo --noEmit`)**: PASSED (0 errors)
- **Build (`tsx scripts/build.ts`)**: PASSED
  - `dist/worker.js` — `400.8 KiB` (Node 22 ESM, zero unexpected externals)
  - `dist/panel.js` — `93.7 KiB` (browser ES2022 IIFE, zero externals)
  - `dist/panel.css` — `23.4 KiB` (zero hex color literals, all 22 `--orca-*` tokens)
  - `dist/panel.html` — `0.4 KiB`
  - `THIRD_PARTY_NOTICES.txt` — `1` bundled package (`yaml`)
- **Offline Manifest & Rules Validation (`tsx scripts/validate-manifest.ts`)**: PASSED (`58 files`, `1142.3 KiB total`, `36 source files checked`, all authored files `.ts` and strictly `<= 2,000` lines)
- **Consolidated Test Suites (`node --import tsx --test tests/*.test.ts`)**: **23 / 23 PASSED** (`4` suites, `0` failed, `585.8ms` total):
  - `tests/kubeconfig-auth.test.ts`: 4/4 passed (discovery precedence, explicit `$KUBECONFIG` no-fallback, first-definition-wins merge, lazy zero-auth discovery, mTLS/tokenFile/bearer/basic/`ExecCredential` single-flight & caller abort isolation, 401 cache invalidation without replay, unconditional post-auth source identity recheck, `3xx` refusal, `2_000_000`-byte streaming & gzip-inflated cap with clean stream teardown, recursive 3-layer redaction across nested `Secret`/`ExecCredential` wrappers)
  - `tests/explorer-tree.test.ts`: 6/6 passed (root contexts & exact 8 groups, `* ` active namespace, Nodes/Deployments/StatefulSets/DaemonSets/Jobs/Services → Pods with invalid-selector refusal and `forceRefresh` owner selector re-fetch, Pods → 2 info leaves, ConfigMap/Secret keys-only zero-value guarantee, CRD strict UID/RV/live GVR/listKind verification + post-list recheck + cross-namespace cursor replay rejection + `Load more` cursor binding + 3 budget failure stages, Helm v3 Secrets zero-value decoding & gunzip cap, `QueryCoordinator` priority/LRU/cooldown, `820 KiB` IPC DTO cap, full worker IPC including `bootstrap { forceReload: true }` cache invalidation & `statusBar.update` E2E)
  - `tests/panel-ui.test.ts`: 7/7 passed (`ClustersExplorer` lazy expansion, `Refresh Explorer` stale-expansion reset, `Refresh Branch` descendant purge & re-expansion reload, `Collapse All`, `Copy Name`, `Show Info` localized `zh-CN` fields/warnings, `Load more`, `storage:own` splitter ratio, `en` + `zh-CN` i18n preserving English group names, plus Phase 0 UI primitives & `PanelBridge`)
  - `tests/packaging.test.ts`: 6/6 passed (Manifest v2, dist bundle isolation, CSS token/zero-hex hygiene, CSP security scan, built `dist/worker.js` lifecycle)
