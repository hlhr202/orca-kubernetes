import { randomUUID } from 'node:crypto';
import http, { type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import https from 'node:https';
import type { Socket } from 'node:net';
import type {
  DashboardSessionDto,
  DashboardSessionStatus,
  DashboardStartResult,
} from '../../shared/session-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage } from '../security/redact.ts';
import { K8sTransportError, type K8sTransport } from '../k8s/transport.ts';
import {
  encodeSeg,
  getMetadata,
  isRecord,
  sortByName,
  type K8sListResponse,
} from '../k8s/tree-projection.ts';

const DASHBOARD_CANDIDATE_NAMESPACES = ['kubernetes-dashboard', 'kube-system'] as const;

const KNOWN_DASHBOARD_SERVICE_NAMES = new Set([
  'kubernetes-dashboard',
  'kubernetes-dashboard-web',
  'kubernetes-dashboard-kong-proxy',
]);

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'authorization',
]);

const STRIPPED_INBOUND_HEADERS = new Set([
  ...HOP_BY_HOP_HEADERS,
  'cookie',
  'origin',
  'referer',
]);

function isValidLoopbackHostHeader(hostHeader: string | undefined, localPort: number): boolean {
  if (typeof hostHeader !== 'string') return false;
  const normalized = hostHeader.trim().toLowerCase();
  return normalized === `127.0.0.1:${localPort}` || normalized === `localhost:${localPort}`;
}

function hasUnsafeRequestPath(rawUrl: string): boolean {
  const pathPart = rawUrl.split(/[?#]/, 1)[0] ?? '';
  if (!pathPart.startsWith('/')) return true;
  if (pathPart.startsWith('//') || pathPart.startsWith('/\\')) return true;
  if (/\\|%5c/i.test(pathPart)) return true;
  if (/(?:^|\/)(?:\.|%2e){1,2}(?:$|\/)/i.test(pathPart)) return true;

  // Check multi-pass decoded forms (catches %2e%2e, %2e., .%2e, %252e%252e, %2f..%2f, etc.)
  let current = pathPart;
  for (let pass = 0; pass < 3; pass += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return true;
    }
    if (decoded.includes('\\')) return true;
    if (decoded.startsWith('//')) return true;
    const segments = decoded.split('/');
    for (const seg of segments) {
      if (seg === '.' || seg === '..') return true;
    }
    if (decoded === current) break;
    current = decoded;
  }
  return false;
}

function sanitizeProxyRedirectLocation(
  rawLocation: string,
  expectedPrefix: string,
  proxyPrefix: string
): string | null {
  if (!rawLocation || /[\r\n\\]|%5c/i.test(rawLocation)) {
    return null;
  }

  let candidate: string | null = null;
  if (rawLocation === expectedPrefix || rawLocation.startsWith(`${expectedPrefix}/`)) {
    candidate = rawLocation.slice(expectedPrefix.length) || '/';
  } else if (rawLocation === proxyPrefix || rawLocation.startsWith(`${proxyPrefix}/`)) {
    candidate = rawLocation.slice(proxyPrefix.length) || '/';
  } else if (rawLocation.startsWith('/')) {
    candidate = rawLocation;
  }

  if (!candidate) return null;
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.startsWith('/\\')) {
    return null;
  }
  if (hasUnsafeRequestPath(candidate)) {
    return null;
  }
  return candidate;
}

interface DiscoveredDashboardTarget {
  name: string;
  namespace: string;
  port: number;
  scheme: 'http' | 'https';
}

interface DashboardSessionRecord {
  sessionId: string;
  context: string;
  identityEpoch: string;
  serviceName: string;
  serviceNamespace: string;
  servicePort: number;
  serviceScheme: 'http' | 'https';
  localPort: number;
  status: DashboardSessionStatus;
  startedAt: number;
  lastError?: string;
  snapshot: KubeconfigSnapshot;
  server: Server;
  sockets: Set<Socket>;
}

