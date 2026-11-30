# Phase 5 — Helm Repositories, Charts, Releases & Minikube Controls

> **Status**: Complete  
> **Milestone**: **M5** — Full Helm parity & Minikube controls (`+23 → 63 / 63` upstream v1 commands)  
> **Roadmap Ref**: [docs/roadmap.md](./roadmap.md) (Phase 5, `P5.1`–`P5.5`)  
> **Rules Ref**: [docs/rules.md](./rules.md)

---

## 1. Phase Goal

Complete the final **23 in-scope VS Code Kubernetes `1.4.1` commands** (`63 / 63` total):
1. **`Helm Repos` Explorer Tree (`P5.1`, 1 command)**: Read local Helm `repositories.yaml` and cached `<repo>-index.yaml` read-only into `Repository → Chart (prefix omitted) → Version` leaves (description & `appVersion` in tooltip), directly under the `Helm Repos` view heading without a redundant root node. Never download indexes on expand; report missing indexes explicitly; `Refresh Helm Repos` writes strictly to an isolated plugin cache directory without mutating user Helm repo config or cache.
2. **Helm Chart Inspection & Authoring (`P5.2`, 15 commands)**: Fixed-argument `helm` CLI adapter (`settings.helmPath` or `helm` on `PATH`; `shell: false`; reports missing binary cleanly with `UNAVAILABLE`; never auto-installs) covering:
   - Inspection & preview (8): `Version`, `Inspect Chart`, `Dependencies`, `Fetch Values` (`orca.files.saveAs`), `Template`, `Template Preview`, `Lint`, `Dry Run`.
   - Authoring & packaging (7, write-gated + path/symlink/byte-budget validated): `Fetch`, `Dep Up`, `Create`, `Package`, `Insert Dependency`, `Convert to Template`, `Parameterise`.
3. **Helm Release Lifecycle (`P5.3`, 4 commands)**: `Get` (exact release revision manifest/notes/values on demand; values masked by default, never leaked into tree rows or logs), `Install` (chart/version + values editor), `Rollback` (specific revision), `Uninstall` (exact release name confirmation; no separate Upgrade command). Server-side writes pass credentials strictly via restricted child process environment (`HELM_KUBEAPISERVER`, `HELM_KUBETOKEN`, plus ephemeral `0o600` public-CA-only `HELM_KUBECAFILE` if needed)—never writing credential-bearing kubeconfigs to regular files.
4. **Minikube Context Controls (`P5.4`, 3 commands)**: `Minikube Start`, `Minikube Stop`, `Minikube Status` shown ONLY on applicable Minikube context nodes via fixed-argument `minikube` CLI adapter (reports missing `minikube` cleanly without auto-installing; no cluster creation wizard).

---

## 2. Exact Modules & Files to Create / Edit

### Shared Contracts & i18n (`src/shared/`)
- `src/shared/helm-types.ts` — Portable DTOs for `Helm Repos` tree nodes (`HelmRepoSummary`, `HelmChartSummary`, `HelmChartVersionSummary`), Helm CLI results (`HelmVersionDto`, `HelmInspectChartDto`, `HelmDependenciesDto`, `HelmTemplatePreviewDto`, `HelmLintDto`, `HelmReleaseDetailDto`, `HelmMutationResult`, `HelmConvertResult`, `HelmParameteriseResult`), and Minikube DTOs (`MinikubeStatusDto`, `MinikubeActionResult`).
- `src/shared/tree-types.ts`, `src/protocol.ts` — Add Phase 5 `ExplorerActionId` values (`helmGet`, `helmRollback`, `helmUninstall`, `helmInstall`, `helmInspectChart`, `helmFetchValues`, `helmFetch`, `helmTemplate`, `helmTemplatePreview`, `helmDryRun`, `helmInsertReq`, `minikubeStart`, `minikubeStop`, `minikubeStatus`) and `PHASE5_OPS`.
- `src/shared/locales/en.ts`, `src/shared/locales/zh-cn.ts` — Complete Phase 5 UI catalogs (preserving English `Helm Repos` / `Helm Releases` headings).

