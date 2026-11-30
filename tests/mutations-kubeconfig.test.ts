import assert from 'node:assert/strict';
import { readFile, stat, symlink } from 'node:fs/promises';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { parse as parseYaml } from 'yaml';
import type { Disposable, HostApi, SettingsApi, StorageApi } from 'orca/host';
import type { OrcaWorkerApi, PanelHandleContext } from 'orca/worker';
import {
  type ApiResponse,
  type BootstrapPayload,
} from '../src/protocol.ts';
import type {
  ConfigKeyMutateResult,
  DeleteContextPlanDto,
  DeleteNamespaceResult,
  DeleteResourceResult,
  KubeconfigMutationResult,
  MultiDocOperationResult,
  MultiDocPreviewResponse,
  MutationResourceResult,
  SetKubeconfigPathsResult,
  UploadChunkResult,
} from '../src/shared/mutation-types.ts';
import { QueryCoordinator } from '../src/worker/k8s/coordinator.ts';
import { K8sTransport, K8sTransportError } from '../src/worker/k8s/transport.ts';
import { AuthResolver } from '../src/worker/kubeconfig/auth.ts';
import { KubeconfigLoader } from '../src/worker/kubeconfig/loader.ts';
import { KubeconfigMutationService } from '../src/worker/mutations/kubeconfig-mutations.ts';
import { ResourceMutationService } from '../src/worker/mutations/resource-mutations.ts';
import { PayloadStagingStore } from '../src/worker/mutations/staging.ts';
import { WriteGate, WRITE_OPERATIONS, isWriteOperation } from '../src/worker/mutations/write-gate.ts';
import activateWorker, { deactivate as deactivateWorker } from '../src/worker/main.ts';
import { createWorkerLogger } from '../src/worker/security/logs.ts';
import { createTempFixtureDir, MockK8sServer, type TempFixtureDir } from './k8s-server-fixture.ts';

