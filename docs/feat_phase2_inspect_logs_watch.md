# Phase 2 — Resource Inspection, Describe, Explain, Pod Logs, Events & Live Watch

> **Status**: Completed  
> **Milestone**: **M2** — Complete read-only inspection & live observation console (`+12 → 15 / 63` upstream commands)  
> **Roadmap Ref**: [docs/roadmap.md](./roadmap.md) (Phase 2, `P2.1`–`P2.5`)  
> **Rules Ref**: [docs/rules.md](./rules.md)

---

## 1. Phase Goal

Add the complete read-only inspection, troubleshooting, log streaming, namespace events, and live Watch console on top of Phase 1's `Clusters` explorer, covering **12 additional VS Code Kubernetes `1.4.1` commands** (`15 / 63` total):
1. `Load` (`extension.vsKubernetesLoad`) — syntax-highlighted YAML/JSON live manifest viewer, word-wrap, copy, `orca.files.saveAs` export, and UID-pinned `Refresh` (never silently following a same-named replacement or overwriting an unsaved draft).
2. `Get` (`extension.vsKubernetesGet`) — compact tabular/metadata summary view.
3. `Describe` + `Describe Refresh` (`extension.vsKubernetesDescribe`, `extension.vsKubernetesDescribe.Refresh`) — structured concise resource description (metadata, spec highlights, status/conditions, containers, related events) with optional fixed-argument `kubectl describe` fallback.
4. `Cluster Info` (`extension.vsKubernetesClusterInfo`) & `Explain` (`extension.vsKubernetesExplain`) — cluster version/endpoint summary and OpenAPI / `kubectl explain` schema field documentation viewer.
5. `Load ConfigMap / Secret Key` (`extension.vsKubernetesLoadConfigMapData`) — on-demand single-key inspection under existing RBAC without a redundant confirmation modal, masked toggle + explicit copy, clearly distinguishing `value`, `empty`, `absent`, `binary`, and `base64 decode error`.
6. `Logs` & `Follow` (`extension.vsKubernetesLogs`) — Pod & Job/controller logs with Pod/Container selector (`app` / `init` / `ephemeral`), `tailLines`, `sinceSeconds`, `timestamps`, `previous` (inside log panel), `Follow`, search/filter, line wrap, copy, `orca.files.saveAs` export, and worker-side `LogSessionManager` with 150ms coalesced `orca.panels.post` batches (`≤ 180 KiB`, cursor catch-up, automatic teardown).
7. `Show Events` & `Follow Events` (`extension.vsKubernetesShowEvents`, `extension.vsKubernetesFollowEvents`) — preserving counts, timestamps, ordering, and expiry/resync state.
8. `Add Watch` & `Delete Watch` (`extension.vsKubernetesAddWatch`, `extension.vsKubernetesDeleteWatch`) — scoped branch/object live watches starting from a valid list `resourceVersion`, worker-side `WatchStreamManager` (bounded concurrency, 150ms coalescing, `410` resync & reconnect backoff, optional `notifications.show` when `notifyOnWorkloadFailure` is enabled).

---

## 2. Exact Modules & Files to Create / Edit

### Shared Contracts & i18n (`src/shared/`)
- `src/shared/inspect-types.ts` — Portable DTOs for `Load`, `Get`, `Describe`, `Cluster Info`, `Explain`, `ConfigKeyDataDto`, `PodLogs*`, `Events*`, and `Watch*`.
- `src/shared/locales/en.ts`, `src/shared/locales/zh-cn.ts` — Phase 2 UI strings (inspector tabs, log controls, Secret key state labels, events/watch status labels, error messages).

### Worker Inspection, CLI Adapter & Streaming Managers (`src/worker/k8s/`)
- `src/worker/k8s/transport.ts` — Add `openStream()` for direct HTTPS/TLS/mTLS chunked/NDJSON streaming with strict `3xx` refusal, `401` auth cache invalidation without replay, and clean `res`/`gunzip` error/abort teardown.
- `src/worker/k8s/cli-adapter.ts` — Fixed-argument `execFile` adapter for optional local `kubectl` (`settings.kubectlPath` or `kubectl` on `PATH`); zero shell interpolation, bounded timeout & output bytes, three-layer output redaction, explicit `UNAVAILABLE` when binary is missing (never auto-installing, never writing credential-bearing kubeconfigs to regular files).
- `src/worker/k8s/inspect-service.ts` — `InspectService`:
  - `loadResource` (UID-pinned refresh → `RESOURCE_CHANGED` on replacement; masks Secret `data`/`stringData` in manifest view; ≤ 820 KiB IPC DTO cap).
  - `getResourceSummary` (compact tabular rows + columns).
  - `describeResource` (structured sections + related events + optional `kubectl describe` adapter fallback).
  - `getClusterInfo` (`/version` + `/apis` group count + redacted server URL).
  - `explainResource` (OpenAPI v2 schema lookup with bounded cache + optional `kubectl explain` fallback).
  - `loadConfigKeyData` (on-demand single-key fetch distinguishing `value`, `empty`, `absent`, `binary`, `decode_error`; zero Secret value logging).
