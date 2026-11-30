import { randomUUID } from 'node:crypto';
import {
  MAX_PUSH_BATCH_BYTES,
  MAX_RESPONSE_BYTES,
  PUSH_BATCH_INTERVAL_MS,
  type StreamEventPayload,
} from '../../protocol.ts';
import type {
  PodContainerOption,
  PodLogPodOption,
  PodLogsCatchupResponse,
  PodLogsStartRequest,
  PodLogsStartResponse,
  PodLogsTargetsResponse,
} from '../../shared/inspect-types.ts';
import type { ResourceRef } from '../../shared/tree-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';
import { buildResourceItemPath } from './resource-paths.ts';
import { buildControllerLabelSelector, buildServiceLabelSelector } from './selectors.ts';
import { K8sTransportError, type K8sStreamHandle, type K8sTransport } from './transport.ts';
import {
  derivePodStatus,
  encodeSeg,
  getMetadata,
  isRecord,
  sortByName,
  type K8sListResponse,
} from './tree-projection.ts';

export const MAX_ACTIVE_LOG_SESSIONS = 8;
export const LOG_BATCH_MAX_LINES = 200;
export const LOG_RING_MAX_LINES = 2_000;
export const LOG_RING_MAX_BYTES = 1024 * 1024;
export const LOG_PENDING_MAX_LINES = 2_000;
export const LOG_PENDING_MAX_BYTES = 512 * 1024;
const MAX_SINGLE_LINE_BYTES = 32 * 1024;

export interface LogSessionManagerOptions {
  transport: K8sTransport;
  emitStream: (payload: StreamEventPayload) => void;
  batchIntervalMs?: number;
  maxPushBatchBytes?: number;
  maxBatchLines?: number;
  maxRingLines?: number;
  maxRingBytes?: number;
  maxPendingLines?: number;
  maxPendingBytes?: number;
  maxActiveSessions?: number;
}

interface RingLine {
  seq: number;
  text: string;
  bytes: number;
}

interface LogSessionRecord {
  sessionId: string;
  context: string;
  identityEpoch: string;
  namespace: string;
  podName: string;
  container: string;
  follow: boolean;
  handle?: K8sStreamHandle;
  secretValues: readonly string[];
  ring: RingLine[];
  ringBytes: number;
  oldestSeq: number;
  latestSeq: number;
  ringEvicted: boolean;
  pending: RingLine[];
  pendingBytes: number;
  partialLine: string;
  flushTimer?: ReturnType<typeof setTimeout>;
  done: boolean;
  truncated: boolean;
  error?: string;
}

function extractPodContainers(pod: Record<string, unknown>): PodContainerOption[] {
  const spec = isRecord(pod.spec) ? pod.spec : {};
  const status = isRecord(pod.status) ? pod.status : {};
  const appStatuses = Array.isArray(status.containerStatuses) ? status.containerStatuses.filter(isRecord) : [];
  const initStatuses = Array.isArray(status.initContainerStatuses) ? status.initContainerStatuses.filter(isRecord) : [];
  const ephStatuses = Array.isArray(status.ephemeralContainerStatuses) ? status.ephemeralContainerStatuses.filter(isRecord) : [];

  const mapState = (st?: Record<string, unknown>): string | undefined => {
    if (!st || !isRecord(st.state)) return undefined;
    if (isRecord(st.state.running)) return 'Running';
    if (isRecord(st.state.waiting)) {
      return typeof st.state.waiting.reason === 'string' ? st.state.waiting.reason : 'Waiting';
    }
    if (isRecord(st.state.terminated)) {
      return typeof st.state.terminated.reason === 'string' ? st.state.terminated.reason : 'Terminated';
    }
    return undefined;
  };

  const out: PodContainerOption[] = [];
  const add = (
    list: unknown,
    category: PodContainerOption['category'],
    statuses: Record<string, unknown>[]
  ): void => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!isRecord(item) || typeof item.name !== 'string' || !item.name) continue;
      const st = statuses.find((s) => s.name === item.name);
      out.push({
        name: item.name,
        category,
        state: mapState(st),
        ready: st ? Boolean(st.ready) : undefined,
        restartCount: st && typeof st.restartCount === 'number' ? st.restartCount : undefined,
      });
    }
  };

  add(spec.containers, 'app', appStatuses);
  add(spec.initContainers, 'init', initStatuses);
  add(spec.ephemeralContainers, 'ephemeral', ephStatuses);
  return out;
}

