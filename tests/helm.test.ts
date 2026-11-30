import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parse as parseYaml } from 'yaml';
import { MAX_RESPONSE_BYTES, PHASE5_OPS } from '../src/protocol.ts';
import { HelmChartService } from '../src/worker/helm/chart-service.ts';
import { HelmCliAdapter } from '../src/worker/helm/cli-adapter.ts';
import { handlePhase5Operation } from '../src/worker/helm/handlers.ts';
import { MinikubeService, isMinikubeContext } from '../src/worker/helm/minikube-service.ts';
import { HelmReleaseService } from '../src/worker/helm/release-service.ts';
import { HelmRepoService } from '../src/worker/helm/repo-service.ts';
import { QueryCoordinator } from '../src/worker/k8s/coordinator.ts';
import { K8sTransport } from '../src/worker/k8s/transport.ts';
import { ClustersTreeService } from '../src/worker/k8s/tree-service.ts';
import { AuthResolver } from '../src/worker/kubeconfig/auth.ts';
import { KubeconfigLoader } from '../src/worker/kubeconfig/loader.ts';
import { WriteGate } from '../src/worker/mutations/write-gate.ts';
import { createWorkerLogger } from '../src/worker/security/logs.ts';
import { MockK8sServer, encodeHelmReleaseSecret } from './k8s-server-fixture.ts';

async function writeSyntheticTestKubeconfig(
  dir: string,
  server: MockK8sServer,
  opts: { mode: 'bearer' | 'mtls'; contextName: string; fileName?: string }
): Promise<string> {
  const filePath = path.join(dir, opts.fileName ?? `${opts.contextName}.kubeconfig.yaml`);
  const caB64 = Buffer.from(server.pki.caCertPem, 'utf8').toString('base64');
  let userYaml: string;
  if (opts.mode === 'mtls') {
    const certPath = path.join(dir, `${opts.contextName}-client.crt`);
    const keyPath = path.join(dir, `${opts.contextName}-client.key`);
    await writeFile(certPath, server.pki.clientCertPem, 'utf8');
    await writeFile(keyPath, server.pki.clientKeyPem, { encoding: 'utf8', mode: 0o600 });
    userYaml = [
      `  - name: ${opts.contextName}-user`,
      `    user:`,
      `      client-certificate: ${certPath}`,
      `      client-key: ${keyPath}`,
    ].join('\n');
  } else {
    userYaml = [
      `  - name: ${opts.contextName}-user`,
      `    user:`,
      `      token: ${server.faults.expectedBearerToken ?? 'synthetic-token'}`,
    ].join('\n');
  }

  const content = [
    'apiVersion: v1',
    'kind: Config',
    `current-context: ${opts.contextName}`,
    'clusters:',
    `  - name: ${opts.contextName}-cluster`,
    '    cluster:',
    `      server: ${server.url}`,
    `      certificate-authority-data: ${caB64}`,
    'contexts:',
    `  - name: ${opts.contextName}`,
    '    context:',
    `      cluster: ${opts.contextName}-cluster`,
    `      user: ${opts.contextName}-user`,
    '      namespace: default',
    'users:',
    userYaml,
    '',
  ].join('\n');
  await writeFile(filePath, content, 'utf8');
  return filePath;
}

interface ShimInvocation {
  tool: string;
  argv: string[];
  stdin: string;
  env: Record<string, string | undefined>;
  caFileExistsDuringRun?: boolean;
  caFileMode?: number;
  caFileContainsPrivateKey?: boolean;
}