- `src/worker/k8s/log-session.ts` — `LogSessionManager`:
  - `listLogTargets` (Pod containers categorized as `app`/`init`/`ephemeral`; Job/Deployment/StatefulSet/DaemonSet/Service pod discovery).
  - `startLogs` (`tailLines`, `sinceSeconds`, `timestamps`, `previous`, `follow`), `catchupLogs(sessionId, afterSeq)`, `stopLogs(sessionId)`, `stopAll()`.
  - Ring buffer (bounded lines/bytes), three-layer line redaction, **150 ms** coalesced `orca.panels.post('k8s:stream', ...)` batches (`≤ 180 KiB`, max 200 lines/batch), explicit `eof`/`truncated`/`error` state, automatic teardown on `identityEpoch`/context change or `deactivate()`.
- `src/worker/k8s/watch-manager.ts` — `WatchStreamManager`:
  - `listEvents` & `followEvents` (preserving `count`, `firstTimestamp`, `lastTimestamp`, `eventTime`, ordering, `listResourceVersion`, and `expired` state).
  - `addWatch`, `deleteWatch`, `listWatches`, `stopAll()` (bounded max active watches `MAX_ACTIVE_WATCHES = 8`, starts from valid list `resourceVersion`, never watches all branches indiscriminately).
  - 150ms coalesced `k8s:stream` (`kind: 'watch' | 'events'`) pushes (`≤ 180 KiB`), `410 Gone` resync & bounded exponential reconnect backoff, optional rate-limited `notifications.show` on watched workload failure transitions when `settings.notifyOnWorkloadFailure` is enabled.

### Worker & Panel Integration
- `src/protocol.ts` — Extend `k8s:stream` payload typing and register Phase 2 `k8s:op` operations.
- `src/worker/main.ts` — Wire `InspectService`, `LogSessionManager`, `WatchStreamManager`, cleanup hooks in `deactivate()`, and epoch/context-change stream teardown.
- `src/panel/ui/highlight.ts` — Safe DOM-node YAML/JSON syntax highlighter (zero `innerHTML`, uses `--k8s-tok-*` CSS variables).
- `src/panel/views/inspector-pane.ts` — Multi-tab docked inspection workspace (`Info`, `YAML`, `Get`, `Describe`, `Key`, `Logs`, `Events`, `Explain`, `Cluster Info`, `Watches`) with search, wrap, copy (`execCommand('copy')`), `orca.files.saveAs` export, Secret reveal/mask toggle, UID-pinned refresh & unsaved-draft protection hook, and live stream event subscription.
- `src/panel/views/clusters-explorer.ts`, `src/panel/main.ts`, `src/panel/style.css` — Wire all 12 Phase 2 commands into applicable-only tree inline/context actions and toolbar, connect `ClustersExplorer` ↔ `InspectorPane`, style new views using 100% `--orca-*` tokens & `oklch`/`color-mix` (zero hardcoded hex colors).

### Tests (`tests/`)
- `tests/k8s-server-fixture.ts` — Extend Mock Kubernetes API Server with single-object GETs, `/version`, `/openapi/v2`, `/pods/<name>/log` (streaming chunks + query params), `/events` + `?watch=true` NDJSON streams (including `410` expiry and workload failure events), and synthetic `kubectl` CLI shim generator.
- `tests/inspect-logs-watch.test.ts` — Consolidated domain test suite covering `Load` (UID-pinned refresh & Secret masking), `Get`, `Describe` (API + `kubectl` shim + missing binary), `Cluster Info`, `Explain` (OpenAPI + `kubectl` shim), ConfigMap/Secret key states (`value`/`empty`/`absent`/`binary`/`decode_error` + zero log leakage), `LogSessionManager` (150ms batching ≤ 180 KiB, rate limit budget, cursor catch-up, redaction, teardown), and `WatchStreamManager` (Events, `Add Watch`/`Delete Watch`, bounded max watches, `410` resync/backoff, `notifyOnWorkloadFailure` notification, teardown).
- `tests/panel-ui.test.ts` — Add `InspectorPane` & YAML highlighter DOM tests (zero `innerHTML`, Secret mask/reveal, Logs filter/options, Events table, Watches list).