function isDashboardService(svc: Record<string, unknown>): boolean {
  const meta = getMetadata(svc);
  const name = (meta.name ?? '').toLowerCase();
  if (!name) return false;
  if (KNOWN_DASHBOARD_SERVICE_NAMES.has(name)) return true;

  const labels = isRecord(meta.labels) ? meta.labels : {};
  if (
    labels['k8s-app'] === 'kubernetes-dashboard' ||
    labels['app.kubernetes.io/name'] === 'kubernetes-dashboard' ||
    labels['app.kubernetes.io/component'] === 'kubernetes-dashboard'
  ) {
    return true;
  }
  if (
    labels['app.kubernetes.io/part-of'] === 'kubernetes-dashboard' &&
    (name.includes('dashboard') || name.includes('web') || name.includes('kong-proxy'))
  ) {
    return true;
  }
  return false;
}

function selectDashboardPort(svc: Record<string, unknown>): { port: number; scheme: 'http' | 'https' } | null {
  const spec = isRecord(svc.spec) ? svc.spec : {};
  const ports = Array.isArray(spec.ports) ? spec.ports.filter(isRecord) : [];
  const tcpPorts = ports.filter((p) => {
    const proto = typeof p.protocol === 'string' ? p.protocol.toUpperCase() : 'TCP';
    return proto === 'TCP' && typeof p.port === 'number' && Number.isInteger(p.port) && p.port >= 1 && p.port <= 65535;
  });
  if (tcpPorts.length === 0) return null;

  const httpsCandidate = tcpPorts.find(
    (p) =>
      p.port === 443 ||
      p.port === 8443 ||
      (typeof p.name === 'string' && p.name.toLowerCase().includes('https'))
  );
  if (httpsCandidate) {
    return { port: httpsCandidate.port as number, scheme: 'https' };
  }

  const httpCandidate = tcpPorts.find(
    (p) =>
      p.port === 80 ||
      p.port === 8000 ||
      p.port === 9090 ||
      (typeof p.name === 'string' && p.name.toLowerCase().includes('http'))
  );
  if (httpCandidate) {
    return { port: httpCandidate.port as number, scheme: 'http' };
  }

  const first = tcpPorts[0]!;
  return { port: first.port as number, scheme: 'http' };
}

export class DashboardService {
  private readonly transport: K8sTransport;
  private activeSession: DashboardSessionRecord | null = null;

  constructor(options: { transport: K8sTransport }) {
    this.transport = options.transport;
  }

  public getStatus(context?: string): DashboardSessionDto | null {
    if (!this.activeSession) return null;
    if (context && this.activeSession.context !== context) return null;
    return this.toDto(this.activeSession);
  }

  public async startDashboard(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    signal?: AbortSignal
  ): Promise<DashboardStartResult> {
    const context = contextName.trim();
    if (!context) {
      throw new K8sTransportError('INVALID_PARAMS', 'dashboard.start requires context.');
    }

    if (
      this.activeSession &&
      this.activeSession.status === 'running' &&
      this.activeSession.context === context &&
      this.activeSession.identityEpoch === snapshot.identityEpoch
    ) {
      return {
        session: this.toDto(this.activeSession),
        reused: true,
      };
    }

    const discovered = await this.discoverDashboardService(snapshot, context, signal);
    if (!discovered) {
      throw new K8sTransportError(
        'NOT_FOUND',
        'Kubernetes Dashboard Service was not found in the cluster (checked namespaces: kubernetes-dashboard, kube-system). Install Kubernetes Dashboard in the cluster first.',
        404
      );
    }

    // Stop any previous Dashboard proxy before starting the new one
    if (this.activeSession) {
      await this.stop(this.activeSession.sessionId);
    }

    // Pre-verify auth resolution before binding loopback listener
    await this.transport.resolveAuth(snapshot, context, signal);

    const sessionId = `dash-${randomUUID()}`;
    const sockets = new Set<Socket>();
    const server = http.createServer();
    server.unref();

    const localPort = await new Promise<number>((resolve, reject) => {
      const onError = (err: Error): void => {
        server.close();
        reject(
          new K8sTransportError(
            'UNAVAILABLE',
            `Failed to bind loopback Dashboard proxy: ${redactErrorMessage(err)}`
          )
        );
      };
      server.once('error', onError);
      // Strictly loopback-only ('127.0.0.1:0')
      server.listen(0, '127.0.0.1', () => {
        server.off('error', onError);
        const addr = server.address();
        if (!addr || typeof addr === 'string') {
          server.close();
          reject(new K8sTransportError('INTERNAL_ERROR', 'Failed to resolve Dashboard proxy port.'));
          return;
        }
        resolve(addr.port);
      });
    });

    const record: DashboardSessionRecord = {
      sessionId,
      context,
      identityEpoch: snapshot.identityEpoch,
      serviceName: discovered.name,
      serviceNamespace: discovered.namespace,
      servicePort: discovered.port,
      serviceScheme: discovered.scheme,
      localPort,
      status: 'running',
      startedAt: Date.now(),
      snapshot,
      server,
      sockets,
    };

    server.on('connection', (socket: Socket) => {
      sockets.add(socket);
      socket.once('close', () => sockets.delete(socket));
    });

    server.on('request', (req: IncomingMessage, res: ServerResponse) => {
      void this.proxyRequest(record, req, res);
    });

    this.activeSession = record;
    return {
      session: this.toDto(record),
      reused: false,
    };
  }

