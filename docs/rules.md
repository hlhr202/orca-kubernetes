# Development Rules

These rules are **mandatory** throughout development of `orca-kubernetes`. Any task, script, or agent workflow must strictly obey every constraint below.

---

## 1. Container-Only Development (`docker`)

- **All development, dependency installation, typechecking, building, linting, and testing MUST run inside Docker containers** (e.g., `docker compose` / `docker run` using a reproducible Node.js image with only the repository directory mounted).
- **Do NOT execute extra commands on the host machine.** Only minimal `docker` / `docker compose` invocations required to start, build, or run commands inside the development container are permitted on the host.
- Do **not** run `node`, `pnpm`, `npm`, `tsx`, `tsgo`, `esbuild`, `kubectl`, `helm`, `minikube`, `telepresence`, or other toolchain/CLI commands directly on the host during development.
- Automated tests must run exclusively against in-container synthetic fixtures, synthetic CLI shims, and the in-repo Mock Kubernetes API Server (`127.0.0.1:0` inside the container).

---

## 2. Host Configuration Isolation

- **Do NOT modify any configuration or files outside this repository on the host machine** (including shell profiles, global git/npm/pnpm configs, OS settings, Orca host configuration/plugins directory, Docker daemon/context settings, `~/.config/*`, `~/.kube/*`, `~/.helm/*`, etc.).
- Modifying files **inside this repository** as required for development is permitted.
- Mount **only** this repository directory into the Docker container (never mount `$HOME`, `~/.kube`, `~/.config`, `~/.helm`, `~/.docker`, `/var/run/docker.sock`, or `/Applications` into the container).
- Do **not** use privileged containers (`--privileged`) or host networking (`--network host`).

---

## 3. Strict Prohibition on Reading Host Kubernetes, Helm & Cloud Secrets

- **Never read, inspect, mount, copy, log, or reference any Kubernetes, Helm, cloud, or registry credentials, configs, or secrets on the host**, including but not limited to:
  - `~/.kube/config`, `$KUBECONFIG`, `~/.kube/cache`, or any cluster certificates, private keys, or bearer tokens
  - `~/.config/helm/*`, `~/.cache/helm/*`, `~/.helm/*`, or Helm repository credentials
  - Cloud provider CLI credentials and caches (`~/.aws/*`, `~/.azure/*`, `~/.config/gcloud/*`, OIDC token caches, `ExecCredential` caches)
  - `~/.docker/config.json` or any container registry credentials
  - Any host environment variables containing cluster endpoints, tokens, or secrets (`KUBECONFIG`, `KUBERNETES_*`, `HELM_*`, `AWS_*`, `AZURE_*`, `GOOGLE_*`, etc.)
  - Any host TLS CA files, mTLS client certificates, private keys, SSH keys, or OS keyring entries
- All authentication, kubeconfig merging, `ExecCredential`, TLS/mTLS, RBAC, and Helm tests must use **freshly generated synthetic temporary fixtures created inside the container** and discarded after each test run.
- Never contact real clusters or run real cloud/provider/cluster-lifecycle operations during automated development or testing.
- Host-side real-cluster or desktop Orca acceptance (if ever desired) is strictly a manual, user-executed step and is never performed by development scripts or agents.

---

## 4. TypeScript-Only Source Code

- **All authored code MUST be written in TypeScript (`.ts`) rather than JavaScript (`.js` / `.mjs` / `.cjs`)**—including worker code (`src/worker/`), panel code (`src/panel/`), shared contracts (`src/shared/`), build/validation scripts (`scripts/`), and tests (`tests/`).
- JavaScript files are permitted **only** as generated prebuilt bundle artifacts under `dist/` (`dist/worker.js`, `dist/panel.js`).

---

## 5. Fast TypeScript Toolchain (No Official `tsc`)

- **Use a faster native TypeScript compiler/typechecker instead of the official JS `tsc`**:
  - Use **`tsgo`** (`@typescript/native-preview`, TypeScript native compiler) for typechecking (`tsgo --noEmit`).
  - Use **`esbuild`** (or equivalent native bundler) for bundling and transpilation.
- Do **not** depend on or invoke the legacy JS `tsc` compiler in build, typecheck, or CI scripts.

---

## 6. Domain-Consolidated Test Suites

