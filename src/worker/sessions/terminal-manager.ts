import { randomUUID } from 'node:crypto';
import { StringDecoder } from 'node:string_decoder';
import {
  MAX_PUSH_BATCH_BYTES,
  TERMINAL_BATCH_INTERVAL_MS,
  type StreamEventPayload,
} from '../../protocol.ts';
import type {
  TerminalReattachDto,
  TerminalSessionDto,
  TerminalSessionStatus,
  TerminalStartRequest,
} from '../../shared/session-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';
import { K8sTransportError, type K8sTransport } from '../k8s/transport.ts';
import { encodeSeg, getMetadata, isRecord } from '../k8s/tree-projection.ts';
import {
  DEFAULT_WS_PROTOCOLS,
  K8S_CHANNEL_ERROR,
  K8S_CHANNEL_RESIZE,
  K8S_CHANNEL_STDERR,
  K8S_CHANNEL_STDIN,
  K8S_CHANNEL_STDOUT,
  parseK8sExecStatus,
  type K8sWsClient,
  type K8sWsConnection,
} from '../k8s/ws-client.ts';

export const MAX_ACTIVE_TERMINALS = 6;
export const TERMINAL_REATTACH_MAX_BYTES = 256 * 1024;
export const TERMINAL_MAX_INPUT_BYTES = 64 * 1024;
const DEFAULT_TERMINAL_COMMAND = ['/bin/sh'];
const DEFAULT_COLS = 80;
const DEFAULT_ROWS = 24;

export interface TerminalSessionManagerOptions {
  transport: K8sTransport;
  wsClient: K8sWsClient;
  emitStream: (payload: StreamEventPayload) => void;
  isReadOnly: () => boolean;
  onSessionsChanged?: () => void;
  batchIntervalMs?: number;
  maxPushBatchBytes?: number;
  maxReattachBytes?: number;
  maxActiveSessions?: number;
}

interface RingChunk {
  text: string;
  bytes: number;
}

interface TerminalSessionRecord {
  sessionId: string;
  context: string;
  identityEpoch: string;
  namespace: string;
  podName: string;
  podUid: string;
  container: string;
  command: string[];
  cols: number;
  rows: number;
  status: TerminalSessionStatus;
  startedAt: number;
  seq: number;
  exitCode?: number;
  error?: string;
  conn?: K8sWsConnection;
  secretValues: readonly string[];
  stdoutDecoder: StringDecoder;
  stderrDecoder: StringDecoder;
  ring: RingChunk[];
  ringBytes: number;
  ringTruncated: boolean;
  pendingText: string;
  flushTimer?: ReturnType<typeof setTimeout>;
}

function clampCols(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_COLS;
  return Math.min(500, Math.max(10, Math.trunc(value)));
}

function clampRows(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_ROWS;
  return Math.min(200, Math.max(4, Math.trunc(value)));
}

export function podHasContainer(pod: Record<string, unknown>, containerName: string): boolean {
  const spec = isRecord(pod.spec) ? pod.spec : {};
  const lists = [spec.containers, spec.initContainers, spec.ephemeralContainers];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (isRecord(item) && item.name === containerName) {
        return true;
      }
    }
  }
  return false;
}

export async function verifyLivePodContainer(
  transport: K8sTransport,
  snapshot: KubeconfigSnapshot,
  params: {
    context: string;
    namespace: string;
    podName: string;
    podUid: string;
    container: string;
  },
  signal?: AbortSignal
): Promise<void> {
  const podPath = `/api/v1/namespaces/${encodeSeg(params.namespace)}/pods/${encodeSeg(params.podName)}`;
  const resp = await transport.requestJson<Record<string, unknown>>(snapshot, params.context, {
    path: podPath,
    preferPartialMetadata: false,
    signal,
  });

  const pod = isRecord(resp.data) ? resp.data : {};
  const meta = getMetadata(pod);
  if (meta.uid && meta.uid !== params.podUid) {
    throw new K8sTransportError(
      'RESOURCE_CHANGED',
      `Pod "${params.namespace}/${params.podName}" was replaced (UID changed). Refresh before retrying.`,
      409,
      { expectedUid: params.podUid, liveUid: meta.uid }
    );
  }

  if (!podHasContainer(pod, params.container)) {
    throw new K8sTransportError(
      'NOT_FOUND',
      `Container "${params.container}" was not found in Pod "${params.namespace}/${params.podName}".`,
      404
    );
  }
}

