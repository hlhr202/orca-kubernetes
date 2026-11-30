# Phase 3 — Resource Editing, Diff/Apply, Workload Operations & Kubeconfig Management

> **Status**: Completed  
> **Milestone**: **M3** — Safe resource & kubeconfig read/write parity (`+20 → 35 / 63` upstream commands)  
> **Roadmap Ref**: [docs/roadmap.md](./roadmap.md) (Phase 3, `P3.1`–`P3.5`)  
> **Rules Ref**: [docs/rules.md](./rules.md)

---

## 1. Phase Goal

Deliver safe, audited, write-gated Kubernetes resource mutations and atomic kubeconfig/context/namespace management covering **20 additional VS Code Kubernetes `1.4.1` commands** (`35 / 63` total):
1. **Shared Worker Write Gate (`P3.1`)**: Centralized pipeline enforcing `readOnlyMode` (`403 FORBIDDEN`), `identityEpoch` (`410 EXPIRED`), fresh target UID + `resourceVersion` verification (`409 RESOURCE_CHANGED`), strict runtime input validation, confirmation token/exact-name binding, zero automatic retries on writes, deduplication of concurrent identical mutations, immediate scope cache invalidation on confirmed success, and three-layer secret redaction.
2. **Manifest Editing, Diff, Apply, Create & Delete (`P3.2`)**: Strict separation of Live Document, Editing Draft (`Save Draft` ≠ `Apply`), and Exported File; client-side YAML/JSON LCS Hunk `Diff` (unified & side-by-side at `≥ 960px`, zero write dry-runs); `Apply`, `Create`, `Delete` (exact name typing), `Delete Now` (`gracePeriodSeconds=0`, explicitly distinct from force delete); multi-document `Apply File` / `Create File` / `Delete Uri` (in-panel multi-doc YAML or validated worker file path, up to 16 documents, ≤ 1 MiB each, chunked IPC transfer for payloads > 60 KiB, per-document preview and outcome reporting).
3. **Workload & Configuration Mutations (`P3.3`)**: `Scale` (`Deployments`, `StatefulSets`, `ReplicaSets`, `Jobs`, `ReplicationControllers`), `Run CronJob Now`, `Expose` (`Deployments`, `Pods`, `Services`), `Add Key` / `Delete Key` on ConfigMaps & Secrets (preserving all sibling keys, checking overwrite conflicts before confirmation, never logging Secret values), and `Delete Namespace` (reporting partial/dependent steps separately).
4. **Kubeconfig, Context & Namespace Management (`P3.4`)**: `Set Kubeconfig` (ordered paths only, never storing contents), `Use Context` (first existing file, verified readback), `Use Namespace` (defining file only, no-op if unchanged, reopens previously open built-in lists in order without reusing stale rows/cursors/watches), `Delete Context` (shared cluster/user reference check), `Merge into Kubeconfig`, and `Save Kubeconfig` (real path, symlink, mtime/version, and plugin-local lock verified).

---

## 2. Exact Modules & Files to Create / Edit

### Shared Contracts & i18n (`src/shared/`)
- `src/shared/mutation-types.ts` — Portable DTOs for write operations, chunked IPC uploads, multi-document previews & outcomes, Scale/Expose/CronJob/ConfigKey/Delete requests, and kubeconfig mutation requests/plans/results.
- `src/shared/tree-types.ts` — Extend `ExplorerActionId` for Phase 3 applicable-only node actions (`diff`, `apply`, `delete`, `deleteNow`, `scale`, `expose`, `runCronJobNow`, `addKey`, `deleteKey`, `useContext`, `deleteContext`, `useNamespace`, `deleteNamespace`).
- `src/shared/locales/en.ts`, `src/shared/locales/zh-cn.ts` — Phase 3 UI strings (editor/diff, confirmation warnings, scale/expose/key/kubeconfig dialogs, read-only notices).