  public async stop(sessionId?: string): Promise<boolean> {
    const current = this.activeSession;
    if (!current) return false;
    if (sessionId && current.sessionId !== sessionId) return false;
    this.activeSession = null;
    current.status = 'stopped';
    for (const sock of [...current.sockets]) {
      try {
        sock.destroy();
      } catch {
        // ignore
      }
    }
    current.sockets.clear();
    await new Promise<void>((resolve) => {
      try {
        current.server.close(() => resolve());
      } catch {
        resolve();
      }
    });
    return true;
  }

  public async stopAll(): Promise<void> {
    await this.stop();
  }

  private async discoverDashboardService(
    snapshot: KubeconfigSnapshot,
    context: string,
    signal?: AbortSignal
  ): Promise<DiscoveredDashboardTarget | null> {
    for (const ns of DASHBOARD_CANDIDATE_NAMESPACES) {
      let list: K8sListResponse;
      try {
        const resp = await this.transport.requestJson<K8sListResponse>(snapshot, context, {
          path: `/api/v1/namespaces/${encodeSeg(ns)}/services`,
          preferPartialMetadata: false,
          signal,
        });
        list = resp.data;
      } catch (err) {
        if (err instanceof K8sTransportError && (err.code === 'NOT_FOUND' || err.code === 'FORBIDDEN')) {
          continue;
        }
        throw err;
      }

      const items = sortByName(
        (list.items ?? []).filter(isRecord),
        (item) => getMetadata(item).name ?? ''
      );
      for (const svc of items) {
        if (!isDashboardService(svc)) continue;
        const meta = getMetadata(svc);
        const portInfo = selectDashboardPort(svc);
        if (meta.name && portInfo) {
          return {
            name: meta.name,
            namespace: meta.namespace ?? ns,
            port: portInfo.port,
            scheme: portInfo.scheme,
          };
        }
      }
    }
    return null;
  }

  private async proxyRequest(
    session: DashboardSessionRecord,
    clientReq: IncomingMessage,
    clientRes: ServerResponse
  ): Promise<void> {
    if (session.status !== 'running') {
      clientRes.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
      clientRes.end('Dashboard proxy is stopped.');
      return;
    }

    // Strict Host header validation prevents DNS rebinding against the loopback proxy
    if (!isValidLoopbackHostHeader(clientReq.headers.host, session.localPort)) {
      clientRes.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      clientRes.end('Dashboard proxy refused invalid Host header.');
      return;
    }

    const reqUrl = clientReq.url && clientReq.url.length > 0 ? clientReq.url : '/';
    if (hasUnsafeRequestPath(reqUrl)) {
      clientRes.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      clientRes.end('Dashboard proxy refused invalid request path.');
      return;
    }

    let auth;
    try {
      auth = await this.transport.resolveAuth(session.snapshot, session.context);
    } catch (err) {
      const msg = redactErrorMessage(err);
      session.lastError = msg;
      if (!clientRes.headersSent) {
        clientRes.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        clientRes.end(`Dashboard auth error: ${msg}`);
      }
      return;
    }

    const serverUrl = new URL(auth.server);
    const serverBasePath = serverUrl.pathname.replace(/\/+$/, '');
    const serviceRef = `${session.serviceScheme}:${encodeSeg(session.serviceName)}:${session.servicePort}`;
    const proxyPrefix = `/api/v1/namespaces/${encodeSeg(session.serviceNamespace)}/services/${serviceRef}/proxy`;
    const expectedPrefix = `${serverBasePath}${proxyPrefix}`;

    let targetUrl: URL;
    try {
      targetUrl = new URL(`${auth.server}${proxyPrefix}${reqUrl}`);
    } catch {
      clientRes.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      clientRes.end('Dashboard proxy refused malformed request URL.');
      return;
    }

    // Strict origin + prefix invariant prevents SSRF and API path traversal
    if (
      targetUrl.origin !== serverUrl.origin ||
      (targetUrl.pathname !== expectedPrefix && !targetUrl.pathname.startsWith(`${expectedPrefix}/`))
    ) {
      clientRes.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      clientRes.end('Dashboard proxy refused out-of-scope target path.');
      return;
    }

    const upstreamHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(clientReq.headers)) {
      const lower = key.toLowerCase();
      if (STRIPPED_INBOUND_HEADERS.has(lower) || lower.startsWith('x-forwarded-') || value === undefined) {
        continue;
      }
      upstreamHeaders[lower] = Array.isArray(value) ? value.join(', ') : value;
    }
    upstreamHeaders['user-agent'] = 'orca-kubernetes/1.0.0';
    for (const [k, v] of Object.entries(auth.headers)) {
      upstreamHeaders[k] = v;
    }

