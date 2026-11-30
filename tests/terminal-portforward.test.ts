import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { Disposable, HostApi, SettingsApi, StorageApi } from 'orca/host';
import type { CommandContext, OrcaWorkerApi, PanelHandleContext } from 'orca/worker';
import {
  COMMAND_IDS,
  MAX_PUSH_BATCH_BYTES,
  type ApiResponse,
  type BootstrapPayload,
  type DiagnosticsSummary,
  type StreamEventPayload,
} from '../src/protocol.ts';
import type {
  DashboardStartResult,
  ExecRunResult,
  PortForwardSessionDto,
  PortForwardTargetInfo,
  TerminalReattachDto,
  TerminalSessionDto,
} from '../src/shared/session-types.ts';
import { K8sTransport, K8sTransportError } from '../src/worker/k8s/transport.ts';
import { K8sWsClient } from '../src/worker/k8s/ws-client.ts';
import { AuthResolver } from '../src/worker/kubeconfig/auth.ts';
import { KubeconfigLoader } from '../src/worker/kubeconfig/loader.ts';
import activate, { deactivate } from '../src/worker/main.ts';
import { DashboardService } from '../src/worker/sessions/dashboard-service.ts';
import { ExecService } from '../src/worker/sessions/exec-service.ts';
import { PortForwardManager } from '../src/worker/sessions/portforward-manager.ts';
import { TerminalSessionManager } from '../src/worker/sessions/terminal-manager.ts';
import {
  MockK8sServer,
  createTempFixtureDir,
  type TempFixtureDir,
} from './k8s-server-fixture.ts';

function buildKubeconfigYaml(opts: {
  serverUrl: string;
  caCertPem: string;
  clientCertPem?: string;
  clientKeyPem?: string;
  token?: string;
  contextName?: string;
}): string {
  const ctxName = opts.contextName ?? 'dev-ctx';
  const caB64 = Buffer.from(opts.caCertPem, 'utf8').toString('base64');
  const userLines: string[] = [];
  if (opts.clientCertPem && opts.clientKeyPem) {
    userLines.push(
      `      client-certificate-data: ${Buffer.from(opts.clientCertPem, 'utf8').toString('base64')}`,
      `      client-key-data: ${Buffer.from(opts.clientKeyPem, 'utf8').toString('base64')}`
    );
  }
  if (opts.token) {
    userLines.push(`      token: ${opts.token}`);
  }
  return [
    'apiVersion: v1',
    'kind: Config',
    `current-context: ${ctxName}`,
    'clusters:',
    '  - name: dev-cluster',
    '    cluster:',
    `      server: ${opts.serverUrl}`,
    `      certificate-authority-data: ${caB64}`,
    'users:',
    '  - name: dev-user',
    '    user:',
    ...(userLines.length > 0 ? userLines : ['      {}']),
    'contexts:',
    `  - name: ${ctxName}`,
    '    context:',
    '      cluster: dev-cluster',
    '      user: dev-user',
    '      namespace: default',
    '',
  ].join('\n');
}

function tcpRoundTrip(port: number, message: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: '127.0.0.1', port }, () => {
      socket.write(message);
    });
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`TCP round-trip timed out on 127.0.0.1:${port}`));
    }, 4_000);

    socket.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      clearTimeout(timer);
      socket.end();
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    socket.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function httpGetLocal(url: string): Promise<{ statusCode: number; body: string; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode ?? 0,
          body: Buffer.concat(chunks).toString('utf8'),
          headers: res.headers,
        });
      });
    });
    req.on('error', reject);
  });
}

async function waitFor(predicate: () => boolean, timeoutMs = 3_000, intervalMs = 20): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error(`Condition not met within ${timeoutMs}ms`);
}