### Worker Helm & Minikube Services (`src/worker/helm/`)
- `src/worker/helm/cli-adapter.ts` — Fixed-argument `execFile` wrapper (`shell: false`) for `helm` (`settings.helmPath` / `helm`) and `minikube` (`minikube`), strict leading-`-` option-injection validation, bounded timeout & output byte cap (`MAX_CLI_OUTPUT_BYTES`), three-layer output redaction, restricted server-side Helm credential env builder (`HELM_KUBEAPISERVER`, `HELM_KUBETOKEN`, `HELM_KUBEINSECURE_SKIP_TLS_VERIFY`, optional ephemeral `0o600` public-CA-only `HELM_KUBECAFILE` cleaned up in `finally`, or existing read-only `KUBECONFIG` for file-backed mTLS without ever writing credential-bearing temp files), stdin streaming for `-f -` values YAML, clean `UNAVAILABLE` on missing binary.
- `src/worker/helm/repo-service.ts` — `HelmRepoService`: reads local `repositories.yaml` and cached `<repo>-index.yaml` read-only with bounded byte caps, strips `<repo>/` prefix from chart labels, includes `description` and `appVersion` in version tooltips, explicitly reports missing index files without network downloads, and refreshes strictly into an isolated plugin cache directory (`Refresh Helm Repos`).
- `src/worker/helm/chart-service.ts` — `HelmChartService`: implements all 15 chart inspection & authoring commands (`version`, `inspectChart`, `fetchValues`, `dependencies`, `template`, `templatePreview`, `lint`, `dryRun`, `fetch`, `depUp`, `create`, `package`, `insertDependency`, `convertToTemplate`, `parameterise`) with path/symlink/byte-budget validation and `readOnlyMode` gating on local/cluster write operations.
- `src/worker/helm/release-service.ts` — `HelmReleaseService`: `getRelease` (decodes exact Helm v3 Secret revision via `K8sTransport` with bounded gunzip cap; returns manifest/notes/values with values never logged or placed in tree DTOs), `installRelease`, `rollbackRelease`, `uninstallRelease` (write-gated via `readOnlyMode`, `identityEpoch`, confirmation/exact-name checks, immediate `QueryCoordinator` invalidation on success).
- `src/worker/helm/minikube-service.ts` — `MinikubeService`: conservative Minikube context detection (`isMinikubeContext`), `status`, `start`, `stop` (`start`/`stop` write-gated via `readOnlyMode`, `identityEpoch`, `confirmed: true`).
- `src/worker/helm/handlers.ts` & `src/worker/main.ts` — Wire all Phase 5 `k8s:op` handlers; attach `minikubeStart`/`minikubeStop`/`minikubeStatus` actions ONLY to applicable Minikube context nodes in `tree-projection.ts` / `tree-service.ts` and `helmGet`/`helmRollback`/`helmUninstall` to Helm Release & Revision nodes.

### Panel Views & Styles (`src/panel/`)
- `src/panel/views/helm-repos-explorer.ts` — `Helm Repos` collapsible tree view directly under `Helm Repos` heading (`Repository → Chart → Version`, missing-index state, `Refresh Helm Repos`, `Collapse All`, `Copy Name`, applicable chart/version actions: `Inspect Chart`, `Fetch Values`, `Template`, `Template Preview`, `Dry Run`, `Install`, `Fetch`, `Insert Dependency`, plus Helm Chart Tools toolbar button for `Version`, `Create`, `Lint`, `Dependencies`, `Dep Up`, `Package`, `Convert to Template`, `Parameterise`).
- `src/panel/views/helm-dialogs.ts` — Accessible custom dialogs & Helm inspector renderers (`Helm Get` manifest/notes/masked-values viewer + `orca.files.saveAs`, `Template Preview` multi-doc highlighted viewer, `Install`, `Rollback`, `Uninstall` exact-name confirmation, `Fetch`/`Create`/`Package`/`Lint`/`Dependencies`/`Insert Dependency`/`Convert to Template`/`Parameterise`, and `Minikube Status` / `Start` / `Stop` confirmation).
- `src/panel/styles/helm.css` — 100% `--orca-*` + `oklch()`/`color-mix()` (zero hardcoded hex colors), imported by `src/panel/style.css`.
- `src/panel/views/clusters-explorer.ts`, `src/panel/views/inspector-pane.ts`, `src/panel/main.ts` — Stack `Clusters` and `Helm Repos` cleanly in the left explorer pane of `SplitView`, wire all 23 Phase 5 actions end-to-end.

### Tests (`tests/`)
- `tests/helm.test.ts` — Consolidated domain test suite using synthetic `repositories.yaml`, synthetic `<repo>-index.yaml` (valid + missing), synthetic Helm v3 release Secrets on the Mock Kubernetes API Server, and synthetic `helm` & `minikube` CLI shims inside Docker — verifying all 23 commands, isolated refresh cache, credential env isolation (zero credential temp files), `readOnlyMode`/`identityEpoch`/exact-name gates, leading-`-` option injection rejection, missing binary `UNAVAILABLE`, and Minikube context applicability.
- `tests/panel-ui.test.ts` — Add Phase 5 UI tests (`Helm Repos` tree hierarchy & prefix stripping & tooltip `appVersion`, missing index display, `Helm Get` masked values toggle, `Helm Uninstall` exact-name confirmation, Minikube actions shown ONLY on Minikube context nodes).

---

## 3. API & DTO Contracts (`k8s:op`)

