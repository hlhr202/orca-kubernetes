import { randomUUID } from 'node:crypto';
import net, { type Server, type Socket } from 'node:net';
import type { StreamEventPayload } from '../../protocol.ts';
import type {
  PortForwardBackendPod,
  PortForwardDeclaredPort,
  PortForwardSessionDto,
  PortForwardSessionStatus,
  PortForwardStartRequest,
  PortForwardTargetInfo,
  PortForwardTargetKind,
} from '../../shared/session-types.ts';
import type { ResourceRef } from '../../shared/tree-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';
import { buildControllerLabelSelector, buildServiceLabelSelector } from '../k8s/selectors.ts';
import { K8sTransportError, type K8sTransport } from '../k8s/transport.ts';
import {
  derivePodStatus,
  encodeSeg,
  getMetadata,
  isRecord,
  sortByName,
  type K8sListResponse,
} from '../k8s/tree-projection.ts';
import {
  K8S_PF_CHANNEL_DATA,
  K8S_PF_CHANNEL_ERROR,
  type K8sWsClient,
  type K8sWsConnection,
} from '../k8s/ws-client.ts';

export const MAX_ACTIVE_PORT_FORWARDS = 16;
const PF_SEND_CHUNK_BYTES = 64 * 1024;

export interface PortForwardManagerOptions {
  transport: K8sTransport;
  wsClient: K8sWsClient;
  emitStream: (payload: StreamEventPayload) => void;
  onSessionsChanged?: () => void;
  maxActiveSessions?: number;
}

interface PortForwardSessionRecord {
  sessionId: string;
  context: string;
  identityEpoch: string;
  targetKind: PortForwardTargetKind;
  targetName: string;
  namespace: string;
  targetUid?: string;
  podName: string;
  podUid: string;
  localPort: number;
  remotePort: number;
  podRemotePort: number;
  status: PortForwardSessionStatus;
  activeConnections: number;
  totalConnections: number;
  bytesIn: number;
  bytesOut: number;
  startedAt: number;
  lastError?: string;
  seq: number;
  snapshot: KubeconfigSnapshot;
  server: Server;
  sockets: Set<Socket>;
  wsConnections: Set<K8sWsConnection>;
}

function isValidPort(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 65535;
}

function isTcpProtocol(protocol: unknown): boolean {
  if (protocol === undefined || protocol === null || protocol === '') return true;
  return typeof protocol === 'string' && protocol.toUpperCase() === 'TCP';
}

function normalizeTargetKind(resource: ResourceRef): PortForwardTargetKind {
  const raw = (resource.kind ?? '').toLowerCase();
  if (raw === 'pod' || resource.plural === 'pods') return 'Pod';
  if (raw === 'service' || resource.plural === 'services') return 'Service';
  if (raw === 'deployment' || resource.plural === 'deployments') return 'Deployment';
  throw new K8sTransportError(
    'INVALID_PARAMS',
    `Port forwarding is supported only for Pod, Service, and Deployment targets (received "${resource.kind ?? 'unknown'}").`
  );
}

function extractPodTcpPorts(pod: Record<string, unknown>): PortForwardDeclaredPort[] {
  const spec = isRecord(pod.spec) ? pod.spec : {};
  const containers = Array.isArray(spec.containers) ? spec.containers : [];
  const ports: PortForwardDeclaredPort[] = [];
  for (const container of containers) {
    if (!isRecord(container)) continue;
    const containerName = typeof container.name === 'string' ? container.name : undefined;
    const cPorts = Array.isArray(container.ports) ? container.ports : [];
    for (const p of cPorts) {
      if (!isRecord(p)) continue;
      if (!isTcpProtocol(p.protocol)) continue;
      if (!isValidPort(p.containerPort)) continue;
      ports.push({
        port: p.containerPort,
        protocol: 'TCP',
        ...(typeof p.name === 'string' && p.name ? { name: p.name } : {}),
        ...(containerName ? { containerName } : {}),
      });
    }
  }
  return ports;
}