### Worker Write Gate & Mutation Services (`src/worker/mutations/`)
- `src/worker/mutations/write-gate.ts` — Centralized `WriteGate`: static `WRITE_OPERATIONS` allowlist, `readOnlyMode` gate (`403 FORBIDDEN`), `identityEpoch` verification (`410 EXPIRED`), in-flight deduplication (`409 CONFLICT`), time-limited confirmation token / exact-name check, fresh UID + `resourceVersion` check (`409 RESOURCE_CHANGED`), zero write retries, immediate cache invalidation, redacted audit logging.
- `src/worker/mutations/staging.ts` — Bounded chunked IPC upload store (`uploadChunk` / `consumeStagedPayload`, 60 KiB chunks, 16 MiB total cap, 2 min TTL) + multi-doc YAML parser & local path validator (`parseMultiDocInput`, max 16 docs, ≤ 1 MiB/doc, realpath/symlink/regular-file check).
- `src/worker/mutations/resource-mutations.ts` — `ResourceMutationService`: `applyManifest`, `createManifest`, `deleteResource` (standard + `Delete Now` `gracePeriodSeconds=0`), `previewMultiDoc`, `applyMultiDoc`, `createMultiDoc`, `deleteMultiDoc`, `scaleWorkload`, `exposeResource`, `runCronJobNow`, `addConfigKey`, `deleteConfigKey`, `deleteNamespace`.
- `src/worker/mutations/kubeconfig-mutations.ts` — `KubeconfigMutationService`: plugin-local file lock, realpath/symlink/mtime/SHA-256 verification, atomic same-dir temp+rename (`0o600`), post-write readback for `useContext`, `useNamespace`, `planDeleteContext`, `deleteContext`, `setKubeconfig`, `mergeIntoKubeconfig`, `saveKubeconfig`.

### Transport, Protocol & Worker Wiring
- `src/worker/k8s/transport.ts` — Add `requestMutate()` (`POST` / `PUT` / `PATCH` / `DELETE`, explicit `Content-Type`, zero automatic retries, strict `3xx` refusal, `401` cache invalidation without replay, 3-layer redaction).
- `src/protocol.ts` — Register Phase 3 `k8s:op` operations and chunked upload helper types.
- `src/worker/main.ts` — Wire `WriteGate`, `PayloadStagingStore`, `ResourceMutationService`, `KubeconfigMutationService`, and active-context/namespace teardown on kubeconfig changes.

### Panel Editing, Diff & Dialog Views (`src/panel/views/`)
- `src/panel/views/manifest-editor.ts` — Live Document vs Editing Draft separation (`Save Draft` ≠ `Apply`), dirty indicator, client-side LCS Hunk `Diff` (`DiffView` unified & side-by-side at `≥ 960px`), `Apply`, `Create`, chunked upload (> 60 KiB) helper, multi-doc `Apply File` / `Create File` / `Delete Uri` modal with preview & per-doc results.
- `src/panel/views/mutation-dialogs.ts` — Accessible custom dialogs for `Delete` / `Delete Now`, `Scale`, `Expose`, `Run CronJob Now`, `Add Key` / `Delete Key` (with overwrite check & masked Secret input), `Delete Namespace`, and `Kubeconfig Manager` (`Set Kubeconfig`, `Delete Context` with shared ref warnings, `Merge into Kubeconfig`, `Save Kubeconfig`).
- `src/panel/views/inspector-pane.ts`, `src/panel/views/clusters-explorer.ts`, `src/panel/main.ts`, `src/panel/style.css` — Wire all 20 commands into applicable-only tree actions, context menus, toolbar, and `Use Namespace` ordered branch reopening (without reusing stale rows/cursors/watches).

### Tests (`tests/`)
- `tests/k8s-server-fixture.ts` — Extend Mock Kubernetes API Server with stateful `POST` / `PUT` / `PATCH` / `DELETE` (including `gracePeriodSeconds`, `/scale`, Jobs, Services, ConfigMaps, Secrets, Namespaces, UID/RV bumping, conflict simulation).
- `tests/mutations-kubeconfig.test.ts` — Consolidated domain test suite covering WriteGate (`readOnlyMode`, `identityEpoch`, UID/RV drift, exact delete name, zero retries, cache invalidation), chunked > 60 KiB uploads, multi-doc Apply/Create/Delete (16-doc cap + per-doc outcomes), Scale, Expose, Run CronJob Now, ConfigMap/Secret Add/Delete Key (sibling preservation, overwrite conflict, zero Secret log leakage), Delete Namespace step reporting, and atomic synthetic kubeconfig writes (`Use Context`, `Use Namespace`, `Delete Context` shared refs, `Set Kubeconfig`, `Merge`, `Save` + mtime conflict).
- `tests/panel-ui.test.ts` — Add Phase 3 UI tests (Live vs Draft separation, `Save Draft` ≠ `Apply`, `DiffView`, `Delete`/`Scale`/`Add Key` dialogs, `readOnlyMode` gating, `Use Namespace` ordered branch reopen).