function buildPodLogOption(pod: Record<string, unknown>, fallbackNs: string): PodLogPodOption | null {
  const meta = getMetadata(pod);
  if (!meta.name) return null;
  const podInfo = derivePodStatus(pod);
  return {
    name: meta.name,
    namespace: meta.namespace ?? fallbackNs,
    uid: meta.uid,
    status: podInfo.status,
    containers: extractPodContainers(pod),
  };
}

export class LogSessionManager {
  private readonly transport: K8sTransport;
  private readonly emitStream: (payload: StreamEventPayload) => void;
  private readonly batchIntervalMs: number;
  private readonly maxPushBatchBytes: number;
  private readonly maxBatchLines: number;
  private readonly maxRingLines: number;
  private readonly maxRingBytes: number;
  private readonly maxPendingLines: number;
  private readonly maxPendingBytes: number;
  private readonly maxActiveSessions: number;
  private readonly sessions = new Map<string, LogSessionRecord>();

  constructor(options: LogSessionManagerOptions) {
    this.transport = options.transport;
    this.emitStream = options.emitStream;
    this.batchIntervalMs = options.batchIntervalMs ?? PUSH_BATCH_INTERVAL_MS;
    this.maxPushBatchBytes = options.maxPushBatchBytes ?? MAX_PUSH_BATCH_BYTES;
    this.maxBatchLines = options.maxBatchLines ?? LOG_BATCH_MAX_LINES;
    this.maxRingLines = options.maxRingLines ?? LOG_RING_MAX_LINES;
    this.maxRingBytes = options.maxRingBytes ?? LOG_RING_MAX_BYTES;
    this.maxPendingLines = options.maxPendingLines ?? LOG_PENDING_MAX_LINES;
    this.maxPendingBytes = options.maxPendingBytes ?? LOG_PENDING_MAX_BYTES;
    this.maxActiveSessions = options.maxActiveSessions ?? MAX_ACTIVE_LOG_SESSIONS;
  }

  public activeCount(): number {
    let count = 0;
    for (const session of this.sessions.values()) {
      if (!session.done) count += 1;
    }
    return count;
  }

  /**
   * Lists Pod & Container (`app` / `init` / `ephemeral`) log targets for a Pod or a
   * workload/Service controller (`Job`, `Deployment`, `StatefulSet`, `DaemonSet`, `Service`).
   */
  public async listLogTargets(
    snapshot: KubeconfigSnapshot,
    params: { context: string; resource: ResourceRef },
    signal?: AbortSignal
  ): Promise<PodLogsTargetsResponse> {
    const activeNs =
      params.resource.namespace ??
      snapshot.activeNamespace ??
      snapshot.contexts.get(params.context)?.namespace ??
      'default';
    const kind = (params.resource.kind ?? '').toLowerCase();

    if (kind === 'pod' || params.resource.plural === 'pods') {
      const target = buildResourceItemPath(params.resource, activeNs);
      const resp = await this.transport.requestJson<Record<string, unknown>>(
        snapshot,
        params.context,
        { path: target.path, preferPartialMetadata: false, signal }
      );
      const opt = isRecord(resp.data) ? buildPodLogOption(resp.data, activeNs) : null;
      return { pods: opt ? [opt] : [] };
    }

    // Workload / Service controller: resolve validated selector (never fall back to unfiltered /pods)
    let selector = params.resource.selector;
    if (!selector) {
      const target = buildResourceItemPath(params.resource, activeNs);
      const ownerResp = await this.transport.requestJson<Record<string, unknown>>(
        snapshot,
        params.context,
        { path: target.path, preferPartialMetadata: false, signal }
      );
      const spec = isRecord(ownerResp.data?.spec) ? ownerResp.data.spec : {};
      const selResult =
        kind === 'service'
          ? buildServiceLabelSelector(spec.selector)
          : buildControllerLabelSelector(spec.selector);
      if (!selResult.valid) {
        return { pods: [], warning: selResult.reason };
      }
      selector = selResult.selector;
    }

    const podsResp = await this.transport.requestJson<K8sListResponse>(
      snapshot,
      params.context,
      {
        path: `/api/v1/namespaces/${encodeSeg(activeNs)}/pods`,
        query: { labelSelector: selector },
        preferPartialMetadata: false,
        signal,
      }
    );

    const items = sortByName(
      (podsResp.data.items ?? []).filter(isRecord),
      (p) => getMetadata(p).name ?? ''
    );
    const pods = items
      .map((p) => buildPodLogOption(p, activeNs))
      .filter((p): p is PodLogPodOption => p !== null);

    return { pods };
  }

