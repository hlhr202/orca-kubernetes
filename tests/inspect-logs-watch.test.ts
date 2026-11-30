import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Disposable } from 'orca/host';
import type { OrcaWorkerApi, PanelHandleContext } from 'orca/worker';
import {
  MAX_PUSH_BATCH_BYTES,
  MAX_RESPONSE_BYTES,
  type ApiResponse,
  type BootstrapPayload,
  type DiagnosticsSummary,
  type StreamEventPayload,
} from '../src/protocol.ts';
import type {
  ClusterInfoDto,
  ConfigKeyDataDto,
  EventsFollowResponse,
  EventsQueryResponse,
  ExplainResultDto,
  PodLogsCatchupResponse,
  PodLogsStartResponse,
  PodLogsTargetsResponse,
  ResourceDescribeDto,
  ResourceDocumentDto,
  ResourceGetSummaryDto,
  WatchDeltaItem,
  WatchItemDto,
  WatchListResponse,
} from '../src/shared/inspect-types.ts';
import activateWorker, { deactivate as deactivateWorker } from '../src/worker/main.ts';
import { KubectlCliAdapter } from '../src/worker/k8s/cli-adapter.ts';
import { InspectService } from '../src/worker/k8s/inspect-service.ts';
import { LogSessionManager } from '../src/worker/k8s/log-session.ts';
import { K8sTransport, K8sTransportError } from '../src/worker/k8s/transport.ts';
import { MAX_ACTIVE_WATCHES, WatchStreamManager } from '../src/worker/k8s/watch-manager.ts';
import { AuthResolver } from '../src/worker/kubeconfig/auth.ts';
import { KubeconfigLoader, type KubeconfigSnapshot } from '../src/worker/kubeconfig/loader.ts';
import { createTempFixtureDir, MockK8sServer, type TempFixtureDir } from './k8s-server-fixture.ts';

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Phase 2: Inspection, Config/Secret Keys, Pod Logs, Events & Live Watch', () => {
  let server: MockK8sServer;
  let fixture: TempFixtureDir;
  let loader: KubeconfigLoader;
  let authResolver: AuthResolver;
  let transport: K8sTransport;
  let cliAdapter: KubectlCliAdapter;
  let inspectService: InspectService;
  let snapshot: KubeconfigSnapshot;
  let kcPath: string;
  let kubectlShimPath: string;

  before(async () => {
    server = new MockK8sServer();
    await server.start();
    fixture = await createTempFixtureDir('orca-k8s-p2-');

    kcPath = await fixture.writeFile(
      'kubeconfig.yaml',
      `
apiVersion: v1
kind: Config
current-context: dev-cluster
clusters:
  - name: dev
    cluster:
      server: ${server.url}
      certificate-authority-data: ${Buffer.from(server.pki.caCertPem, 'utf8').toString('base64')}
  - name: staging
    cluster:
      server: ${server.url}
      certificate-authority-data: ${Buffer.from(server.pki.caCertPem, 'utf8').toString('base64')}
contexts:
  - name: dev-cluster
    context:
      cluster: dev
      user: dev-user
      namespace: default
  - name: staging-cluster
    context:
      cluster: staging
      user: dev-user
      namespace: default
users:
  - name: dev-user
    user:
      token: dev-token-p2
`
    );

    kubectlShimPath = await fixture.createKubectlShim('bin/kubectl-shim');

    loader = new KubeconfigLoader();
    snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });
    authResolver = new AuthResolver({ loader });
    transport = new K8sTransport({ authResolver });
    cliAdapter = new KubectlCliAdapter();
    inspectService = new InspectService({ transport, cliAdapter });
  });

  after(async () => {
    cliAdapter.close();
    transport.close();
    await server.stop();
    await fixture.cleanup();
  });

  it('Load enforces UID-pinned refresh (409 RESOURCE_CHANGED), Secret masking, and 820 KiB IPC DTO cap', async () => {
    server.reset();
    server.faults = {};

    // 1. Load Pod as YAML & JSON
    const podDoc = await inspectService.loadResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      format: 'yaml',
    });
    assert.equal(podDoc.kind, 'Pod');
    assert.equal(podDoc.name, 'web-1');
    assert.equal(podDoc.uid, 'pod-web-1');
    assert.equal(podDoc.maskedSecret, false);
    assert.ok(podDoc.yaml.includes('name: web-1'));
    assert.ok(podDoc.json.includes('"name": "web-1"'));

    // 2. UID-pinned refresh succeeds when UID matches
    const sameUidDoc = await inspectService.loadResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      expectedUid: 'pod-web-1',
    });
    assert.equal(sameUidDoc.uid, 'pod-web-1');

    // 3. UID-pinned refresh rejects replaced Pod with 409 RESOURCE_CHANGED
    server.faults.podWeb1UidOverride = 'pod-web-1-replaced';
    await assert.rejects(
      () =>
        inspectService.loadResource(snapshot, {
          context: 'dev-cluster',
          resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
          expectedUid: 'pod-web-1',
        }),
      (err: unknown) =>
        err instanceof K8sTransportError &&
        err.code === 'RESOURCE_CHANGED' &&
        err.statusCode === 409
    );
    server.faults.podWeb1UidOverride = undefined;

    // 4. Secret manifest masks data & stringData completely
    const secretDoc = await inspectService.loadResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Secret', plural: 'secrets', version: 'v1', group: '', name: 'db-creds', namespace: 'default' },
      format: 'yaml',
    });
    assert.equal(secretDoc.maskedSecret, true);
    const serialized = JSON.stringify(secretDoc);
    assert.equal(serialized.includes('SUPER_SECRET_PW_999'), false);
    assert.equal(serialized.includes('TOP_SECRET_API_KEY_888'), false);
    assert.equal(serialized.includes(Buffer.from('SUPER_SECRET_PW_999').toString('base64')), false);
    assert.ok(secretDoc.yaml.includes('[REDACTED]'));

    // 5. Enforces IPC DTO budget cap on small configured budget
    const cappedInspect = new InspectService({ transport, cliAdapter, maxIpcResponseBytes: 900 });
    const cappedDoc = await cappedInspect.loadResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
    });
    assert.equal(cappedDoc.truncated, true);
    assert.ok(Buffer.byteLength(JSON.stringify(cappedDoc), 'utf8') <= 900);
  });

  it('supports Get, Describe (API + kubectl shim + missing binary), Cluster Info, and Explain (OpenAPI cache + kubectl shim)', async () => {
    server.reset();
    server.faults = {};
    inspectService.clearCache();

    // 1. Get (single object & branch list)
    const getSingle = await inspectService.getResourceSummary(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      nodeKind: 'pod',
    });
    assert.equal(getSingle.rows.length, 1);
    assert.equal(getSingle.rows[0]?.cells.name, 'web-1');
    assert.equal(getSingle.rows[0]?.cells.ready, '1/1');

    const getList = await inspectService.getResourceSummary(snapshot, {
      context: 'dev-cluster',
      resource: { subgroupKey: 'deployments' },
      nodeKind: 'subgroup',
      namespace: 'default',
    });
    assert.ok(getList.rows.some((r) => r.cells.name === 'web'));

    // 2. Describe via API (metadata, spec, status/conditions, app/init/ephemeral containers, related events)
    const descApi = await inspectService.describeResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
    });
    assert.equal(descApi.source, 'api');
    const secIds = descApi.sections.map((s) => s.id);
    assert.deepEqual(secIds, ['metadata', 'spec', 'status', 'containers', 'events']);
    const containersSec = descApi.sections.find((s) => s.id === 'containers')!;
    assert.deepEqual(
      containersSec.table?.rows.map((r) => ({ name: r.cells.name, cat: r.cells.category })),
      [
        { name: 'init-db', cat: 'init' },
        { name: 'nginx', cat: 'app' },
        { name: 'debugger', cat: 'ephemeral' },
      ]
    );
    assert.equal(descApi.relatedEvents.length, 2);
    assert.equal(descApi.relatedEvents[0]?.reason, 'BackOff');
    assert.equal(descApi.relatedEvents[0]?.count, 4);

    // Describe on Secret masks values
    const descSecret = await inspectService.describeResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Secret', plural: 'secrets', version: 'v1', group: '', name: 'db-creds', namespace: 'default' },
    });
    assert.equal(JSON.stringify(descSecret).includes('SUPER_SECRET_PW_999'), false);

    // 3. Describe via fixed-argument kubectl shim (redacts Bearer token, passes existing KUBECONFIG via env, no rawText duplication)
    const descCli = await inspectService.describeResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      useKubectl: true,
      kubectlPath: kubectlShimPath,
    });
    assert.equal(descCli.source, 'kubectl');
    assert.equal(descCli.rawText, undefined, 'kubectl describe must not duplicate stdout into rawText');
    const cliText = descCli.sections[0]?.text ?? '';
    assert.ok(cliText.includes('Name: web-1'));
    assert.equal(cliText.includes('SHIM_SECRET_TOKEN_999'), false);
    assert.ok(cliText.includes('[REDACTED]'));
    assert.ok(cliText.includes(kcPath));

    // Missing kubectl binary returns UNAVAILABLE cleanly
    await assert.rejects(
      () =>
        inspectService.describeResource(snapshot, {
          context: 'dev-cluster',
          resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
          useKubectl: true,
          kubectlPath: '/nonexistent/kubectl-missing-binary',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'UNAVAILABLE'
    );

    // Empty existingSources must refuse to invoke kubectl (never falling back to host ~/.kube/config)
    const emptySnapshot: KubeconfigSnapshot = { ...snapshot, existingSources: [] };
    await assert.rejects(
      () =>
        cliAdapter.describe(
          emptySnapshot,
          'dev-cluster',
          { kind: 'pods', name: 'web-1', namespace: 'default' },
          { kubectlPath: kubectlShimPath }
        ),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'UNAVAILABLE'
    );

    // Leading '-' option injection strictly rejected
    await assert.rejects(
      () =>
        cliAdapter.describe(
          snapshot,
          'dev-cluster',
          { kind: '--kubeconfig=/etc/passwd', name: 'web-1', namespace: 'default' },
          { kubectlPath: kubectlShimPath }
        ),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
    );
    await assert.rejects(
      () => cliAdapter.explain(snapshot, 'dev-cluster', '--server=https://evil', { kubectlPath: kubectlShimPath }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
    );

    // Oversized Describe (API annotation + kubectl) & Explain (kubectl) obey maxIpcResponseBytes strictly
    const cappedInspect = new InspectService({ transport, cliAdapter, maxIpcResponseBytes: 900 });
    const cappedApiDesc = await cappedInspect.describeResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'annotated-pod', namespace: 'default' },
    });
    assert.ok(Buffer.byteLength(JSON.stringify(cappedApiDesc), 'utf8') <= 900);

    const cappedCliDesc = await cappedInspect.describeResource(snapshot, {
      context: 'dev-cluster',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      useKubectl: true,
      kubectlPath: kubectlShimPath,
    });
    assert.ok(Buffer.byteLength(JSON.stringify(cappedCliDesc), 'utf8') <= 900);

    const cappedCliExplain = await cappedInspect.explainResource(snapshot, {
      context: 'dev-cluster',
      fieldPath: 'pod.spec',
      useKubectl: true,
      kubectlPath: kubectlShimPath,
    });
    assert.equal(cappedCliExplain.description, '', 'kubectl explain must not duplicate stdout into description');
    assert.ok(Buffer.byteLength(JSON.stringify(cappedCliExplain), 'utf8') <= 900);

    // CRD definition Load & Describe route to /apis/apiextensions.k8s.io/v1/customresourcedefinitions/<crdName>
    const crdDefRef = {
      crdName: 'widgets.alpha.example.io',
      name: 'widgets.alpha.example.io',
      plural: 'widgets',
      group: 'alpha.example.io',
      version: 'v1',
      kind: 'Widget',
      namespaced: true,
    };
    const crdLoaded = await inspectService.loadResource(snapshot, {
      context: 'dev-cluster',
      resource: crdDefRef,
    });
    assert.equal(crdLoaded.name, 'widgets.alpha.example.io');
    assert.equal(crdLoaded.uid, 'crd-uid-alpha');

    const crdDescribed = await inspectService.describeResource(snapshot, {
      context: 'dev-cluster',
      resource: crdDefRef,
    });
    assert.equal(crdDescribed.name, 'widgets.alpha.example.io');
    assert.equal(crdDescribed.uid, 'crd-uid-alpha');

    // 4. Cluster Info
    const clusterInfo = await inspectService.getClusterInfo(snapshot, 'dev-cluster');
    assert.equal(clusterInfo.gitVersion, 'v1.31.2');
    assert.equal(clusterInfo.apiGroupsCount, 3);
    assert.deepEqual(clusterInfo.coreApiVersions, ['v1']);

    // 5. Explain via OpenAPI v2 (cached on second call) + kubectl shim
    const reqsBeforeExplain = server.requests.length;
    const explainSpec = await inspectService.explainResource(snapshot, {
      context: 'dev-cluster',
      fieldPath: 'pod.spec',
    });
    assert.equal(explainSpec.source, 'openapi');
    assert.equal(explainSpec.kind, 'Pod');
    assert.ok(explainSpec.fields.some((f) => f.name === 'containers' && f.required === true));
    const reqsAfterFirstExplain = server.requests.length;
    assert.equal(reqsAfterFirstExplain - reqsBeforeExplain, 1);

    const explainContainers = await inspectService.explainResource(snapshot, {
      context: 'dev-cluster',
      fieldPath: 'pod.spec.containers',
    });
    assert.equal(server.requests.length, reqsAfterFirstExplain, 'OpenAPI schema should be cached');
    assert.ok(explainContainers.fields.some((f) => f.name === 'image'));

    const explainCli = await inspectService.explainResource(snapshot, {
      context: 'dev-cluster',
      fieldPath: 'pod.spec',
      useKubectl: true,
      kubectlPath: kubectlShimPath,
    });
    assert.equal(explainCli.source, 'kubectl');
    assert.ok(explainCli.rawText?.includes('FIELD: spec <PodSpec>'));
  });

  it('ConfigMap & Secret key inspection distinguishes value, empty, absent, binary, decode_error and enforces UID pin', async () => {
    server.reset();
    server.faults = {};

    // ConfigMap states
    const cmVal = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'ConfigMap',
      name: 'edge-config',
      namespace: 'default',
      key: 'normal.txt',
    });
    assert.equal(cmVal.state, 'value');
    assert.equal(cmVal.value, 'hello world');
    assert.equal(cmVal.isSecret, false);

    const cmEmpty = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'ConfigMap',
      name: 'edge-config',
      namespace: 'default',
      key: 'empty.txt',
    });
    assert.equal(cmEmpty.state, 'empty');
    assert.equal(cmEmpty.byteLength, 0);

    const cmAbsent = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'ConfigMap',
      name: 'edge-config',
      namespace: 'default',
      key: 'does-not-exist',
    });
    assert.equal(cmAbsent.state, 'absent');

    const cmBinary = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'ConfigMap',
      name: 'edge-config',
      namespace: 'default',
      key: 'blob.bin',
    });
    assert.equal(cmBinary.state, 'binary');
    assert.equal(cmBinary.byteLength, 6);
    assert.equal(cmBinary.value, undefined);

    const cmBadB64 = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'ConfigMap',
      name: 'edge-config',
      namespace: 'default',
      key: 'bad.b64',
    });
    assert.equal(cmBadB64.state, 'decode_error');

    // Secret states
    const secVal = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'Secret',
      name: 'edge-secret',
      namespace: 'default',
      key: 'text',
      expectedUid: 'sec-edge-1',
    });
    assert.equal(secVal.state, 'value');
    assert.equal(secVal.isSecret, true);
    assert.equal(secVal.value, 'SECRET_PLAIN_VALUE_42');

    const secEmpty = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'Secret',
      name: 'edge-secret',
      namespace: 'default',
      key: 'empty',
    });
    assert.equal(secEmpty.state, 'empty');

    const secAbsent = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'Secret',
      name: 'edge-secret',
      namespace: 'default',
      key: 'missing-key',
    });
    assert.equal(secAbsent.state, 'absent');

    const secBinary = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'Secret',
      name: 'edge-secret',
      namespace: 'default',
      key: 'bin',
    });
    assert.equal(secBinary.state, 'binary');
    assert.equal(secBinary.byteLength, 4);
    assert.equal(secBinary.value, undefined);

    const secCorrupt = await inspectService.loadConfigKeyData(snapshot, {
      context: 'dev-cluster',
      kind: 'Secret',
      name: 'edge-secret',
      namespace: 'default',
      key: 'corrupt',
    });
    assert.equal(secCorrupt.state, 'decode_error');

    // UID mismatch rejects with 409 RESOURCE_CHANGED
    await assert.rejects(
      () =>
        inspectService.loadConfigKeyData(snapshot, {
          context: 'dev-cluster',
          kind: 'Secret',
          name: 'edge-secret',
          namespace: 'default',
          key: 'text',
          expectedUid: 'old-uid',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'RESOURCE_CHANGED'
    );

    // Oversized ConfigMap/Secret key rejects with TOO_LARGE instead of silently truncating
    const tinyBudgetInspect = new InspectService({ transport, cliAdapter, maxIpcResponseBytes: 120 });
    await assert.rejects(
      () =>
        tinyBudgetInspect.loadConfigKeyData(snapshot, {
          context: 'dev-cluster',
          kind: 'Secret',
          name: 'edge-secret',
          namespace: 'default',
          key: 'text',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'TOO_LARGE'
    );
  });

  it('LogSessionManager discovers Pod/Job targets, redacts tokens, coalesces into 150ms <=180 KiB batches, supports catchup, and refuses 3xx', async () => {
    server.reset();
    server.faults = {};
    const emitted: StreamEventPayload[] = [];

    const logManager = new LogSessionManager({
      transport,
      emitStream: (p) => emitted.push(p),
      batchIntervalMs: 150,
    });

    try {
      // 1. Target discovery: Pod (app/init/ephemeral) + Job (matching pods)
      const podTargets = await logManager.listLogTargets(snapshot, {
        context: 'dev-cluster',
        resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      });
      assert.equal(podTargets.pods.length, 1);
      assert.deepEqual(
        podTargets.pods[0]!.containers.map((c) => `${c.name}:${c.category}`),
        ['nginx:app', 'init-db:init', 'debugger:ephemeral']
      );

      const jobTargets = await logManager.listLogTargets(snapshot, {
        context: 'dev-cluster',
        resource: { kind: 'Job', plural: 'jobs', version: 'v1', group: 'batch', name: 'migrate', namespace: 'default' },
      });
      assert.deepEqual(jobTargets.pods.map((p) => p.name), ['migrate-xyz']);

      // 2. Non-follow snapshot with timestamps + previous + token redaction
      const snap = await logManager.startLogs(snapshot, {
        context: 'dev-cluster',
        namespace: 'default',
        podName: 'web-1',
        container: 'nginx',
        tailLines: 50,
        sinceSeconds: 120,
        timestamps: true,
        previous: true,
        follow: false,
      });
      assert.equal(snap.done, true);
      assert.ok(snap.lines.some((l) => l.includes('[previous]') && l.includes('starting web-1/nginx')));
      assert.equal(snap.lines.join('\n').includes('SUPER_LEAKED_LOG_TOKEN_12345'), false);
      assert.ok(snap.lines.some((l) => l.includes('[REDACTED]')));

      // Verify query params were sent cleanly
      const logReq = server.requests.at(-1)!;
      assert.equal(logReq.searchParams.container, 'nginx');
      assert.equal(logReq.searchParams.tailLines, '50');
      assert.equal(logReq.searchParams.sinceSeconds, '120');
      assert.equal(logReq.searchParams.timestamps, 'true');
      assert.equal(logReq.searchParams.previous, 'true');

      // 3. Burst follow stream verifies 150ms coalescing, <=180 KiB / <=200 lines per push, and cursor catch-up
      emitted.length = 0;
      server.faults.logBurstLines = 450;
      server.faults.logBurstLinePadding = 900; // ~410 KiB total across 450 lines

      const started = await logManager.startLogs(snapshot, {
        context: 'dev-cluster',
        namespace: 'default',
        podName: 'web-1',
        container: 'nginx',
        follow: true,
      });
      assert.equal(started.follow, true);

      // Wait for coalesced batches to drain
      await wait(600);
      assert.ok(emitted.length >= 2 && emitted.length <= 8, `Expected bounded coalesced batches, got ${emitted.length}`);
      let totalPushedLines = 0;
      for (const batch of emitted) {
        assert.equal(batch.kind, 'log');
        const bytes = Buffer.byteLength(JSON.stringify(batch), 'utf8');
        assert.ok(bytes <= MAX_PUSH_BATCH_BYTES, `Batch ${bytes} exceeded ${MAX_PUSH_BATCH_BYTES}`);
        assert.ok((batch.lines?.length ?? 0) <= 200, 'Each batch must be <= 200 lines');
        totalPushedLines += batch.lines?.length ?? 0;
      }
      assert.equal(totalPushedLines, 450);
      assert.equal(emitted.at(-1)?.done, true);

      // Cursor catch-up returns lines after cursor
      const catchup = logManager.catchupLogs(started.sessionId, 445);
      assert.equal(catchup.lines.length, 5);
      assert.equal(catchup.seq, 450);

      // Aborting initiating RPC AbortController AFTER follow log resolves must NOT kill the live stream
      server.faults = { logKeepOpen: true };
      const rpcAbort = new AbortController();
      const followLive = await logManager.startLogs(
        snapshot,
        {
          context: 'dev-cluster',
          namespace: 'default',
          podName: 'web-1',
          container: 'nginx',
          follow: true,
        },
        rpcAbort.signal
      );
      rpcAbort.abort();
      await wait(60);
      assert.equal(logManager.activeCount(), 1, 'Follow log stream must survive initiating RPC signal abort');
      assert.equal(logManager.stopLogs(followLive.sessionId), true);
      assert.equal(logManager.activeCount(), 0);

      // Bounded pending queue marks truncated during extreme burst
      const boundedEmitted: StreamEventPayload[] = [];
      const boundedLogMgr = new LogSessionManager({
        transport,
        emitStream: (p) => boundedEmitted.push(p),
        batchIntervalMs: 60,
        maxPendingLines: 15,
      });
      server.faults = { logBurstLines: 80, logBurstLinePadding: 10 };
      await boundedLogMgr.startLogs(snapshot, {
        context: 'dev-cluster',
        namespace: 'default',
        podName: 'web-1',
        container: 'nginx',
        follow: true,
      });
      await wait(140);
      assert.ok(boundedEmitted.some((b) => b.truncated === true), 'Overflowing pending queue must mark truncated');
      boundedLogMgr.stopAll();

      // 4. openStream strictly refuses 3xx redirects
      server.faults = { redirectPath: '/api/v1/namespaces/default/pods/web-1/log' };
      await assert.rejects(
        () =>
          logManager.startLogs(snapshot, {
            context: 'dev-cluster',
            namespace: 'default',
            podName: 'web-1',
            container: 'nginx',
            follow: false,
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'REDIRECT_REFUSED'
      );
    } finally {
      server.faults = {};
      logManager.stopAll();
      assert.equal(logManager.activeCount(), 0);
    }
  });

  it('WatchStreamManager handles Events, Add/Delete Watch, MAX_ACTIVE_WATCHES, 410 resync, and notifyOnWorkloadFailure', async () => {
    server.reset();
    server.faults = { watchKeepOpen: true };
    const emitted: StreamEventPayload[] = [];
    const alerts: Array<{ title: string; body: string; status: string }> = [];
    let notifyEnabled = true;

    const watchManager = new WatchStreamManager({
      transport,
      emitStream: (p) => emitted.push(p),
      isNotifyOnWorkloadFailure: () => notifyEnabled,
      notifyWorkloadFailure: (a) => alerts.push({ title: a.title, body: a.body, status: a.status }),
      batchIntervalMs: 30,
      baseBackoffMs: 25,
      maxBackoffMs: 100,
    });

    try {
      // 1. listEvents preserves count, timestamps, descending sort order, and listResourceVersion
      const evList = await watchManager.listEvents(snapshot, {
        context: 'dev-cluster',
        namespace: 'default',
      });
      assert.equal(evList.events.length, 2);
      assert.equal(evList.events[0]?.reason, 'BackOff');
      assert.equal(evList.events[0]?.count, 4);
      assert.equal(evList.events[1]?.reason, 'Scheduled');
      assert.ok(evList.listResourceVersion);

      // 2. followEvents streams live events & idempotently reuses active events watch on same scope
      const evFollow = await watchManager.followEvents(snapshot, {
        context: 'dev-cluster',
        namespace: 'default',
        resourceVersion: evList.listResourceVersion,
      });
      const evFollowAgain = await watchManager.followEvents(snapshot, {
        context: 'dev-cluster',
        namespace: 'default',
        resourceVersion: evList.listResourceVersion,
      });
      assert.equal(evFollowAgain.watchId, evFollow.watchId, 'followEvents must reuse active events watch cleanly');
      await wait(80);
      const eventStreams = emitted.filter((e) => e.streamId === evFollow.watchId && e.kind === 'events');
      assert.ok(eventStreams.length >= 1);
      const evDeltas = (eventStreams[0]!.items ?? []) as WatchDeltaItem[];
      assert.equal(evDeltas[0]?.event?.reason, 'Unhealthy');
      assert.equal(evDeltas[0]?.event?.count, 2);
      assert.equal(watchManager.deleteWatch(evFollow.watchId), true);

      // Aborting initiating RPC AbortController AFTER watch.add resolves must NOT kill the watch stream
      const watchRpcAbort = new AbortController();
      const survivedWatch = await watchManager.addWatch(
        snapshot,
        {
          context: 'dev-cluster',
          targetKind: 'object',
          label: 'Pod/web-1',
          namespace: 'default',
          nodeKind: 'pod',
          resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
        },
        watchRpcAbort.signal
      );
      watchRpcAbort.abort();
      await wait(60);
      assert.equal(watchManager.activeCount(), 1, 'Watch stream must survive initiating RPC signal abort');
      assert.equal(watchManager.deleteWatch(survivedWatch.watchId), true);

      // 3. 410 Gone watch expiry triggers automatic resync from fresh list resourceVersion
      emitted.length = 0;
      server.reset();
      server.faults = { watch410OnRv: 'stale-rv-1', watchKeepOpen: true };
      const resyncWatch = await watchManager.addWatch(snapshot, {
        context: 'dev-cluster',
        targetKind: 'branch',
        label: 'Pods (default)',
        namespace: 'default',
        nodeKind: 'subgroup',
        resource: { subgroupKey: 'pods' },
        resourceVersion: 'stale-rv-1',
      });

      await wait(140);
      const resyncEvents = emitted.filter((e) => e.streamId === resyncWatch.watchId);
      assert.ok(resyncEvents.some((e) => e.expired === true), 'Should signal 410 expired state');
      const watchRequests = server.requests.filter((r) => r.searchParams.watch === 'true');
      assert.ok(watchRequests.length >= 2, 'Watch must resync and reconnect with fresh resourceVersion');
      assert.equal(watchRequests[0]?.searchParams.resourceVersion, 'stale-rv-1');
      assert.notEqual(watchRequests[1]?.searchParams.resourceVersion, 'stale-rv-1');
      assert.equal(watchManager.deleteWatch(resyncWatch.watchId), true);

      // 4. Workload failure notification fires on CrashLoopBackOff transition when enabled
      alerts.length = 0;
      notifyEnabled = true;
      server.faults = { watchEmitPodFailure: true, watchKeepOpen: true };
      const podWatch = await watchManager.addWatch(snapshot, {
        context: 'dev-cluster',
        targetKind: 'object',
        label: 'Pod/web-1',
        namespace: 'default',
        nodeKind: 'pod',
        resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      });
      await wait(80);
      assert.equal(alerts.length, 1);
      assert.ok(alerts[0]!.body.includes('CrashLoopBackOff'));

      // Duplicate watch target cleanly rejected with CONFLICT
      await assert.rejects(
        () =>
          watchManager.addWatch(snapshot, {
            context: 'dev-cluster',
            targetKind: 'object',
            label: 'Pod/web-1',
            namespace: 'default',
            nodeKind: 'pod',
            resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'CONFLICT'
      );

      // 5. Enforces MAX_ACTIVE_WATCHES = 8
      const branchSubgroups = [
        'deployments',
        'statefulsets',
        'daemonsets',
        'jobs',
        'cronjobs',
        'services',
        'endpoints',
      ] as const;
      for (const sub of branchSubgroups) {
        await watchManager.addWatch(snapshot, {
          context: 'dev-cluster',
          targetKind: 'branch',
          label: sub,
          namespace: 'default',
          nodeKind: 'subgroup',
          resource: { subgroupKey: sub },
        });
      }
      assert.equal(watchManager.activeCount(), MAX_ACTIVE_WATCHES);

      await assert.rejects(
        () =>
          watchManager.addWatch(snapshot, {
            context: 'dev-cluster',
            targetKind: 'branch',
            label: 'ingresses',
            namespace: 'default',
            nodeKind: 'subgroup',
            resource: { subgroupKey: 'ingresses' },
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'CONFLICT'
      );
      assert.equal(watchManager.deleteWatch(podWatch.watchId), true);
    } finally {
      server.faults = {};
      watchManager.stopAll();
      assert.equal(watchManager.activeCount(), 0);
    }
  });

  it('wires all 15 Phase 2 worker IPC operations, zero Secret value logging, and automatic teardown on context switch & deactivate', async () => {
    server.reset();
    server.faults = { watchKeepOpen: true, watchEmitPodFailure: true };

    const panelHandlers = new Map<string, (input: unknown, ctx: PanelHandleContext) => Promise<unknown>>();
    const postedStreams: StreamEventPayload[] = [];
    const notifications: Array<Record<string, unknown>> = [];
    const workerLogs: string[] = [];
    const settingsStore = new Map<string, unknown>([
      ['kubeconfigPath', kcPath],
      ['kubectlPath', kubectlShimPath],
      ['notifyOnWorkloadFailure', true],
      ['enableWatchStream', true],
    ]);

    const mockOrca = {
      api: { major: 1, minor: 10 },
      host: {
        has: (method: string) => method === 'statusBar.update' || method === 'notifications.show',
        call: async (method: string, params?: unknown) => {
          if (method === 'notifications.show' && params && typeof params === 'object') {
            notifications.push(params as Record<string, unknown>);
          }
          return undefined as never;
        },
      },
      panels: {
        handle: (name: string, handler: (input: unknown, ctx: PanelHandleContext) => Promise<unknown>): Disposable => {
          panelHandlers.set(name, handler);
          return { dispose: () => panelHandlers.delete(name) };
        },
        post: (event: string, payload: unknown) => {
          if (event === 'k8s:stream') {
            postedStreams.push(payload as StreamEventPayload);
          }
        },
      },
      commands: {
        register: (): Disposable => ({ dispose: () => {} }),
      },
      settings: {
        get: async <T>(key: string) => settingsStore.get(key) as T | undefined,
        set: async (key: string, value: unknown) => {
          settingsStore.set(key, value);
        },
        onDidChange: (): Disposable => ({ dispose: () => {} }),
      },
      storage: {
        get: async () => undefined,
        set: async () => {},
        delete: async () => {},
        keys: async () => [],
        onDidChange: (): Disposable => ({ dispose: () => {} }),
      },
      log: (line: string) => {
        workerLogs.push(line);
      },
    } as unknown as OrcaWorkerApi;

    await activateWorker(mockOrca);

    const ctx: PanelHandleContext = {
      panel: { id: 'p-p2', panelId: 'kubernetes' },
      signal: new AbortController().signal,
    };

    try {
      const bootRes = (await panelHandlers.get('k8s:bootstrap')!({}, ctx)) as ApiResponse<BootstrapPayload>;
      assert.equal(bootRes.ok, true);
      if (!bootRes.ok) throw new Error('bootstrap failed');
      const epoch = bootRes.data.identityEpoch;
      const opFn = panelHandlers.get('k8s:op')!;
      const diagFn = panelHandlers.get('k8s:diagnostics')!;

      const callOp = <T>(op: string, params: Record<string, unknown> = {}) =>
        opFn({ op, identityEpoch: epoch, context: 'dev-cluster', namespace: 'default', params }, ctx) as Promise<ApiResponse<T>>;

      // inspect.load, inspect.get, inspect.describe, inspect.clusterInfo, inspect.explain, inspect.loadConfigKey
      const loadRes = await callOp<ResourceDocumentDto>('inspect.load', {
        resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      });
      assert.equal(loadRes.ok, true);

      const getRes = await callOp<ResourceGetSummaryDto>('inspect.get', {
        nodeKind: 'subgroup',
        resource: { subgroupKey: 'pods' },
      });
      assert.equal(getRes.ok, true);

      const descRes = await callOp<ResourceDescribeDto>('inspect.describe', {
        resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      });
      assert.equal(descRes.ok, true);

      const ciRes = await callOp<ClusterInfoDto>('inspect.clusterInfo', {});
      assert.equal(ciRes.ok, true);

      const expRes = await callOp<ExplainResultDto>('inspect.explain', { fieldPath: 'pod.spec' });
      assert.equal(expRes.ok, true);

      const keyRes = await callOp<ConfigKeyDataDto>('inspect.loadConfigKey', {
        kind: 'Secret',
        name: 'edge-secret',
        namespace: 'default',
        key: 'text',
      });
      assert.equal(keyRes.ok, true);
      if (keyRes.ok) assert.equal(keyRes.data.value, 'SECRET_PLAIN_VALUE_42');

      // Zero Secret values logged to orca.log
      assert.equal(workerLogs.join('\n').includes('SECRET_PLAIN_VALUE_42'), false);

      // logs.targets, logs.start, logs.catchup, logs.stop
      const targetsRes = await callOp<PodLogsTargetsResponse>('logs.targets', {
        resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      });
      assert.equal(targetsRes.ok, true);

      server.faults.logKeepOpen = true;
      const logStartRes = await callOp<PodLogsStartResponse>('logs.start', {
        podName: 'web-1',
        container: 'nginx',
        follow: true,
      });
      assert.equal(logStartRes.ok, true);
      const logSessionId = logStartRes.ok ? logStartRes.data.sessionId : '';

      const catchupRes = await callOp<PodLogsCatchupResponse>('logs.catchup', {
        sessionId: logSessionId,
        afterSeq: 0,
      });
      assert.equal(catchupRes.ok, true);

      // events.list, events.follow, watch.add, watch.list
      const evListRes = await callOp<EventsQueryResponse>('events.list', { namespace: 'default' });
      assert.equal(evListRes.ok, true);

      const evFollowRes = await callOp<EventsFollowResponse>('events.follow', { namespace: 'default' });
      assert.equal(evFollowRes.ok, true);

      const watchAddRes = await callOp<WatchItemDto>('watch.add', {
        targetKind: 'object',
        label: 'Pod/web-1',
        nodeKind: 'pod',
        resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      });
      assert.equal(watchAddRes.ok, true);

      await wait(220);
      assert.ok(postedStreams.length >= 1, 'Expected coalesced k8s:stream events');
      assert.ok(notifications.length >= 1, 'Expected workload failure notification via notifications.show');
      assert.equal('severity' in notifications[0]!, false, 'notifications.show must use strict NotificationShowParams');

      const watchListRes = await callOp<WatchListResponse>('watch.list', {});
      assert.equal(watchListRes.ok, true);
      if (watchListRes.ok) assert.equal(watchListRes.data.watches.length, 2);

      // Disabling enableWatchStream stops active watches and emits stopped stream notices
      const settingsFn = panelHandlers.get('k8s:settings.set')!;
      await settingsFn({ enableWatchStream: false }, ctx);
      const diagAfterDisableWatch = (await diagFn({}, ctx)) as ApiResponse<DiagnosticsSummary>;
      assert.equal(diagAfterDisableWatch.ok, true);
      if (diagAfterDisableWatch.ok) {
        assert.equal(diagAfterDisableWatch.data.activeWatches, 0);
      }
      assert.ok(
        postedStreams.some((s) => s.kind === 'watch' && s.status === 'stopped' && s.done === true),
        'Disabling enableWatchStream must notify panels with stopped stream event'
      );
      await settingsFn({ enableWatchStream: true }, ctx);

      // Re-add one watch so context switch teardown checks both activeWatches and activeLogStreams
      const watchAgain = await callOp<WatchItemDto>('watch.add', {
        targetKind: 'object',
        label: 'Pod/web-1',
        nodeKind: 'pod',
        resource: { kind: 'Pod', plural: 'pods', version: 'v1', group: '', name: 'web-1', namespace: 'default' },
      });
      assert.equal(watchAgain.ok, true);

      const diagBeforeSwitch = (await diagFn({}, ctx)) as ApiResponse<DiagnosticsSummary>;
      assert.equal(diagBeforeSwitch.ok, true);
      if (diagBeforeSwitch.ok) {
        assert.equal(diagBeforeSwitch.data.activeWatches, 1);
        assert.equal(diagBeforeSwitch.data.activeLogStreams, 1);
      }

      // Context switch rotates identityEpoch and automatically tears down active logs & watches
      const switchRes = (await opFn(
        { op: 'clusters.selectContext', params: { context: 'staging-cluster' } },
        ctx
      )) as ApiResponse<unknown>;
      assert.equal(switchRes.ok, true);

      const diagAfterSwitch = (await diagFn({}, ctx)) as ApiResponse<DiagnosticsSummary>;
      assert.equal(diagAfterSwitch.ok, true);
      if (diagAfterSwitch.ok) {
        assert.equal(diagAfterSwitch.data.activeWatches, 0);
        assert.equal(diagAfterSwitch.data.activeLogStreams, 0);
      }

      // Cleanup calls remain valid even after stopAll
      const stopRes = await opFn({ op: 'logs.stop', params: { sessionId: logSessionId } }, ctx) as ApiResponse<{ stopped: boolean }>;
      assert.equal(stopRes.ok, true);
      const delRes = await opFn({ op: 'watch.delete', params: { watchId: 'nonexistent' } }, ctx) as ApiResponse<{ deleted: boolean }>;
      assert.equal(delRes.ok, true);
    } finally {
      server.faults = {};
      await deactivateWorker();
    }
  });
});