---

## 3. API & DTO Contracts (`k8s:op`)

| Operation (`op`) | Input `params` | Output `data` |
| --- | --- | --- |
| `inspect.load` | `{ context, resource, expectedUid?, format?: 'yaml' \| 'json' }` | `ResourceDocumentDto` |
| `inspect.get` | `{ context, resource?, nodeKind?, namespace? }` | `ResourceGetSummaryDto` |
| `inspect.describe` | `{ context, resource, useKubectl?: boolean }` | `ResourceDescribeDto` |
| `inspect.clusterInfo` | `{ context }` | `ClusterInfoDto` |
| `inspect.explain` | `{ context, fieldPath, useKubectl?: boolean }` | `ExplainResultDto` |
| `inspect.loadConfigKey` | `{ context, kind: 'ConfigMap' \| 'Secret', name, namespace, key, expectedUid? }` | `ConfigKeyDataDto` |
| `logs.targets` | `{ context, resource }` | `{ pods: PodLogPodOption[] }` |
| `logs.start` | `{ context, namespace, podName, podUid?, container, tailLines?, sinceSeconds?, timestamps?, previous?, follow? }` | `PodLogsStartResponse` |
| `logs.catchup` | `{ sessionId, afterSeq }` | `{ seq, lines: string[], done: boolean, truncated: boolean }` |
| `logs.stop` | `{ sessionId }` | `{ stopped: boolean }` |
| `events.list` | `{ context, namespace?, involvedObjectName?, involvedObjectUid? }` | `EventsQueryResponse` |
| `events.follow` | `{ context, namespace?, resourceVersion? }` | `{ watchId: string; resourceVersion?: string }` |
| `watch.add` | `{ context, targetKind, label, namespace?, resource?, resourceVersion? }` | `WatchItemDto` |
| `watch.delete` | `{ watchId }` | `{ deleted: boolean }` |
| `watch.list` | `{ context? }` | `{ watches: WatchItemDto[] }` |

---

## 4. Risk Notes & Guardrails