export class TerminalSessionManager {
  private readonly transport: K8sTransport;
  private readonly wsClient: K8sWsClient;
  private readonly emitStream: (payload: StreamEventPayload) => void;
  private readonly isReadOnly: () => boolean;
  private readonly onSessionsChanged?: () => void;
  private readonly batchIntervalMs: number;
  private readonly maxPushBatchBytes: number;
  private readonly maxReattachBytes: number;
  private readonly maxActiveSessions: number;
  private readonly sessions = new Map<string, TerminalSessionRecord>();

  constructor(options: TerminalSessionManagerOptions) {
    this.transport = options.transport;
    this.wsClient = options.wsClient;
    this.emitStream = options.emitStream;
    this.isReadOnly = options.isReadOnly;
    this.onSessionsChanged = options.onSessionsChanged;
    this.batchIntervalMs = options.batchIntervalMs ?? TERMINAL_BATCH_INTERVAL_MS;
    this.maxPushBatchBytes = options.maxPushBatchBytes ?? MAX_PUSH_BATCH_BYTES;
    this.maxReattachBytes = options.maxReattachBytes ?? TERMINAL_REATTACH_MAX_BYTES;
    this.maxActiveSessions = options.maxActiveSessions ?? MAX_ACTIVE_TERMINALS;
  }

  public activeCount(): number {
    let count = 0;
    for (const s of this.sessions.values()) {
      if (s.status === 'connecting' || s.status === 'connected') {
        count += 1;
      }
    }
    return count;
  }

  public listSessions(context?: string): TerminalSessionDto[] {
    const out: TerminalSessionDto[] = [];
    for (const s of this.sessions.values()) {
      if (context && s.context !== context) continue;
      out.push(this.toDto(s));
    }
    out.sort((a, b) => a.startedAt - b.startedAt);
    return out;
  }