  public async startLogs(
    snapshot: KubeconfigSnapshot,
    req: PodLogsStartRequest,
    signal?: AbortSignal
  ): Promise<PodLogsStartResponse> {
    if (!req.podName || !req.container) {
      throw new K8sTransportError('INVALID_PARAMS', 'podName and container are required to fetch logs.');
    }

    const ns =
      req.namespace ||
      snapshot.activeNamespace ||
      snapshot.contexts.get(req.context)?.namespace ||
      'default';

    // Evict completed sessions if map grows large
    if (this.sessions.size >= this.maxActiveSessions * 2) {
      for (const [id, s] of this.sessions.entries()) {
        if (s.done) {
          this.sessions.delete(id);
          if (this.sessions.size < this.maxActiveSessions * 2) break;
        }
      }
    }

    if (req.follow && this.activeCount() >= this.maxActiveSessions) {
      throw new K8sTransportError(
        'CONFLICT',
        `Maximum of ${this.maxActiveSessions} concurrent live log streams reached. Stop an existing stream first.`
      );
    }

    const query: Record<string, string | number | boolean | undefined> = {
      container: req.container,
    };
    if (typeof req.tailLines === 'number' && Number.isFinite(req.tailLines) && req.tailLines > 0) {
      query.tailLines = Math.min(10_000, Math.trunc(req.tailLines));
    }
    if (typeof req.sinceSeconds === 'number' && Number.isFinite(req.sinceSeconds) && req.sinceSeconds > 0) {
      query.sinceSeconds = Math.trunc(req.sinceSeconds);
    }
    if (req.timestamps) {
      query.timestamps = true;
    }
    if (req.previous) {
      query.previous = true;
    }
    if (req.follow) {
      query.follow = true;
    }

    const handle = await this.transport.openStream(snapshot, req.context, {
      path: `/api/v1/namespaces/${encodeSeg(ns)}/pods/${encodeSeg(req.podName)}/log`,
      query,
      accept: 'text/plain, */*',
      signal,
      detachSignalOnResolve: Boolean(req.follow),
    });

    const sessionId = `log-${randomUUID()}`;
    const session: LogSessionRecord = {
      sessionId,
      context: req.context,
      identityEpoch: snapshot.identityEpoch,
      namespace: ns,
      podName: req.podName,
      container: req.container,
      follow: Boolean(req.follow),
      handle,
      secretValues: handle.secretValues,
      ring: [],
      ringBytes: 0,
      oldestSeq: 0,
      latestSeq: 0,
      ringEvicted: false,
      pending: [],
      pendingBytes: 0,
      partialLine: '',
      done: false,
      truncated: false,
    };
    this.sessions.set(sessionId, session);

    if (!req.follow) {
      await this.readSnapshotToCompletion(session, handle);
      const initialLines = this.fitLinesToIpcBudget(
        session.ring.map((r) => r.text),
        MAX_RESPONSE_BYTES - 4096
      );
      const truncated = session.truncated || session.ringEvicted || initialLines.truncated;
      return {
        sessionId,
        podName: req.podName,
        namespace: ns,
        container: req.container,
        follow: false,
        seq: session.latestSeq,
        lines: initialLines.lines,
        done: true,
        truncated,
        ...(session.error ? { error: session.error } : {}),
      };
    }

    this.attachFollowStream(session, handle);

    return {
      sessionId,
      podName: req.podName,
      namespace: ns,
      container: req.container,
      follow: true,
      seq: 0,
      lines: [],
      done: false,
      truncated: false,
    };
  }

