import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { K8sTransport, K8sTransportError, MAX_K8S_RESPONSE_BYTES } from '../src/worker/k8s/transport.ts';
import { AuthResolver, KubeAuthError } from '../src/worker/kubeconfig/auth.ts';
import { KubeconfigLoader } from '../src/worker/kubeconfig/loader.ts';
import { sanitizeKubernetesObject } from '../src/worker/security/kubernetes.ts';
import { createWorkerLogger } from '../src/worker/security/logs.ts';
import { redactErrorMessage, redactHeaders, redactText, redactUrl } from '../src/worker/security/redact.ts';
import { createTempFixtureDir, MockK8sServer, type TempFixtureDir } from './k8s-server-fixture.ts';

describe('Kubeconfig Discovery, Lazy Auth, HTTPS Transport & Three-Layer Redaction', () => {
  let server: MockK8sServer;
  let fixture: TempFixtureDir;

  before(async () => {
    server = new MockK8sServer();
    await server.start();
    fixture = await createTempFixtureDir('orca-k8s-auth-');
  });

  after(async () => {
    await server.stop();
    await fixture.cleanup();
  });

  it('enforces discovery precedence, never falls back when KUBECONFIG is explicitly set and missing, and merges first-definition-wins', async () => {
    const fakeHome = path.join(fixture.dir, 'fake-home');
    await fixture.writeFile(
      'fake-home/.kube/config',
      `
apiVersion: v1
kind: Config
current-context: default-home-ctx
clusters:
  - name: home-cluster
    cluster:
      server: https://127.0.0.1:1
contexts:
  - name: default-home-ctx
    context:
      cluster: home-cluster
      user: home-user
users:
  - name: home-user
    user:
      token: home-tok
`
    );

    const loader = new KubeconfigLoader();

    // 1. Default discovery reads ~/.kube/config when neither settings nor env is set
    const defaultSnap = await loader.discover({ env: {}, homeDir: fakeHome });
    assert.equal(defaultSnap.discoveryMode, 'default');
    assert.equal(defaultSnap.activeContext, 'default-home-ctx');

    // 2. Explicit KUBECONFIG pointing to missing path NEVER falls back to ~/.kube/config
    const missingEnvPath = path.join(fixture.dir, 'does-not-exist.yaml');
    const envMissingSnap = await loader.discover({
      env: { KUBECONFIG: missingEnvPath },
      homeDir: fakeHome,
    });
    assert.equal(envMissingSnap.discoveryMode, 'env');
    assert.equal(envMissingSnap.contexts.size, 0);
    assert.equal(envMissingSnap.activeContext, undefined);
    assert.ok(envMissingSnap.warnings.length > 0);

    // 3. suppressKubeconfigWarnings suppresses non-fatal warnings
    const suppressedSnap = await loader.discover({
      env: { KUBECONFIG: missingEnvPath },
      homeDir: fakeHome,
      suppressWarnings: true,
    });
    assert.deepEqual(suppressedSnap.warnings, []);

    // 4. Ordered multi-file merge: first definition wins & sourceDir preserved per entry
    const cfg1 = await fixture.writeFile(
      'dir1/first.yaml',
      `
apiVersion: v1
kind: Config
current-context: ctx-shared
clusters:
  - name: shared-cluster
    cluster:
      server: ${server.url}
      certificate-authority: ca-from-dir1.pem
contexts:
  - name: ctx-shared
    context:
      cluster: shared-cluster
      user: shared-user
      namespace: ns-first
users:
  - name: shared-user
    user:
      tokenFile: token-from-dir1.txt
`
    );
    const cfg2 = await fixture.writeFile(
      'dir2/second.yaml',
      `
apiVersion: v1
kind: Config
current-context: ctx-second
clusters:
  - name: shared-cluster
    cluster:
      server: https://127.0.0.1:9999
      certificate-authority: ca-from-dir2.pem
  - name: second-cluster
    cluster:
      server: ${server.url}
contexts:
  - name: ctx-shared
    context:
      cluster: second-cluster
      user: second-user
      namespace: ns-second
  - name: ctx-second
    context:
      cluster: second-cluster
      user: second-user
      namespace: staging
users:
  - name: shared-user
    user:
      token: overridden-should-lose
  - name: second-user
    user:
      token: second-tok
`
    );

    const merged = await loader.discover({
      settingsKubeconfigPath: `${cfg1}${path.delimiter}${cfg2}`,
      env: { KUBECONFIG: missingEnvPath },
      homeDir: fakeHome,
    });
    assert.equal(merged.discoveryMode, 'settings');
    assert.equal(merged.activeContext, 'ctx-shared');
    assert.equal(merged.activeNamespace, 'ns-first');
    assert.equal(merged.clusters.get('shared-cluster')?.server, server.url);
    assert.equal(merged.clusters.get('shared-cluster')?.sourceDir, path.dirname(cfg1));
    assert.equal(merged.users.get('shared-user')?.tokenFile, 'token-from-dir1.txt');
    assert.equal(merged.users.get('second-user')?.sourceDir, path.dirname(cfg2));
    assert.equal(merged.contexts.get('ctx-second')?.namespace, 'staging');

    // 5. identityEpoch changes when active context or namespace changes
    const switchedSnap = await loader.discover({
      settingsKubeconfigPath: `${cfg1}${path.delimiter}${cfg2}`,
      activeContextOverride: 'ctx-second',
    });
    assert.notEqual(switchedSnap.identityEpoch, merged.identityEpoch);
  });

  it('keeps discovery strictly lazy and resolves mTLS, tokenFile, bearer, basic, and ExecCredential on demand', async () => {
    const counterFile = path.join(fixture.dir, 'exec-count.txt');
    const execScript = await fixture.createExecCredScript('bin/exec-cred.cjs', {
      counterFile,
      token: 'exec-token-live-001',
      expirationIso: new Date(Date.now() + 120_000).toISOString(),
      delayMs: 40,
    });

    await fixture.writeFile('auth-dir/ca.pem', server.pki.caCertPem);
    await fixture.writeFile('auth-dir/client.crt', server.pki.clientCertPem);
    await fixture.writeFile('auth-dir/client.key', server.pki.clientKeyPem);
    await fixture.writeFile('auth-dir/token.txt', 'token-file-secret-42\n');

    const kcPath = await fixture.writeFile(
      'auth-dir/kubeconfig.yaml',
      `
apiVersion: v1
kind: Config
current-context: ctx-exec
clusters:
  - name: test-cluster
    cluster:
      server: ${server.url}
      certificate-authority: ca.pem
  - name: untrusted-cluster
    cluster:
      server: ${server.url}
  - name: insecure-cluster
    cluster:
      server: ${server.url}
      insecure-skip-tls-verify: true
contexts:
  - name: ctx-exec
    context:
      cluster: test-cluster
      user: user-exec
  - name: ctx-mtls
    context:
      cluster: test-cluster
      user: user-mtls
  - name: ctx-tokenfile
    context:
      cluster: test-cluster
      user: user-tokenfile
  - name: ctx-basic
    context:
      cluster: insecure-cluster
      user: user-basic
  - name: ctx-untrusted
    context:
      cluster: untrusted-cluster
      user: user-tokenfile
  - name: ctx-interactive
    context:
      cluster: test-cluster
      user: user-interactive
users:
  - name: user-exec
    user:
      exec:
        apiVersion: client.authentication.k8s.io/v1
        command: ${execScript}
  - name: user-mtls
    user:
      client-certificate: client.crt
      client-key: client.key
  - name: user-tokenfile
    user:
      tokenFile: token.txt
  - name: user-basic
    user:
      username: alice
      password: basic-password-99
  - name: user-interactive
    user:
      exec:
        apiVersion: client.authentication.k8s.io/v1
        command: ${execScript}
        interactiveMode: Always
`
    );

    const loader = new KubeconfigLoader();
    const snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });

    // Discovery MUST NOT have executed the ExecCredential script!
    let execCountAfterDiscovery = 0;
    try {
      execCountAfterDiscovery = Number((await readFile(counterFile, 'utf8')).trim());
    } catch {
      execCountAfterDiscovery = 0;
    }
    assert.equal(execCountAfterDiscovery, 0, 'Discovery must never execute ExecCredential');

    const authResolver = new AuthResolver({ loader });
    const transport = new K8sTransport({ authResolver });

    // 1. ExecCredential single-flight coalescing: 5 concurrent callers -> 1 execution!
    server.reset();
    server.faults = { expectedBearerToken: 'exec-token-live-001' };
    const results = await Promise.all([
      transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/namespaces', preferPartialMetadata: true }),
      transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/namespaces', preferPartialMetadata: true }),
      transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/namespaces', preferPartialMetadata: true }),
      transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/namespaces', preferPartialMetadata: true }),
      transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/namespaces', preferPartialMetadata: true }),
    ]);
    assert.equal(results.length, 5);
    assert.equal(results[0]!.isPartialMetadata, true);
    assert.equal(Number((await readFile(counterFile, 'utf8')).trim()), 1, 'Concurrent ExecCredential calls must coalesce via single-flight');

    // Subsequent call uses in-memory cache (still 1 execution)
    await transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/nodes', preferPartialMetadata: true });
    assert.equal(Number((await readFile(counterFile, 'utf8')).trim()), 1);

    // 2. 401 invalidates ExecCredential cache WITHOUT replaying the failed request!
    server.reset();
    server.faults = { fail401Count: 1, expectedBearerToken: 'exec-token-live-001' };
    await assert.rejects(
      () => transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/namespaces' }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'UNAUTHORIZED'
    );
    assert.equal(server.requests.length, 1, '401 must NOT replay the failed request');
    assert.equal(authResolver.cacheSize(), 0, '401 must invalidate ExecCredential cache');

    // Next explicit request re-runs ExecCredential (count becomes 2)
    await transport.requestJson(snapshot, 'ctx-exec', { path: '/api/v1/namespaces' });
    assert.equal(Number((await readFile(counterFile, 'utf8')).trim()), 2);

    // 3. mTLS client cert + key verified by server
    server.reset();
    server.faults = { requireMtls: true };
    const mtlsRes = await transport.requestJson(snapshot, 'ctx-mtls', { path: '/api/v1/namespaces' });
    assert.equal(mtlsRes.statusCode, 200);
    assert.equal(server.requests[0]?.clientAuthorized, true);

    // 4. tokenFile relative to defining kubeconfig dir
    server.reset();
    server.faults = { expectedBearerToken: 'token-file-secret-42' };
    const tfRes = await transport.requestJson(snapshot, 'ctx-tokenfile', { path: '/api/v1/namespaces' });
    assert.equal(tfRes.statusCode, 200);

    // 5. Basic auth + per-request insecure-skip-tls-verify
    server.reset();
    server.faults = {
      expectedBasicAuth: Buffer.from('alice:basic-password-99', 'utf8').toString('base64'),
    };
    const basicRes = await transport.requestJson(snapshot, 'ctx-basic', { path: '/api/v1/namespaces' });
    assert.equal(basicRes.statusCode, 200);

    // 6. Untrusted CA fails TLS strictly (no silent fallback!)
    server.reset();
    server.faults = {};
    await assert.rejects(
      () => transport.requestJson(snapshot, 'ctx-untrusted', { path: '/api/v1/namespaces' }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'UNAVAILABLE'
    );

    // 7. Interactive-only ExecCredential rejected
    await assert.rejects(
      () => authResolver.resolveAuth(snapshot, 'ctx-interactive'),
      (err: unknown) => err instanceof KubeAuthError && err.code === 'UNAUTHORIZED'
    );

    // 8. Single-flight ExecCredential abort isolation: cancelling caller A must NOT abort caller B
    authResolver.clearCache();
    const acA = new AbortController();
    const acB = new AbortController();
    const pA = authResolver.resolveAuth(snapshot, 'ctx-exec', acA.signal);
    const pB = authResolver.resolveAuth(snapshot, 'ctx-exec', acB.signal);
    acA.abort();
    await assert.rejects(
      () => pA,
      (err: unknown) => err instanceof KubeAuthError && err.code === 'CANCELLED'
    );
    const resolvedB = await pB;
    assert.equal(resolvedB.headers.Authorization, 'Bearer exec-token-live-001');

    transport.close();
  });

  it('rejects post-auth kubeconfig drift, 3xx redirects, and >2MB streaming responses', async () => {
    const driftKcPath = await fixture.writeFile(
      'drift/kubeconfig.yaml',
      `
apiVersion: v1
kind: Config
current-context: ctx-drift
clusters:
  - name: c1
    cluster:
      server: ${server.url}
      certificate-authority-data: ${Buffer.from(server.pki.caCertPem, 'utf8').toString('base64')}
contexts:
  - name: ctx-drift
    context:
      cluster: c1
      user: u-drift
  - name: ctx-plain
    context:
      cluster: c1
      user: u-plain
users:
  - name: u-drift
    user:
      exec:
        apiVersion: client.authentication.k8s.io/v1
        command: ${path.join(fixture.dir, 'drift/mutating-exec.cjs')}
  - name: u-plain
    user:
      token: plain-tok
`
    );

    await fixture.createExecCredScript('drift/mutating-exec.cjs', {
      counterFile: path.join(fixture.dir, 'drift/count.txt'),
      token: 'drift-tok',
      mutateFile: { path: driftKcPath, appendText: '\n# mutated during auth\n' },
    });

    const loader = new KubeconfigLoader();
    const snapBefore = await loader.discover({ settingsKubeconfigPath: driftKcPath });
    const authResolver = new AuthResolver({ loader });
    const transport = new K8sTransport({ authResolver });

    // Post-auth source identity recheck detects kubeconfig modification mid-auth
    await assert.rejects(
      () => authResolver.resolveAuth(snapBefore, 'ctx-drift'),
      (err: unknown) => err instanceof KubeAuthError && err.code === 'EXPIRED'
    );

    // Re-discover after mutation for transport tests
    const snap = await loader.discover({ settingsKubeconfigPath: driftKcPath });

    // Strict 3xx redirect refusal
    server.reset();
    server.faults = { redirectPath: '/api/v1/redirect-me' };
    await assert.rejects(
      () => transport.requestJson(snap, 'ctx-plain', { path: '/api/v1/redirect-me' }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'REDIRECT_REFUSED'
    );

    // Strict MAX_K8S_RESPONSE_BYTES (2,000,000) streaming budget enforcement
    assert.equal(MAX_K8S_RESPONSE_BYTES, 2_000_000);
    server.reset();
    server.faults = { oversizedPath: '/api/v1/huge-list' };
    await assert.rejects(
      () => transport.requestJson(snap, 'ctx-plain', { path: '/api/v1/huge-list' }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'TOO_LARGE'
    );

    // Gzip response decompression + gzip inflated budget overflow teardown
    server.reset();
    server.faults = { gzipPath: '/api/v1/gzip-ok', gzipOversizedPath: '/api/v1/gzip-bomb' };
    const gzRes = await transport.requestJson<{ items: Array<{ metadata: { name: string } }> }>(
      snap,
      'ctx-plain',
      { path: '/api/v1/gzip-ok' }
    );
    assert.equal(gzRes.statusCode, 200);
    assert.equal(gzRes.data.items[0]?.metadata.name, 'gzipped-ns');

    await assert.rejects(
      () => transport.requestJson(snap, 'ctx-plain', { path: '/api/v1/gzip-bomb' }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'TOO_LARGE'
    );

    // Clean up file modification & verify static-token auth also catches source drift unconditionally
    await writeFile(driftKcPath, '# changed after snapshot\n', 'utf8');
    await assert.rejects(
      () => authResolver.resolveAuth(snap, 'ctx-plain'),
      (err: unknown) => err instanceof KubeAuthError && err.code === 'EXPIRED'
    );
    transport.close();
  });

  it('enforces three-layer secret redaction across Kubernetes Secrets, errors, URLs, headers, and logs', () => {
    // Layer 1: Kubernetes Secret + last-applied-configuration + ExecCredential
    const secretObj = {
      apiVersion: 'v1',
      kind: 'Secret',
      metadata: {
        name: 'prod-secret',
        annotations: {
          'kubectl.kubernetes.io/last-applied-configuration': JSON.stringify({
            apiVersion: 'v1',
            kind: 'Secret',
            metadata: { name: 'prod-secret' },
            data: { dbPass: 'c3VwZXItc2VjcmV0' },
          }),
        },
      },
      data: { dbPass: 'c3VwZXItc2VjcmV0', user: 'YWRtaW4=' },
      stringData: { token: 'plaintext-secret-999' },
    };
    const sanitized = sanitizeKubernetesObject(secretObj);
    const serialized = JSON.stringify(sanitized);
    assert.equal(serialized.includes('c3VwZXItc2VjcmV0'), false);
    assert.equal(serialized.includes('YWRtaW4='), false);
    assert.equal(serialized.includes('plaintext-secret-999'), false);
    assert.deepEqual(Object.keys(sanitized.data), ['dbPass', 'user']);
    assert.equal(sanitized.data.dbPass, '[REDACTED]');

    // Layer 2: General strings, PEM private keys, Bearer/Basic headers, URL query tokens
    const rawPem = '-----BEGIN EC PRIVATE KEY-----\nMHcCAQEEIGsecretkeydata123456\n-----END EC PRIVATE KEY-----';
    const rawMsg = `Authorization: Bearer eyJhbGciOi.secret.jwt | Basic dXNlcjpwYXNz | ${rawPem}`;
    const safeMsg = redactText(rawMsg);
    assert.equal(safeMsg.includes('eyJhbGciOi'), false);
    assert.equal(safeMsg.includes('dXNlcjpwYXNz'), false);
    assert.equal(safeMsg.includes('MHcCAQEEIGsecretkeydata123456'), false);

    const safeUrl = redactUrl('https://admin:topsecret@cluster.local:6443/api?token=abc12345&limit=50');
    assert.equal(safeUrl.includes('topsecret'), false);
    assert.equal(safeUrl.includes('abc12345'), false);
    assert.ok(safeUrl.includes('limit=50'));

    const safeHeaders = redactHeaders({ Authorization: 'Bearer secret-xyz', Accept: 'application/json' });
    assert.equal(safeHeaders.Authorization, '[REDACTED]');
    assert.equal(safeHeaders.Accept, 'application/json');

    const safeErr = redactErrorMessage(new Error('Failed with my-runtime-secret-token'), ['my-runtime-secret-token']);
    assert.equal(safeErr.includes('my-runtime-secret-token'), false);

    // Layer 3: Redacted structured worker logger (including nested Secret/ExecCredential under non-sensitive wrapper keys)
    const logLines: string[] = [];
    const logger = createWorkerLogger((line) => logLines.push(line));
    const execCredObj = {
      apiVersion: 'client.authentication.k8s.io/v1',
      kind: 'ExecCredential',
      status: {
        token: 'exec-nested-secret-tok',
        clientKeyData: '-----BEGIN PRIVATE KEY-----\nnestedKeyData\n-----END PRIVATE KEY-----',
      },
    };
    logger.error('Request failed with Bearer secret-log-token-123', {
      resource: secretObj,
      body: execCredObj,
      headers: { authorization: 'Bearer nested-token-456' },
    });
    assert.equal(logLines.length, 1);
    assert.equal(logLines[0]!.includes('secret-log-token-123'), false);
    assert.equal(logLines[0]!.includes('nested-token-456'), false);
    assert.equal(logLines[0]!.includes('c3VwZXItc2VjcmV0'), false);
    assert.equal(logLines[0]!.includes('YWRtaW4='), false);
    assert.equal(logLines[0]!.includes('plaintext-secret-999'), false);
    assert.equal(logLines[0]!.includes('exec-nested-secret-tok'), false);
    assert.equal(logLines[0]!.includes('nestedKeyData'), false);
    // Preserves Secret metadata & key names under non-sensitive wrapper key `resource`
    assert.ok(logLines[0]!.includes('"name":"prod-secret"'));
    assert.ok(logLines[0]!.includes('"dbPass":"[REDACTED]"'));
    assert.ok(logLines[0]!.includes('"user":"[REDACTED]"'));
  });
});