- **Organize and merge tests by domain** (e.g., `tests/kubeconfig-auth.test.ts`, `tests/explorer-tree.test.ts`, `tests/inspect-logs-watch.test.ts`, `tests/mutations-kubeconfig.test.ts`, `tests/terminal-portforward.test.ts`, `tests/helm.test.ts`, `tests/panel-ui.test.ts`, `tests/packaging.test.ts`) rather than creating a separate test file for every small feature.
- Consolidating related suites minimizes per-file startup/fixture overhead, shares Mock Kubernetes API Server setup cleanly per domain, and keeps test verification fast.

---

## 7. Domain-Split Architecture & 2,000-Line File Limit

- **Split authored source code cleanly by domain and responsibility** (e.g., separate modules per Kubernetes resource domain, tree projection, kubeconfig/auth, write gate, streaming/terminal/port-forward session, Helm domain, UI primitive, dialog family, and locale group).
- **No authored source file may exceed 2,000 lines** (hard ceiling; generated bundled outputs under `dist/` excluded). If any source file approaches the limit, refactor and split it along domain boundaries before adding new functionality.

---

## 8. Agent Autonomy in Container (Human Assistance Only for Final Acceptance)

- **All implementation, building, verification, testing, and debugging MUST be completed autonomously by the agent inside the Docker container environment.**
- Do **not** interrupt or ask the human to run intermediate builds, unit/integration tests, debug steps, or container setup checks.
- **Request human assistance ONLY when human-side acceptance / backtesting (回测) is required**—such as loading a completed, container-verified build into the host Orca desktop app or testing against real non-production Kubernetes clusters.

---

## 9. Subagent Phase Execution, Commit & Independent Subagent Review

- **Delegate Phase Implementation to a Subagent**: After the main orchestrating agent drafts the phase's feature tracking document (`docs/feat_<slug>.md`), it MUST invoke a dedicated **development subagent** to implement, build, and container-verify the current phase, preserving the main agent's context window.
- **Commit Before Review**: Once the development subagent completes the phase and all in-container checks (`tsgo`, `esbuild`, manifest/rules validation, and domain tests) pass, **create a git commit** capturing the phase's work and updated feature tracker.
- **Independent Review Subagent**: Immediately after committing, invoke a **fresh/new review subagent** (never reusing the implementation subagent) to inspect that commit (`git show` / diff) and verify full compliance with the phase's requirements (`docs/feat_<slug>.md`, `docs/roadmap.md`, `docs/rules.md`, and platform specs). Any blocking findings must be fixed, re-verified in Docker, and committed before advancing to the next phase.

---

## 10. Quick Compliance Checklist

| Area | Allowed | Forbidden |
| --- | --- | --- |
| **Execution** | Running `pnpm` / `tsgo` / `esbuild` / `node:test` inside Docker containers | Running dev/build/test/CLI tools (`node`, `pnpm`, `kubectl`, `helm`, etc.) directly on the host |
| **Filesystem Writes** | Creating/editing files inside this repository | Modifying any host config, `$HOME` dotfiles, `~/.kube`, `~/.helm`, or Orca host data |
| **Container Mounts** | Mounting only this repository workspace (and ephemeral container tmp/volumes) | Mounting `$HOME`, `~/.kube`, `~/.config`, `~/.helm`, `/Applications`, Docker socket, or `--privileged` / `--network host` |
| **Credentials / Tests** | Ephemeral synthetic kubeconfigs/tokens/certs/CLI shims inside the container + Mock Kubernetes API Server | Reading host kubeconfig, Helm configs, cloud credentials, tokens, certs, keys, or contacting real clusters |
| **Language & Toolchain** | Strict `.ts` source/scripts/tests + `tsgo --noEmit` + `esbuild` | Hand-written `.js`/`.mjs` source files or invoking legacy `tsc` |
| **Test Layout** | Consolidated domain-level test files (`tests/<domain>.test.ts`) | One tiny test file per minor feature |
| **File Size & Structure** | Domain-split modules, every authored file ≤ 2,000 lines | Monolithic source files exceeding 2,000 lines |
| **Phase Workflow** | Write `docs/feat_*.md` → invoke dev subagent → git commit → invoke fresh review subagent | Implementing an entire phase directly in main-agent context or skipping post-commit independent review |
| **Human Involvement** | Asking the human only for final host/real-environment acceptance (回测) after container verification passes | Asking the human to perform routine implementation, verification, or debugging steps |