  public catchupLogs(sessionId: string, afterSeq: number): PodLogsCatchupResponse {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError('NOT_FOUND', `Log session "${sessionId}" was not found.`);
    }

    const safeAfter = Number.isFinite(afterSeq) && afterSeq >= 0 ? Math.trunc(afterSeq) : 0;
    const missedOldest = session.ringEvicted && safeAfter < session.oldestSeq - 1;
    const delta = session.ring.filter((entry) => entry.seq > safeAfter).map((entry) => entry.text);
    const fitted = this.fitLinesToIpcBudget(delta, MAX_RESPONSE_BYTES - 4096);

    return {
      sessionId,
      seq: session.latestSeq,
      lines: fitted.lines,
      done: session.done,
      truncated: session.truncated || missedOldest || fitted.truncated,
      ...(session.error ? { error: session.error } : {}),
    };
  }

  public stopLogs(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    this.teardownSession(session, true);
    return true;
  }

  public stopAll(): void {
    for (const session of this.sessions.values()) {
      this.teardownSession(session, false);
    }
    this.sessions.clear();
  }

  private teardownSession(session: LogSessionRecord, keepRecord: boolean): void {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = undefined;
    }
    session.done = true;
    session.pending.length = 0;
    session.pendingBytes = 0;
    if (session.handle) {
      try {
        session.handle.close();
      } catch {
        // ignore close error
      }
      session.handle = undefined;
    }
    if (!keepRecord) {
      this.sessions.delete(session.sessionId);
    }
  }

  private pushLine(session: LogSessionRecord, rawLine: string, queueForPush: boolean): void {
    let line = redactText(rawLine, session.secretValues);
    const lineBytes = Buffer.byteLength(line, 'utf8');
    if (lineBytes > MAX_SINGLE_LINE_BYTES) {
      line = `${Buffer.from(line, 'utf8').subarray(0, MAX_SINGLE_LINE_BYTES).toString('utf8')}...[truncated]`;
      session.truncated = true;
    }
    const finalBytes = Buffer.byteLength(line, 'utf8');
    session.latestSeq += 1;
    const entry: RingLine = { seq: session.latestSeq, text: line, bytes: finalBytes };

    session.ring.push(entry);
    session.ringBytes += finalBytes;
    if (session.oldestSeq === 0) {
      session.oldestSeq = entry.seq;
    }

    while (
      session.ring.length > this.maxRingLines ||
      (session.ringBytes > this.maxRingBytes && session.ring.length > 1)
    ) {
      const removed = session.ring.shift();
      if (!removed) break;
      session.ringBytes -= removed.bytes;
      session.ringEvicted = true;
      session.truncated = true;
      session.oldestSeq = session.ring[0]?.seq ?? session.latestSeq;
    }

    if (queueForPush) {
      session.pending.push(entry);
      session.pendingBytes += finalBytes;
      while (
        session.pending.length > this.maxPendingLines ||
        (session.pendingBytes > this.maxPendingBytes && session.pending.length > 1)
      ) {
        const dropped = session.pending.shift();
        if (!dropped) break;
        session.pendingBytes = Math.max(0, session.pendingBytes - dropped.bytes);
        session.truncated = true;
      }
      this.scheduleFlush(session);
    }
  }

  private ingestChunk(session: LogSessionRecord, chunk: Buffer | string, queueForPush: boolean): void {
    const text = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : chunk;
    const combined = session.partialLine + text;
    const parts = combined.split(/\r?\n/);
    session.partialLine = parts.pop() ?? '';

    for (const part of parts) {
      this.pushLine(session, part, queueForPush);
    }

    if (Buffer.byteLength(session.partialLine, 'utf8') > MAX_SINGLE_LINE_BYTES) {
      this.pushLine(session, session.partialLine, queueForPush);
      session.partialLine = '';
    }
  }

  private flushPartial(session: LogSessionRecord, queueForPush: boolean): void {
    if (session.partialLine.length > 0) {
      this.pushLine(session, session.partialLine, queueForPush);
      session.partialLine = '';
    }
  }

  private readSnapshotToCompletion(
    session: LogSessionRecord,
    handle: K8sStreamHandle
  ): Promise<void> {
    return new Promise((resolve) => {
      let finished = false;
      const finish = (): void => {
        if (finished) return;
        finished = true;
        this.flushPartial(session, false);
        session.done = true;
        handle.close();
        session.handle = undefined;
        resolve();
      };

      handle.stream.on('data', (chunk: Buffer | string) => {
        if (finished) return;
        this.ingestChunk(session, chunk, false);
      });
      handle.stream.once('end', finish);
      handle.stream.once('close', finish);
      handle.stream.once('error', (err: Error) => {
        session.error = redactErrorMessage(err, session.secretValues);
        finish();
      });
    });
  }

  private attachFollowStream(session: LogSessionRecord, handle: K8sStreamHandle): void {
    const finishStream = (err?: Error): void => {
      if (session.done) return;
      this.flushPartial(session, true);
      if (err) {
        session.error = redactErrorMessage(err, session.secretValues);
      }
      session.done = true;
      handle.close();
      session.handle = undefined;
      this.flushPendingNow(session, true);
    };

    handle.stream.on('data', (chunk: Buffer | string) => {
      if (session.done) return;
      this.ingestChunk(session, chunk, true);
    });

    handle.stream.once('end', () => finishStream());
    handle.stream.once('close', () => finishStream());
    handle.stream.once('error', (err: Error) => finishStream(err));
  }

  private scheduleFlush(session: LogSessionRecord): void {
    if (session.flushTimer) return;
    session.flushTimer = setTimeout(() => {
      session.flushTimer = undefined;
      this.flushPendingNow(session, false);
    }, this.batchIntervalMs);
  }

  private flushPendingNow(session: LogSessionRecord, forceTerminalEmit: boolean): void {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = undefined;
    }

    if (session.pending.length === 0) {
      if (forceTerminalEmit) {
        this.emitStream({
          streamId: session.sessionId,
          kind: 'log',
          seq: session.latestSeq,
          lines: [],
          done: session.done,
          truncated: session.truncated || session.ringEvicted,
          ...(session.error ? { error: session.error } : {}),
          identityEpoch: session.identityEpoch,
        });
      }
      return;
    }

    const batchLines: string[] = [];
    let batchSeq = session.latestSeq;
    // Reserve ~1 KiB for envelope JSON metadata
    const maxPayloadBytes = Math.max(4096, this.maxPushBatchBytes - 1024);
    let accumulatedBytes = 0;

    while (session.pending.length > 0 && batchLines.length < this.maxBatchLines) {
      const next = session.pending[0]!;
      const encodedLen = Buffer.byteLength(JSON.stringify(next.text), 'utf8') + 2;
      if (batchLines.length > 0 && accumulatedBytes + encodedLen > maxPayloadBytes) {
        break;
      }
      session.pending.shift();
      session.pendingBytes = Math.max(0, session.pendingBytes - next.bytes);
      batchLines.push(next.text);
      batchSeq = next.seq;
      accumulatedBytes += encodedLen;
    }

    const hasMorePending = session.pending.length > 0;
    const payload: StreamEventPayload = {
      streamId: session.sessionId,
      kind: 'log',
      seq: batchSeq,
      lines: batchLines,
      done: session.done && !hasMorePending,
      truncated: session.truncated || session.ringEvicted,
      ...(session.error && !hasMorePending ? { error: session.error } : {}),
      identityEpoch: session.identityEpoch,
    };

    this.emitStream(payload);

    if (hasMorePending) {
      this.scheduleFlush(session);
    }
  }

  private fitLinesToIpcBudget(
    lines: string[],
    maxBytes: number
  ): { lines: string[]; truncated: boolean } {
    const out: string[] = [];
    let bytes = 0;
    let truncated = false;
    // Keep newest tail lines if snapshot exceeds IPC budget
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i]!;
      const cost = Buffer.byteLength(JSON.stringify(line), 'utf8') + 2;
      if (bytes + cost > maxBytes) {
        truncated = true;
        break;
      }
      out.push(line);
      bytes += cost;
    }
    out.reverse();
    return { lines: out, truncated };
  }
}