describe('Phase 4 — Container Terminal, Exec, Port Forwarding & Dashboard Proxy', () => {
  let server: MockK8sServer;
  let tmp: TempFixtureDir;
  let kcPath: string;
  let loader: KubeconfigLoader;
  let authResolver: AuthResolver;
  let transport: K8sTransport;
  let wsClient: K8sWsClient;

  before(async () => {
    server = new MockK8sServer({
      expectedBearerToken: 'phase4-test-token',
      requireMtls: true,
    });
    await server.start();
    tmp = await createTempFixtureDir('orca-p4-');
    kcPath = await tmp.writeFile(
      'kubeconfig.yaml',
      buildKubeconfigYaml({
        serverUrl: server.url,
        caCertPem: server.pki.caCertPem,
        clientCertPem: server.pki.clientCertPem,
        clientKeyPem: server.pki.clientKeyPem,
        token: 'phase4-test-token',
      }),
      0o600
    );
    loader = new KubeconfigLoader();
    authResolver = new AuthResolver({ loader });
    transport = new K8sTransport({ authResolver });
    wsClient = new K8sWsClient({ transport });
  });

  after(async () => {
    wsClient.close();
    transport.close();
    await server.stop();
    await tmp.cleanup();
  });

  it('K8sWsClient negotiates v4.channel.k8s.io over mTLS+Bearer, replies to Ping with Pong, refuses 3xx redirects, and invalidates auth on 401 without replay', async () => {
    server.reset();
    const snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });

    // 1. Refuse 3xx redirect strictly
    server.faults.wsRedirectPath = '/api/v1/namespaces/default/pods/web-1/exec';
    await assert.rejects(
      () =>
        wsClient.connect(snapshot, 'dev-ctx', {
          path: '/api/v1/namespaces/default/pods/web-1/exec',
          query: [['container', 'nginx'], ['tty', 'true'], ['command', '/bin/sh']],
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'REDIRECT_REFUSED'
    );
    server.faults.wsRedirectPath = undefined;

    // 2. 401 returns UNAUTHORIZED without replaying handshake
    server.faults.wsFail401Count = 1;
    await assert.rejects(
      () =>
        wsClient.connect(snapshot, 'dev-ctx', {
          path: '/api/v1/namespaces/default/pods/web-1/exec',
          query: [['container', 'nginx'], ['tty', 'true'], ['command', '/bin/sh']],
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'UNAUTHORIZED'
    );
    assert.equal(server.ws.execCalls.length, 0, '401 failure must not replay the WebSocket handshake');

    // 3. Valid mTLS + Bearer upgrade + Ping/Pong + connect-only AbortSignal detach
    const connectAc = new AbortController();
    const conn = await wsClient.connect(snapshot, 'dev-ctx', {
      path: '/api/v1/namespaces/default/pods/web-1/exec',
      query: [
        ['container', 'nginx'],
        ['stdin', 'true'],
        ['stdout', 'true'],
        ['stderr', 'true'],
        ['tty', 'true'],
        ['command', '/bin/sh'],
      ],
      signal: connectAc.signal,
      detachSignalOnResolve: true,
    });
    assert.equal(conn.negotiatedProtocol, 'v4.channel.k8s.io');

    // Aborting the connect signal AFTER open must NOT tear down the live WS session
    connectAc.abort();
    assert.equal(conn.isOpen, true);

    const received: string[] = [];
    conn.onChannel((ch, data) => {
      if (ch === 1) received.push(data.toString('utf8'));
    });
    conn.start();
    conn.sendChannel(0, 'PING_ME');

    await waitFor(() => server.ws.receivedPongs.length >= 1 && received.join('').includes('PING_SENT'));
    assert.equal(server.ws.receivedPongs[0]?.toString('utf8'), 'k8s-ping');
    conn.close(1000, 'test done');
  });

  it('TerminalSessionManager enforces readOnlyMode, Pod UID & container gates, 100ms batching, resize, redaction, reattach ring buffer, exitCode & max session cap', async () => {
    server.reset();
    const snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });
    let readOnly = true;
    const streamEvents: StreamEventPayload[] = [];
    let sessionChangedCalls = 0;

    const mgr = new TerminalSessionManager({
      transport,
      wsClient,
      emitStream: (ev) => streamEvents.push(ev),
      isReadOnly: () => readOnly,
      onSessionsChanged: () => {
        sessionChangedCalls += 1;
      },
      batchIntervalMs: 100,
      maxActiveSessions: 2,
    });

    try {
      // 1. Read-Only gate blocks terminal.start (403 FORBIDDEN)
      await assert.rejects(
        () =>
          mgr.startSession(snapshot, {
            context: 'dev-ctx',
            namespace: 'default',
            podName: 'web-1',
            podUid: 'pod-web-1',
            container: 'nginx',
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'FORBIDDEN'
      );
      readOnly = false;

      // 2. Pod UID mismatch rejects with 409 RESOURCE_CHANGED
      await assert.rejects(
        () =>
          mgr.startSession(snapshot, {
            context: 'dev-ctx',
            namespace: 'default',
            podName: 'web-1',
            podUid: 'stale-uid-999',
            container: 'nginx',
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'RESOURCE_CHANGED'
      );

      // 3. Unknown container rejects with 404 NOT_FOUND
      await assert.rejects(
        () =>
          mgr.startSession(snapshot, {
            context: 'dev-ctx',
            namespace: 'default',
            podName: 'web-1',
            podUid: 'pod-web-1',
            container: 'does-not-exist',
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'NOT_FOUND'
      );

      // 4. Start interactive terminal + initial resize + explicit resize
      const session = await mgr.startSession(snapshot, {
        context: 'dev-ctx',
        namespace: 'default',
        podName: 'web-1',
        podUid: 'pod-web-1',
        container: 'nginx',
        command: ['/bin/sh'],
        cols: 90,
        rows: 30,
      });
      assert.equal(session.status, 'connected');
      assert.equal(mgr.activeCount(), 1);
      assert.ok(sessionChangedCalls >= 1);

      mgr.resize(session.sessionId, 120, 42);
      await waitFor(() => server.ws.resizes.some((r) => r.width === 120 && r.height === 42));

      // 5. Ordered stdin echo + 100ms coalesced burst + secret redaction
      mgr.sendInput(session.sessionId, 'hello-pty\n');
      mgr.sendInput(session.sessionId, 'SECRET');
      mgr.sendInput(session.sessionId, 'BURST');

      await waitFor(() => {
        const joined = streamEvents
          .filter((e) => e.streamId === session.sessionId)
          .map((e) => e.text ?? '')
          .join('');
        return joined.includes('ECHO:hello-pty') && joined.includes('chunk-39;');
      });

      const termEvents = streamEvents.filter((e) => e.streamId === session.sessionId);
      // 40 rapid burst frames + ready + echo + secret must coalesce into far fewer IPC posts
      assert.ok(termEvents.length <= 10, `Expected <=10 coalesced batches, got ${termEvents.length}`);
      for (const ev of termEvents) {
        assert.equal(ev.kind, 'terminal');
        assert.ok(Buffer.byteLength(JSON.stringify(ev), 'utf8') <= MAX_PUSH_BATCH_BYTES);
      }

      const fullOutput = termEvents.map((e) => e.text ?? '').join('');
      assert.ok(fullOutput.includes('PTY_READY(web-1/nginx)'));
      assert.ok(fullOutput.includes('ECHO:hello-pty'));
      assert.equal(fullOutput.includes('PTY_SECRET_TOKEN_987654'), false, 'PTY output must redact bearer tokens');

      // 6. Reattach returns ring-buffer snapshot & synchronized seq
      const reattached: TerminalReattachDto = mgr.reattach(session.sessionId);
      assert.equal(reattached.session.sessionId, session.sessionId);
      assert.ok(reattached.snapshot.includes('ECHO:hello-pty'));
      assert.ok(reattached.snapshot.includes('chunk-39;'));
      assert.ok(reattached.seq >= 1);

      // 7. Max active terminals cap (2)
      const s2 = await mgr.startSession(snapshot, {
        context: 'dev-ctx',
        namespace: 'default',
        podName: 'web-1',
        podUid: 'pod-web-1',
        container: 'debugger',
      });
      await assert.rejects(
        () =>
          mgr.startSession(snapshot, {
            context: 'dev-ctx',
            namespace: 'default',
            podName: 'web-1',
            podUid: 'pod-web-1',
            container: 'nginx',
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'CONFLICT'
      );

      // 8. Remote exit with non-zero exitCode 42
      mgr.sendInput(session.sessionId, 'EXIT42');
      await waitFor(() =>
        streamEvents.some((e) => e.streamId === session.sessionId && e.done === true && e.exitCode === 42)
      );
      assert.equal(mgr.activeCount(), 1);

      assert.equal(mgr.closeSession(s2.sessionId), true);
      assert.equal(mgr.activeCount(), 0);
    } finally {
      mgr.stopAll();
    }
  });

  it('ExecService enforces readOnlyMode, Pod UID, fixed command[] (zero shell interpolation), separated stdout/stderr, exact exitCode, redaction & timeout', async () => {
    server.reset();
    const snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });
    let readOnly = true;

    const execService = new ExecService({
      transport,
      wsClient,
      isReadOnly: () => readOnly,
    });

    // 1. Read-Only gate
    await assert.rejects(
      () =>
        execService.runExec(snapshot, {
          context: 'dev-ctx',
          namespace: 'default',
          podName: 'web-1',
          podUid: 'pod-web-1',
          container: 'nginx',
          command: ['echo', 'hi'],
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'FORBIDDEN'
    );
    readOnly = false;

    // 2. Reject empty/invalid command arrays
    await assert.rejects(
      () =>
        execService.runExec(snapshot, {
          context: 'dev-ctx',
          namespace: 'default',
          podName: 'web-1',
          podUid: 'pod-web-1',
          container: 'nginx',
          command: [],
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
    );

    // 3. Stale Pod UID rejected
    await assert.rejects(
      () =>
        execService.runExec(snapshot, {
          context: 'dev-ctx',
          namespace: 'default',
          podName: 'web-1',
          podUid: 'wrong-uid',
          container: 'nginx',
          command: ['echo', 'hi'],
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'RESOURCE_CHANGED'
    );

    // 4. Fixed argument array verbatim (shell metacharacters never interpolated!)
    const verbatimArgs = ['echo', '$HOME; rm -rf /', 'a && b'];
    const okRes: ExecRunResult = await execService.runExec(snapshot, {
      context: 'dev-ctx',
      namespace: 'default',
      podName: 'web-1',
      podUid: 'pod-web-1',
      container: 'nginx',
      command: verbatimArgs,
    });
    assert.equal(okRes.exitCode, 0);
    assert.equal(okRes.status, 'Success');
    assert.equal(okRes.stderr, '');
    assert.equal(okRes.stdout.trim(), `ARGV=${JSON.stringify(verbatimArgs)}`);
    const lastCall = server.ws.execCalls[server.ws.execCalls.length - 1]!;
    assert.equal(lastCall.tty, false);
    assert.equal(lastCall.stdin, false);
    assert.deepEqual(lastCall.command, verbatimArgs);

    // 5. Separated stdout/stderr & exact non-zero exitCode (42)
    const failRes = await execService.runExec(snapshot, {
      context: 'dev-ctx',
      namespace: 'default',
      podName: 'web-1',
      podUid: 'pod-web-1',
      container: 'nginx',
      command: ['stderr-fail', 'arg1', 'arg2'],
    });
    assert.equal(failRes.exitCode, 42);
    assert.equal(failRes.status, 'Failure');
    assert.equal(failRes.stdout.trim(), 'out:arg1|arg2');
    assert.equal(failRes.stderr.trim(), 'fatal: simulated container error');

    // 6. Redaction of bearer tokens in both stdout & stderr
    const redRes = await execService.runExec(snapshot, {
      context: 'dev-ctx',
      namespace: 'default',
      podName: 'web-1',
      podUid: 'pod-web-1',
      container: 'nginx',
      command: ['secret-leak'],
    });
    assert.equal(redRes.stdout.includes('SUPER_SECRET_EXEC_TOKEN_12345'), false);
    assert.equal(redRes.stderr.includes('SUPER_SECRET_EXEC_TOKEN_12345'), false);

    // 7. Bounded timeout terminates hanging exec
    await assert.rejects(
      () =>
        execService.runExec(snapshot, {
          context: 'dev-ctx',
          namespace: 'default',
          podName: 'web-1',
          podUid: 'pod-web-1',
          container: 'nginx',
          command: ['hang'],
          timeoutMs: 1_000,
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'TIMEOUT'
    );
  });

  it('PortForwardManager inspects Pod/Service/Deployment TCP ports, enforces explicit Deployment Pod selection, completes real 127.0.0.1 TCP round-trips, detects EADDRINUSE conflicts, surfaces Channel 1 errors, and stops cleanly', async () => {
    server.reset();
    const snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });
    const pfEvents: StreamEventPayload[] = [];

    const pfMgr = new PortForwardManager({
      transport,
      wsClient,
      emitStream: (ev) => pfEvents.push(ev),
    });

    try {
      // 1. Inspect Pod: skips UDP 53, prefills first TCP port 8080
      const podInfo: PortForwardTargetInfo = await pfMgr.inspectTarget(snapshot, {
        context: 'dev-ctx',
        resource: { kind: 'Pod', name: 'web-1', namespace: 'default', uid: 'pod-web-1' },
      });
      assert.equal(podInfo.requiresPodSelection, false);
      assert.equal(podInfo.defaultRemotePort, 8080);
      assert.deepEqual(
        podInfo.declaredTcpPorts.map((p) => p.port),
        [8080, 9090]
      );

      // 2. Inspect Service: skips UDP 53, prefills first TCP port 80 (named targetPort 'http')
      const svcInfo = await pfMgr.inspectTarget(snapshot, {
        context: 'dev-ctx',
        resource: { kind: 'Service', name: 'web-svc', namespace: 'default', uid: 'svc-web' },
      });
      assert.equal(svcInfo.requiresPodSelection, false);
      assert.equal(svcInfo.defaultRemotePort, 80);
      assert.equal(svcInfo.declaredTcpPorts[0]?.targetPort, 'http');

      // 3. Inspect Deployment: requires explicit Pod selection, lists backendPods
      const depInfo = await pfMgr.inspectTarget(snapshot, {
        context: 'dev-ctx',
        resource: { kind: 'Deployment', name: 'web', namespace: 'default', uid: 'dep-web' },
      });
      assert.equal(depInfo.requiresPodSelection, true);
      assert.equal(depInfo.defaultRemotePort, 8080);
      assert.ok((depInfo.backendPods ?? []).some((p) => p.name === 'web-1' && p.uid === 'pod-web-1'));

      // 4. Deployment start WITHOUT backendPodName MUST reject (never silently choose!)
      await assert.rejects(
        () =>
          pfMgr.startForward(snapshot, {
            context: 'dev-ctx',
            resource: { kind: 'Deployment', name: 'web', namespace: 'default', uid: 'dep-web' },
            remotePort: 8080,
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'INVALID_PARAMS'
      );

      // 5. Deployment start with mismatched backendPodUid rejects with RESOURCE_CHANGED
      await assert.rejects(
        () =>
          pfMgr.startForward(snapshot, {
            context: 'dev-ctx',
            resource: { kind: 'Deployment', name: 'web', namespace: 'default', uid: 'dep-web' },
            remotePort: 8080,
            backendPodName: 'web-1',
            backendPodUid: 'wrong-pod-uid',
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'RESOURCE_CHANGED'
      );

      // 6. Pod Port Forward + real 127.0.0.1 TCP round-trip + port conflict (EADDRINUSE) + Channel 1 error
      const podSession: PortForwardSessionDto = await pfMgr.startForward(snapshot, {
        context: 'dev-ctx',
        resource: { kind: 'Pod', name: 'web-1', namespace: 'default', uid: 'pod-web-1' },
        remotePort: 8080,
      });
      assert.equal(podSession.localHost, '127.0.0.1');
      assert.ok(podSession.localPort > 0);
      assert.equal(podSession.status, 'active');

      const podEcho = await tcpRoundTrip(podSession.localPort, 'hello-pod');
      assert.equal(podEcho, 'PF[web-1:8080]:hello-pod');

      // Starting another forward on the SAME localPort returns CONFLICT (EADDRINUSE)
      await assert.rejects(
        () =>
          pfMgr.startForward(snapshot, {
            context: 'dev-ctx',
            resource: { kind: 'Pod', name: 'web-1', namespace: 'default', uid: 'pod-web-1' },
            remotePort: 9090,
            localPort: podSession.localPort,
          }),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'CONFLICT'
      );

      // Trigger remote Channel 1 error and verify it surfaces in session.lastError & stream event
      await new Promise<void>((resolve) => {
        const sock = net.createConnection({ host: '127.0.0.1', port: podSession.localPort }, () => {
          sock.write('ERR_CH1');
        });
        sock.once('close', () => resolve());
        sock.once('error', () => resolve());
      });
      await waitFor(() =>
        pfEvents.some((e) => e.streamId === podSession.sessionId && Boolean(e.error?.includes('connection refused')))
      );

      // 7. Service Port Forward resolving named targetPort 'http' -> Pod port 8080
      const svcSession = await pfMgr.startForward(snapshot, {
        context: 'dev-ctx',
        resource: { kind: 'Service', name: 'web-svc', namespace: 'default', uid: 'svc-web' },
        remotePort: 80,
      });
      assert.equal(svcSession.podName, 'web-1');
      assert.equal(svcSession.podRemotePort, 8080);
      const svcEcho = await tcpRoundTrip(svcSession.localPort, 'hello-svc');
      assert.equal(svcEcho, 'PF[web-1:8080]:hello-svc');

      // 8. Deployment Port Forward with explicit backendPodName + backendPodUid
      const depSession = await pfMgr.startForward(snapshot, {
        context: 'dev-ctx',
        resource: { kind: 'Deployment', name: 'web', namespace: 'default', uid: 'dep-web' },
        remotePort: 9090,
        backendPodName: 'web-1',
        backendPodUid: 'pod-web-1',
      });
      const depEcho = await tcpRoundTrip(depSession.localPort, 'hello-dep');
      assert.equal(depEcho, 'PF[web-1:9090]:hello-dep');
      assert.equal(pfMgr.activeCount(), 3);

      // 9. Explicit Stop tears down listener cleanly
      const stopped = await pfMgr.stopForward(podSession.sessionId);
      assert.equal(stopped, true);
      assert.equal(pfMgr.activeCount(), 2);
      await assert.rejects(() => tcpRoundTrip(podSession.localPort, 'after-stop'));
    } finally {
      await pfMgr.stopAll();
    }
  });

  it('DashboardService returns explicit NOT_FOUND when absent, discovers Dashboard Service, proxies loopback HTTP with 3xx credential isolation, reuses session & stops cleanly', async () => {
    server.reset();
    server.faults.enableDashboardService = false;
    const snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });
    const dash = new DashboardService({ transport });

    try {
      // 1. Absent Dashboard -> explicit NOT_FOUND (never auto-deploying or matching kube-dns!)
      await assert.rejects(
        () => dash.startDashboard(snapshot, 'dev-ctx'),
        (err: unknown) => err instanceof K8sTransportError && err.code === 'NOT_FOUND'
      );
      assert.equal(dash.getStatus('dev-ctx'), null);

      // 2. Enable Dashboard Service -> discovers & starts loopback proxy
      server.faults.enableDashboardService = true;
      const started: DashboardStartResult = await dash.startDashboard(snapshot, 'dev-ctx');
      assert.equal(started.reused, false);
      assert.equal(started.session.localHost, '127.0.0.1');
      assert.equal(started.session.serviceName, 'kubernetes-dashboard');
      assert.equal(started.session.serviceNamespace, 'kubernetes-dashboard');
      assert.equal(started.session.serviceScheme, 'https');
      assert.equal(started.session.servicePort, 443);

      // 3. Reuses active session on repeat call
      const reused = await dash.startDashboard(snapshot, 'dev-ctx');
      assert.equal(reused.reused, true);
      assert.equal(reused.session.sessionId, started.session.sessionId);

      // 4. Loopback HTTP proxy serves authenticated Dashboard page
      const res = await httpGetLocal(`${started.session.url}overview`);
      assert.equal(res.statusCode, 200);
      assert.ok(res.body.includes('Kubernetes Dashboard Mock'));
      assert.ok(res.body.includes('path=/overview'));

      // 5. External 3xx redirect refused with 502 (zero credential leakage!)
      const redirRes = await httpGetLocal(`${started.session.url}redirect-external`);
      assert.equal(redirRes.statusCode, 502);
      assert.ok(redirRes.body.includes('redirect was refused'));

      // 6. Stop closes loopback proxy
      assert.equal(await dash.stop(started.session.sessionId), true);
      assert.equal(dash.getStatus('dev-ctx'), null);
      await assert.rejects(() => httpGetLocal(started.session.url));
    } finally {
      server.faults.enableDashboardService = false;
      await dash.stopAll();
    }
  });

  it('Worker main wires all Phase 4 ops, updates Status Bar & Diagnostics, handles showPortForwards command, and tears down cleanly on deactivate()', async () => {
    server.reset();
    server.faults.enableDashboardService = true;

    const panelHandlers = new Map<string, (input: unknown, ctx: PanelHandleContext) => Promise<unknown>>();
    const commandHandlers = new Map<string, (args: unknown, ctx: CommandContext) => Promise<unknown> | unknown>();
    const postedEvents: Array<{ event: string; payload: unknown }> = [];
    const hostCalls: Array<{ method: string; params: unknown }> = [];
    const settingsMap = new Map<string, unknown>([['kubeconfigPath', kcPath]]);

    const track = (fn?: () => void): Disposable => ({ dispose: () => fn?.() });
    const mockOrca: OrcaWorkerApi = {
      api: { major: 1, minor: 10 },
      host: {
        has: (m: string) => m === 'statusBar.update',
        call: async (method: string, params?: unknown) => {
          hostCalls.push({ method, params });
          return undefined as never;
        },
      } as HostApi,
      panels: {
        handle: (name: string, handler: (input: unknown, ctx: PanelHandleContext) => Promise<unknown>) => {
          panelHandlers.set(name, handler);
          return track(() => panelHandlers.delete(name));
        },
        post: (event: string, payload: unknown) => {
          postedEvents.push({ event, payload });
        },
      } as OrcaWorkerApi['panels'],
      commands: {
        register: (id, handler) => {
          commandHandlers.set(id, handler);
          return track(() => commandHandlers.delete(id));
        },
      },
      storage: {
        get: async () => undefined,
        set: async () => {},
        delete: async () => {},
        keys: async () => [],
        onDidChange: () => track(),
      } as StorageApi,
      settings: {
        get: async <T>(k: string) => settingsMap.get(k) as T | undefined,
        set: async (k: string, v: unknown) => {
          settingsMap.set(k, v);
        },
        onDidChange: () => track(),
      } as SettingsApi,
      log: () => {},
    };

    try {
      await activate(mockOrca);
      const ctx: PanelHandleContext = { panel: { id: 'p-4' }, signal: new AbortController().signal };
      const bootstrapFn = panelHandlers.get('k8s:bootstrap')!;
      const opFn = panelHandlers.get('k8s:op')!;
      const diagFn = panelHandlers.get('k8s:diagnostics')!;

      const boot = (await bootstrapFn({}, ctx)) as ApiResponse<BootstrapPayload>;
      assert.equal(boot.ok, true);
      if (!boot.ok) throw new Error('bootstrap failed');
      const epoch = boot.data.identityEpoch;

      // Stale epoch rejected for terminal.start
      const staleTerm = (await opFn(
        {
          op: 'terminal.start',
          identityEpoch: 'k8s-stale-epoch',
          params: { context: 'dev-ctx', namespace: 'default', podName: 'web-1', podUid: 'pod-web-1', container: 'nginx' },
        },
        ctx
      )) as ApiResponse<unknown>;
      assert.equal(staleTerm.ok, false);
      if (!staleTerm.ok) assert.equal(staleTerm.error.code, 'EXPIRED');

      // Start Terminal + Port Forward + Dashboard via k8s:op
      const termRes = (await opFn(
        {
          op: 'terminal.start',
          identityEpoch: epoch,
          params: { context: 'dev-ctx', namespace: 'default', podName: 'web-1', podUid: 'pod-web-1', container: 'nginx' },
        },
        ctx
      )) as ApiResponse<TerminalSessionDto>;
      assert.equal(termRes.ok, true);

      const pfRes = (await opFn(
        {
          op: 'portforward.start',
          identityEpoch: epoch,
          params: {
            context: 'dev-ctx',
            resource: { kind: 'Pod', name: 'web-1', namespace: 'default', uid: 'pod-web-1' },
            remotePort: 8080,
          },
        },
        ctx
      )) as ApiResponse<PortForwardSessionDto>;
      assert.equal(pfRes.ok, true);
      if (!pfRes.ok) throw new Error('pf start failed');

      const dashRes = (await opFn(
        { op: 'dashboard.start', identityEpoch: epoch, params: { context: 'dev-ctx' } },
        ctx
      )) as ApiResponse<DashboardStartResult>;
      assert.equal(dashRes.ok, true);
      if (!dashRes.ok) throw new Error('dash start failed');

      // Diagnostics & Status Bar reflect live active sessions
      const diag = (await diagFn({}, ctx)) as ApiResponse<DiagnosticsSummary>;
      assert.equal(diag.ok, true);
      if (diag.ok) {
        assert.equal(diag.data.activeTerminals, 1);
        assert.equal(diag.data.activePortForwards, 1);
      }

      const lastStatusBar = [...hostCalls]
        .reverse()
        .find((c) => c.method === 'statusBar.update')?.params as { text?: string; tooltip?: string } | undefined;
      assert.ok(lastStatusBar?.text?.includes('Term:1'), `Expected Term:1 in status bar: ${lastStatusBar?.text}`);
      assert.ok(lastStatusBar?.text?.includes('PF:1'), `Expected PF:1 in status bar: ${lastStatusBar?.text}`);

      // Command Palette kubernetes.showPortForwards posts k8s:command
      const showPfCmd = commandHandlers.get(COMMAND_IDS.showPortForwards)!;
      await showPfCmd({}, { signal: new AbortController().signal });
      assert.ok(
        postedEvents.some(
          (e) =>
            e.event === 'k8s:command' &&
            (e.payload as { commandId?: string }).commandId === COMMAND_IDS.showPortForwards
        )
      );

      // Deactivate tears down active port-forward & dashboard listeners cleanly
      const pfLocalPort = pfRes.data.localPort;
      const dashUrl = dashRes.data.session.url;
      await deactivate();

      await assert.rejects(() => tcpRoundTrip(pfLocalPort, 'after-deactivate'));
      await assert.rejects(() => httpGetLocal(dashUrl));
    } finally {
      server.faults.enableDashboardService = false;
      await deactivate();
    }
  });
});