function extractServiceTcpPorts(service: Record<string, unknown>): PortForwardDeclaredPort[] {
  const spec = isRecord(service.spec) ? service.spec : {};
  const sPorts = Array.isArray(spec.ports) ? spec.ports : [];
  const ports: PortForwardDeclaredPort[] = [];
  for (const p of sPorts) {
    if (!isRecord(p)) continue;
    if (!isTcpProtocol(p.protocol)) continue;
    if (!isValidPort(p.port)) continue;
    const rawTarget = p.targetPort;
    const targetPort =
      isValidPort(rawTarget) || (typeof rawTarget === 'string' && rawTarget.trim().length > 0)
        ? rawTarget
        : p.port;
    ports.push({
      port: p.port,
      targetPort,
      protocol: 'TCP',
      ...(typeof p.name === 'string' && p.name ? { name: p.name } : {}),
    });
  }
  return ports;
}

function extractDeploymentTemplateTcpPorts(dep: Record<string, unknown>): PortForwardDeclaredPort[] {
  const spec = isRecord(dep.spec) ? dep.spec : {};
  const template = isRecord(spec.template) ? spec.template : {};
  return extractPodTcpPorts(template);
}

function findNamedPortOnPod(pod: Record<string, unknown>, portName: string): number | undefined {
  const ports = extractPodTcpPorts(pod);
  const match = ports.find((p) => p.name === portName);
  return match?.port;
}