- **IPC Push Rate & Size Caps**: Both `LogSessionManager` and `WatchStreamManager` MUST coalesce into **150 ms** intervals and cap every pushed `orca.panels.post` payload at `≤ 180 KiB` (well below Orca's 256 KiB / 200 posts per 10s caps).
- **UID-Pinned Refresh & Draft Safety**: `inspect.load` with `expectedUid` rejects a replaced object with `409 RESOURCE_CHANGED`. In the panel, clicking `Refresh` while a draft is dirty asks via `ConfirmDialog` (never silently overwriting).
- **Secret Value Isolation**: `inspect.load` masks Secret `data`/`stringData` values; only `inspect.loadConfigKey` returns an individual key's decoded value on explicit user selection, never logging it, never putting it in tree DTOs, and displaying it masked by default in the panel until toggled.
- **No Unbounded Watch Fan-Out**: `WatchStreamManager` enforces `MAX_ACTIVE_WATCHES = 8` and rejects duplicate watch targets cleanly.
- **File Size Limit**: Keep every source/test file strictly ≤ 2,000 lines; split `inspector-pane.ts` into sub-renderers if it grows past ~900 lines.

---

## 5. Task Checklist

- [x] **P2.1** Implement `src/shared/inspect-types.ts`, `src/worker/k8s/transport.ts` (`openStream`), `src/worker/k8s/cli-adapter.ts`, and `src/worker/k8s/inspect-service.ts` (`Load`, `Get`, `Describe`, `Cluster Info`, `Explain`)
- [x] **P2.2** Implement on-demand ConfigMap & Secret key inspection (`loadConfigKeyData`: `value`/`empty`/`absent`/`binary`/`decode_error`, zero log/tree leakage)
- [x] **P2.3** Implement `src/worker/k8s/log-session.ts` (`LogSessionManager` with Pod/Job target discovery, options, 150ms coalesced `≤ 180 KiB` batches, cursor catch-up, redaction, teardown)
- [x] **P2.4** Implement `src/worker/k8s/watch-manager.ts` (`WatchStreamManager` for `Show Events`/`Follow Events` and `Add Watch`/`Delete Watch` with bounded concurrency, 150ms coalescing, `410` resync/backoff, optional `notifyOnWorkloadFailure`)
- [x] **P2.5** Implement `src/panel/ui/highlight.ts`, `src/panel/views/inspector-pane.ts` (+ modular sub-views `inspector-renderers.ts`, `inspector-logs.ts`, `inspector-events-watch.ts`), wire all 12 commands in `ClustersExplorer`/`main.ts`/`worker/main.ts` + `en`/`zh-CN` i18n, author `tests/inspect-logs-watch.test.ts` + extend `tests/k8s-server-fixture.ts` & `tests/panel-ui.test.ts`, and pass `docker compose run --rm dev pnpm check`

---

## 6. Container Verification Log

- **Command**: `docker compose run --rm dev pnpm check`
- **Typecheck (`tsgo --noEmit`)**: PASS (0 errors)
- **Build (`tsx scripts/build.ts`)**: PASS
  - `dist/worker.js`: `511.8 KiB` (self-contained Node 22 ESM)
  - `dist/panel.js`: `191.1 KiB` (self-contained browser IIFE)
  - `dist/panel.css`: `28.2 KiB` (zero hex literals, 22 `--orca-*` tokens + `oklch()`/`color-mix()`)
  - `dist/panel.html`: `0.4 KiB`
  - `THIRD_PARTY_NOTICES.txt`: generated (1 bundled package)
- **Manifest & Rules Validation (`tsx scripts/validate-manifest.ts`)**: PASS (`71 files, 1663.9 KiB total, 48 source files checked`, every authored file strictly `<= 2,000` lines)
- **Domain Test Suites (`node --import tsx --test tests/*.test.ts`)**: **30 / 30 PASS** across 5 suites (`4.6s`):
  - `tests/explorer-tree.test.ts` (6/6 pass)
  - `tests/inspect-logs-watch.test.ts` (6/6 pass — UID-pinned `Load` & `409 RESOURCE_CHANGED`, Secret masking & IPC cap, `Get`, `Describe` API + synthetic `kubectl` shim + missing binary `UNAVAILABLE`, `Cluster Info`, `Explain` OpenAPI v2 cache + shim, ConfigMap/Secret 5 key states + zero log leakage, `LogSessionManager` 150ms `<= 180 KiB` batching / catch-up / redaction / `3xx` refusal, `WatchStreamManager` Events / `Add Watch` / `Delete Watch` / `MAX_ACTIVE_WATCHES = 8` / `410` resync / `notifyOnWorkloadFailure`, and end-to-end worker IPC + automatic context-switch/`deactivate()` teardown)
  - `tests/kubeconfig-auth.test.ts` (4/4 pass)
  - `tests/packaging.test.ts` (6/6 pass — including zero `innerHTML`/`eval`/`fetch`/hex-color static scans)
  - `tests/panel-ui.test.ts` (8/8 pass — including safe DOM YAML/JSON highlighter & `InspectorPane` tests)

### Post-Review Hardening Verification
- **Command**: `docker compose run --rm dev pnpm check`
- **All 5 Blocking Fixes + 4 Non-Blocking Improvements Verified**:
  1. Long-lived `follow` log & watch streams detach the initiating RPC `AbortSignal` upon stream resolution (`detachSignalOnResolve: true`) and handle abrupt `'close'` events cleanly without hanging or leaking slots.
  2. `InspectService` enforces `<= 820 KiB` IPC budget across `describeResource` (bounded annotation summary, single-copy `kubectl` output, `fitDescribeToBudget`), `explainResource` (single-copy `kubectl` output, `fitExplainToBudget`), and `loadConfigKeyData` (rejects oversized values with `TOO_LARGE` without truncating).
  3. `WatchStreamManager` shares `buildTargetKey()` across `followEvents()` and `addWatch()`, making repeated `followEvents()` calls idempotent.
  4. `KubectlCliAdapter` refuses invocation (`UNAVAILABLE`) whenever `snapshot.existingSources.length === 0` (preventing host `~/.kube/config` fallback) and rejects leading-`-` option injection.
  5. `buildResourceItemPath()` routes CRD definition nodes (`crdName === name`) to `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/<crdName>` for both `Load` and `Describe`.
  6. `notifications.show` uses strict `{ title, body }` (`NotificationShowParams`); `data-key` tree nodes propagate parent `uid`; `LogSessionManager` bounds `session.pending` (2,000 lines / 512 KiB); disabling `enableWatchStream` emits stopped watch stream events and syncs `InspectorPane` even when no tree node is selected.
- **Result**: `tsgo --noEmit` PASS (0 errors), `esbuild` PASS (`dist/worker.js` 518.0 KiB, `dist/panel.js` 191.6 KiB, `dist/panel.css` 28.2 KiB), `validate-manifest.ts` PASS (71 files, 48 source files checked, all ≤ 2,000 lines), `node --test` **30 / 30 PASS** (5 suites).