---

## 3. API & DTO Contracts (`k8s:op`)

| Operation (`op`) | Write-Gated | Input `params` | Output `data` |
| --- | :---: | --- | --- |
| `mutations.uploadChunk` | Yes | `{ uploadId, chunkIndex, totalChunks, chunk }` | `{ uploadId, receivedChunks, complete }` |
| `mutations.previewMultiDoc` | No | `{ context, yaml?, uploadId?, filePath? }` | `MultiDocPreviewResponse` |
| `mutations.apply` | Yes | `{ context, resource?, yaml?, uploadId?, expectedUid?, expectedResourceVersion?, mode? }` | `MutationResourceResult` |
| `mutations.create` | Yes | `{ context, namespace?, yaml?, uploadId? }` | `MutationResourceResult` |
| `mutations.delete` | Yes | `{ context, resource, confirmName, deleteNow?, expectedUid?, expectedResourceVersion? }` | `DeleteResourceResult` |
| `mutations.applyMultiDoc` | Yes | `{ context, yaml?, uploadId?, filePath?, confirmed: true }` | `MultiDocOperationResult` |
| `mutations.createMultiDoc` | Yes | `{ context, yaml?, uploadId?, filePath?, confirmed: true }` | `MultiDocOperationResult` |
| `mutations.deleteMultiDoc` | Yes | `{ context, yaml?, uploadId?, filePath?, deleteNow?, confirmed: true }` | `MultiDocOperationResult` |
| `mutations.scale` | Yes | `{ context, resource, replicas, expectedUid?, expectedResourceVersion?, confirmed: true }` | `MutationResourceResult` |
| `mutations.expose` | Yes | `{ context, resource, serviceName, port, targetPort?, protocol?, serviceType?, expectedUid?, confirmed: true }` | `MutationResourceResult` |
| `mutations.runCronJobNow` | Yes | `{ context, resource, jobName?, expectedUid?, confirmed: true }` | `MutationResourceResult` |
| `mutations.addConfigKey` | Yes | `{ context, kind, name, namespace, key, value, allowOverwrite?, expectedUid?, expectedResourceVersion?, confirmed: true }` | `ConfigKeyMutateResult` |
| `mutations.deleteConfigKey` | Yes | `{ context, kind, name, namespace, key, confirmName, expectedUid?, expectedResourceVersion? }` | `ConfigKeyMutateResult` |
| `mutations.deleteNamespace` | Yes | `{ context, name, confirmName, expectedUid? }` | `DeleteNamespaceResult` |
| `kubeconfig.setPaths` | No (view config) | `{ paths: string[] }` | `{ kubeconfigPath: string; identityEpoch: string }` |
| `kubeconfig.useContext` | Yes | `{ contextName }` | `KubeconfigMutationResult` |
| `kubeconfig.useNamespace` | Yes | `{ context, namespace }` | `KubeconfigMutationResult` |
| `kubeconfig.planDeleteContext` | No | `{ contextName }` | `DeleteContextPlanDto` |
| `kubeconfig.deleteContext` | Yes | `{ contextName, confirmName, deleteUnusedCluster?, deleteUnusedUser? }` | `KubeconfigMutationResult` |
| `kubeconfig.merge` | Yes | `{ yaml?, uploadId?, targetPath?, overwriteConflicts?, confirmed: true }` | `KubeconfigMutationResult` |
| `kubeconfig.save` | Yes | `{ yaml?, uploadId?, targetPath, expectedMtimeMs?, allowOverwrite?, confirmed: true }` | `KubeconfigMutationResult` |

---

## 4. Risk Notes & Guardrails

- **Zero Credential Leakage on Kubeconfig & Secret Mutations**: Never log Secret key values, merged kubeconfig tokens/client-keys, or raw request bodies. Apply three-layer redaction to every error and audit entry.
- **No Host Kubeconfig Touch in Tests**: All kubeconfig write/merge/save/delete tests operate exclusively on ephemeral temporary directories inside Docker (`os.tmpdir()`).
- **`Delete Now` vs Force Delete**: `Delete Now` passes ONLY `?gracePeriodSeconds=0` (and JSON body `{ gracePeriodSeconds: 0 }`)—never stripping finalizers or forcing unsafe deletion silently.
- **File Size Limit**: Keep every authored `.ts`/`.css` file strictly ≤ 2,000 lines; split cleanly across `src/worker/mutations/*` and `src/panel/views/*`.