function buildSyntheticKubeconfig(params: {
  serverUrl: string;
  caPath: string;
  token: string;
  currentContext?: string;
  contextName?: string;
  clusterName?: string;
  userName?: string;
  namespace?: string;
  extraContexts?: Array<{ name: string; cluster: string; user: string; namespace?: string }>;
  extraClusters?: Array<{ name: string; server: string; caPath: string }>;
  extraUsers?: Array<{ name: string; token: string }>;
}): string {
  const ctxName = params.contextName ?? 'dev-ctx';
  const clusterName = params.clusterName ?? 'dev-cluster';
  const userName = params.userName ?? 'dev-user';
  const clusters = [
    {
      name: clusterName,
      cluster: { server: params.serverUrl, 'certificate-authority': params.caPath },
    },
    ...(params.extraClusters ?? []).map((c) => ({
      name: c.name,
      cluster: { server: c.server, 'certificate-authority': c.caPath },
    })),
  ];
  const users = [
    { name: userName, user: { token: params.token } },
    ...(params.extraUsers ?? []).map((u) => ({ name: u.name, user: { token: u.token } })),
  ];
  const contexts = [
    {
      name: ctxName,
      context: {
        cluster: clusterName,
        user: userName,
        ...(params.namespace ? { namespace: params.namespace } : {}),
      },
    },
    ...(params.extraContexts ?? []).map((c) => ({
      name: c.name,
      context: {
        cluster: c.cluster,
        user: c.user,
        ...(c.namespace ? { namespace: c.namespace } : {}),
      },
    })),
  ];

  const lines: string[] = [
    'apiVersion: v1',
    'kind: Config',
    `current-context: ${params.currentContext ?? ctxName}`,
    'clusters:',
  ];
  for (const c of clusters) {
    lines.push(`  - name: ${c.name}`);
    lines.push('    cluster:');
    lines.push(`      server: ${c.cluster.server}`);
    lines.push(`      certificate-authority: ${c.cluster['certificate-authority']}`);
  }
  lines.push('users:');
  for (const u of users) {
    lines.push(`  - name: ${u.name}`);
    lines.push('    user:');
    lines.push(`      token: ${u.user.token}`);
  }
  lines.push('contexts:');
  for (const ctx of contexts) {
    lines.push(`  - name: ${ctx.name}`);
    lines.push('    context:');
    lines.push(`      cluster: ${ctx.context.cluster}`);
    lines.push(`      user: ${ctx.context.user}`);
    if (ctx.context.namespace) {
      lines.push(`      namespace: ${ctx.context.namespace}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function createMockWorkerHarness(initialSettings: Record<string, unknown> = {}) {
  const panelHandlers = new Map<string, (input: unknown, ctx: PanelHandleContext) => Promise<unknown>>();
  const postedEvents: Array<{ event: string; payload: unknown }> = [];
  const settingsMap = new Map<string, unknown>(Object.entries(initialSettings));
  const storageMap = new Map<string, unknown>();
  const logs: string[] = [];

  const noopDisposable: Disposable = { dispose: () => {} };

  const host: HostApi = {
    has: (method: string) => method === 'statusBar.update' || method === 'notifications.show',
    call: async () => undefined as never,
  };
  const settings: SettingsApi = {
    get: async <T = unknown>(key: string) => settingsMap.get(key) as T | undefined,
    set: async (key: string, value: unknown) => {
      settingsMap.set(key, value);
    },
    onDidChange: () => noopDisposable,
  };
  const storage: StorageApi = {
    get: async <T = unknown>(key: string) => storageMap.get(key) as T | undefined,
    set: async (key: string, value: unknown) => {
      storageMap.set(key, value);
    },
    delete: async (key: string) => {
      storageMap.delete(key);
    },
    keys: async () => [...storageMap.keys()],
    onDidChange: () => noopDisposable,
  };

  const orca: OrcaWorkerApi = {
    api: { major: 1, minor: 10 },
    host,
    panels: {
      handle: (name: string, handler: (input: unknown, ctx: PanelHandleContext) => Promise<unknown>) => {
        panelHandlers.set(name, handler);
        return { dispose: () => panelHandlers.delete(name) };
      },
      post: (event: string, payload: unknown) => {
        postedEvents.push({ event, payload });
      },
    } as OrcaWorkerApi['panels'],
    commands: {
      register: () => noopDisposable,
    },
    storage,
    settings,
    log: (msg: string) => {
      logs.push(msg);
    },
  };

  const ctx: PanelHandleContext = {
    panel: { id: 'p-m3', panelId: 'kubernetes' },
    signal: new AbortController().signal,
  };

  return {
    orca,
    panelHandlers,
    postedEvents,
    settingsMap,
    logs,
    ctx,
    callBootstrap: async (input: unknown = {}) =>
      (await panelHandlers.get('k8s:bootstrap')!(input, ctx)) as ApiResponse<BootstrapPayload>,
    callOp: async <T>(input: unknown) =>
      (await panelHandlers.get('k8s:op')!(input, ctx)) as ApiResponse<T>,
    callSettings: async (patch: unknown) =>
      (await panelHandlers.get('k8s:settings.set')!(patch, ctx)) as ApiResponse<unknown>,
  };
}

describe('Phase 3: WriteGate, Resource/Workload Mutations, Staging & Atomic Kubeconfig Management', () => {
  const mockServer = new MockK8sServer({
    enableStatefulMutations: true,
    expectedBearerToken: 'TEST_MUTATION_BEARER_TOKEN_001',
  });
  let fixtures: TempFixtureDir;
  let caPath: string;
  let kubeconfigPath: string;

  before(async () => {
    await mockServer.start();
    fixtures = await createTempFixtureDir('orca-k8s-p3-');
    caPath = await fixtures.writeFile('ca.crt', mockServer.pki.caCertPem, 0o600);
    kubeconfigPath = await fixtures.writeFile(
      'kubeconfig.yaml',
      buildSyntheticKubeconfig({
        serverUrl: mockServer.url,
        caPath,
        token: 'TEST_MUTATION_BEARER_TOKEN_001',
        contextName: 'dev-ctx',
        clusterName: 'dev-cluster',
        userName: 'dev-user',
        namespace: 'default',
      }),
      0o600
    );
  });

  after(async () => {
    await deactivateWorker();
    await mockServer.stop();
    await fixtures.cleanup();
  });

  it('enforces WriteGate allowlist, readOnlyMode (403), identityEpoch (410), in-flight dedupe (409), confirmation tokens, zero retries & cache invalidation', async () => {
    mockServer.reset();
    const loader = new KubeconfigLoader();
    const authResolver = new AuthResolver({ loader });
    const transport = new K8sTransport({ authResolver });
    const coordinator = new QueryCoordinator();
    const logs: string[] = [];
    const logger = createWorkerLogger((line) => logs.push(line));
    const snapshot = await loader.discover({ settingsKubeconfigPath: kubeconfigPath });

    let readOnly = false;
    let currentEpoch = snapshot.identityEpoch;
    const gate = new WriteGate({
      isReadOnly: () => readOnly,
      getCurrentEpoch: () => currentEpoch,
      coordinator,
      logger,
    });

    assert.ok(WRITE_OPERATIONS.includes('mutations.apply'));
    assert.equal(isWriteOperation('mutations.delete'), true);
    assert.equal(isWriteOperation('inspect.load'), false);

    // 1. Static allowlist rejection
    await assert.rejects(
      () =>
        gate.execute({
          op: 'not.allowed' as never,
          clientEpoch: currentEpoch,
          dedupeKey: 'k1',
          targetLabel: 'bad',
          run: async () => 'nope',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'FORBIDDEN'
    );

    // 2. readOnlyMode blocks all mutations (403 FORBIDDEN)
    readOnly = true;
    await assert.rejects(
      () =>
        gate.execute({
          op: 'mutations.scale',
          clientEpoch: currentEpoch,
          dedupeKey: 'scale-ro',
          targetLabel: 'Deployment default/web',
          run: async () => 'nope',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'FORBIDDEN' && err.statusCode === 403
    );
    readOnly = false;

    // 3. Stale or missing identityEpoch rejected (410 EXPIRED)
    await assert.rejects(
      () =>
        gate.execute({
          op: 'mutations.apply',
          clientEpoch: 'k8s-stale-epoch',
          dedupeKey: 'apply-stale',
          targetLabel: 'Deployment default/web',
          run: async () => 'nope',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'EXPIRED' && err.statusCode === 410
    );

    // 4. Exact confirmation name & time-limited single-use confirmation token
    await assert.rejects(
      () =>
        gate.execute({
          op: 'mutations.delete',
          clientEpoch: currentEpoch,
          dedupeKey: 'del-wrong',
          targetLabel: 'Pod default/web-1',
          requireConfirmName: 'web-1',
          confirmName: 'web-2',
          run: async () => 'nope',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
    );

    const token = gate.issueConfirmationToken('mutations.scale', 'tok-target');
    const tokOk = await gate.execute({
      op: 'mutations.scale',
      clientEpoch: currentEpoch,
      dedupeKey: 'tok-target',
      targetLabel: 'Deployment default/web',
      confirmationToken: token,
      run: async () => 'ok',
    });
    assert.equal(tokOk, 'ok');
    // Replaying same single-use token must fail (410 EXPIRED)
    await assert.rejects(
      () =>
        gate.execute({
          op: 'mutations.scale',
          clientEpoch: currentEpoch,
          dedupeKey: 'tok-target',
          targetLabel: 'Deployment default/web',
          confirmationToken: token,
          run: async () => 'replay',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'EXPIRED'
    );

    // 5. Concurrent identical mutation deduplication (409 CONFLICT)
    let releaseFirst!: () => void;
    const firstPromise = gate.execute({
      op: 'mutations.scale',
      clientEpoch: currentEpoch,
      dedupeKey: 'same-dep',
      targetLabel: 'Deployment default/web',
      run: async () => {
        await new Promise<void>((r) => {
          releaseFirst = r;
        });
        return 'done';
      },
    });
    await assert.rejects(
      () =>
        gate.execute({
          op: 'mutations.scale',
          clientEpoch: currentEpoch,
          dedupeKey: 'same-dep',
          targetLabel: 'Deployment default/web',
          run: async () => 'dup',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'CONFLICT' && err.statusCode === 409
    );
    releaseFirst();
    assert.equal(await firstPromise, 'done');

    // 6. QueryCoordinator invalidation happens ONLY on confirmed success (not on failed writes)
    await coordinator.execute(
      { cacheKey: 'scopeA:k1', scopeKey: 'scopeA:pods' },
      async () => ({ items: ['cached'] })
    );
    assert.equal(coordinator.size(), 1);
    await assert.rejects(
      () =>
        gate.execute({
          op: 'mutations.apply',
          clientEpoch: currentEpoch,
          dedupeKey: 'fail-no-inval',
          targetLabel: 'Pod default/web-1',
          invalidateScopes: ['scopeA'],
          extraSecrets: ['TOP_SECRET_VALUE_999'],
          run: async () => {
            throw new K8sTransportError('UNAVAILABLE', 'Boom with TOP_SECRET_VALUE_999', 503);
          },
        }),
      (err: unknown) =>
        err instanceof K8sTransportError &&
        err.code === 'UNAVAILABLE' &&
        !err.message.includes('TOP_SECRET_VALUE_999') &&
        err.message.includes('[REDACTED]')
    );
    assert.equal(coordinator.size(), 1, 'Failed write must not invalidate cache');
    assert.equal(logs.some((l) => l.includes('TOP_SECRET_VALUE_999')), false, 'Secret must never appear in audit logs');

    await gate.execute({
      op: 'mutations.apply',
      clientEpoch: currentEpoch,
      dedupeKey: 'ok-inval',
      targetLabel: 'Pod default/web-1',
      invalidateScopes: ['scopeA'],
      run: async () => 'updated',
    });
    assert.equal(coordinator.size(), 0, 'Confirmed write must immediately invalidate scope cache');

    // 7. Zero automatic retries on writes (503 and 401 each sent strictly ONCE; 401 invalidates auth cache without replay)
    mockServer.mutations.faults.failWriteStatus = 503;
    const beforeCount = mockServer.mutations.mutationRequests.length;
    await assert.rejects(
      () =>
        transport.requestMutate(snapshot, 'dev-ctx', {
          method: 'PATCH',
          path: '/apis/apps/v1/namespaces/default/deployments/web/scale',
          body: { spec: { replicas: 3 } },
          contentType: 'application/merge-patch+json',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'UNAVAILABLE'
    );
    assert.equal(mockServer.mutations.mutationRequests.length - beforeCount, 1, 'Must never retry failed write');
    mockServer.mutations.faults.failWriteStatus = undefined;

    mockServer.faults.fail401Count = 1;
    const reqsBefore401 = mockServer.requests.length;
    await assert.rejects(
      () =>
        transport.requestMutate(snapshot, 'dev-ctx', {
          method: 'POST',
          path: '/api/v1/namespaces/default/configmaps',
          body: { apiVersion: 'v1', kind: 'ConfigMap', metadata: { name: 'no-replay' } },
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'UNAUTHORIZED'
    );
    assert.equal(mockServer.requests.length - reqsBefore401, 1, '401 on write must invalidate auth cache WITHOUT replaying');

    transport.close();
  });

  it('supports chunked >60 KiB staging, TTL expiry, 16-doc cap, 1 MiB doc cap, local realpath/symlink checks & sequential multi-doc outcomes', async () => {
    mockServer.reset();
    let fakeNow = 1_000_000;
    const staging = new PayloadStagingStore({ now: () => fakeNow });

    // >60 KiB chunk rejected
    assert.throws(
      () =>
        staging.uploadChunk({
          uploadId: 'oversized-chunk',
          chunkIndex: 0,
          totalChunks: 1,
          chunk: 'x'.repeat(61 * 1024),
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'TOO_LARGE'
    );

    // Valid multi-chunk upload (>65 KiB total) + peek does NOT consume + TTL expiry
    const bigValue = 'V'.repeat(70 * 1024);
    const largeCmYaml = [
      'apiVersion: v1',
      'kind: ConfigMap',
      'metadata:',
      '  name: large-cm',
      '  namespace: default',
      'data:',
      `  big: "${bigValue}"`,
      '',
    ].join('\n');
    const c1 = largeCmYaml.slice(0, 40_000);
    const c2 = largeCmYaml.slice(40_000);
    const up1 = staging.uploadChunk({ uploadId: 'cm_big_1', chunkIndex: 0, totalChunks: 2, chunk: c1 });
    assert.equal(up1.complete, false);
    const up2 = staging.uploadChunk({ uploadId: 'cm_big_1', chunkIndex: 1, totalChunks: 2, chunk: c2 });
    assert.equal(up2.complete, true);
    assert.equal(staging.peek('cm_big_1'), largeCmYaml);
    assert.equal(staging.consume('cm_big_1'), largeCmYaml);
    assert.throws(
      () => staging.consume('cm_big_1'),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'EXPIRED'
    );

    // TTL expiry after 2 minutes
    staging.uploadChunk({ uploadId: 'ttl_test', chunkIndex: 0, totalChunks: 1, chunk: 'hello' });
    fakeNow += 121_000;
    assert.throws(
      () => staging.peek('ttl_test'),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'EXPIRED'
    );

    // Wire service to test multi-doc preview/apply/create/delete + file path symlink checks
    const loader = new KubeconfigLoader();
    const authResolver = new AuthResolver({ loader });
    const transport = new K8sTransport({ authResolver });
    const coordinator = new QueryCoordinator();
    const logger = createWorkerLogger(() => {});
    const snapshot = await loader.discover({ settingsKubeconfigPath: kubeconfigPath });
    const writeGate = new WriteGate({
      isReadOnly: () => false,
      getCurrentEpoch: () => snapshot.identityEpoch,
      coordinator,
      logger,
    });
    const svc = new ResourceMutationService({ transport, writeGate, staging });

    // >16 docs rejected
    const seventeenDocs = Array.from({ length: 17 }, (_, i) =>
      `apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: cm-${i}\n  namespace: default\n`
    ).join('---\n');
    await assert.rejects(
      () => svc.previewMultiDoc(snapshot, { context: 'dev-ctx', yaml: seventeenDocs }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'TOO_LARGE'
    );

    // >1 MiB single doc rejected
    const hugeSingleDoc = `apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: huge\ndata:\n  blob: "${'A'.repeat(1_050_000)}"\n`;
    await assert.rejects(
      () => svc.previewMultiDoc(snapshot, { context: 'dev-ctx', yaml: hugeSingleDoc }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'TOO_LARGE'
    );

    // Directory path and dangling symlink rejected; regular file symlink accepted
    await assert.rejects(
      () => svc.previewMultiDoc(snapshot, { context: 'dev-ctx', filePath: fixtures.dir }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
    );
    const danglingLink = path.join(fixtures.dir, 'dangling-manifest.yaml');
    await symlink(path.join(fixtures.dir, 'does-not-exist.yaml'), danglingLink);
    await assert.rejects(
      () => svc.previewMultiDoc(snapshot, { context: 'dev-ctx', filePath: danglingLink }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
    );

    const multiYaml = [
      'apiVersion: v1',
      'kind: ConfigMap',
      'metadata:',
      '  name: batch-cm-1',
      '  namespace: default',
      'data:',
      '  a: "1"',
      '---',
      'apiVersion: v1',
      'kind: ConfigMap',
      'metadata:',
      '  name: batch-cm-2',
      '  namespace: default',
      'data:',
      '  b: "2"',
    ].join('\n');
    const manifestFile = await fixtures.writeFile('batch.yaml', multiYaml, 0o600);
    const manifestSymlink = path.join(fixtures.dir, 'batch-link.yaml');
    await symlink(manifestFile, manifestSymlink);

    const preview = await svc.previewMultiDoc(snapshot, {
      context: 'dev-ctx',
      filePath: manifestSymlink,
    });
    assert.equal(preview.source, 'file');
    assert.equal(preview.totalDocuments, 2);
    assert.equal(preview.validCount, 2);

    // Execute Create File; inject failure on second doc to verify sequential per-doc outcomes without rollback
    mockServer.mutations.faults.failWriteStatus = 500;
    mockServer.mutations.faults.failWritePaths = new Set(['/api/v1/namespaces/default/configmaps/batch-cm-2']);
    // For POST collection, both hit /api/v1/namespaces/default/configmaps; test partial fail via duplicate existing object
    mockServer.mutations.faults.failWriteStatus = undefined;
    mockServer.mutations.faults.failWritePaths = undefined;
    mockServer.mutations.put('/api/v1/namespaces/default/configmaps/batch-cm-2', {
      apiVersion: 'v1',
      kind: 'ConfigMap',
      metadata: { name: 'batch-cm-2', namespace: 'default', uid: 'cm-dup', resourceVersion: '99' },
    });

    const createRes = await svc.executeMultiDoc(
      snapshot,
      'create',
      { context: 'dev-ctx', filePath: manifestSymlink, confirmed: true },
      snapshot.identityEpoch
    );
    assert.equal(createRes.total, 2);
    assert.equal(createRes.succeeded, 1);
    assert.equal(createRes.failed, 1);
    assert.equal(createRes.outcomes[0]?.ok, true);
    assert.equal(createRes.outcomes[0]?.action, 'created');
    assert.equal(createRes.outcomes[1]?.ok, false);
    assert.equal(createRes.outcomes[1]?.errorCode, 'CONFLICT');
    // First doc remains created (never rolled back!)
    assert.ok(mockServer.mutations.get('/api/v1/namespaces/default/configmaps/batch-cm-1'));

    // Apply multi-doc updates both cleanly
    const applyRes = await svc.executeMultiDoc(
      snapshot,
      'apply',
      { context: 'dev-ctx', filePath: manifestSymlink, confirmed: true },
      snapshot.identityEpoch
    );
    assert.equal(applyRes.succeeded, 2);
    assert.equal(applyRes.failed, 0);

    // Delete multi-doc with deleteNow=true passes gracePeriodSeconds=0
    const delRes = await svc.executeMultiDoc(
      snapshot,
      'delete',
      { context: 'dev-ctx', filePath: manifestSymlink, deleteNow: true, confirmed: true },
      snapshot.identityEpoch
    );
    assert.equal(delRes.succeeded, 2);
    assert.equal(delRes.outcomes[0]?.action, 'deleted-now');
    assert.equal(mockServer.mutations.get('/api/v1/namespaces/default/configmaps/batch-cm-1'), undefined);

    transport.close();
  });

  it('executes Apply, Create, Delete, Delete Now, Scale, Expose, Run CronJob Now, ConfigMap/Secret Add/Delete Key & Delete Namespace end-to-end via worker IPC with zero Secret leakage', async () => {
    mockServer.reset();
    const harness = createMockWorkerHarness({ kubeconfigPath });
    await activateWorker(harness.orca);

    const boot = await harness.callBootstrap({});
    assert.equal(boot.ok, true);
    if (!boot.ok) throw new Error('bootstrap failed');
    const epoch = boot.data.identityEpoch;

    // 1. Chunked >60 KiB Apply via mutations.uploadChunk + mutations.apply (merge + strategic + server-side)
    const bigConfig = 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: app-config\n  namespace: default\ndata:\n  log.level: debug\n  padded: "' + 'X'.repeat(65_000) + '"\n';
    const part1 = bigConfig.slice(0, 35_000);
    const part2 = bigConfig.slice(35_000);
    const upA = await harness.callOp<UploadChunkResult>({
      op: 'mutations.uploadChunk',
      identityEpoch: epoch,
      params: { uploadId: 'apply_chunk_1', chunkIndex: 0, totalChunks: 2, chunk: part1 },
    });
    assert.equal(upA.ok, true);
    const upB = await harness.callOp<UploadChunkResult>({
      op: 'mutations.uploadChunk',
      identityEpoch: epoch,
      params: { uploadId: 'apply_chunk_1', chunkIndex: 1, totalChunks: 2, chunk: part2 },
    });
    assert.equal(upB.ok, true);
    if (upB.ok) assert.equal(upB.data.complete, true);

    const applyOk = await harness.callOp<MutationResourceResult>({
      op: 'mutations.apply',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        uploadId: 'apply_chunk_1',
        expectedUid: 'cm-1',
        expectedResourceVersion: '700',
        mode: 'merge',
        confirmed: true,
      },
    });
    assert.equal(applyOk.ok, true);
    if (applyOk.ok) {
      assert.equal(applyOk.data.action, 'applied');
      assert.notEqual(applyOk.data.resourceVersion, '700');
    }

    // Stale resourceVersion rejected with 409 RESOURCE_CHANGED
    const applyDrift = await harness.callOp<MutationResourceResult>({
      op: 'mutations.apply',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        yaml: 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: app-config\n  namespace: default\ndata:\n  log.level: warn\n',
        expectedUid: 'cm-1',
        expectedResourceVersion: '700',
        mode: 'strategic',
        confirmed: true,
      },
    });
    assert.equal(applyDrift.ok, false);
    if (!applyDrift.ok) assert.equal(applyDrift.error.code, 'RESOURCE_CHANGED');

    // 2. Create (POST)
    const createOk = await harness.callOp<MutationResourceResult>({
      op: 'mutations.create',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        yaml: 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: brand-new-cm\n  namespace: default\ndata:\n  hello: world\n',
      },
    });
    assert.equal(createOk.ok, true);
    if (createOk.ok) assert.equal(createOk.data.action, 'created');

    // 3. Delete (exact name mismatch fails) & Delete Now (gracePeriodSeconds=0, NOT force delete)
    const delMismatch = await harness.callOp<DeleteResourceResult>({
      op: 'mutations.delete',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        resource: { kind: 'ConfigMap', name: 'brand-new-cm', namespace: 'default' },
        confirmName: 'wrong-name',
      },
    });
    assert.equal(delMismatch.ok, false);
    if (!delMismatch.ok) assert.equal(delMismatch.error.code, 'INVALID_PARAMS');

    const delNow = await harness.callOp<DeleteResourceResult>({
      op: 'mutations.delete',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        resource: { kind: 'ConfigMap', name: 'brand-new-cm', namespace: 'default' },
        confirmName: 'brand-new-cm',
        deleteNow: true,
      },
    });
    assert.equal(delNow.ok, true);
    if (delNow.ok) {
      assert.equal(delNow.data.action, 'deleted-now');
      assert.equal(delNow.data.gracePeriodSeconds, 0);
    }
    const delReq = mockServer.mutations.mutationRequests.find(
      (r) => r.method === 'DELETE' && r.pathname.endsWith('/brand-new-cm')
    );
    assert.ok(delReq);
    assert.equal(delReq.searchParams.gracePeriodSeconds, '0');
    assert.equal(delReq.searchParams.force, undefined);
    assert.equal((delReq.bodyJson as { gracePeriodSeconds?: number })?.gracePeriodSeconds, 0);

    // 4. Scale: Deployment, StatefulSet, ReplicaSet, ReplicationController, Job + invalid bounds & unsupported kind
    for (const target of [
      { kind: 'Deployment', name: 'web', replicas: 5 },
      { kind: 'StatefulSet', name: 'db', replicas: 3 },
      { kind: 'ReplicaSet', name: 'web-rs', replicas: 4 },
      { kind: 'ReplicationController', name: 'legacy-rc', replicas: 2 },
      { kind: 'Job', name: 'migrate', replicas: 3 },
    ]) {
      const sRes = await harness.callOp<MutationResourceResult>({
        op: 'mutations.scale',
        context: 'dev-ctx',
        identityEpoch: epoch,
        params: {
          context: 'dev-ctx',
          resource: { kind: target.kind, name: target.name, namespace: 'default' },
          replicas: target.replicas,
          confirmed: true,
        },
      });
      assert.equal(sRes.ok, true, `Scale failed for ${target.kind}: ${!sRes.ok ? sRes.error.message : ''}`);
    }
    assert.equal((mockServer.mutations.get('/apis/apps/v1/namespaces/default/deployments/web')?.spec as { replicas?: number })?.replicas, 5);
    assert.equal((mockServer.mutations.get('/apis/batch/v1/namespaces/default/jobs/migrate')?.spec as { parallelism?: number })?.parallelism, 3);

    // Out-of-bounds replicas & unsupported Pod scale rejected
    const badReplicas = await harness.callOp({
      op: 'mutations.scale',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: { context: 'dev-ctx', resource: { kind: 'Deployment', name: 'web', namespace: 'default' }, replicas: 10001, confirmed: true },
    });
    assert.equal(badReplicas.ok, false);
    const badScaleKind = await harness.callOp({
      op: 'mutations.scale',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: { context: 'dev-ctx', resource: { kind: 'Pod', name: 'web-1', namespace: 'default' }, replicas: 2, confirmed: true },
    });
    assert.equal(badScaleKind.ok, false);

    // 5. Expose: Deployment, Pod, Service + missing selector refused
    const exposeDep = await harness.callOp<MutationResourceResult>({
      op: 'mutations.expose',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        resource: { kind: 'Deployment', name: 'web', namespace: 'default' },
        serviceName: 'web-exposed',
        port: 8080,
        targetPort: 80,
        protocol: 'TCP',
        serviceType: 'NodePort',
        expectedUid: 'dep-web',
        confirmed: true,
      },
    });
    assert.equal(exposeDep.ok, true);
    const createdSvc = mockServer.mutations.get('/api/v1/namespaces/default/services/web-exposed');
    assert.ok(createdSvc);
    assert.deepEqual((createdSvc.spec as { selector?: unknown }).selector, { app: 'web' });

    const exposeNoSelector = await harness.callOp({
      op: 'mutations.expose',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        resource: { kind: 'Deployment', name: 'no-selector-dep', namespace: 'default' },
        serviceName: 'unsafe-svc',
        port: 80,
        confirmed: true,
      },
    });
    assert.equal(exposeNoSelector.ok, false);
    if (!exposeNoSelector.ok) assert.equal(exposeNoSelector.error.code, 'INVALID_PARAMS');

    // 6. Run CronJob Now: binds exact UID, ownerReferences & instantiate=manual annotation
    const cronRes = await harness.callOp<MutationResourceResult>({
      op: 'mutations.runCronJobNow',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        resource: { kind: 'CronJob', name: 'nightly', namespace: 'default' },
        jobName: 'nightly-manual-01',
        expectedUid: 'cj-1',
        confirmed: true,
      },
    });
    assert.equal(cronRes.ok, true);
    const createdJob = mockServer.mutations.get('/apis/batch/v1/namespaces/default/jobs/nightly-manual-01');
    assert.ok(createdJob);
    const jobMeta = createdJob.metadata as {
      annotations?: Record<string, string>;
      ownerReferences?: Array<{ kind?: string; name?: string; uid?: string }>;
    };
    assert.equal(jobMeta.annotations?.['cronjob.kubernetes.io/instantiate'], 'manual');
    assert.equal(jobMeta.ownerReferences?.[0]?.uid, 'cj-1');
    assert.equal(jobMeta.ownerReferences?.[0]?.kind, 'CronJob');

    // CronJob UID mismatch rejected (409 RESOURCE_CHANGED)
    const cronWrongUid = await harness.callOp({
      op: 'mutations.runCronJobNow',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        resource: { kind: 'CronJob', name: 'nightly', namespace: 'default' },
        expectedUid: 'cj-OLD-UID',
        confirmed: true,
      },
    });
    assert.equal(cronWrongUid.ok, false);
    if (!cronWrongUid.ok) assert.equal(cronWrongUid.error.code, 'RESOURCE_CHANGED');

    // 7. Add Key / Delete Key on Secret & ConfigMap: overwrite conflict, sibling preservation, base64 encoding, ZERO Secret log leakage
    const SUPER_SECRET_VAL = 'ULTRA_SECRET_API_KEY_987654321';
    const addSec = await harness.callOp<ConfigKeyMutateResult>({
      op: 'mutations.addConfigKey',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        kind: 'Secret',
        name: 'app-secret',
        namespace: 'default',
        key: 'api.key',
        value: SUPER_SECRET_VAL,
        expectedUid: 'sec-1',
        expectedResourceVersion: '710',
        confirmed: true,
      },
    });
    assert.equal(addSec.ok, true);
    const liveSec = mockServer.mutations.get('/api/v1/namespaces/default/secrets/app-secret')!;
    const secData = liveSec.data as Record<string, string>;
    assert.equal(Buffer.from(secData['api.key']!, 'base64').toString('utf8'), SUPER_SECRET_VAL);
    assert.equal(
      Buffer.from(secData.existing!, 'base64').toString('utf8'),
      'SIBLING_SECRET_VALUE',
      'Must preserve ALL sibling keys'
    );

    // Overwrite conflict when allowOverwrite !== true
    const overwriteBlocked = await harness.callOp<ConfigKeyMutateResult>({
      op: 'mutations.addConfigKey',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        kind: 'Secret',
        name: 'app-secret',
        namespace: 'default',
        key: 'api.key',
        value: 'NEW_SECRET_VAL_12345',
        allowOverwrite: false,
        confirmed: true,
      },
    });
    assert.equal(overwriteBlocked.ok, false);
    if (!overwriteBlocked.ok) {
      assert.equal(overwriteBlocked.error.code, 'CONFLICT');
      assert.equal(overwriteBlocked.error.details?.keyExists, true);
    }

    // Overwrite succeeds when explicitly confirmed with allowOverwrite: true
    const overwriteOk = await harness.callOp<ConfigKeyMutateResult>({
      op: 'mutations.addConfigKey',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        kind: 'Secret',
        name: 'app-secret',
        namespace: 'default',
        key: 'api.key',
        value: 'NEW_SECRET_VAL_12345',
        allowOverwrite: true,
        confirmed: true,
      },
    });
    assert.equal(overwriteOk.ok, true);
    if (overwriteOk.ok) assert.equal(overwriteOk.data.overwritten, true);

    // Delete Key preserves sibling keys
    const delKey = await harness.callOp<ConfigKeyMutateResult>({
      op: 'mutations.deleteConfigKey',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        kind: 'Secret',
        name: 'app-secret',
        namespace: 'default',
        key: 'api.key',
        confirmName: 'api.key',
      },
    });
    assert.equal(delKey.ok, true);
    const secAfterDel = mockServer.mutations.get('/api/v1/namespaces/default/secrets/app-secret')!;
    assert.equal('api.key' in (secAfterDel.data as Record<string, unknown>), false);
    assert.equal('existing' in (secAfterDel.data as Record<string, unknown>), true);

    // Verify ZERO Secret values ever entered worker logs
    const joinedLogs = harness.logs.join('\n');
    assert.equal(joinedLogs.includes(SUPER_SECRET_VAL), false);
    assert.equal(joinedLogs.includes('NEW_SECRET_VAL_12345'), false);
    assert.equal(joinedLogs.includes('SIBLING_SECRET_VALUE'), false);

    // 8. Delete Namespace: verifies UID, inspects active resources (reports partial 403 step separately), deletes Namespace
    mockServer.mutations.faults.forbiddenGetPaths = new Set(['/api/v1/namespaces/ephemeral-ns/secrets']);
    const delNs = await harness.callOp<DeleteNamespaceResult>({
      op: 'mutations.deleteNamespace',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: {
        context: 'dev-ctx',
        name: 'ephemeral-ns',
        confirmName: 'ephemeral-ns',
        expectedUid: 'ns-ephemeral',
      },
    });
    assert.equal(delNs.ok, true);
    if (delNs.ok) {
      assert.equal(delNs.data.deleted, true);
      assert.equal(delNs.data.activeResourceSummary.pods, 1);
      const secretsStep = delNs.data.steps.find((s) => s.step === 'inspect:secrets');
      assert.equal(secretsStep?.ok, false, 'Partial RBAC failure must be reported as separate step');
      const deleteStep = delNs.data.steps.find((s) => s.step === 'delete-namespace');
      assert.equal(deleteStep?.ok, true);
    }

    // 9. Read-only mode blocks mutations at worker IPC boundary
    await harness.callSettings({ readOnlyMode: true });
    const blockedScale = await harness.callOp({
      op: 'mutations.scale',
      context: 'dev-ctx',
      identityEpoch: epoch,
      params: { context: 'dev-ctx', resource: { kind: 'Deployment', name: 'web', namespace: 'default' }, replicas: 1, confirmed: true },
    });
    assert.equal(blockedScale.ok, false);
    if (!blockedScale.ok) assert.equal(blockedScale.error.code, 'FORBIDDEN');

    await deactivateWorker();
  });

  it('performs atomic locked synthetic kubeconfig mutations (Set Paths, Use Context, Use Namespace, Delete Context shared refs, Merge, Save + mtime/symlink checks)', async () => {
    const kcDir = await createTempFixtureDir('orca-kc-mut-');
    try {
      const kc1 = await kcDir.writeFile(
        'primary.yaml',
        buildSyntheticKubeconfig({
          serverUrl: mockServer.url,
          caPath,
          token: 'PRIMARY_TOKEN_SECRET_111',
          currentContext: 'ctx-a',
          contextName: 'ctx-a',
          clusterName: 'shared-cluster',
          userName: 'shared-user',
          namespace: 'default',
        }),
        0o600
      );
      const kc2 = await kcDir.writeFile(
        'secondary.yaml',
        buildSyntheticKubeconfig({
          serverUrl: mockServer.url,
          caPath,
          token: 'SECONDARY_TOKEN_SECRET_222',
          currentContext: 'ctx-b',
          contextName: 'ctx-b',
          clusterName: 'shared-cluster',
          userName: 'shared-user',
          namespace: 'staging',
          extraContexts: [{ name: 'ctx-solo', cluster: 'solo-cluster', user: 'solo-user', namespace: 'ops' }],
          extraClusters: [{ name: 'solo-cluster', server: mockServer.url, caPath }],
          extraUsers: [{ name: 'solo-user', token: 'SOLO_TOKEN_SECRET_333' }],
        }),
        0o600
      );

      const harness = createMockWorkerHarness({
        kubeconfigPath: `${kc1}${path.delimiter}${kc2}`,
      });
      await activateWorker(harness.orca);

      const boot1 = await harness.callBootstrap({});
      assert.equal(boot1.ok, true);
      if (!boot1.ok) throw new Error('boot1 failed');
      let epoch = boot1.data.identityEpoch;
      assert.equal(boot1.data.activeContext, 'ctx-a');
      assert.equal(boot1.data.activeNamespace, 'default');

      // 1. Set Kubeconfig: stores ordered paths only; rejects raw YAML content
      const badPaths = await harness.callOp<SetKubeconfigPathsResult>({
        op: 'kubeconfig.setPaths',
        params: { paths: ['apiVersion: v1\nkind: Config\n'] },
      });
      assert.equal(badPaths.ok, false);
      if (!badPaths.ok) assert.equal(badPaths.error.code, 'INVALID_PARAMS');

      const setPathsOk = await harness.callOp<SetKubeconfigPathsResult>({
        op: 'kubeconfig.setPaths',
        params: { paths: [kc1, kc2] },
      });
      assert.equal(setPathsOk.ok, true);
      if (setPathsOk.ok) {
        assert.deepEqual(setPathsOk.data.paths, [kc1, kc2]);
        epoch = setPathsOk.data.identityEpoch;
      }

      // 2. Use Context: updates ONLY current-context in FIRST existing file (primary.yaml), rotates epoch
      const useCtx = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.useContext',
        identityEpoch: epoch,
        params: { contextName: 'ctx-b' },
      });
      assert.equal(useCtx.ok, true);
      if (!useCtx.ok) throw new Error('useContext failed');
      assert.equal(useCtx.data.activeContext, 'ctx-b');
      assert.equal(useCtx.data.activeNamespace, 'staging');
      assert.notEqual(useCtx.data.identityEpoch, epoch);
      epoch = useCtx.data.identityEpoch;

      const primaryAfterUseCtx = parseYaml(await readFile(kc1, 'utf8')) as Record<string, unknown>;
      assert.equal(primaryAfterUseCtx['current-context'], 'ctx-b');
      const primaryStat = await stat(kc1);
      assert.equal(primaryStat.mode & 0o777, 0o600);

      // 3. Use Namespace: no-op when already 'staging' (does not touch file!)
      const secMtimeBeforeNoOp = (await stat(kc2)).mtimeMs;
      const nsNoOp = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.useNamespace',
        identityEpoch: epoch,
        params: { context: 'ctx-b', namespace: 'staging' },
      });
      assert.equal(nsNoOp.ok, true);
      if (nsNoOp.ok) {
        assert.equal(nsNoOp.data.noOp, true);
        assert.equal(nsNoOp.data.changed, false);
      }
      assert.equal((await stat(kc2)).mtimeMs, secMtimeBeforeNoOp);

      // Use Namespace to 'prod' updates ONLY secondary.yaml (the file defining ctx-b) and rotates epoch
      const primaryBeforeNs = await readFile(kc1, 'utf8');
      const nsSwitch = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.useNamespace',
        identityEpoch: epoch,
        params: { context: 'ctx-b', namespace: 'prod' },
      });
      assert.equal(nsSwitch.ok, true);
      if (!nsSwitch.ok) throw new Error('useNamespace failed');
      assert.equal(nsSwitch.data.changed, true);
      assert.equal(nsSwitch.data.activeNamespace, 'prod');
      assert.notEqual(nsSwitch.data.identityEpoch, epoch);
      epoch = nsSwitch.data.identityEpoch;
      assert.equal(await readFile(kc1, 'utf8'), primaryBeforeNs, 'Must not modify non-defining kubeconfig file');

      const secParsed = parseYaml(await readFile(kc2, 'utf8')) as {
        contexts: Array<{ name: string; context: { namespace?: string } }>;
      };
      assert.equal(secParsed.contexts.find((c) => c.name === 'ctx-b')?.context.namespace, 'prod');

      // 4. Delete Context: plan checks shared cluster/user refs; shared cluster/user MUST be preserved even if client asks to delete
      const planShared = await harness.callOp<DeleteContextPlanDto>({
        op: 'kubeconfig.planDeleteContext',
        identityEpoch: epoch,
        params: { contextName: 'ctx-b' },
      });
      assert.equal(planShared.ok, true);
      if (planShared.ok) {
        assert.equal(planShared.data.canDeleteCluster, false);
        assert.equal(planShared.data.canDeleteUser, false);
        assert.deepEqual(planShared.data.clusterSharedBy, ['ctx-a']);
        assert.deepEqual(planShared.data.userSharedBy, ['ctx-a']);
      }

      const delShared = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.deleteContext',
        identityEpoch: epoch,
        params: {
          contextName: 'ctx-b',
          confirmName: 'ctx-b',
          deleteUnusedCluster: true,
          deleteUnusedUser: true,
        },
      });
      assert.equal(delShared.ok, true);
      if (!delShared.ok) throw new Error('deleteContext shared failed');
      epoch = delShared.data.identityEpoch;
      assert.ok((delShared.data.warnings?.length ?? 0) >= 1);

      const secAfterDelShared = parseYaml(await readFile(kc2, 'utf8')) as {
        contexts: Array<{ name: string }>;
        clusters: Array<{ name: string }>;
        users: Array<{ name: string }>;
      };
      assert.equal(secAfterDelShared.contexts.some((c) => c.name === 'ctx-b'), false);
      assert.equal(secAfterDelShared.clusters.some((c) => c.name === 'shared-cluster'), true, 'Shared cluster MUST be preserved');
      assert.equal(secAfterDelShared.users.some((u) => u.name === 'shared-user'), true, 'Shared user MUST be preserved');

      // Delete unshared context `ctx-solo` with cleanup enabled removes unshared cluster & user
      const delSolo = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.deleteContext',
        identityEpoch: epoch,
        params: {
          contextName: 'ctx-solo',
          confirmName: 'ctx-solo',
          deleteUnusedCluster: true,
          deleteUnusedUser: true,
        },
      });
      assert.equal(delSolo.ok, true);
      if (!delSolo.ok) throw new Error('deleteContext solo failed');
      epoch = delSolo.data.identityEpoch;
      const secAfterSolo = parseYaml(await readFile(kc2, 'utf8')) as {
        clusters: Array<{ name: string }>;
        users: Array<{ name: string }>;
      };
      assert.equal(secAfterSolo.clusters.some((c) => c.name === 'solo-cluster'), false);
      assert.equal(secAfterSolo.users.some((u) => u.name === 'solo-user'), false);

      // 5. Merge into Kubeconfig: detects conflicts unless overwriteConflicts: true
      const incomingYaml = buildSyntheticKubeconfig({
        serverUrl: mockServer.url,
        caPath,
        token: 'MERGED_SECRET_TOKEN_444',
        contextName: 'ctx-merged',
        clusterName: 'merged-cluster',
        userName: 'merged-user',
        namespace: 'analytics',
      });
      const mergeOk = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.merge',
        identityEpoch: epoch,
        params: { yaml: incomingYaml, targetPath: kc1, confirmed: true },
      });
      assert.equal(mergeOk.ok, true);
      if (!mergeOk.ok) throw new Error('merge failed');
      assert.deepEqual(mergeOk.data.addedContexts, ['ctx-merged']);
      epoch = mergeOk.data.identityEpoch;

      // Merging same context again without overwriteConflicts fails with 409 CONFLICT
      const mergeConflict = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.merge',
        identityEpoch: epoch,
        params: { yaml: incomingYaml, targetPath: kc1, overwriteConflicts: false, confirmed: true },
      });
      assert.equal(mergeConflict.ok, false);
      if (!mergeConflict.ok) assert.equal(mergeConflict.error.code, 'CONFLICT');

      // 6. Save Kubeconfig: symlink target regular file, allowOverwrite & expectedMtimeMs drift checks
      const savedReal = await kcDir.writeFile('saved-target.yaml', incomingYaml, 0o600);
      const savedLink = path.join(kcDir.dir, 'saved-link.yaml');
      await symlink(savedReal, savedLink);

      // Existing file without allowOverwrite -> 409 CONFLICT
      const saveNoOverwrite = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.save',
        identityEpoch: epoch,
        params: { yaml: incomingYaml, targetPath: savedLink, allowOverwrite: false, confirmed: true },
      });
      assert.equal(saveNoOverwrite.ok, false);
      if (!saveNoOverwrite.ok) assert.equal(saveNoOverwrite.error.code, 'CONFLICT');

      // Wrong expectedMtimeMs -> 409 CONFLICT
      const saveMtimeConflict = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.save',
        identityEpoch: epoch,
        params: {
          yaml: incomingYaml,
          targetPath: savedLink,
          allowOverwrite: true,
          expectedMtimeMs: 12345,
          confirmed: true,
        },
      });
      assert.equal(saveMtimeConflict.ok, false);
      if (!saveMtimeConflict.ok) assert.equal(saveMtimeConflict.error.code, 'CONFLICT');

      // Correct expectedMtimeMs + allowOverwrite succeeds atomically via symlink realpath with 0o600
      const realMtime = Math.trunc((await stat(savedReal)).mtimeMs);
      const saveOk = await harness.callOp<KubeconfigMutationResult>({
        op: 'kubeconfig.save',
        identityEpoch: epoch,
        params: {
          yaml: incomingYaml,
          targetPath: savedLink,
          allowOverwrite: true,
          expectedMtimeMs: realMtime,
          confirmed: true,
        },
      });
      assert.equal(saveOk.ok, true);
      assert.equal((await stat(savedReal)).mode & 0o777, 0o600);

      // Verify ZERO kubeconfig tokens leaked into worker logs
      const allLogs = harness.logs.join('\n');
      assert.equal(allLogs.includes('PRIMARY_TOKEN_SECRET_111'), false);
      assert.equal(allLogs.includes('SECONDARY_TOKEN_SECRET_222'), false);
      assert.equal(allLogs.includes('SOLO_TOKEN_SECRET_333'), false);
      assert.equal(allLogs.includes('MERGED_SECRET_TOKEN_444'), false);

      // 7. Concurrent file lock serialization test via KubeconfigMutationService directly
      const loader = new KubeconfigLoader();
      const snap = await loader.discover({ settingsKubeconfigPath: kc1 });
      const coordinator = new QueryCoordinator();
      const writeGate = new WriteGate({
        isReadOnly: () => false,
        getCurrentEpoch: () => snap.identityEpoch,
        coordinator,
        logger: createWorkerLogger(() => {}),
      });
      const kcSvc = new KubeconfigMutationService({
        writeGate,
        staging: new PayloadStagingStore(),
        persistKubeconfigPaths: async () => snap.identityEpoch,
        onKubeconfigMutated: async () => loader.discover({ settingsKubeconfigPath: kc1 }),
      });
      const [r1, r2] = await Promise.all([
        kcSvc.useContext(snap, { contextName: 'ctx-a' }, snap.identityEpoch),
        kcSvc.useContext(snap, { contextName: 'ctx-merged' }, snap.identityEpoch),
      ]);
      assert.equal(r1.changed, true);
      assert.equal(r2.changed, true);
      const finalParsed = parseYaml(await readFile(kc1, 'utf8')) as Record<string, unknown>;
      assert.ok(finalParsed['current-context'] === 'ctx-a' || finalParsed['current-context'] === 'ctx-merged');

      await deactivateWorker();
    } finally {
      await kcDir.cleanup();
    }
  });

  it('enforces WriteGate before filePath/uploadId/YAML parsing, strips [REDACTED] on Secret Apply, rejects [REDACTED] on Secret Create, skips no-op cache invalidation & preserves primary kubeconfig on secondary non-current delete', async () => {
    mockServer.reset();
    const loader = new KubeconfigLoader();
    const authResolver = new AuthResolver({ loader });
    const transport = new K8sTransport({ authResolver });
    const coordinator = new QueryCoordinator();
    const logs: string[] = [];
    const logger = createWorkerLogger((line) => logs.push(line));
    const staging = new PayloadStagingStore();
    const snapshot = await loader.discover({ settingsKubeconfigPath: kubeconfigPath });

    let readOnly = false;
    const writeGate = new WriteGate({
      isReadOnly: () => readOnly,
      getCurrentEpoch: () => snapshot.identityEpoch,
      coordinator,
      logger,
    });
    const resSvc = new ResourceMutationService({ transport, writeGate, staging });

    // (1a) Stage an upload while writable, then enable readOnlyMode:
    // - applyManifest must return 403 FORBIDDEN WITHOUT consuming uploadId
    // - applyMultiDoc with a non-existent filePath must return 403 FORBIDDEN (NOT 404 NOT_FOUND!)
    const cmYaml = 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: ro-preserved-cm\n  namespace: default\ndata:\n  k: v\n';
    staging.uploadChunk({ uploadId: 'ro_keep_1', chunkIndex: 0, totalChunks: 1, chunk: cmYaml });

    readOnly = true;
    await assert.rejects(
      () => resSvc.createManifest(snapshot, { context: 'dev-ctx', uploadId: 'ro_keep_1' }, snapshot.identityEpoch),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'FORBIDDEN' && err.statusCode === 403
    );
    await assert.rejects(
      () =>
        resSvc.executeMultiDoc(
          snapshot,
          'apply',
          { context: 'dev-ctx', filePath: '/nonexistent/path/must-not-be-read.yaml', confirmed: true },
          snapshot.identityEpoch
        ),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'FORBIDDEN' && err.statusCode === 403
    );

    // Disable readOnlyMode -> staged uploadId is STILL present and succeeds!
    readOnly = false;
    const createdAfterRo = await resSvc.createManifest(
      snapshot,
      { context: 'dev-ctx', uploadId: 'ro_keep_1' },
      snapshot.identityEpoch
    );
    assert.equal(createdAfterRo.action, 'created');
    assert.equal(createdAfterRo.name, 'ro-preserved-cm');

    // (1b) Malformed Secret YAML parse error must NEVER echo secret value in error message or logs
    const LEAK_CANARY = 'SECRET_YAML_PARSE_CANARY_998877';
    const malformedSecretYaml = `apiVersion: v1\nkind: Secret\nmetadata:\n  name: bad-sec\ndata:\n  pwd: "${LEAK_CANARY}\n  broken: [unterminated\n`;
    const previewMalformed = await resSvc.previewMultiDoc(snapshot, { context: 'dev-ctx', yaml: malformedSecretYaml });
    assert.equal(previewMalformed.invalidCount, 1);
    assert.equal(previewMalformed.documents[0]?.error?.includes(LEAK_CANARY), false, 'Preview YAML error must never leak Secret values');

    await assert.rejects(
      () => resSvc.applyManifest(snapshot, { context: 'dev-ctx', yaml: malformedSecretYaml }, snapshot.identityEpoch),
      (err: unknown) =>
        err instanceof K8sTransportError &&
        err.code === 'INVALID_PARAMS' &&
        !err.message.includes(LEAK_CANARY)
    );
    assert.equal(logs.join('\n').includes(LEAK_CANARY), false, 'Audit logs must never leak malformed Secret YAML');

    // (2) Masked Secret guard: Create with [REDACTED] rejected; Apply with [REDACTED] strips data and preserves live Secret values!
    const redactedSecretCreateYaml = [
      'apiVersion: v1',
      'kind: Secret',
      'metadata:',
      '  name: new-redacted-sec',
      '  namespace: default',
      'data:',
      '  token: "[REDACTED]"',
    ].join('\n');
    await assert.rejects(
      () => resSvc.createManifest(snapshot, { context: 'dev-ctx', yaml: redactedSecretCreateYaml }, snapshot.identityEpoch),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
    );

    const maskedSecretEditYaml = [
      'apiVersion: v1',
      'kind: Secret',
      'metadata:',
      '  name: app-secret',
      '  namespace: default',
      '  labels:',
      '    env: updated',
      'data:',
      '  existing: "[REDACTED]"',
    ].join('\n');
    const appliedMasked = await resSvc.applyManifest(
      snapshot,
      {
        context: 'dev-ctx',
        yaml: maskedSecretEditYaml,
        expectedUid: 'sec-1',
        expectedResourceVersion: '710',
        mode: 'merge',
      },
      snapshot.identityEpoch
    );
    assert.equal(appliedMasked.action, 'applied');
    const liveSecretAfter = mockServer.mutations.get('/api/v1/namespaces/default/secrets/app-secret')!;
    assert.equal((liveSecretAfter.metadata as { labels?: Record<string, string> }).labels?.env, 'updated');
    const liveDataAfter = liveSecretAfter.data as Record<string, string>;
    assert.equal(
      Buffer.from(liveDataAfter.existing!, 'base64').toString('utf8'),
      'SIBLING_SECRET_VALUE',
      'Applying a masked Secret draft must preserve live Secret values untouched'
    );

    // (6) addConfigKey redacts sibling live Secret values if PUT error echoes them
    mockServer.mutations.faults.failWriteStatus = 500;
    mockServer.mutations.faults.failWriteMessage = 'Server crash echoing SIBLING_SECRET_VALUE and NEW_KEY_SECRET_VAL';
    await assert.rejects(
      () =>
        resSvc.addConfigKey(
          snapshot,
          {
            context: 'dev-ctx',
            kind: 'Secret',
            name: 'app-secret',
            namespace: 'default',
            key: 'another',
            value: 'NEW_KEY_SECRET_VAL',
            confirmed: true,
          },
          snapshot.identityEpoch
        ),
      (err: unknown) =>
        err instanceof K8sTransportError &&
        !err.message.includes('SIBLING_SECRET_VALUE') &&
        !err.message.includes('NEW_KEY_SECRET_VAL')
    );
    mockServer.mutations.faults.failWriteStatus = undefined;
    mockServer.mutations.faults.failWriteMessage = undefined;

    // (4 & 5) No-op useNamespace skips QueryCoordinator invalidation; deleting non-current secondary context does not rewrite primary.yaml
    const kcDir = await createTempFixtureDir('orca-kc-reg-');
    try {
      const p1 = await kcDir.writeFile(
        'primary.yaml',
        buildSyntheticKubeconfig({
          serverUrl: mockServer.url,
          caPath,
          token: 'P1_TOKEN_SECRET',
          currentContext: 'ctx-1',
          contextName: 'ctx-1',
          clusterName: 'c1',
          userName: 'u1',
          namespace: 'default',
        }),
        0o600
      );
      const p2 = await kcDir.writeFile(
        'secondary.yaml',
        buildSyntheticKubeconfig({
          serverUrl: mockServer.url,
          caPath,
          token: 'P2_TOKEN_SECRET',
          currentContext: 'ctx-2',
          contextName: 'ctx-2',
          clusterName: 'c2',
          userName: 'u2',
          namespace: 'ops',
        }),
        0o600
      );
      const multiSnap = await loader.discover({ settingsKubeconfigPath: `${p1}${path.delimiter}${p2}` });
      const kcCoord = new QueryCoordinator();
      await kcCoord.execute({ cacheKey: 'keep:1', scopeKey: 'keep' }, async () => ({ ok: true }));
      const kcGate = new WriteGate({
        isReadOnly: () => false,
        getCurrentEpoch: () => multiSnap.identityEpoch,
        coordinator: kcCoord,
        logger,
      });
      const kcSvc = new KubeconfigMutationService({
        writeGate: kcGate,
        staging,
        persistKubeconfigPaths: async () => multiSnap.identityEpoch,
        onKubeconfigMutated: async () => loader.discover({ settingsKubeconfigPath: `${p1}${path.delimiter}${p2}` }),
      });

      // No-op useNamespace MUST preserve cached QueryCoordinator entries
      const noOpRes = await kcSvc.useNamespace(
        multiSnap,
        { context: 'ctx-1', namespace: 'default' },
        multiSnap.identityEpoch
      );
      assert.equal(noOpRes.noOp, true);
      assert.equal(kcCoord.size(), 1, 'No-op useNamespace must not invalidate QueryCoordinator cache');

      // Deleting non-current context ctx-2 from secondary.yaml must NOT rewrite primary.yaml
      const primaryStatBefore = await stat(p1);
      await new Promise((r) => setTimeout(r, 15));
      const delNonCurrent = await kcSvc.deleteContext(
        multiSnap,
        { contextName: 'ctx-2', confirmName: 'ctx-2' },
        multiSnap.identityEpoch
      );
      assert.equal(delNonCurrent.changed, true);
      const primaryStatAfter = await stat(p1);
      assert.equal(primaryStatAfter.mtimeMs, primaryStatBefore.mtimeMs, 'Primary kubeconfig must not be rewritten when deleting non-current secondary context');
      assert.equal(primaryStatAfter.ino, primaryStatBefore.ino, 'Primary kubeconfig inode must stay unchanged');
    } finally {
      await kcDir.cleanup();
    }

    transport.close();
  });
});