function sortBackendPods(pods: PortForwardBackendPod[]): PortForwardBackendPod[] {
  return [...pods].sort((a, b) => {
    const aRunning = a.status === 'Running' ? 0 : 1;
    const bRunning = b.status === 'Running' ? 0 : 1;
    if (aRunning !== bRunning) return aRunning - bRunning;
    if (a.ready !== b.ready) return a.ready ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function mapPodToBackendOption(pod: Record<string, unknown>, fallbackNs: string): PortForwardBackendPod | null {
  const meta = getMetadata(pod);
  if (!meta.name || !meta.uid) return null;
  const derived = derivePodStatus(pod);
  const ready = derived.status === 'Running' && (derived.totalCount === 0 || derived.readyCount >= derived.totalCount);
  return {
    name: meta.name,
    namespace: meta.namespace ?? fallbackNs,
    uid: meta.uid,
    status: derived.status,
    ready,
    ports: extractPodTcpPorts(pod),
  };
}

export class PortForwardManager {
  private readonly transport: K8sTransport;
  private readonly wsClient: K8sWsClient;
  private readonly emitStream: (payload: StreamEventPayload) => void;
  private readonly onSessionsChanged?: () => void;
  private readonly maxActiveSessions: number;
  private readonly sessions = new Map<string, PortForwardSessionRecord>();

  constructor(options: PortForwardManagerOptions) {
    this.transport = options.transport;
    this.wsClient = options.wsClient;
    this.emitStream = options.emitStream;
    this.onSessionsChanged = options.onSessionsChanged;
    this.maxActiveSessions = options.maxActiveSessions ?? MAX_ACTIVE_PORT_FORWARDS;
  }

  public activeCount(): number {
    let count = 0;
    for (const s of this.sessions.values()) {
      if (s.status === 'active') count += 1;
    }
    return count;
  }

  public listSessions(context?: string): PortForwardSessionDto[] {
    const out: PortForwardSessionDto[] = [];
    for (const s of this.sessions.values()) {
      if (context && s.context !== context) continue;
      out.push(this.toDto(s));
    }
    out.sort((a, b) => a.startedAt - b.startedAt);
    return out;
  }

  public async inspectTarget(
    snapshot: KubeconfigSnapshot,
    params: { context: string; resource: ResourceRef },
    signal?: AbortSignal
  ): Promise<PortForwardTargetInfo> {
    const context = typeof params.context === 'string' ? params.context.trim() : '';
    const resource = params.resource;
    if (!context || !resource || !resource.name) {
      throw new K8sTransportError('INVALID_PARAMS', 'portforward.inspectTarget requires context and resource.name.');
    }

    const targetKind = normalizeTargetKind(resource);
    const ns =
      resource.namespace ??
      snapshot.activeNamespace ??
      snapshot.contexts.get(context)?.namespace ??
      'default';

    if (targetKind === 'Pod') {
      const resp = await this.transport.requestJson<Record<string, unknown>>(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(ns)}/pods/${encodeSeg(resource.name)}`,
        preferPartialMetadata: false,
        signal,
      });
      const pod = isRecord(resp.data) ? resp.data : {};
      const meta = getMetadata(pod);
      const declaredTcpPorts = extractPodTcpPorts(pod);
      return {
        context,
        targetKind: 'Pod',
        name: meta.name ?? resource.name,
        namespace: meta.namespace ?? ns,
        uid: meta.uid ?? resource.uid,
        declaredTcpPorts,
        defaultRemotePort: declaredTcpPorts[0]?.port,
        requiresPodSelection: false,
      };
    }

    if (targetKind === 'Service') {
      const resp = await this.transport.requestJson<Record<string, unknown>>(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(ns)}/services/${encodeSeg(resource.name)}`,
        preferPartialMetadata: false,
        signal,
      });
      const svc = isRecord(resp.data) ? resp.data : {};
      const meta = getMetadata(svc);
      const declaredTcpPorts = extractServiceTcpPorts(svc);
      return {
        context,
        targetKind: 'Service',
        name: meta.name ?? resource.name,
        namespace: meta.namespace ?? ns,
        uid: meta.uid ?? resource.uid,
        declaredTcpPorts,
        defaultRemotePort: declaredTcpPorts[0]?.port,
        requiresPodSelection: false,
      };
    }

    // Deployment: inspect template ports + list matching backend Pods so user explicitly selects one
    const depResp = await this.transport.requestJson<Record<string, unknown>>(snapshot, context, {
      path: `/apis/apps/v1/namespaces/${encodeSeg(ns)}/deployments/${encodeSeg(resource.name)}`,
      preferPartialMetadata: false,
      signal,
    });
    const dep = isRecord(depResp.data) ? depResp.data : {};
    const meta = getMetadata(dep);
    const spec = isRecord(dep.spec) ? dep.spec : {};
    const declaredTcpPorts = extractDeploymentTemplateTcpPorts(dep);

    const sel = buildControllerLabelSelector(spec.selector);
    if (!sel.valid) {
      return {
        context,
        targetKind: 'Deployment',
        name: meta.name ?? resource.name,
        namespace: meta.namespace ?? ns,
        uid: meta.uid ?? resource.uid,
        declaredTcpPorts,
        defaultRemotePort: declaredTcpPorts[0]?.port,
        requiresPodSelection: true,
        backendPods: [],
        warning: sel.reason,
      };
    }

    const podsResp = await this.transport.requestJson<K8sListResponse>(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(ns)}/pods`,
      query: { labelSelector: sel.selector },
      preferPartialMetadata: false,
      signal,
    });
    const podItems = (podsResp.data.items ?? []).filter(isRecord);
    const backendPods = sortBackendPods(
      podItems
        .map((p) => mapPodToBackendOption(p, ns))
        .filter((p): p is PortForwardBackendPod => p !== null)
    );

    const fallbackPort = declaredTcpPorts[0]?.port ?? backendPods[0]?.ports[0]?.port;
    return {
      context,
      targetKind: 'Deployment',
      name: meta.name ?? resource.name,
      namespace: meta.namespace ?? ns,
      uid: meta.uid ?? resource.uid,
      declaredTcpPorts,
      defaultRemotePort: fallbackPort,
      requiresPodSelection: true,
      backendPods,
    };
  }

  public async startForward(
    snapshot: KubeconfigSnapshot,
    req: PortForwardStartRequest,
    signal?: AbortSignal
  ): Promise<PortForwardSessionDto> {
    const context = typeof req.context === 'string' ? req.context.trim() : '';
    if (!context || !req.resource || !req.resource.name) {
      throw new K8sTransportError('INVALID_PARAMS', 'portforward.start requires context and resource.name.');
    }
    if (!isValidPort(req.remotePort)) {
      throw new K8sTransportError('INVALID_PARAMS', 'remotePort must be an integer between 1 and 65535.');
    }

    let requestedLocalPort = 0;
    if (req.localPort !== undefined && req.localPort !== 0) {
      if (!isValidPort(req.localPort)) {
        throw new K8sTransportError('INVALID_PARAMS', 'localPort must be an integer between 1 and 65535 (or 0/omitted for auto).');
      }
      requestedLocalPort = req.localPort;
    }

    if (this.activeCount() >= this.maxActiveSessions) {
      throw new K8sTransportError(
        'CONFLICT',
        `Maximum of ${this.maxActiveSessions} concurrent port forwards reached. Stop an existing session first.`,
        409
      );
    }

    const targetKind = normalizeTargetKind(req.resource);
    const ns =
      req.resource.namespace ??
      snapshot.activeNamespace ??
      snapshot.contexts.get(context)?.namespace ??
      'default';

    const resolved = await this.resolveTargetPod(snapshot, {
      context,
      namespace: ns,
      targetKind,
      resource: req.resource,
      remotePort: req.remotePort,
      backendPodName: req.backendPodName,
      backendPodUid: req.backendPodUid,
      signal,
    });

    // Verify cluster auth resolves cleanly before binding loopback socket
    await this.transport.resolveAuth(snapshot, context, signal);

    const sessionId = `pf-${randomUUID()}`;
    const server = net.createServer({ allowHalfOpen: true });
    server.unref();

    const boundPort = await new Promise<number>((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException): void => {
        server.close();
        if (err.code === 'EADDRINUSE') {
          reject(
            new K8sTransportError(
              'CONFLICT',
              `Local port ${requestedLocalPort} is already in use on 127.0.0.1.`,
              409,
              { localPort: requestedLocalPort }
            )
          );
          return;
        }
        if (err.code === 'EACCES') {
          reject(
            new K8sTransportError(
              'FORBIDDEN',
              `Permission denied binding local port ${requestedLocalPort} on 127.0.0.1.`,
              403,
              { localPort: requestedLocalPort }
            )
          );
          return;
        }
        reject(
          new K8sTransportError(
            'UNAVAILABLE',
            `Failed to bind loopback port-forward listener: ${redactErrorMessage(err)}`
          )
        );
      };

      server.once('error', onError);
      // Strictly loopback-only ('127.0.0.1') — never '0.0.0.0' or '::'
      server.listen(requestedLocalPort, '127.0.0.1', () => {
        server.off('error', onError);
        const addr = server.address();
        if (!addr || typeof addr === 'string') {
          server.close();
          reject(new K8sTransportError('INTERNAL_ERROR', 'Failed to resolve bound loopback port.'));
          return;
        }
        resolve(addr.port);
      });
    });

    const record: PortForwardSessionRecord = {
      sessionId,
      context,
      identityEpoch: snapshot.identityEpoch,
      targetKind,
      targetName: resolved.targetName,
      namespace: ns,
      targetUid: resolved.targetUid,
      podName: resolved.podName,
      podUid: resolved.podUid,
      localPort: boundPort,
      remotePort: req.remotePort,
      podRemotePort: resolved.podRemotePort,
      status: 'active',
      activeConnections: 0,
      totalConnections: 0,
      bytesIn: 0,
      bytesOut: 0,
      startedAt: Date.now(),
      seq: 0,
      snapshot,
      server,
      sockets: new Set(),
      wsConnections: new Set(),
    };

    server.on('connection', (socket: Socket) => {
      this.handleTcpConnection(record, socket);
    });

    server.on('error', (err: Error) => {
      record.lastError = redactErrorMessage(err);
      record.status = 'error';
      this.emitSessionUpdate(record, false);
    });

    this.sessions.set(sessionId, record);
    this.emitSessionUpdate(record, false);
    this.onSessionsChanged?.();
    return this.toDto(record);
  }

  public async stopForward(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    this.sessions.delete(sessionId);
    await this.teardownSession(session);
    this.onSessionsChanged?.();
    return true;
  }

  public async stopAll(): Promise<void> {
    const all = [...this.sessions.values()];
    this.sessions.clear();
    await Promise.all(all.map((s) => this.teardownSession(s)));
    if (all.length > 0) {
      this.onSessionsChanged?.();
    }
  }

  private async teardownSession(session: PortForwardSessionRecord): Promise<void> {
    session.status = 'stopped';

    for (const ws of [...session.wsConnections]) {
      try {
        ws.close(1000, 'Port forward stopped');
      } catch {
        // ignore
      }
    }
    session.wsConnections.clear();

    for (const sock of [...session.sockets]) {
      try {
        sock.destroy();
      } catch {
        // ignore
      }
    }
    session.sockets.clear();
    session.activeConnections = 0;

    await new Promise<void>((resolve) => {
      try {
        session.server.close(() => resolve());
      } catch {
        resolve();
      }
    });

    this.emitSessionUpdate(session, true);
  }

  private handleTcpConnection(session: PortForwardSessionRecord, socket: Socket): void {
    if (session.status !== 'active') {
      socket.destroy();
      return;
    }

    // Pause incoming TCP bytes while the per-connection Kubernetes WebSocket opens
    socket.pause();
    session.sockets.add(socket);
    session.activeConnections += 1;
    session.totalConnections += 1;

    let closed = false;
    let wsConn: K8sWsConnection | undefined;

    const cleanupConnection = (): void => {
      if (closed) return;
      closed = true;
      session.sockets.delete(socket);
      session.activeConnections = Math.max(0, session.activeConnections - 1);
      if (wsConn) {
        session.wsConnections.delete(wsConn);
        if (wsConn.isOpen) {
          wsConn.close(1000, 'TCP client closed');
        }
        wsConn = undefined;
      }
      if (!socket.destroyed) {
        try {
          socket.destroy();
        } catch {
          // ignore
        }
      }
    };

    socket.on('error', () => {
      cleanupConnection();
    });
    socket.on('close', () => {
      cleanupConnection();
    });

    void this.wsClient
      .connect(session.snapshot, session.context, {
        path: `/api/v1/namespaces/${encodeSeg(session.namespace)}/pods/${encodeSeg(session.podName)}/portforward`,
        query: [['ports', String(session.podRemotePort)]],
        protocols: ['v4.channel.k8s.io'],
        detachSignalOnResolve: true,
      })
      .then((conn) => {
        if (closed || session.status !== 'active' || socket.destroyed) {
          conn.close(1000, 'Connection cancelled');
          cleanupConnection();
          return;
        }

        wsConn = conn;
        session.wsConnections.add(conn);

        // Kubernetes v4.channel.k8s.io portforward prepends a 2-byte little-endian port ack
        // on the first frame(s) of Channel 0 (Data) and Channel 1 (Error).
        let dataAckRemaining = 2;
        let errorAckRemaining = 2;
        const errorChunks: Buffer[] = [];

        conn.onChannel((channel, data) => {
          if (closed) return;

          if (channel === K8S_PF_CHANNEL_DATA) {
            let payload = data;
            if (dataAckRemaining > 0) {
              const strip = Math.min(dataAckRemaining, payload.byteLength);
              dataAckRemaining -= strip;
              payload = payload.subarray(strip);
            }
            if (payload.byteLength > 0 && !socket.destroyed) {
              session.bytesIn += payload.byteLength;
              socket.write(payload);
            }
            return;
          }

          if (channel === K8S_PF_CHANNEL_ERROR) {
            let payload = data;
            if (errorAckRemaining > 0) {
              const strip = Math.min(errorAckRemaining, payload.byteLength);
              errorAckRemaining -= strip;
              payload = payload.subarray(strip);
            }
            if (payload.byteLength > 0) {
              errorChunks.push(Buffer.from(payload));
              const rawMsg = Buffer.concat(errorChunks).toString('utf8').trim();
              if (rawMsg) {
                session.lastError = redactText(rawMsg, conn.secretValues);
                this.emitSessionUpdate(session, false);
              }
            }
          }
        });

        conn.onError((err) => {
          session.lastError = redactErrorMessage(err, conn.secretValues);
          this.emitSessionUpdate(session, false);
          cleanupConnection();
        });

        conn.onClose(() => {
          if (!socket.destroyed) {
            try {
              socket.end();
            } catch {
              // ignore
            }
          }
          cleanupConnection();
        });

        socket.on('data', (chunk: Buffer | string) => {
          if (closed || !conn.isOpen) return;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          session.bytesOut += buf.byteLength;
          for (let offset = 0; offset < buf.byteLength; offset += PF_SEND_CHUNK_BYTES) {
            const slice = buf.subarray(offset, Math.min(buf.byteLength, offset + PF_SEND_CHUNK_BYTES));
            conn.sendChannel(K8S_PF_CHANNEL_DATA, slice);
          }
        });

        // Preserve half-closed TCP clients: do NOT tear down the WebSocket on socket 'end'
        // so in-flight pod responses continue draining back until socket 'close' or conn 'close'.

        conn.start();
        socket.resume();
      })
      .catch((err: unknown) => {
        session.lastError = redactErrorMessage(err);
        this.emitSessionUpdate(session, false);
        cleanupConnection();
      });
  }

  private async resolveTargetPod(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      namespace: string;
      targetKind: PortForwardTargetKind;
      resource: ResourceRef;
      remotePort: number;
      backendPodName?: string;
      backendPodUid?: string;
      signal?: AbortSignal;
    }
  ): Promise<{
    targetName: string;
    targetUid?: string;
    podName: string;
    podUid: string;
    podRemotePort: number;
  }> {
    const { context, namespace, targetKind, resource, remotePort, signal } = params;

    if (targetKind === 'Pod') {
      const podResp = await this.transport.requestJson<Record<string, unknown>>(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(resource.name!)}`,
        preferPartialMetadata: false,
        signal,
      });
      const pod = isRecord(podResp.data) ? podResp.data : {};
      const meta = getMetadata(pod);
      if (resource.uid && meta.uid && meta.uid !== resource.uid) {
        throw new K8sTransportError(
          'RESOURCE_CHANGED',
          `Pod "${namespace}/${resource.name}" was replaced (UID changed). Refresh before retrying.`,
          409,
          { expectedUid: resource.uid, liveUid: meta.uid }
        );
      }
      return {
        targetName: meta.name ?? resource.name!,
        targetUid: meta.uid,
        podName: meta.name ?? resource.name!,
        podUid: meta.uid ?? resource.uid ?? '',
        podRemotePort: remotePort,
      };
    }

    if (targetKind === 'Service') {
      const svcResp = await this.transport.requestJson<Record<string, unknown>>(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/services/${encodeSeg(resource.name!)}`,
        preferPartialMetadata: false,
        signal,
      });
      const svc = isRecord(svcResp.data) ? svcResp.data : {};
      const meta = getMetadata(svc);
      if (resource.uid && meta.uid && meta.uid !== resource.uid) {
        throw new K8sTransportError(
          'RESOURCE_CHANGED',
          `Service "${namespace}/${resource.name}" was replaced (UID changed). Refresh before retrying.`,
          409,
          { expectedUid: resource.uid, liveUid: meta.uid }
        );
      }

      const spec = isRecord(svc.spec) ? svc.spec : {};
      const sel = buildServiceLabelSelector(spec.selector);
      if (!sel.valid) {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          `Service "${namespace}/${resource.name}" does not have a valid Pod selector (${sel.reason}).`
        );
      }

      const podsResp = await this.transport.requestJson<K8sListResponse>(snapshot, context, {
        path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods`,
        query: { labelSelector: sel.selector },
        preferPartialMetadata: false,
        signal,
      });
      const podItems = sortByName(
        (podsResp.data.items ?? []).filter(isRecord),
        (p) => getMetadata(p).name ?? ''
      );
      if (podItems.length === 0) {
        throw new K8sTransportError(
          'NOT_FOUND',
          `No backend Pods found matching Service "${namespace}/${resource.name}".`,
          404
        );
      }

      // Prefer a Running & Ready backend Pod for Service forwarding
      const rankedPods = [...podItems].sort((a, b) => {
        const da = derivePodStatus(a);
        const db = derivePodStatus(b);
        const aRun = da.status === 'Running' ? 0 : 1;
        const bRun = db.status === 'Running' ? 0 : 1;
        if (aRun !== bRun) return aRun - bRun;
        const aReady = da.readyCount >= da.totalCount && da.totalCount > 0 ? 0 : 1;
        const bReady = db.readyCount >= db.totalCount && db.totalCount > 0 ? 0 : 1;
        if (aReady !== bReady) return aReady - bReady;
        return (getMetadata(a).name ?? '').localeCompare(getMetadata(b).name ?? '');
      });

      const chosenPod = rankedPods[0]!;
      const podMeta = getMetadata(chosenPod);
      const svcPorts = extractServiceTcpPorts(svc);
      const matchedSvcPort = svcPorts.find((p) => p.port === remotePort);

      let podRemotePort = remotePort;
      if (matchedSvcPort?.targetPort !== undefined) {
        if (typeof matchedSvcPort.targetPort === 'number') {
          podRemotePort = matchedSvcPort.targetPort;
        } else {
          const namedPort = findNamedPortOnPod(chosenPod, matchedSvcPort.targetPort);
          if (!namedPort) {
            throw new K8sTransportError(
              'NOT_FOUND',
              `Named targetPort "${matchedSvcPort.targetPort}" on Service "${resource.name}" was not found on backend Pod "${podMeta.name}".`,
              404
            );
          }
          podRemotePort = namedPort;
        }
      }

      return {
        targetName: meta.name ?? resource.name!,
        targetUid: meta.uid,
        podName: podMeta.name ?? '',
        podUid: podMeta.uid ?? '',
        podRemotePort,
      };
    }

    // Deployment: NEVER silently auto-select a backend Pod — require explicit user selection!
    const backendPodName =
      typeof params.backendPodName === 'string' ? params.backendPodName.trim() : '';
    if (!backendPodName) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        'Port forwarding a Deployment requires an explicit backendPodName selected by the user.'
      );
    }

    const depResp = await this.transport.requestJson<Record<string, unknown>>(snapshot, context, {
      path: `/apis/apps/v1/namespaces/${encodeSeg(namespace)}/deployments/${encodeSeg(resource.name!)}`,
      preferPartialMetadata: false,
      signal,
    });
    const dep = isRecord(depResp.data) ? depResp.data : {};
    const depMeta = getMetadata(dep);
    if (resource.uid && depMeta.uid && depMeta.uid !== resource.uid) {
      throw new K8sTransportError(
        'RESOURCE_CHANGED',
        `Deployment "${namespace}/${resource.name}" was replaced (UID changed). Refresh before retrying.`,
        409,
        { expectedUid: resource.uid, liveUid: depMeta.uid }
      );
    }

    const depSpec = isRecord(dep.spec) ? dep.spec : {};
    const sel = buildControllerLabelSelector(depSpec.selector);
    if (!sel.valid) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `Deployment "${namespace}/${resource.name}" does not have a valid selector (${sel.reason}).`
      );
    }

    const podsResp = await this.transport.requestJson<K8sListResponse>(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods`,
      query: { labelSelector: sel.selector },
      preferPartialMetadata: false,
      signal,
    });
    const matchedPod = (podsResp.data.items ?? [])
      .filter(isRecord)
      .find((p) => getMetadata(p).name === backendPodName);

    if (!matchedPod) {
      throw new K8sTransportError(
        'NOT_FOUND',
        `Selected backend Pod "${backendPodName}" does not belong to Deployment "${namespace}/${resource.name}".`,
        404
      );
    }

    const podMeta = getMetadata(matchedPod);
    if (params.backendPodUid && podMeta.uid && podMeta.uid !== params.backendPodUid) {
      throw new K8sTransportError(
        'RESOURCE_CHANGED',
        `Selected backend Pod "${backendPodName}" was replaced (UID changed). Re-select a backend Pod.`,
        409,
        { expectedUid: params.backendPodUid, liveUid: podMeta.uid }
      );
    }

    return {
      targetName: depMeta.name ?? resource.name!,
      targetUid: depMeta.uid,
      podName: podMeta.name ?? backendPodName,
      podUid: podMeta.uid ?? params.backendPodUid ?? '',
      podRemotePort: remotePort,
    };
  }

  private emitSessionUpdate(session: PortForwardSessionRecord, done: boolean): void {
    session.seq += 1;
    this.emitStream({
      streamId: session.sessionId,
      kind: 'portforward',
      seq: session.seq,
      items: [this.toDto(session)],
      status: session.status,
      done,
      ...(session.lastError ? { error: session.lastError } : {}),
      identityEpoch: session.identityEpoch,
    });
  }

  private toDto(s: PortForwardSessionRecord): PortForwardSessionDto {
    return {
      sessionId: s.sessionId,
      context: s.context,
      targetKind: s.targetKind,
      targetName: s.targetName,
      namespace: s.namespace,
      ...(s.targetUid ? { targetUid: s.targetUid } : {}),
      podName: s.podName,
      podUid: s.podUid,
      localHost: '127.0.0.1',
      localPort: s.localPort,
      remotePort: s.remotePort,
      podRemotePort: s.podRemotePort,
      url: `http://127.0.0.1:${s.localPort}`,
      status: s.status,
      activeConnections: s.activeConnections,
      totalConnections: s.totalConnections,
      bytesIn: s.bytesIn,
      bytesOut: s.bytesOut,
      startedAt: s.startedAt,
      ...(s.lastError ? { lastError: s.lastError } : {}),
    };
  }
}