| Operation (`op`) | Gate | Input `params` | Output `data` |
| --- | :---: | --- | --- |
| `helm.repos.list` | Read | `{ forceRefresh?: boolean }` | `{ repos: HelmRepoSummary[]; cacheDir: string; warnings: string[] }` |
| `helm.repos.getChildren` | Read | `{ nodeId, nodeKind, repoName?, chartName? }` | `{ nodes: ExplorerNodeDto[]; warning?: string }` |
| `helm.repos.refresh` | Read (isolated cache) | `{}` | `{ refreshed: boolean; cacheDir: string; repos: HelmRepoSummary[]; output?: string }` |
| `helm.version` | Read | `{}` | `HelmVersionDto` |
| `helm.inspectChart` | Read | `{ chartRef, version? }` | `HelmInspectChartDto` |
| `helm.fetchValues` | Read | `{ chartRef, version? }` | `{ chartRef, version?, valuesYaml: string }` |
| `helm.dependencies` | Read | `{ chartDir }` | `HelmDependenciesDto` |
| `helm.template` | Read | `{ releaseName, chartRef, version?, namespace?, valuesYaml? }` | `{ yaml: string; truncated: boolean }` |
| `helm.templatePreview` | Read | `{ releaseName, chartRef, version?, namespace?, valuesYaml? }` | `HelmTemplatePreviewDto` |
| `helm.lint` | Read | `{ chartDir, valuesYaml? }` | `HelmLintDto` |
| `helm.dryRun` | Read + `identityEpoch` | `{ context, namespace, releaseName, chartRef, version?, valuesYaml? }` | `{ output: string; truncated: boolean }` |
| `helm.fetch` | Write (`readOnlyMode`) | `{ chartRef, version?, destinationDir, untar?, confirmed: true }` | `HelmMutationResult` |
| `helm.depUp` | Write (`readOnlyMode`) | `{ chartDir, confirmed: true }` | `HelmMutationResult` |
| `helm.create` | Write (`readOnlyMode`) | `{ parentDir, chartName, confirmed: true }` | `HelmMutationResult` |
| `helm.package` | Write (`readOnlyMode`) | `{ chartDir, destinationDir?, confirmed: true }` | `HelmMutationResult` |
| `helm.insertDependency` | Write (`readOnlyMode`) | `{ chartDir, name, version, repository, confirmed: true }` | `HelmMutationResult` |
| `helm.convertToTemplate` | Read/Write (`readOnlyMode` if writing file) | `{ yaml, filePath?, chartDir?, templateName?, writeFile? }` | `HelmConvertResult` |
| `helm.parameterise` | Read/Write (`readOnlyMode` if writing file) | `{ templateYaml, valuesYaml?, chartDir?, templateRelPath?, propertyPath, parameterName, writeFile? }` | `HelmParameteriseResult` |
| `helm.release.get` | Read | `{ context, namespace, releaseName, revision }` | `HelmReleaseDetailDto` |
| `helm.release.install` | Write (`readOnlyMode` + `identityEpoch`) | `{ context, namespace, releaseName, chartRef, version?, valuesYaml?, createNamespace?, confirmed: true }` | `HelmMutationResult` |
| `helm.release.rollback` | Write (`readOnlyMode` + `identityEpoch`) | `{ context, namespace, releaseName, revision, confirmed: true }` | `HelmMutationResult` |
| `helm.release.uninstall` | Write (`readOnlyMode` + `identityEpoch` + exact name) | `{ context, namespace, releaseName, confirmName }` | `HelmMutationResult` |
| `minikube.status` | Read | `{ context, profile? }` | `MinikubeStatusDto` |
| `minikube.start` | Write (`readOnlyMode` + `identityEpoch`) | `{ context, profile?, confirmed: true }` | `MinikubeActionResult` |
| `minikube.stop` | Write (`readOnlyMode` + `identityEpoch`) | `{ context, profile?, confirmed: true }` | `MinikubeActionResult` |

---

## 4. Risk Notes & Guardrails

- **Zero Host Helm Config Reads in Tests**: `HelmRepoService` accepts injectable config/cache path options (or `HELM_REPOSITORY_CONFIG` / `HELM_REPOSITORY_CACHE` env vars inside Docker pointing exclusively to ephemeral temp directories). Tests NEVER read `~/.config/helm` or `~/.cache/helm`.
- **Zero Credential Temp Files**: Server-side Helm commands pass bearer tokens and endpoints via environment variables (`HELM_KUBEAPISERVER`, `HELM_KUBETOKEN`) and only create an ephemeral `0o600` temp file for **public** CA PEM if needed (deleted in `finally`). Inline client private keys are never written to regular files.
- **No Option Injection**: Every Helm/Minikube CLI argument derived from user input (release name, chart ref, version, namespace, profile, directory path) is validated against leading `-` flags and null bytes, passed via `execFile` argument arrays (`shell: false`).
- **File Size Limit**: Keep every authored `.ts`/`.css` file strictly ≤ 2,000 lines; put Phase 5 CSS into `src/panel/styles/helm.css` (imported by `src/panel/style.css`).