---

## 5. Task Checklist

- [x] **P3.1** Implement `src/shared/mutation-types.ts`, `K8sTransport.requestMutate()`, `src/worker/mutations/write-gate.ts`, and `src/worker/mutations/staging.ts`
- [x] **P3.2** Implement `src/worker/mutations/resource-mutations.ts` (Apply, Create, Delete, Delete Now, multi-doc Apply/Create/Delete File, Scale, Expose, Run CronJob Now, Add/Delete ConfigMap & Secret Key, Delete Namespace)
- [x] **P3.3** Implement `src/worker/mutations/kubeconfig-mutations.ts` (atomic locked `Use Context`, `Use Namespace`, `Delete Context` shared-ref check, `Set Kubeconfig`, `Merge into Kubeconfig`, `Save Kubeconfig`)
- [x] **P3.4** Implement `src/panel/views/manifest-editor.ts` & `src/panel/views/mutation-dialogs.ts`, wire all 20 commands in `InspectorPane`, `ClustersExplorer`, `main.ts`, `worker/main.ts`, and `en`/`zh-cn` locales
- [x] **P3.5** Extend `tests/k8s-server-fixture.ts` (with `tests/k8s-server-mutations.ts`), author `tests/mutations-kubeconfig.test.ts`, extend `tests/panel-ui.test.ts`, and verify 100% pass inside Docker with `docker compose run --rm dev pnpm check`

---

## 6. Container Verification Log

- **Command**: `docker compose run --rm dev pnpm check`
- **Typecheck (`tsgo --noEmit`)**: PASSED (0 errors)
- **Build (`tsx scripts/build.ts`)**: PASSED
  - `dist/worker.js` (641.4 KiB, zero non-Node externals)
  - `dist/panel.js` (292.7 KiB, browser IIFE, zero externals)
  - `dist/panel.css` (30.5 KiB, 22 `--orca-*` tokens, zero hardcoded hex colors)
  - `dist/panel.html` (0.4 KiB)
  - `THIRD_PARTY_NOTICES.txt` (1 bundled package: `yaml`)
- **Offline Validation (`tsx scripts/validate-manifest.ts`)**: PASSED (82 files, 2272.9 KiB total, 58 source files checked; all authored files strictly ≤ 2,000 lines, TypeScript-only, Manifest v2 compliant)
- **Test Suites (`node --import tsx --test tests/*.test.ts`)**: PASSED — **36 / 36 tests across 6 domain suites (0 failed, 0 skipped)**
  - `tests/mutations-kubeconfig.test.ts`: 5 / 5 passed (WriteGate allowlist/readOnlyMode/identityEpoch/dedupe/confirm tokens/zero retries/cache invalidation, >60 KiB chunked staging + TTL + 16-doc/1 MiB caps + symlink checks + sequential multi-doc outcomes, end-to-end Apply/Create/Delete/Delete Now/Scale/Expose/Run CronJob Now/Add & Delete Key with zero Secret leakage/Delete Namespace step reporting, atomic locked synthetic kubeconfig mutations, AND post-review regression suite: WriteGate-before-filePath/uploadId/YAML parsing, `prettyErrors: false` YAML parse redaction, Secret `[REDACTED]` Create rejection & Apply preservation, sibling Secret error redaction on `addConfigKey`, no-op `useNamespace` cache preservation, and secondary non-current `deleteContext` preserving primary kubeconfig untouched)
  - `tests/panel-ui.test.ts`: 9 / 9 passed (including reactive in-place `Save Draft`/`Apply`/`Discard Draft` & dirty badge while typing, masked Secret editor notice, Live vs Draft separation, `Save Draft` ≠ `Apply`, client-side LCS `DiffView`, live inline-action `readOnlyMode` gating, Delete Now / Scale / Add Key overwrite dialogs, multi-doc re-staging retry, and `Use Namespace` ordered built-in branch reopening)
  - `tests/packaging.test.ts`, `tests/kubeconfig-auth.test.ts`, `tests/explorer-tree.test.ts`, `tests/inspect-logs-watch.test.ts`: all passed without regressions