async function createHelmShim(dir: string, logPath: string): Promise<string> {
  const shimPath = path.join(dir, 'helm-shim');
  const script = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
let stdin = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { stdin += chunk; });
process.stdin.on('end', () => {
  const caPath = process.env.HELM_KUBECAFILE;
  let caFileExistsDuringRun = false;
  let caFileMode;
  let caFileContainsPrivateKey = false;
  if (caPath && fs.existsSync(caPath)) {
    caFileExistsDuringRun = true;
    const st = fs.statSync(caPath);
    caFileMode = st.mode & 0o777;
    const content = fs.readFileSync(caPath, 'utf8');
    caFileContainsPrivateKey = content.includes('PRIVATE KEY');
  }
  const entry = {
    tool: 'helm',
    argv: args,
    stdin,
    env: {
      HELM_KUBEAPISERVER: process.env.HELM_KUBEAPISERVER,
      HELM_KUBETOKEN: process.env.HELM_KUBETOKEN,
      HELM_KUBECAFILE: process.env.HELM_KUBECAFILE,
      HELM_KUBEINSECURE_SKIP_TLS_VERIFY: process.env.HELM_KUBEINSECURE_SKIP_TLS_VERIFY,
      KUBECONFIG: process.env.KUBECONFIG,
    },
    caFileExistsDuringRun,
    caFileMode,
    caFileContainsPrivateKey,
  };
  fs.appendFileSync(${JSON.stringify(logPath)}, JSON.stringify(entry) + '\\n');

  if (args[0] === 'version') {
    process.stdout.write('v3.16.2+g1234567\\n');
    return;
  }
  if (args[0] === 'repo' && args[1] === 'update') {
    const cacheIdx = args.indexOf('--repository-cache');
    const cacheDir = cacheIdx >= 0 ? args[cacheIdx + 1] : '';
    if (cacheDir) {
      fs.mkdirSync(cacheDir, { recursive: true });
      fs.writeFileSync(
        path.join(cacheDir, 'missing-repo-index.yaml'),
        'apiVersion: v1\\nentries:\\n  redis:\\n    - name: redis\\n      version: 2.1.0\\n      appVersion: 7.2.4\\n      description: Synthetic Redis chart\\n'
      );
      fs.writeFileSync(
        path.join(cacheDir, 'bitnami-index.yaml'),
        'apiVersion: v1\\nentries:\\n  bitnami/nginx:\\n    - name: bitnami/nginx\\n      version: 18.1.0\\n      appVersion: 1.27.0\\n      description: NGINX web server\\n'
      );
    }
    process.stdout.write('Hang tight while we grab the latest from your chart repositories...\\nUpdate Complete.\\n');
    return;
  }
  if (args[0] === 'show' && args[1] === 'chart') {
    process.stdout.write('apiVersion: v2\\nname: nginx\\nversion: 18.1.0\\nappVersion: 1.27.0\\n');
    return;
  }
  if (args[0] === 'show' && args[1] === 'values') {
    process.stdout.write('replicaCount: 2\\nimage:\\n  tag: "1.27.0"\\n');
    return;
  }
  if (args[0] === 'dependency' && args[1] === 'list') {
    process.stdout.write('NAME\\tVERSION\\tREPOSITORY\\tSTATUS\\nredis\\t2.1.0\\thttps://charts.example.local/redis\\tok\\n');
    return;
  }
  if (args[0] === 'dependency' && args[1] === 'update') {
    process.stdout.write('Saving 1 charts\\nDeleting outdated charts\\n');
    return;
  }
  if (args[0] === 'template') {
    const rel = args[1];
    process.stdout.write(
      '---\\n# Source: nginx/templates/service.yaml\\napiVersion: v1\\nkind: Service\\nmetadata:\\n  name: ' + rel + '-svc\\n  namespace: default\\nspec:\\n  type: ClusterIP\\n' +
      '---\\n# Source: nginx/templates/deployment.yaml\\napiVersion: apps/v1\\nkind: Deployment\\nmetadata:\\n  name: ' + rel + '-deploy\\n  namespace: default\\nspec:\\n  replicas: 2\\n'
    );
    return;
  }
  if (args[0] === 'lint') {
    if (args[1] && args[1].includes('broken')) {
      process.stdout.write('[ERROR] templates/bad.yaml: missing required field\\n[WARNING] Chart.yaml: icon is recommended\\n');
      process.exitCode = 1;
      return;
    }
    process.stdout.write('[INFO] Chart.yaml: icon is recommended\\n1 chart(s) linted, 0 chart(s) failed\\n');
    return;
  }
  if (args[0] === 'pull') {
    const destIdx = args.indexOf('--destination');
    const destDir = destIdx >= 0 ? args[destIdx + 1] : '.';
    fs.writeFileSync(path.join(destDir, 'nginx-18.1.0.tgz'), 'synthetic-tgz');
    process.stdout.write('Pulled chart successfully\\n');
    return;
  }
  if (args[0] === 'create') {
    const targetDir = args[1];
    fs.mkdirSync(path.join(targetDir, 'templates'), { recursive: true });
    fs.writeFileSync(path.join(targetDir, 'Chart.yaml'), 'apiVersion: v2\\nname: ' + path.basename(targetDir) + '\\nversion: 0.1.0\\n');
    fs.writeFileSync(path.join(targetDir, 'values.yaml'), 'replicaCount: 1\\n');
    process.stdout.write('Creating ' + targetDir + '\\n');
    return;
  }
  if (args[0] === 'package') {
    const destIdx = args.indexOf('--destination');
    const destDir = destIdx >= 0 ? args[destIdx + 1] : process.cwd();
    const tgz = path.join(destDir, 'demo-0.1.0.tgz');
    fs.writeFileSync(tgz, 'synthetic-package');
    process.stdout.write('Successfully packaged chart and saved it to: ' + tgz + '\\n');
    return;
  }
  if (args[0] === 'install') {
    const isDryRun = args.includes('--dry-run');
    process.stdout.write((isDryRun ? 'DRY RUN ' : 'INSTALLED ') + args.join(' ') + '\\n');
    return;
  }
  if (args[0] === 'rollback') {
    process.stdout.write('Rollback was a success! Happy Helming!\\n');
    return;
  }
  if (args[0] === 'uninstall') {
    process.stdout.write('release "' + args[1] + '" uninstalled\\n');
    return;
  }
  process.stderr.write('unknown helm subcommand: ' + args.join(' ') + '\\n');
  process.exitCode = 1;
});
`;
  await writeFile(shimPath, script, { mode: 0o755 });
  await chmod(shimPath, 0o755);
  return shimPath;
}

async function createMinikubeShim(dir: string, logPath: string): Promise<string> {
  const shimPath = path.join(dir, 'minikube-shim');
  const script = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(logPath)}, JSON.stringify({ tool: 'minikube', argv: args }) + '\\n');
const profIdx = args.indexOf('-p');
const profile = profIdx >= 0 ? args[profIdx + 1] : 'minikube';
if (args[0] === 'status') {
  if (profile === 'minikube-stopped') {
    process.stdout.write(JSON.stringify({ Host: 'Stopped', Kubelet: 'Stopped', APIServer: 'Stopped', Kubeconfig: 'Stopped' }));
    process.exitCode = 7;
    return;
  }
  process.stdout.write(JSON.stringify({ Host: 'Running', Kubelet: 'Running', APIServer: 'Running', Kubeconfig: 'Configured' }));
  return;
}
if (args[0] === 'start') {
  process.stdout.write('Done! kubectl is now configured to use "' + profile + '" cluster\\n');
  return;
}
if (args[0] === 'stop') {
  process.stdout.write('Stopping node "' + profile + '"...\\n1 node stopped.\\n');
  return;
}
process.exitCode = 1;
`;
  await writeFile(shimPath, script, { mode: 0o755 });
  await chmod(shimPath, 0o755);
  return shimPath;
}

async function readShimLog(logPath: string): Promise<ShimInvocation[]> {
  try {
    const raw = await readFile(logPath, 'utf8');
    return raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => JSON.parse(l) as ShimInvocation);
  } catch {
    return [];
  }
}

