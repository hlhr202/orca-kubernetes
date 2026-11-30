# Phase 6 — VS Code `1.4.1` Visual Matrix (`V01`–`V14`), 15-Locale i18n/RTL, Accessibility & Release Gates

> **Status**: Completed  
> **Milestone**: **M6** — Release-ready Orca extension (`63 / 63` in-scope commands, v1.0.0)  
> **Roadmap Ref**: [docs/roadmap.md](./roadmap.md) (Phase 6, `P6.1`–`P6.4`)  
> **Rules Ref**: [docs/rules.md](./rules.md)

---

## 1. Phase Goal

Complete final release hardening, visual/structural parity verification, full 15-locale localization with RTL support, accessibility auditing, and zero-dependency packaging gates:
1. **VS Code Kubernetes `1.4.1` Visual & Geometry Verification (`P6.1`, `V01`–`V14`)**: Automated in-container DOM/layout verification across synthetic presentation-only fixtures (zero real executors, zero auth/config/cache mutations) asserting all 14 scenarios (`V01`–`V14`).
2. **Full 15-Locale Localization & RTL (`P6.2`)**: Ship complete modular locale catalogs for all 15 supported languages (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `de`, `es`, `fr`, `pt-BR`, `nl`, `pl`, `tr`, `uk`, `ar`, `he`), single-pass `{0}` opaque interpolation, live locale switching with zero redundant cluster queries, preserved English tree group names (`Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases`), and full RTL mirroring (`dir="rtl"` for `ar`/`he`) with LTR code/YAML/diff/logs/terminal panes.
3. **Accessibility & Keyboard UX (`P6.3`)**: Verify `role="tree"` / `role="treeitem"`, roving tabindex, arrow/Home/End/Enter/Space keyboard navigation, `Collapse All`, keyboard splitter resize, modal focus trap + Escape, context menu keyboard nav, `:focus-visible` contrast rings, and zero runtime errors.
4. **Packaging & Release Gate (`P6.4`)**: Finalize `orca-plugin.json` & `package.json` at `1.0.0`, update `README.md` (status, complete command coverage, installation, Docker dev workflow, and manual Orca Desktop acceptance checklist `orca plugin validate .`, `orca plugin dev load .`, `orca plugin shot .`), verify `THIRD_PARTY_NOTICES.txt`, add an isolated zero-`node_modules` `dist/worker.js` execution smoke test in `tests/packaging.test.ts`, and pass full `docker compose run --rm dev pnpm check`.

---

## 2. Exact Modules & Files to Create / Edit

### 15-Locale Modular Catalogs (`src/shared/`)
- `src/shared/locales/en.ts` (canonical key source of truth)
- `src/shared/locales/zh-cn.ts` (Simplified Chinese)
- `src/shared/locales/zh-tw.ts` (Traditional Chinese)
- `src/shared/locales/ja.ts` (Japanese)
- `src/shared/locales/ko.ts` (Korean)
- `src/shared/locales/de.ts` (German)
- `src/shared/locales/es.ts` (Spanish)
- `src/shared/locales/fr.ts` (French)
- `src/shared/locales/pt-br.ts` (Brazilian Portuguese)
- `src/shared/locales/nl.ts` (Dutch)
- `src/shared/locales/pl.ts` (Polish)
- `src/shared/locales/tr.ts` (Turkish)
- `src/shared/locales/uk.ts` (Ukrainian)
- `src/shared/locales/ar.ts` (Arabic — RTL)
- `src/shared/locales/he.ts` (Hebrew — RTL)
- `src/shared/i18n.ts` — Register all 15 locales (`SUPPORTED_LOCALES`), tag normalization (`zh-Hant` → `zh-TW`, `pt` → `pt-BR`, `ar-SA` → `ar`, `he-IL`/`iw` → `he`, unknown → `en`), single-pass `{0}` opaque interpolation, `isRtlLocale`, and live-switch support without triggering cluster queries.

### Panel Polish, Live Locale Switching & Accessibility (`src/panel/`)
- `src/panel/main.ts` — Add live locale-switch repaint path (`applyLocale(nextLocale)` updating `document.documentElement.lang` & `dir` and re-rendering `ClustersExplorer`, `HelmReposExplorer`, and `InspectorPane` cleanly WITHOUT invoking `bootstrap` or re-querying Kubernetes!).
- `src/panel/style.css`, `src/panel/styles/sessions.css`, `src/panel/styles/helm.css` — Audit & polish Light/Dark theme contrast, `:focus-visible` high-contrast focus outlines, RTL logical properties (`inset-inline`, `padding-inline`, `margin-inline`, icon flips), and LTR isolation (`direction: ltr; unicode-bidi: plaintext`) on all code/YAML/diff/logs/terminal panes; strictly ZERO hardcoded hex colors across every authored `.css` file.

### Consolidated Visual Matrix, i18n/RTL & Release Gate Tests (`tests/`)
- `tests/visual-i18n.test.ts` — Consolidated domain test suite covering:
  - **V01–V14 Presentation Matrix** (all 14 VS Code Kubernetes `1.4.1` scenarios asserted programmatically against synthetic presentation-only fixtures in `happy-dom`, verifying zero extra cluster requests, exact group ordering, `* ` active namespace, deep Node/Controller/Service→Pod alignment, Pod Status/IP leaves, ConfigMap/Secret keys-only zero-value invariant, CRD tooltip disambiguation, Helm Releases/Revisions & Helm Repos prefix stripping/tooltips, hover/focus/selection/inline/context menu applicability & edge-flip, narrow/split/wide responsive classes & splitter, `loading`/`empty`/`failed`/`stale` states, Light/Dark & ARIA).
  - **15-Locale Completeness & RTL Verification** (every `en` key present and non-empty across all 15 locales, `{0}` single-pass opaque interpolation preventing injection, live locale switching to `zh-CN`/`ja`/`ar`/`he` emitting ZERO worker cluster requests, `dir="rtl"` for `ar`/`he` and `dir="ltr"` for LTR locales, preserved English tree group labels in every locale).
  - **Accessibility & Keyboard UX** (`role="tree"` / `role="treeitem"`, roving `tabindex`, Arrow/Home/End/Enter/Space nav, `Collapse All`, keyboard splitter resize, modal focus trap & Escape, context menu Escape/Tab/arrows).