    const isHttps = targetUrl.protocol === 'https:';
    const requestFn = isHttps ? https.request : http.request;

    const upstreamReq = requestFn(
      {
        protocol: targetUrl.protocol,
        hostname: targetUrl.hostname,
        port: targetUrl.port || (isHttps ? 443 : 80),
        path: `${targetUrl.pathname}${targetUrl.search}`,
        method: clientReq.method ?? 'GET',
        headers: upstreamHeaders,
        agent: false,
        ...(isHttps
          ? {
              ca: auth.ca,
              cert: auth.cert,
              key: auth.key,
              rejectUnauthorized: auth.rejectUnauthorized,
            }
          : {}),
      },
      (upstreamRes) => {
        const statusCode = upstreamRes.statusCode ?? 502;
        if (statusCode === 401) {
          this.transport.invalidateAuth(auth.cacheKey);
        }

        // Strict 3xx credential isolation: never follow redirects on the worker;
        // refuse cross-origin / scheme-relative / backslash redirects and only rewrite safe same-proxy paths.
        if (statusCode >= 300 && statusCode < 400) {
          const rawLocation = typeof upstreamRes.headers.location === 'string' ? upstreamRes.headers.location : '';
          const safeLocation = sanitizeProxyRedirectLocation(rawLocation, expectedPrefix, proxyPrefix);
          if (safeLocation) {
            clientRes.writeHead(statusCode, { Location: safeLocation });
            upstreamRes.pipe(clientRes);
            return;
          }
          upstreamRes.resume();
          clientRes.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
          clientRes.end('Dashboard upstream external redirect was refused for credential isolation.');
          return;
        }

        const responseHeaders: Record<string, string | string[]> = {};
        for (const [k, v] of Object.entries(upstreamRes.headers)) {
          const lower = k.toLowerCase();
          if (
            v === undefined ||
            HOP_BY_HOP_HEADERS.has(lower) ||
            lower === 'www-authenticate' ||
            lower === 'set-cookie'
          ) {
            continue;
          }
          responseHeaders[k] = v;
        }

        clientRes.writeHead(statusCode, responseHeaders);
        upstreamRes.pipe(clientRes);
      }
    );

    upstreamReq.on('error', (err) => {
      const msg = redactErrorMessage(err, auth.secretValues);
      session.lastError = msg;
      if (!clientRes.headersSent) {
        clientRes.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        clientRes.end(`Dashboard proxy upstream error: ${msg}`);
      } else {
        clientRes.destroy();
      }
    });

    clientReq.on('aborted', () => {
      upstreamReq.destroy();
    });

    clientReq.pipe(upstreamReq);
  }

  private toDto(s: DashboardSessionRecord): DashboardSessionDto {
    return {
      sessionId: s.sessionId,
      context: s.context,
      serviceName: s.serviceName,
      serviceNamespace: s.serviceNamespace,
      servicePort: s.servicePort,
      serviceScheme: s.serviceScheme,
      localHost: '127.0.0.1',
      localPort: s.localPort,
      url: `http://127.0.0.1:${s.localPort}/`,
      status: s.status,
      startedAt: s.startedAt,
      ...(s.lastError ? { lastError: s.lastError } : {}),
    };
  }
}