---

## 5. Task Checklist

- [x] **P5.1** Implement `src/shared/helm-types.ts`, `src/worker/helm/cli-adapter.ts`, and `src/worker/helm/repo-service.ts` (`Helm Repos` tree + isolated refresh cache)
- [x] **P5.2** Implement `src/worker/helm/chart-service.ts` (all 15 chart inspection & authoring commands)
- [x] **P5.3** Implement `src/worker/helm/release-service.ts` (`Get`, `Install`, `Rollback`, `Uninstall` with credential env isolation & write gates)
- [x] **P5.4** Implement `src/worker/helm/minikube-service.ts` (`Start`, `Stop`, `Status` on applicable Minikube context nodes) and wire all Phase 5 worker handlers + tree actions
- [x] **P5.5** Implement `src/panel/views/helm-repos-explorer.ts`, `src/panel/views/helm-dialogs.ts`, `src/panel/styles/helm.css`, wire `en`/`zh-cn` locales & panel integration, author `tests/helm.test.ts` + extend `tests/panel-ui.test.ts`, and pass `docker compose run --rm dev pnpm check`

---

## 6. Container Verification Log

- **Command**: `docker compose run --rm dev pnpm check` (Node 22 inside Docker, zero host toolchain execution, zero host Kubernetes/Helm secret reads)
- **Typecheck (`tsgo --noEmit`)**: PASS (0 errors)
- **Bundle (`esbuild` via `tsx scripts/build.ts`)**: PASS (`dist/worker.js` ~840.2 KiB, `dist/panel.js` ~900.7 KiB, `dist/panel.css` ~46.2 KiB, `dist/panel.html` 0.4 KiB, `THIRD_PARTY_NOTICES.txt` generated)
- **Offline Manifest & Rules Validation (`tsx scripts/validate-manifest.ts`)**: PASS (108 files, ~3,672 KiB total, 82 source files checked; TS-only, zero hardcoded hex colors in `style.css`/`sessions.css`/`helm.css`, every authored file strictly `<= 2,000` lines)
- **Automated Tests (`node --import tsx --test tests/*.test.ts`)**: PASS — **49 / 49 tests** across **8 domain suites** (0 failures):
  - `tests/helm.test.ts` (5 tests): verified read-only `Helm Repos` tree (`Repository → Chart` with `<repo>/` prefix omitted → `Version` with `appVersion`/`description` tooltips, explicit missing-index reporting without download, isolated refresh cache leaving user `repositories.yaml`/`~/.cache/helm` untouched, URL credential redaction & traversal repo-name rejection), all 15 chart inspection & authoring commands (`version`, `inspectChart`, `fetchValues`, `dependencies`, `template`, `templatePreview`, `lint`, `dryRun`, `fetch`, `depUp`, `create`, `package`, `insertDependency` atomic `Chart.yaml` + duplicate `409`, `convertToTemplate`, `parameterise` with symlink/traversal/directory-target refusal), Helm Release lifecycle (`Get` exact Secret revision decode + shrinking-loop `<= 820 KiB` IPC budget + zero value logging, `Install`/`Rollback`/`Uninstall` with `WriteGate` `readOnlyMode`/`identityEpoch`/exact-name confirmation, neutralized `KUBECONFIG` + `HELM_KUBEAPISERVER`/`HELM_KUBETOKEN`/exclusive `0o600` (`wx`) public-CA-only `HELM_KUBECAFILE` cleanup, read-only `KUBECONFIG` for file-backed mTLS & Basic auth + fail-closed `503` without sources, stdin `-f -` values, immediate `QueryCoordinator` invalidation), leading-`-` option-injection refusal, missing binary `UNAVAILABLE`, IPC `<= 820 KiB` enforcement across all Phase 5 responses, and Minikube controls (`status`/`start`/`stop`) restricted strictly to Minikube context nodes.
  - `tests/panel-ui.test.ts` (11 tests, including Phase 5 UI): verified stacked `Clusters` + `Helm Repos` collapsible sections, `Helm Repos` prefix stripping/tooltips/missing-index banner, `Helm Get` masked values by default + reveal toggle + `orca.files.saveAs` + `onEpochChange` value/payload reset, `Helm Chart Tools` local/OCI `Install` entry point, `Helm Uninstall` exact-name confirmation gate, and Minikube actions rendered ONLY on Minikube context nodes.
  - All Phase 0–4 suites (`packaging.test.ts`, `kubeconfig-auth.test.ts`, `explorer-tree.test.ts`, `inspect-logs-watch.test.ts`, `mutations-kubeconfig.test.ts`, `terminal-portforward.test.ts`) remained 100% green.