describe('Phase 5 — Helm Repos, Chart Inspection/Authoring, Release Lifecycle & Minikube Controls', () => {
  it('reads Helm Repos read-only (prefix stripped, appVersion/description tooltips, missing index explicit) and refreshes strictly into isolated cache', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'orca-helm-repos-'));
    const logPath = path.join(root, 'shim.log');
    try {
      const helmShim = await createHelmShim(root, logPath);
      const userConfigDir = path.join(root, 'user-config');
      const userCacheDir = path.join(root, 'user-cache');
      const isolatedCacheDir = path.join(root, 'isolated-cache');
      await mkdir(userConfigDir, { recursive: true });
      await mkdir(userCacheDir, { recursive: true });

      const repoConfigPath = path.join(userConfigDir, 'repositories.yaml');
      const repoConfigContent = [
        'apiVersion: ""',
        'repositories:',
        '  - name: bitnami',
        '    url: https://charts.bitnami.com/bitnami',
        '    username: super-secret-user',
        '    password: super-secret-repo-password',
        '  - name: missing-repo',
        '    url: https://charts.example.local/missing',
      ].join('\n');
      await writeFile(repoConfigPath, repoConfigContent, 'utf8');

      const bitnamiIndexPath = path.join(userCacheDir, 'bitnami-index.yaml');
      const bitnamiIndexContent = [
        'apiVersion: v1',
        'entries:',
        '  bitnami/nginx:',
        '    - name: bitnami/nginx',
        '      version: 18.1.0',
        '      appVersion: 1.27.0',
        '      description: NGINX Open Source web server',
        '    - name: bitnami/nginx',
        '      version: 17.0.0',
        '      appVersion: 1.26.1',
        '      description: Older NGINX release',
        '      deprecated: true',
      ].join('\n');
      await writeFile(bitnamiIndexPath, bitnamiIndexContent, 'utf8');

      const cliAdapter = new HelmCliAdapter();
      const repoService = new HelmRepoService({
        cliAdapter,
        getHelmPath: () => helmShim,
        repositoryConfigPath: repoConfigPath,
        repositoryCacheDir: userCacheDir,
        isolatedCacheDir,
      });

      // 1. listRepos: repos directly under root (no redundant root node), zero repo credentials leaked
      const listed = await repoService.listRepos();
      assert.equal(listed.repos.length, 2);
      assert.deepEqual(
        listed.nodes.map((n) => ({ kind: n.kind, label: n.label })),
        [
          { kind: 'helm-repo', label: 'bitnami' },
          { kind: 'helm-repo', label: 'missing-repo' },
        ]
      );
      assert.equal(JSON.stringify(listed).includes('super-secret-repo-password'), false);

      const missingSummary = listed.repos.find((r) => r.name === 'missing-repo');
      assert.equal(missingSummary?.indexExists, false);
      assert.ok(missingSummary?.warning?.includes('missing-repo-index.yaml'));

      // 2. Expand bitnami -> chart label strips `bitnami/` prefix
      const charts = await repoService.getChildren({
        nodeId: 'helm-repo:bitnami',
        nodeKind: 'helm-repo',
        repoName: 'bitnami',
      });
      assert.equal(charts.nodes.length, 1);
      assert.equal(charts.nodes[0]?.label, 'nginx', 'Chart label MUST omit <repo>/ prefix');
      assert.equal(charts.nodes[0]?.copyValue, 'bitnami/nginx');

      // 3. Expand nginx -> version leaves include description & appVersion in tooltip
      const versions = await repoService.getChildren({
        nodeId: 'helm-chart:bitnami:nginx',
        nodeKind: 'helm-chart',
        repoName: 'bitnami',
        chartName: 'nginx',
      });
      assert.equal(versions.nodes.length, 2);
      assert.equal(versions.nodes[0]?.label, '18.1.0');
      assert.ok(versions.nodes[0]?.tooltip?.includes('1.27.0'));
      assert.ok(versions.nodes[0]?.tooltip?.includes('NGINX Open Source web server'));
      assert.equal(versions.nodes[1]?.tone, 'warning', 'Deprecated chart version uses warning tone');

      // 4. Expand missing-repo -> reports missing index explicitly WITHOUT calling helm / downloading
      const missingExpand = await repoService.getChildren({
        nodeId: 'helm-repo:missing-repo',
        nodeKind: 'helm-repo',
        repoName: 'missing-repo',
      });
      assert.equal(missingExpand.nodes.length, 0);
      assert.ok(missingExpand.warning?.includes('missing-repo-index.yaml'));
      assert.equal((await readShimLog(logPath)).length, 0, 'Expanding missing index must NEVER download');

      // 5. Explicit Refresh Helm Repos writes ONLY to isolatedCacheDir, never mutating user config or userCacheDir
      const beforeConfig = await readFile(repoConfigPath, 'utf8');
      const refreshed = await repoService.refreshRepos();
      assert.equal(refreshed.refreshed, true);
      assert.equal(refreshed.cacheDir, isolatedCacheDir);

      const calls = await readShimLog(logPath);
      assert.equal(calls.length, 1);
      assert.deepEqual(calls[0]?.argv, [
        'repo',
        'update',
        '--repository-config',
        repoConfigPath,
        '--repository-cache',
        isolatedCacheDir,
      ]);

      // Verify user config untouched and userCacheDir still has NO missing-repo-index.yaml
      assert.equal(await readFile(repoConfigPath, 'utf8'), beforeConfig);
      await assert.rejects(() => stat(path.join(userCacheDir, 'missing-repo-index.yaml')));

      // Now missing-repo expands cleanly from isolatedCacheDir
      const afterMissingExpand = await repoService.getChildren({
        nodeId: 'helm-repo:missing-repo',
        nodeKind: 'helm-repo',
        repoName: 'missing-repo',
      });
      assert.equal(afterMissingExpand.nodes.length, 1);
      assert.equal(afterMissingExpand.nodes[0]?.label, 'redis');
      cliAdapter.close();
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('implements all 15 chart inspection & authoring commands with WriteGate, symlink/path guards, option-injection refusal, and credential env isolation', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'orca-helm-charts-'));
    const logPath = path.join(root, 'shim.log');
    const server = new MockK8sServer({ expectedBearerToken: 'helm-secret-bearer-token-999' });

    try {
      await server.start();
      const helmShim = await createHelmShim(root, logPath);
      const kubeconfigPath = await writeSyntheticTestKubeconfig(root, server, {
        mode: 'bearer',
        contextName: 'dev-ctx',
      });

      const loader = new KubeconfigLoader();
      const snapshot = await loader.discover({ settingsKubeconfigPath: kubeconfigPath });
      const authResolver = new AuthResolver({ loader });
      const coordinator = new QueryCoordinator();
      const logs: string[] = [];
      let readOnlyMode = false;

      const writeGate = new WriteGate({
        isReadOnly: () => readOnlyMode,
        getCurrentEpoch: () => snapshot.identityEpoch,
        coordinator,
        logger: createWorkerLogger((l) => logs.push(l)),
      });

      const cliAdapter = new HelmCliAdapter({ authResolver, tempDir: root });
      const repoService = new HelmRepoService({
        cliAdapter,
        getHelmPath: () => helmShim,
        repositoryConfigPath: path.join(root, 'nonexistent-repos.yaml'),
        isolatedCacheDir: path.join(root, 'iso-cache'),
      });
      const chartService = new HelmChartService({
        cliAdapter,
        repoService,
        writeGate,
        getHelmPath: () => helmShim,
        homeDir: root,
      });

      // Local synthetic chart fixture
      const workspaceDir = path.join(root, 'charts');
      const demoChartDir = path.join(workspaceDir, 'demo');
      const brokenChartDir = path.join(workspaceDir, 'broken-chart');
      const destDir = path.join(root, 'dest');
      await mkdir(path.join(demoChartDir, 'templates'), { recursive: true });
      await mkdir(brokenChartDir, { recursive: true });
      await mkdir(destDir, { recursive: true });
      await writeFile(
        path.join(demoChartDir, 'Chart.yaml'),
        'apiVersion: v2\nname: demo\nversion: 0.1.0\n',
        'utf8'
      );

      // 8 Inspection commands
      const ver = await chartService.version();
      assert.equal(ver.version, 'v3.16.2+g1234567');

      const inspected = await chartService.inspectChart({ chartRef: 'bitnami/nginx', version: '18.1.0' });
      assert.ok(inspected.chartYaml.includes('name: nginx'));

      const values = await chartService.fetchValues({ chartRef: 'bitnami/nginx', version: '18.1.0' });
      assert.ok(values.valuesYaml.includes('replicaCount: 2'));

      const deps = await chartService.dependencies({ chartDir: demoChartDir });
      assert.equal(deps.dependencies.length, 1);
      assert.equal(deps.dependencies[0]?.name, 'redis');

      const tmpl = await chartService.template({
        releaseName: 'my-app',
        chartRef: 'bitnami/nginx',
        namespace: 'default',
        valuesYaml: 'secretKey: super-sensitive-inline-value\n',
      });
      assert.ok(tmpl.yaml.includes('my-app-deploy'));

      const preview = await chartService.templatePreview({
        releaseName: 'my-app',
        chartRef: 'bitnami/nginx',
        namespace: 'default',
      });
      assert.equal(preview.documents.length, 2);
      assert.equal(preview.documents[0]?.kind, 'Service');
      assert.equal(preview.documents[0]?.source, 'nginx/templates/service.yaml');
      assert.equal(preview.documents[1]?.kind, 'Deployment');

      const lintOk = await chartService.lint({ chartDir: demoChartDir });
      assert.equal(lintOk.passed, true);
      assert.equal(lintOk.messages[0]?.severity, 'INFO');

      const lintFail = await chartService.lint({ chartDir: brokenChartDir });
      assert.equal(lintFail.passed, false);
      assert.equal(lintFail.exitCode, 1);
      assert.ok(lintFail.messages.some((m) => m.severity === 'ERROR'));

      // Dry Run: passes restricted credential env (HELM_KUBEAPISERVER, HELM_KUBETOKEN, 0o600 public-CA-only HELM_KUBECAFILE cleaned up in finally!)
      const dryRun = await chartService.dryRun(snapshot, {
        context: 'dev-ctx',
        namespace: 'default',
        releaseName: 'dry-app',
        chartRef: 'bitnami/nginx',
        valuesYaml: 'replicas: 3\n',
      });
      assert.ok(dryRun.output.includes('DRY RUN'));

      const shimCalls = await readShimLog(logPath);
      const dryRunCall = shimCalls.find((c) => c.argv.includes('--dry-run'));
      assert.ok(dryRunCall);
      assert.equal(dryRunCall.env.HELM_KUBEAPISERVER, server.url);
      assert.equal(dryRunCall.env.HELM_KUBETOKEN, 'helm-secret-bearer-token-999');
      assert.equal(
        dryRunCall.env.KUBECONFIG,
        path.join(root, 'orca-k8s-no-kubeconfig'),
        'Bearer dry-run must neutralize KUBECONFIG to a non-existent path so client-go never reads ~/.kube/config'
      );
      await assert.rejects(() => stat(dryRunCall.env.KUBECONFIG!));
      assert.equal(dryRunCall.caFileExistsDuringRun, true);
      assert.equal(dryRunCall.caFileMode, 0o600);
      assert.equal(dryRunCall.caFileContainsPrivateKey, false, 'Ephemeral CA file must ONLY contain public CA PEM');
      assert.equal(dryRunCall.stdin, 'replicas: 3\n', 'valuesYaml must be piped via stdin (-f -)');
      // Verify ephemeral CA file was deleted in finally {}
      assert.ok(dryRunCall.env.HELM_KUBECAFILE);
      await assert.rejects(() => stat(dryRunCall.env.HELM_KUBECAFILE!));

      // 7 Authoring & Packaging commands
      const fetched = await chartService.fetch({
        chartRef: 'bitnami/nginx',
        version: '18.1.0',
        destinationDir: destDir,
        untar: false,
        confirmed: true,
      });
      assert.equal(fetched.ok, true);
      await stat(path.join(destDir, 'nginx-18.1.0.tgz'));

      const depUpRes = await chartService.depUp({ chartDir: demoChartDir, confirmed: true });
      assert.equal(depUpRes.ok, true);

      const created = await chartService.create({
        parentDir: workspaceDir,
        chartName: 'new-svc',
        confirmed: true,
      });
      assert.equal(created.ok, true);
      await stat(path.join(workspaceDir, 'new-svc', 'Chart.yaml'));

      const packaged = await chartService.packageChart({
        chartDir: demoChartDir,
        destinationDir: destDir,
        confirmed: true,
      });
      assert.equal(packaged.ok, true);
      await stat(path.join(destDir, 'demo-0.1.0.tgz'));

      // insertDependency: pure atomic Chart.yaml update (no shell!) + duplicate conflict
      const beforeCallsCount = (await readShimLog(logPath)).length;
      const inserted = await chartService.insertDependency({
        chartDir: demoChartDir,
        name: 'redis',
        version: '2.1.0',
        repository: 'https://charts.example.local/redis',
        confirmed: true,
      });
      assert.equal(inserted.ok, true);
      assert.equal((await readShimLog(logPath)).length, beforeCallsCount, 'insertDependency must not invoke shell/CLI');
      const updatedChartYaml = parseYaml(await readFile(path.join(demoChartDir, 'Chart.yaml'), 'utf8')) as {
        dependencies: Array<{ name: string; version: string; repository: string }>;
      };
      assert.equal(updatedChartYaml.dependencies.length, 1);
      assert.equal(updatedChartYaml.dependencies[0]?.name, 'redis');

      await assert.rejects(
        () =>
          chartService.insertDependency({
            chartDir: demoChartDir,
            name: 'redis',
            version: '2.1.0',
            repository: 'https://charts.example.local/redis',
            confirmed: true,
          }),
        (err: { code?: string }) => err.code === 'CONFLICT'
      );

      // convertToTemplate: buffer mode works in readOnlyMode; writeFile blocked in readOnlyMode!
      readOnlyMode = true;
      const rawK8sYaml = [
        'apiVersion: apps/v1',
        'kind: Deployment',
        'metadata:',
        '  name: web',
        '  namespace: prod',
        'spec:',
        '  replicas: 3',
      ].join('\n');
      const convertedReadOnly = await chartService.convertToTemplate({ yaml: rawK8sYaml });
      assert.ok(convertedReadOnly.templateYaml.includes('{{ .Release.Name }}'));
      assert.ok(convertedReadOnly.templateYaml.includes('{{ .Release.Namespace }}'));
      assert.ok(convertedReadOnly.replacements >= 2);

      await assert.rejects(
        () =>
          chartService.convertToTemplate({
            yaml: rawK8sYaml,
            chartDir: demoChartDir,
            templateName: 'deploy.yaml',
            writeFile: true,
            confirmed: true,
          }),
        (err: { code?: string }) => err.code === 'FORBIDDEN'
      );

      // parameterise: read-only works in readOnlyMode; extracts property to values.yaml & handles existing {{ .Release.Name }}!
      const paramReadOnly = await chartService.parameterise({
        templateYaml: convertedReadOnly.templateYaml,
        propertyPath: 'spec.replicas',
        parameterName: 'replicaCount',
      });
      assert.ok(paramReadOnly.templateYaml.includes('replicas: {{ .Values.replicaCount }}'));
      assert.ok(paramReadOnly.templateYaml.includes('{{ .Release.Name }}'));
      assert.ok(paramReadOnly.valuesYaml.includes('replicaCount: 3'));

      // Now disable readOnlyMode and verify writeFile on convertToTemplate + parameterise + symlink rejection
      readOnlyMode = false;
      const convWrite = await chartService.convertToTemplate({
        yaml: rawK8sYaml,
        chartDir: demoChartDir,
        templateName: 'deploy.yaml',
        writeFile: true,
        confirmed: true,
      });
      assert.ok(convWrite.writtenPath?.endsWith('templates/deploy.yaml'));

      const paramWrite = await chartService.parameterise({
        templateYaml: convWrite.templateYaml,
        chartDir: demoChartDir,
        templateRelPath: 'templates/deploy.yaml',
        propertyPath: 'spec.replicas',
        parameterName: 'replicaCount',
        writeFile: true,
        confirmed: true,
      });
      assert.ok(paramWrite.writtenValuesPath?.endsWith('values.yaml'));
      assert.ok((await readFile(path.join(demoChartDir, 'values.yaml'), 'utf8')).includes('replicaCount: 3'));

      // Reject path traversal & symlink escape
      await assert.rejects(
        () =>
          chartService.parameterise({
            templateYaml: convWrite.templateYaml,
            chartDir: demoChartDir,
            templateRelPath: '../escape.yaml',
            propertyPath: 'spec.replicas',
            parameterName: 'replicaCount',
            writeFile: true,
            confirmed: true,
          }),
        (err: { code?: string }) => err.code === 'FORBIDDEN'
      );

      const symlinkDir = path.join(root, 'symlink-chart');
      await symlink(demoChartDir, symlinkDir);
      await assert.rejects(
        () => chartService.lint({ chartDir: symlinkDir }),
        (err: { code?: string }) => err.code === 'FORBIDDEN'
      );

      // Option-injection & null-byte refusal
      await assert.rejects(
        () => chartService.inspectChart({ chartRef: '--kubeconfig=/etc/passwd' }),
        (err: { code?: string }) => err.code === 'INVALID_PARAMS'
      );
      await assert.rejects(
        () => chartService.template({ releaseName: '-evil', chartRef: 'bitnami/nginx' }),
        (err: { code?: string }) => err.code === 'INVALID_PARAMS'
      );
      await assert.rejects(
        () => chartService.inspectChart({ chartRef: 'bitnami/nginx\0bad' }),
        (err: { code?: string }) => err.code === 'INVALID_PARAMS'
      );

      // Missing helm binary returns clean UNAVAILABLE without auto-installing
      const missingChartSvc = new HelmChartService({
        cliAdapter,
        repoService,
        writeGate,
        getHelmPath: () => path.join(root, 'does-not-exist-helm'),
      });
      await assert.rejects(
        () => missingChartSvc.version(),
        (err: { code?: string }) => err.code === 'UNAVAILABLE'
      );

      cliAdapter.close();
    } finally {
      await server.stop();
      await rm(root, { recursive: true, force: true });
    }
  });

  it('implements Helm Release lifecycle (Get, Install, Rollback, Uninstall) with mTLS/Bearer credential isolation, WriteGate & QueryCoordinator invalidation', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'orca-helm-releases-'));
    const logPath = path.join(root, 'shim.log');
    const server = new MockK8sServer({ expectedBearerToken: 'release-token-xyz-777' });

    try {
      await server.start();
      const helmShim = await createHelmShim(root, logPath);
      const bearerKubeconfig = await writeSyntheticTestKubeconfig(root, server, {
        mode: 'bearer',
        contextName: 'dev-ctx',
      });
      const mtlsKubeconfig = await writeSyntheticTestKubeconfig(root, server, {
        mode: 'mtls',
        contextName: 'mtls-ctx',
        fileName: 'mtls-kubeconfig.yaml',
      });

      const loader = new KubeconfigLoader();
      const snapshot = await loader.discover({
        settingsKubeconfigPath: `${bearerKubeconfig}${path.delimiter}${mtlsKubeconfig}`,
      });
      const authResolver = new AuthResolver({ loader });
      const transport = new K8sTransport({ authResolver });
      const coordinator = new QueryCoordinator();
      const auditLogs: string[] = [];
      let readOnlyMode = false;

      const writeGate = new WriteGate({
        isReadOnly: () => readOnlyMode,
        getCurrentEpoch: () => snapshot.identityEpoch,
        coordinator,
        logger: createWorkerLogger((l) => auditLogs.push(l)),
      });

      const cliAdapter = new HelmCliAdapter({ authResolver, tempDir: root });
      const repoService = new HelmRepoService({
        cliAdapter,
        getHelmPath: () => helmShim,
        repositoryConfigPath: path.join(root, 'none.yaml'),
        isolatedCacheDir: path.join(root, 'iso'),
      });
      const releaseService = new HelmReleaseService({
        transport,
        cliAdapter,
        repoService,
        writeGate,
        getHelmPath: () => helmShim,
      });

      // 1. Helm Get decodes exact Helm v3 release Secret revision via direct K8sTransport
      const detail = await releaseService.getRelease(snapshot, {
        context: 'dev-ctx',
        namespace: 'default',
        releaseName: 'ingress-nginx',
        revision: 2,
      });
      assert.equal(detail.releaseName, 'ingress-nginx');
      assert.equal(detail.revision, 2);
      assert.equal(detail.status, 'deployed');
      assert.ok(detail.chart?.includes('ingress-nginx'));
      assert.ok(detail.valuesYaml.includes('NEVER_EXPOSE_IN_TREE_ROW'));
      assert.ok(Buffer.byteLength(JSON.stringify(detail), 'utf8') <= MAX_RESPONSE_BYTES);
      // Verify values never logged
      assert.equal(auditLogs.join('\n').includes('NEVER_EXPOSE_IN_TREE_ROW'), false);

      // 2. Seed QueryCoordinator cache to verify immediate invalidation after install/rollback/uninstall
      const helmCacheScope = `${snapshot.identityEpoch}:dev-ctx:helm-releases:default`;
      await coordinator.execute({ cacheKey: helmCacheScope, scopeKey: helmCacheScope }, async () => ['cached']);
      assert.equal(coordinator.size(), 1);

      // 3. ReadOnlyMode & Stale identityEpoch gates
      readOnlyMode = true;
      await assert.rejects(
        () =>
          releaseService.installRelease(snapshot, {
            clientEpoch: snapshot.identityEpoch,
            context: 'dev-ctx',
            namespace: 'default',
            releaseName: 'demo-rel',
            chartRef: 'bitnami/nginx',
            confirmed: true,
          }),
        (err: { code?: string }) => err.code === 'FORBIDDEN'
      );
      readOnlyMode = false;

      await assert.rejects(
        () =>
          releaseService.installRelease(snapshot, {
            clientEpoch: 'k8s-stale-epoch',
            context: 'dev-ctx',
            namespace: 'default',
            releaseName: 'demo-rel',
            chartRef: 'bitnami/nginx',
            confirmed: true,
          }),
        (err: { code?: string }) => err.code === 'EXPIRED'
      );

      // 4. Install (Bearer env isolation + stdin values + cache invalidation)
      const installed = await releaseService.installRelease(snapshot, {
        clientEpoch: snapshot.identityEpoch,
        context: 'dev-ctx',
        namespace: 'default',
        releaseName: 'demo-rel',
        chartRef: 'bitnami/nginx',
        version: '18.1.0',
        valuesYaml: 'password: inline-stdin-secret\n',
        createNamespace: true,
        confirmed: true,
      });
      assert.equal(installed.ok, true);
      assert.equal(coordinator.size(), 0, 'Install must invalidate Helm Releases cache scope');

      // 5. Install on file-backed mTLS context passes read-only KUBECONFIG + --kube-context (ZERO temp private key files!)
      const mtlsInstall = await releaseService.installRelease(snapshot, {
        clientEpoch: snapshot.identityEpoch,
        context: 'mtls-ctx',
        namespace: 'default',
        releaseName: 'mtls-rel',
        chartRef: 'bitnami/nginx',
        confirmed: true,
      });
      assert.equal(mtlsInstall.ok, true);

      const calls = await readShimLog(logPath);
      const mtlsCall = calls.find((c) => c.argv.includes('mtls-rel'));
      assert.ok(mtlsCall);
      assert.ok(mtlsCall.env.KUBECONFIG?.includes('mtls-kubeconfig.yaml'));
      assert.ok(mtlsCall.argv.includes('--kube-context'));
      assert.ok(mtlsCall.argv.includes('mtls-ctx'));
      assert.equal(mtlsCall.env.HELM_KUBETOKEN, undefined);

      // 6. Rollback requires integer >= 1
      await assert.rejects(
        () =>
          releaseService.rollbackRelease(snapshot, {
            clientEpoch: snapshot.identityEpoch,
            context: 'dev-ctx',
            namespace: 'default',
            releaseName: 'demo-rel',
            revision: 0,
            confirmed: true,
          }),
        (err: { code?: string }) => err.code === 'INVALID_PARAMS'
      );
      const rolled = await releaseService.rollbackRelease(snapshot, {
        clientEpoch: snapshot.identityEpoch,
        context: 'dev-ctx',
        namespace: 'default',
        releaseName: 'demo-rel',
        revision: 1,
        confirmed: true,
      });
      assert.equal(rolled.ok, true);

      // 7. Uninstall requires exact confirmName === releaseName
      await assert.rejects(
        () =>
          releaseService.uninstallRelease(snapshot, {
            clientEpoch: snapshot.identityEpoch,
            context: 'dev-ctx',
            namespace: 'default',
            releaseName: 'demo-rel',
            confirmName: 'wrong-name',
          }),
        (err: { code?: string }) => err.code === 'INVALID_PARAMS'
      );
      const uninstalled = await releaseService.uninstallRelease(snapshot, {
        clientEpoch: snapshot.identityEpoch,
        context: 'dev-ctx',
        namespace: 'default',
        releaseName: 'demo-rel',
        confirmName: 'demo-rel',
      });
      assert.equal(uninstalled.ok, true);

      // 8. Verify huge Helm release Secret is clamped <= 820 KiB IPC DTO budget!
      const hugeDetail = await releaseService.getRelease(snapshot, {
        context: 'dev-ctx',
        namespace: 'default',
        releaseName: 'huge-rel',
        revision: 1,
      });
      assert.equal(hugeDetail.truncated, true);
      assert.ok(Buffer.byteLength(JSON.stringify(hugeDetail), 'utf8') <= MAX_RESPONSE_BYTES);
      assert.ok(encodeHelmReleaseSecret);

      transport.close();
      cliAdapter.close();
    } finally {
      await server.stop();
      await rm(root, { recursive: true, force: true });
    }
  });

  it('controls Minikube ONLY on applicable Minikube contexts, attaches tree actions selectively, and wires all 25 Phase 5 ops through handlePhase5Operation', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'orca-minikube-'));
    const logPath = path.join(root, 'mk.log');
    try {
      const helmShim = await createHelmShim(root, logPath);
      const minikubeShim = await createMinikubeShim(root, logPath);

      const kubeconfigPath = path.join(root, 'kubeconfig.yaml');
      await writeFile(
        kubeconfigPath,
        [
          'apiVersion: v1',
          'kind: Config',
          'current-context: minikube',
          'clusters:',
          '  - name: minikube',
          '    cluster:',
          '      server: https://127.0.0.1:8443',
          '  - name: minikube-stopped',
          '    cluster:',
          '      server: https://127.0.0.1:8444',
          '  - name: prod-eks',
          '    cluster:',
          '      server: https://eks.example.invalid:443',
          'contexts:',
          '  - name: minikube',
          '    context:',
          '      cluster: minikube',
          '      user: mk-user',
          '  - name: minikube-stopped',
          '    context:',
          '      cluster: minikube-stopped',
          '      user: mk-user',
          '  - name: prod-eks',
          '    context:',
          '      cluster: prod-eks',
          '      user: prod-user',
          'users:',
          '  - name: mk-user',
          '    user:',
          '      token: mk-token',
          '  - name: prod-user',
          '    user:',
          '      token: prod-token',
        ].join('\n'),
        'utf8'
      );

      assert.equal(isMinikubeContext('minikube', 'minikube'), true);
      assert.equal(isMinikubeContext('minikube-dev', 'minikube-dev'), true);
      assert.equal(isMinikubeContext('prod-eks', 'prod-eks'), false);

      const loader = new KubeconfigLoader();
      const snapshot = await loader.discover({ settingsKubeconfigPath: kubeconfigPath });
      const authResolver = new AuthResolver({ loader });
      const transport = new K8sTransport({ authResolver });
      const coordinator = new QueryCoordinator();
      const treeService = new ClustersTreeService({ transport, coordinator });

      // Verify tree root context nodes attach Minikube actions ONLY to Minikube contexts!
      const rootNodes = treeService.buildRootContextNodes(snapshot);
      const mkNode = rootNodes.find((n) => n.label === 'minikube');
      const prodNode = rootNodes.find((n) => n.label === 'prod-eks');
      assert.ok(mkNode?.actions.includes('minikubeStatus'));
      assert.ok(mkNode?.actions.includes('minikubeStart'));
      assert.ok(mkNode?.actions.includes('minikubeStop'));
      assert.equal(prodNode?.actions.includes('minikubeStatus'), false);
      assert.equal(prodNode?.actions.includes('minikubeStart'), false);
      assert.equal(prodNode?.actions.includes('minikubeStop'), false);

      let readOnlyMode = false;
      const writeGate = new WriteGate({
        isReadOnly: () => readOnlyMode,
        getCurrentEpoch: () => snapshot.identityEpoch,
        coordinator,
        logger: createWorkerLogger(() => {}),
      });
      const cliAdapter = new HelmCliAdapter({ authResolver, tempDir: root });
      const repoService = new HelmRepoService({
        cliAdapter,
        getHelmPath: () => helmShim,
        repositoryConfigPath: path.join(root, 'none.yaml'),
        isolatedCacheDir: path.join(root, 'iso'),
      });
      const chartService = new HelmChartService({
        cliAdapter,
        repoService,
        writeGate,
        getHelmPath: () => helmShim,
      });
      const releaseService = new HelmReleaseService({
        transport,
        cliAdapter,
        repoService,
        writeGate,
        getHelmPath: () => helmShim,
      });
      const minikubeService = new MinikubeService({
        cliAdapter,
        writeGate,
        getMinikubePath: () => minikubeShim,
      });

      const deps = {
        repoService,
        chartService,
        releaseService,
        minikubeService,
        getSnapshot: () => snapshot,
      };

      // Phase 5 op list completeness check (25 ops)
      assert.equal(PHASE5_OPS.length, 25);

      // minikube.status on running & stopped profiles
      const statusOk = await handlePhase5Operation(deps, {
        op: 'minikube.status',
        context: 'minikube',
        identityEpoch: snapshot.identityEpoch,
      });
      assert.equal(statusOk?.ok, true);
      if (statusOk?.ok) {
        const data = statusOk.data as { running: boolean; host?: string };
        assert.equal(data.running, true);
        assert.equal(data.host, 'Running');
      }

      const statusStopped = await handlePhase5Operation(deps, {
        op: 'minikube.status',
        context: 'minikube-stopped',
        identityEpoch: snapshot.identityEpoch,
      });
      assert.equal(statusStopped?.ok, true);
      if (statusStopped?.ok) {
        const data = statusStopped.data as { running: boolean; host?: string };
        assert.equal(data.running, false);
        assert.equal(data.host, 'Stopped');
      }

      // Non-minikube context MUST be rejected
      await assert.rejects(
        () =>
          handlePhase5Operation(deps, {
            op: 'minikube.status',
            context: 'prod-eks',
            identityEpoch: snapshot.identityEpoch,
          }),
        (err: { code?: string }) => err.code === 'FORBIDDEN'
      );

      // minikube.start / stop gated by readOnlyMode & identityEpoch & confirmed: true
      readOnlyMode = true;
      await assert.rejects(
        () =>
          handlePhase5Operation(deps, {
            op: 'minikube.start',
            context: 'minikube',
            identityEpoch: snapshot.identityEpoch,
            params: { confirmed: true },
          }),
        (err: { code?: string }) => err.code === 'FORBIDDEN'
      );
      readOnlyMode = false;

      await assert.rejects(
        () =>
          handlePhase5Operation(deps, {
            op: 'minikube.stop',
            context: 'minikube',
            identityEpoch: 'k8s-wrong-epoch',
            params: { confirmed: true },
          }),
        (err: { code?: string }) => err.code === 'EXPIRED'
      );

      const started = await handlePhase5Operation(deps, {
        op: 'minikube.start',
        context: 'minikube',
        identityEpoch: snapshot.identityEpoch,
        params: { confirmed: true },
      });
      assert.equal(started?.ok, true);

      const stopped = await handlePhase5Operation(deps, {
        op: 'minikube.stop',
        context: 'minikube',
        identityEpoch: snapshot.identityEpoch,
        params: { confirmed: true },
      });
      assert.equal(stopped?.ok, true);

      // helm.dryRun requires valid non-empty identityEpoch
      const dryRunMissingEpoch = await handlePhase5Operation(deps, {
        op: 'helm.dryRun',
        context: 'minikube',
        params: { releaseName: 'a', chartRef: 'bitnami/nginx' },
      });
      assert.equal(dryRunMissingEpoch?.ok, false);
      if (dryRunMissingEpoch && !dryRunMissingEpoch.ok) {
        assert.equal(dryRunMissingEpoch.error.code, 'EXPIRED');
      }

      // Missing minikube binary returns clean UNAVAILABLE
      const missingMk = new MinikubeService({
        cliAdapter,
        writeGate,
        getMinikubePath: () => path.join(root, 'missing-minikube'),
      });
      await assert.rejects(
        () => missingMk.status(snapshot, { context: 'minikube' }),
        (err: { code?: string }) => err.code === 'UNAVAILABLE'
      );

      transport.close();
      cliAdapter.close();
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('enforces Phase 5 review guardrails: Basic auth isolation/fail-closed, repo URL redaction & traversal rejection, directory target check, and <= 820 KiB IPC budgets', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'orca-helm-guardrails-'));
    const logPath = path.join(root, 'shim.log');
    const server = new MockK8sServer({
      expectedBasicAuth: Buffer.from('alice:secret-basic-pw', 'utf8').toString('base64'),
    });

    try {
      await server.start();
      const helmShim = await createHelmShim(root, logPath);
      const caB64 = Buffer.from(server.pki.caCertPem, 'utf8').toString('base64');
      const basicKcPath = path.join(root, 'basic-kc.yaml');
      await writeFile(
        basicKcPath,
        [
          'apiVersion: v1',
          'kind: Config',
          'current-context: basic-ctx',
          'clusters:',
          '  - name: basic-cluster',
          '    cluster:',
          `      server: ${server.url}`,
          `      certificate-authority-data: ${caB64}`,
          'contexts:',
          '  - name: basic-ctx',
          '    context:',
          '      cluster: basic-cluster',
          '      user: basic-user',
          'users:',
          '  - name: basic-user',
          '    user:',
          '      username: alice',
          '      password: secret-basic-pw',
        ].join('\n'),
        'utf8'
      );

      const loader = new KubeconfigLoader();
      const basicSnapshot = await loader.discover({ settingsKubeconfigPath: basicKcPath });
      const authResolver = new AuthResolver({ loader });
      const coordinator = new QueryCoordinator();
      const writeGate = new WriteGate({
        isReadOnly: () => false,
        getCurrentEpoch: () => basicSnapshot.identityEpoch,
        coordinator,
        logger: createWorkerLogger(() => {}),
      });
      const cliAdapter = new HelmCliAdapter({ authResolver, tempDir: root });

      // 1. Basic auth with file-backed kubeconfig uses read-only KUBECONFIG + --kube-context WITHOUT conflicting HELM_KUBE* env vars
      await cliAdapter.runHelmWithClusterAuth(basicSnapshot, 'basic-ctx', ['install', '--dry-run', 'b-rel', 'bitnami/nginx'], {
        binaryPath: helmShim,
      });
      const calls = await readShimLog(logPath);
      const basicCall = calls.find((c) => c.argv.includes('b-rel'));
      assert.ok(basicCall);
      assert.equal(basicCall.env.KUBECONFIG, basicKcPath);
      assert.ok(basicCall.argv.includes('--kube-context'));
      assert.equal(basicCall.env.HELM_KUBEAPISERVER, undefined);
      assert.equal(basicCall.env.HELM_KUBECAFILE, undefined);
      assert.equal(basicCall.env.HELM_KUBEINSECURE_SKIP_TLS_VERIFY, undefined);

      // 2. Basic auth with NO existingSources fails closed with 503 UNAVAILABLE
      const noSourceSnapshot = { ...basicSnapshot, existingSources: [] };
      await assert.rejects(
        () =>
          cliAdapter.runHelmWithClusterAuth(noSourceSnapshot, 'basic-ctx', ['install', '--dry-run', 'b-rel2', 'bitnami/nginx'], {
            binaryPath: helmShim,
          }),
        (err: { code?: string; statusCode?: number }) => err.code === 'UNAVAILABLE' && err.statusCode === 503
      );

      // 3. Repo URL credential redaction & traversal repo-name rejection
      const repoConfigPath = path.join(root, 'repositories.yaml');
      const userCacheDir = path.join(root, 'cache');
      await mkdir(userCacheDir, { recursive: true });
      await writeFile(
        repoConfigPath,
        [
          'repositories:',
          '  - name: secure-repo',
          '    url: https://alice:top-secret-pw@charts.example.local/repo?token=tok123',
          '  - name: ../../outside',
          '    url: https://charts.example.local/evil',
        ].join('\n'),
        'utf8'
      );
      const repoSvc = new HelmRepoService({
        cliAdapter,
        getHelmPath: () => helmShim,
        repositoryConfigPath: repoConfigPath,
        repositoryCacheDir: userCacheDir,
        isolatedCacheDir: path.join(root, 'iso-cache'),
      });
      const listed = await repoSvc.listRepos();
      const serializedList = JSON.stringify(listed);
      assert.equal(listed.repos.length, 1);
      assert.equal(listed.repos[0]?.name, 'secure-repo');
      assert.equal(serializedList.includes('top-secret-pw'), false, 'URL password must be redacted');
      assert.equal(serializedList.includes('tok123'), false, 'URL query token must be redacted');
      assert.ok(listed.warnings.some((w) => w.includes('invalid name')), 'Traversal repo name must produce warning');

      // 4. Tight IPC budget enforcement on listRepos, chart inspection, convertToTemplate, parameterise, and release get
      const tightRepoSvc = new HelmRepoService({
        cliAdapter,
        getHelmPath: () => helmShim,
        repositoryConfigPath: repoConfigPath,
        repositoryCacheDir: userCacheDir,
        isolatedCacheDir: path.join(root, 'iso-cache-tight'),
        maxIpcResponseBytes: 512,
      });
      const tightList = await tightRepoSvc.listRepos();
      assert.ok(Buffer.byteLength(JSON.stringify(tightList), 'utf8') <= 512);

      const chartDir = path.join(root, 'chart');
      await mkdir(path.join(chartDir, 'templates', 'subdir'), { recursive: true });
      await writeFile(path.join(chartDir, 'Chart.yaml'), 'apiVersion: v2\nname: chart\nversion: 0.1.0\n', 'utf8');

      const tightChartSvc = new HelmChartService({
        cliAdapter,
        repoService: repoSvc,
        writeGate,
        getHelmPath: () => helmShim,
        homeDir: root,
        maxIpcResponseBytes: 1024,
      });

      const tmplSmall = await tightChartSvc.template({ releaseName: 'a', chartRef: 'bitnami/nginx' });
      assert.ok(Buffer.byteLength(JSON.stringify(tmplSmall), 'utf8') <= 1024);

      const previewSmall = await tightChartSvc.templatePreview({ releaseName: 'a', chartRef: 'bitnami/nginx' });
      assert.ok(Buffer.byteLength(JSON.stringify(previewSmall), 'utf8') <= 1024);

      const bigYaml = `apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: cm\ndata:\n  blob: "${'x'.repeat(2048)}"\n`;
      await assert.rejects(
        () => tightChartSvc.convertToTemplate({ yaml: bigYaml }),
        (err: { code?: string; statusCode?: number }) => err.code === 'TOO_LARGE' && err.statusCode === 413
      );
      await assert.rejects(
        () =>
          tightChartSvc.parameterise({
            templateYaml: bigYaml,
            propertyPath: 'data.blob',
            parameterName: 'blob',
          }),
        (err: { code?: string; statusCode?: number }) => err.code === 'TOO_LARGE' && err.statusCode === 413
      );

      // 5. parameterise rejects existing directory as templateRelPath & allows legitimate `..file.yaml` inside templates
      const normalChartSvc = new HelmChartService({
        cliAdapter,
        repoService: repoSvc,
        writeGate,
        getHelmPath: () => helmShim,
        homeDir: root,
      });
      await assert.rejects(
        () =>
          normalChartSvc.parameterise({
            templateYaml: 'spec:\n  replicas: 2\n',
            chartDir,
            templateRelPath: 'templates/subdir',
            propertyPath: 'spec.replicas',
            parameterName: 'replicas',
            writeFile: true,
            confirmed: true,
          }),
        (err: { code?: string }) => err.code === 'INVALID_PARAMS'
      );

      const dotDotFileRes = await normalChartSvc.parameterise({
        templateYaml: 'spec:\n  replicas: 2\n',
        chartDir,
        templateRelPath: 'templates/..ok.yaml',
        propertyPath: 'spec.replicas',
        parameterName: 'replicas',
        writeFile: true,
        confirmed: true,
      });
      assert.ok(dotDotFileRes.writtenTemplatePath?.endsWith('templates/..ok.yaml'));

      // 6. Release Get shrinking loop clamps JSON-escape-heavy payloads strictly <= budget
      const transport = new K8sTransport({ authResolver });
      const tightReleaseSvc = new HelmReleaseService({
        transport,
        cliAdapter,
        repoService: repoSvc,
        writeGate,
        getHelmPath: () => helmShim,
        maxIpcResponseBytes: 4096,
      });
      const clampedRel = await tightReleaseSvc.getRelease(basicSnapshot, {
        context: 'basic-ctx',
        namespace: 'default',
        releaseName: 'huge-rel',
        revision: 1,
      });
      assert.equal(clampedRel.truncated, true);
      assert.ok(Buffer.byteLength(JSON.stringify(clampedRel), 'utf8') <= 4096);

      transport.close();
      cliAdapter.close();
    } finally {
      await server.stop();
      await rm(root, { recursive: true, force: true });
    }
  });
});