  public async startSession(
    snapshot: KubeconfigSnapshot,
    req: TerminalStartRequest,
    signal?: AbortSignal
  ): Promise<TerminalSessionDto> {
    if (this.isReadOnly()) {
      throw new K8sTransportError(
        'FORBIDDEN',
        'Interactive container terminal is blocked while Read-Only Mode is enabled.',
        403,
        { readOnlyMode: true }
      );
    }

    const context = typeof req.context === 'string' ? req.context.trim() : '';
    const namespace = typeof req.namespace === 'string' ? req.namespace.trim() : '';
    const podName = typeof req.podName === 'string' ? req.podName.trim() : '';
    const podUid = typeof req.podUid === 'string' ? req.podUid.trim() : '';
    const container = typeof req.container === 'string' ? req.container.trim() : '';

    if (!context || !namespace || !podName || !podUid || !container) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        'terminal.start requires context, namespace, podName, podUid, and container.'
      );
    }

    let command: string[];
    if (req.command === undefined) {
      command = [...DEFAULT_TERMINAL_COMMAND];
    } else if (
      Array.isArray(req.command) &&
      req.command.length > 0 &&
      req.command.length <= 32 &&
      req.command.every((arg) => typeof arg === 'string' && arg.length > 0)
    ) {
      command = [...req.command];
    } else {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        'terminal.start command must be a non-empty array of non-empty strings.'
      );
    }

    // Evict old closed sessions if map has accumulated closed records
    if (this.sessions.size >= this.maxActiveSessions * 2) {
      for (const [id, s] of this.sessions.entries()) {
        if (s.status === 'closed' || s.status === 'error') {
          this.sessions.delete(id);
          if (this.sessions.size < this.maxActiveSessions * 2) break;
        }
      }
    }

    if (this.activeCount() >= this.maxActiveSessions) {
      throw new K8sTransportError(
        'CONFLICT',
        `Maximum of ${this.maxActiveSessions} concurrent terminal sessions reached. Terminate an existing session first.`,
        409
      );
    }

    const cols = clampCols(req.cols);
    const rows = clampRows(req.rows);

    await verifyLivePodContainer(
      this.transport,
      snapshot,
      { context, namespace, podName, podUid, container },
      signal
    );

    const query: Array<[string, string]> = [
      ['container', container],
      ['stdin', 'true'],
      ['stdout', 'true'],
      ['stderr', 'true'],
      ['tty', 'true'],
      ...command.map((arg): [string, string] => ['command', arg]),
    ];

    const conn = await this.wsClient.connect(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(podName)}/exec`,
      query,
      protocols: DEFAULT_WS_PROTOCOLS,
      signal,
      detachSignalOnResolve: true,
    });

    const sessionId = `term-${randomUUID()}`;
    const record: TerminalSessionRecord = {
      sessionId,
      context,
      identityEpoch: snapshot.identityEpoch,
      namespace,
      podName,
      podUid,
      container,
      command,
      cols,
      rows,
      status: 'connected',
      startedAt: Date.now(),
      seq: 0,
      conn,
      secretValues: conn.secretValues,
      stdoutDecoder: new StringDecoder('utf8'),
      stderrDecoder: new StringDecoder('utf8'),
      ring: [],
      ringBytes: 0,
      ringTruncated: false,
      pendingText: '',
    };

    this.sessions.set(sessionId, record);
    this.attachConnection(record, conn);
    // Send initial PTY dimensions immediately on Channel 4
    conn.sendChannel(K8S_CHANNEL_RESIZE, JSON.stringify({ Width: cols, Height: rows }));
    conn.start();
    this.onSessionsChanged?.();

    return this.toDto(record);
  }

  public sendInput(sessionId: string, data: string): boolean {
    if (this.isReadOnly()) {
      throw new K8sTransportError(
        'FORBIDDEN',
        'Terminal input is blocked while Read-Only Mode is enabled.',
        403,
        { readOnlyMode: true }
      );
    }
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError('NOT_FOUND', `Terminal session "${sessionId}" was not found.`, 404);
    }
    if (session.status !== 'connected' || !session.conn?.isOpen) {
      throw new K8sTransportError('CONFLICT', `Terminal session "${sessionId}" is not connected.`, 409);
    }
    if (typeof data !== 'string') {
      throw new K8sTransportError('INVALID_PARAMS', 'terminal.input requires string data.');
    }
    if (Buffer.byteLength(data, 'utf8') > TERMINAL_MAX_INPUT_BYTES) {
      throw new K8sTransportError('TOO_LARGE', 'Terminal input chunk exceeds 64 KiB limit.');
    }
    if (data.length === 0) return true;
    return session.conn.sendChannel(K8S_CHANNEL_STDIN, data);
  }

  public resize(sessionId: string, cols: number, rows: number): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError('NOT_FOUND', `Terminal session "${sessionId}" was not found.`, 404);
    }
    if (session.status !== 'connected' || !session.conn?.isOpen) {
      return false;
    }
    const safeCols = clampCols(cols);
    const safeRows = clampRows(rows);
    session.cols = safeCols;
    session.rows = safeRows;
    return session.conn.sendChannel(
      K8S_CHANNEL_RESIZE,
      JSON.stringify({ Width: safeCols, Height: safeRows })
    );
  }

  public reattach(sessionId: string): TerminalReattachDto {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new K8sTransportError('NOT_FOUND', `Terminal session "${sessionId}" was not found.`, 404);
    }
    // Flush any buffered output first so snapshot + seq stay cleanly synchronized with stream pushes
    if (session.pendingText.length > 0) {
      this.flushPendingNow(session, false);
    }
    const snapshot = session.ring.map((c) => c.text).join('');
    return {
      session: this.toDto(session),
      snapshot,
      seq: session.seq,
      truncated: session.ringTruncated,
    };
  }

  public closeSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) return false;
    this.teardownSession(session, true);
    this.sessions.delete(sessionId);
    this.onSessionsChanged?.();
    return true;
  }

  public stopAll(): void {
    const hadAny = this.sessions.size > 0;
    for (const session of this.sessions.values()) {
      this.teardownSession(session, true);
    }
    this.sessions.clear();
    if (hadAny) {
      this.onSessionsChanged?.();
    }
  }

  private attachConnection(session: TerminalSessionRecord, conn: K8sWsConnection): void {
    conn.onChannel((channel, data) => {
      if (session.status === 'closed' || session.status === 'error') return;
      if (channel === K8S_CHANNEL_STDOUT) {
        const text = session.stdoutDecoder.write(data);
        if (text.length > 0) this.appendOutput(session, text);
      } else if (channel === K8S_CHANNEL_STDERR) {
        const text = session.stderrDecoder.write(data);
        if (text.length > 0) this.appendOutput(session, text);
      } else if (channel === K8S_CHANNEL_ERROR) {
        const parsed = parseK8sExecStatus(data, session.secretValues);
        session.exitCode = parsed.exitCode;
        if (parsed.status === 'Failure' && parsed.message) {
          session.error = parsed.message;
        }
      }
    });

    conn.onError((err) => {
      if (session.status === 'closed' || session.status === 'error') return;
      session.error = redactErrorMessage(err, session.secretValues);
      session.status = 'error';
      this.finishSessionStream(session);
    });

    conn.onClose((_code, reason) => {
      if (session.status === 'closed' || session.status === 'error') return;
      const tailOut = session.stdoutDecoder.end();
      const tailErr = session.stderrDecoder.end();
      if (tailOut) this.appendOutput(session, tailOut);
      if (tailErr) this.appendOutput(session, tailErr);
      if (reason && !session.error && session.exitCode !== 0 && session.exitCode !== undefined) {
        session.error = redactText(reason, session.secretValues);
      }
      session.status = session.error && session.exitCode === undefined ? 'error' : 'closed';
      this.finishSessionStream(session);
    });
  }

  private finishSessionStream(session: TerminalSessionRecord): void {
    session.conn = undefined;
    this.flushPendingNow(session, true);
    this.onSessionsChanged?.();
  }

  private teardownSession(session: TerminalSessionRecord, emitClosed: boolean): void {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = undefined;
    }
    const wasActive = session.status === 'connecting' || session.status === 'connected';
    session.status = 'closed';
    session.pendingText = '';
    const conn = session.conn;
    session.conn = undefined;
    if (conn) {
      try {
        conn.close(1000, 'Terminal closed');
      } catch {
        // ignore
      }
    }
    if (emitClosed && wasActive) {
      session.seq += 1;
      this.emitStream({
        streamId: session.sessionId,
        kind: 'terminal',
        seq: session.seq,
        text: '',
        status: 'closed',
        done: true,
        ...(session.exitCode !== undefined ? { exitCode: session.exitCode } : {}),
        identityEpoch: session.identityEpoch,
      });
    }
  }

  private appendOutput(session: TerminalSessionRecord, rawText: string): void {
    const safeText = redactText(rawText, session.secretValues);
    if (!safeText) return;

    const bytes = Buffer.byteLength(safeText, 'utf8');
    session.ring.push({ text: safeText, bytes });
    session.ringBytes += bytes;

    while (session.ringBytes > this.maxReattachBytes && session.ring.length > 1) {
      const dropped = session.ring.shift();
      if (!dropped) break;
      session.ringBytes -= dropped.bytes;
      session.ringTruncated = true;
    }
    if (session.ringBytes > this.maxReattachBytes && session.ring.length === 1) {
      const only = session.ring[0]!;
      const sliced = Buffer.from(only.text, 'utf8').subarray(only.bytes - this.maxReattachBytes).toString('utf8');
      only.text = sliced;
      only.bytes = Buffer.byteLength(sliced, 'utf8');
      session.ringBytes = only.bytes;
      session.ringTruncated = true;
    }

    session.pendingText += safeText;
    this.scheduleFlush(session);
  }

  private scheduleFlush(session: TerminalSessionRecord): void {
    if (session.flushTimer) return;
    session.flushTimer = setTimeout(() => {
      session.flushTimer = undefined;
      this.flushPendingNow(session, false);
    }, this.batchIntervalMs);
  }

  private flushPendingNow(session: TerminalSessionRecord, forceTerminalEmit: boolean): void {
    if (session.flushTimer) {
      clearTimeout(session.flushTimer);
      session.flushTimer = undefined;
    }

    const isDone = session.status === 'closed' || session.status === 'error';

    if (session.pendingText.length === 0) {
      if (forceTerminalEmit) {
        session.seq += 1;
        this.emitStream({
          streamId: session.sessionId,
          kind: 'terminal',
          seq: session.seq,
          text: '',
          status: session.status,
          done: isDone,
          truncated: session.ringTruncated,
          ...(session.exitCode !== undefined ? { exitCode: session.exitCode } : {}),
          ...(session.error ? { error: session.error } : {}),
          identityEpoch: session.identityEpoch,
        });
      }
      return;
    }

    // Measure actual JSON-serialized envelope bytes so ANSI/control escape expansion
    // (e.g. \x1b -> \u001b = 6x) never overflows the 180 KiB Orca push budget.
    const buildPayload = (chunkText: string, hasMoreAfter: boolean): StreamEventPayload => ({
      streamId: session.sessionId,
      kind: 'terminal',
      seq: session.seq + 1,
      text: chunkText,
      status: session.status,
      done: isDone && !hasMoreAfter,
      truncated: session.ringTruncated,
      ...(session.exitCode !== undefined && !hasMoreAfter ? { exitCode: session.exitCode } : {}),
      ...(session.error && !hasMoreAfter ? { error: session.error } : {}),
      identityEpoch: session.identityEpoch,
    });

    const fullText = session.pendingText;
    let emitText = fullText;
    let remaining = '';

    if (Buffer.byteLength(JSON.stringify(buildPayload(fullText, false)), 'utf8') > this.maxPushBatchBytes) {
      let low = 1;
      let high = fullText.length;
      let best = 1;
      while (low <= high) {
        const mid = Math.floor((low + high) / 2);
        let cut = mid;
        // Avoid splitting a UTF-16 surrogate pair
        if (cut > 1 && cut < fullText.length) {
          const prevCode = fullText.charCodeAt(cut - 1);
          if (prevCode >= 0xd800 && prevCode <= 0xdbff) {
            cut -= 1;
          }
        }
        const candidate = buildPayload(fullText.slice(0, cut), true);
        if (Buffer.byteLength(JSON.stringify(candidate), 'utf8') <= this.maxPushBatchBytes) {
          best = cut;
          low = mid + 1;
        } else {
          high = mid - 1;
        }
      }
      emitText = fullText.slice(0, best);
      remaining = fullText.slice(best);
    }

    session.pendingText = remaining;
    const hasMore = session.pendingText.length > 0;
    const payload = buildPayload(emitText, hasMore);
    session.seq = payload.seq;

    this.emitStream(payload);

    if (hasMore) {
      this.scheduleFlush(session);
    }
  }

  private toDto(s: TerminalSessionRecord): TerminalSessionDto {
    return {
      sessionId: s.sessionId,
      context: s.context,
      namespace: s.namespace,
      podName: s.podName,
      podUid: s.podUid,
      container: s.container,
      command: [...s.command],
      cols: s.cols,
      rows: s.rows,
      status: s.status,
      seq: s.seq,
      startedAt: s.startedAt,
      ...(s.exitCode !== undefined ? { exitCode: s.exitCode } : {}),
      ...(s.error ? { error: s.error } : {}),
    };
  }
}