- `tests/packaging.test.ts` — Add isolated clean-directory execution smoke test copying `dist/worker.js` to an ephemeral `os.tmpdir()` directory completely outside `/workspace/node_modules` and dynamically importing + activating + executing `k8s:diagnostics` + deactivating it in a fresh Node subprocess inside Docker (proving 100% zero runtime `node_modules` self-containment), plus scanning ALL `src/panel/**/*.css` files for zero hardcoded hex colors and asserting `version === "1.0.0"`.

### Release Metadata & Documentation
- `orca-plugin.json` & `package.json` — Bump version to `"1.0.0"`.
- `README.md` — Update project status to Release v1.0.0 (`63 / 63` in-scope commands), installation, Docker development workflow, and manual Orca Desktop acceptance steps (`orca plugin validate .`, `orca plugin dev load .`, `orca plugin shot .`).
- `docs/roadmap.md` — Check off `P6.1`–`P6.4`.

---

## 3. Risk Notes & Guardrails

- **Bundle Size Budget**: Adding 13 new locale catalogs to `dist/panel.js` will add ~150–250 KiB (~1.1 MiB total), staying well under Orca's 10 MiB entry / 16 MiB static asset / 50 MiB plugin caps. Verify exact bundle sizes in `pnpm build` & `pnpm validate`.
- **Single-Pass Interpolation Integrity**: Never run sequential `.replace('{0}', ...).replace('{1}', ...)` calls (which would let a substituted resource name containing `{1}` get replaced by arg 1!); keep single-pass regex `/\{(\d+)\}/g`.
- **English Tree Group Names Preserved Across All 15 Locales**: Per `docs/roadmap.md` Section 3, `Namespaces`, `Nodes`, `Workloads`, `Network`, `Storage`, `Configuration`, `Custom Resources`, `Helm Releases` remain exact English strings in every locale.
- **File Size Limit**: Every single authored `.ts`/`.css` file must remain strictly ≤ 2,000 lines.

---

## 4. Task Checklist

- [x] **P6.1** Author `tests/visual-i18n.test.ts` covering VS Code `1.4.1` visual/structural scenarios `V01`–`V14` across presentation-only fixtures
- [x] **P6.2** Implement all 15 modular locale catalogs (`en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `de`, `es`, `fr`, `pt-BR`, `nl`, `pl`, `tr`, `uk`, `ar`, `he`), live zero-query locale switching, and RTL/LTR layout verification
- [x] **P6.3** Audit and test full Accessibility & Keyboard UX (tree ARIA, roving tabindex, splitter keyboard resize, modal focus trap, high-contrast `:focus-visible`, zero runtime errors)
- [x] **P6.4** Bump to `1.0.0`, finalize `README.md` & `THIRD_PARTY_NOTICES.txt`, add isolated zero-`node_modules` `dist/worker.js` subprocess smoke test in `tests/packaging.test.ts`, and verify 100% pass with `docker compose run --rm dev pnpm check`

---

## 5. Container Verification Log

- **Command**: `docker compose run --rm dev pnpm check`
- **Typecheck (`tsgo --noEmit`)**: PASS (0 errors; compile-time `Record<MessageKey, string>` key coverage across all 15 locale catalogs)
- **Build (`tsx scripts/build.ts`)**: PASS
  - `dist/worker.js`: `847.6 KiB` (self-contained Node ESM, zero external package imports)
  - `dist/panel.js`: `1332.1 KiB` (self-contained browser IIFE including all 15 locales + `@xterm/xterm`)
  - `dist/panel.css`: `47.1 KiB` (all 22 `--orca-*` tokens, zero hardcoded hex colors)
  - `dist/panel.html`: `0.4 KiB`
  - `THIRD_PARTY_NOTICES.txt`: 3 bundled packages (`@xterm/addon-serialize`, `@xterm/xterm`, `yaml`)
- **Offline Manifest & Rules Validation (`tsx scripts/validate-manifest.ts`)**: PASS (`123 files, 4529.5 KiB total, 96 source files checked`, all ≤ 2,000 lines, `version: "1.0.0"`)
- **Automated Test Suites (`node --import tsx --test tests/*.test.ts`)**: **54 / 54 PASS** across 9 suites (`0` failures), including:
  - `tests/visual-i18n.test.ts`: All 14 VS Code Kubernetes `1.4.1` presentation scenarios (`V01`–`V14`), 15-locale catalog completeness & `{0}` placeholder parity, single-pass opaque interpolation, live zero-query locale switching across all 15 locales + RTL (`ar`/`he`) & LTR code pane isolation, and full ARIA/keyboard UX (roving tabindex, arrow/Home/End/Enter/Space nav, `Collapse All`, keyboard splitter resize, modal focus trap/Escape, context menu keyboard nav).
  - `tests/packaging.test.ts`: Recursive zero-hex CSS scan across all authored `src/panel/**/*.css` files, `version === "1.0.0"`, `THIRD_PARTY_NOTICES.txt`, and isolated zero-`node_modules` `dist/worker.js` subprocess smoke test in a clean `os.tmpdir()` directory.
