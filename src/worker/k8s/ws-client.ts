import { createHash, randomBytes } from 'node:crypto';
import http, { type ClientRequest, type IncomingMessage } from 'node:http';
import https from 'node:https';
import type { Duplex } from 'node:stream';
import type { ApiErrorCode } from '../../protocol.ts';
import type { ResolvedClusterAuth } from '../kubeconfig/auth.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactText, redactUrl } from '../security/redact.ts';
import { K8sTransportError, type K8sTransport } from './transport.ts';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export const K8S_CHANNEL_STDIN = 0;
export const K8S_CHANNEL_STDOUT = 1;
export const K8S_CHANNEL_STDERR = 2;
export const K8S_CHANNEL_ERROR = 3;
export const K8S_CHANNEL_RESIZE = 4;

export const K8S_PF_CHANNEL_DATA = 0;
export const K8S_PF_CHANNEL_ERROR = 1;

export const DEFAULT_WS_PROTOCOLS = ['v4.channel.k8s.io', 'v5.channel.k8s.io'] as const;
export const DEFAULT_WS_CONNECT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_WS_MESSAGE_BYTES = 4 * 1024 * 1024;

export type WsQueryInput =
  | Array<[string, string]>
  | Record<string, string | number | boolean | undefined>;

export interface K8sWsConnectOptions {
  path: string;
  query?: WsQueryInput;
  protocols?: readonly string[];
  connectTimeoutMs?: number;
  maxMessageBytes?: number;
  signal?: AbortSignal;
  /**
   * When true (default), `signal` only aborts handshake/auth/connect and is detached once
   * the WebSocket opens so long-lived terminals & port-forwards survive RPC signal expiry.
   */
  detachSignalOnResolve?: boolean;
}

export interface ParsedK8sExecStatus {
  status: 'Success' | 'Failure';
  exitCode: number;
  message?: string;
}

export function parseK8sExecStatus(
  raw: Buffer | string,
  secretValues: readonly string[] = []
): ParsedK8sExecStatus {
  const text = (Buffer.isBuffer(raw) ? raw.toString('utf8') : raw).trim();
  if (!text) {
    return { status: 'Success', exitCode: 0 };
  }
  try {
    const parsed = JSON.parse(text) as {
      status?: unknown;
      reason?: unknown;
      message?: unknown;
      details?: {
        causes?: Array<{ reason?: unknown; message?: unknown }>;
      };
    };
    if (parsed.status === 'Success') {
      return { status: 'Success', exitCode: 0 };
    }
    const causes = Array.isArray(parsed.details?.causes) ? parsed.details!.causes : [];
    const exitCause = causes.find((c) => c?.reason === 'ExitCode');
    let exitCode = 1;
    if (exitCause && typeof exitCause.message === 'string') {
      const parsedCode = Number.parseInt(exitCause.message.trim(), 10);
      if (Number.isFinite(parsedCode) && parsedCode >= 0) {
        exitCode = parsedCode;
      }
    }
    const rawMsg = typeof parsed.message === 'string' && parsed.message.trim()
      ? parsed.message.trim()
      : typeof parsed.reason === 'string' && parsed.reason.trim()
        ? parsed.reason.trim()
        : undefined;
    return {
      status: 'Failure',
      exitCode,
      ...(rawMsg ? { message: redactText(rawMsg, secretValues) } : {}),
    };
  } catch {
    return {
      status: 'Failure',
      exitCode: 1,
      message: redactText(text.slice(0, 240), secretValues),
    };
  }
}

function buildWsTargetUrl(serverBase: string, reqPath: string, query?: WsQueryInput): URL {
  const normalizedPath = reqPath.startsWith('/') ? reqPath : `/${reqPath}`;
  const url = new URL(`${serverBase}${normalizedPath}`);
  if (Array.isArray(query)) {
    for (const [k, v] of query) {
      url.searchParams.append(k, v);
    }
  } else if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined) continue;
      url.searchParams.set(k, String(v));
    }
  }
  return url;
}

function mapHttpErrorCode(statusCode: number): ApiErrorCode {
  if (statusCode >= 300 && statusCode < 400) return 'REDIRECT_REFUSED';
  if (statusCode === 400 || statusCode === 422) return 'INVALID_PARAMS';
  if (statusCode === 401) return 'UNAUTHORIZED';
  if (statusCode === 403) return 'FORBIDDEN';
  if (statusCode === 404) return 'NOT_FOUND';
  if (statusCode === 409) return 'CONFLICT';
  if (statusCode === 410) return 'EXPIRED';
  if (statusCode === 413) return 'TOO_LARGE';
  if (statusCode === 408 || statusCode === 504) return 'TIMEOUT';
  return 'UNAVAILABLE';
}

function extractStatusMessage(rawBody: string, statusCode: number): string {
  try {
    const parsed = JSON.parse(rawBody) as { message?: unknown; reason?: unknown };
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim();
    }
    if (typeof parsed.reason === 'string' && parsed.reason.trim()) {
      return `${parsed.reason.trim()} (HTTP ${statusCode})`;
    }
  } catch {
    // non-JSON error body
  }
  const snippet = rawBody.trim().slice(0, 240);
  return snippet ? `HTTP ${statusCode}: ${snippet}` : `Kubernetes WebSocket upgrade returned HTTP ${statusCode}`;
}

/**
 * Encodes a single RFC 6455 client-to-server frame (always masked per RFC 6455 §5.1).
 */
export function encodeMaskedClientFrame(opcode: number, payload: Buffer, fin = true): Buffer {
  const len = payload.byteLength;
  const maskKey = randomBytes(4);
  let headerLen = 2 + 4;
  if (len >= 126 && len <= 0xffff) {
    headerLen += 2;
  } else if (len > 0xffff) {
    headerLen += 8;
  }

  const out = Buffer.allocUnsafe(headerLen + len);
  out[0] = (fin ? 0x80 : 0x00) | (opcode & 0x0f);

  let offset = 2;
  if (len < 126) {
    out[1] = 0x80 | len;
  } else if (len <= 0xffff) {
    out[1] = 0x80 | 126;
    out.writeUInt16BE(len, 2);
    offset = 4;
  } else {
    out[1] = 0x80 | 127;
    out.writeBigUInt64BE(BigInt(len), 2);
    offset = 10;
  }

  maskKey.copy(out, offset);
  offset += 4;

  for (let i = 0; i < len; i += 1) {
    out[offset + i] = payload[i]! ^ maskKey[i & 3]!;
  }
  return out;
}

export class K8sWsConnection {
  public readonly negotiatedProtocol: string;
  public readonly secretValues: readonly string[];

  private readonly socket: Duplex;
  private readonly maxMessageBytes: number;
  private readonly onDispose: () => void;

  private channelListeners: Array<(channel: number, data: Buffer) => void> = [];
  private closeListeners: Array<(code: number, reason: string) => void> = [];
  private errorListeners: Array<(err: Error) => void> = [];

  private recvBuffer: Buffer = Buffer.alloc(0);
  private fragOpcode: number | null = null;
  private fragChunks: Buffer[] = [];
  private fragBytes = 0;
  private initialHead: Buffer | null;
  private started = false;
  private closed = false;
  private closeSent = false;
  private closeTimer?: ReturnType<typeof setTimeout>;

  constructor(params: {
    socket: Duplex;
    head: Buffer;
    negotiatedProtocol: string;
    secretValues: readonly string[];
    maxMessageBytes: number;
    onDispose: () => void;
  }) {
    this.socket = params.socket;
    this.initialHead = params.head.byteLength > 0 ? Buffer.from(params.head) : null;
    this.negotiatedProtocol = params.negotiatedProtocol;
    this.secretValues = params.secretValues;
    this.maxMessageBytes = params.maxMessageBytes;
    this.onDispose = params.onDispose;

    // Pause socket until caller attaches listeners & invokes start() so zero `head` frames drop.
    this.socket.pause();
  }

  public get isOpen(): boolean {
    return !this.closed && !this.closeSent && !this.socket.destroyed;
  }

  public onChannel(listener: (channel: number, data: Buffer) => void): () => void {
    this.channelListeners.push(listener);
    return () => {
      this.channelListeners = this.channelListeners.filter((l) => l !== listener);
    };
  }

  public onClose(listener: (code: number, reason: string) => void): () => void {
    this.closeListeners.push(listener);
    return () => {
      this.closeListeners = this.closeListeners.filter((l) => l !== listener);
    };
  }

  public onError(listener: (err: Error) => void): () => void {
    this.errorListeners.push(listener);
    return () => {
      this.errorListeners = this.errorListeners.filter((l) => l !== listener);
    };
  }

  public start(): void {
    if (this.started || this.closed) return;
    this.started = true;

    this.socket.on('data', (chunk: Buffer | string) => {
      if (this.closed) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      this.ingestBytes(buf);
    });

    this.socket.on('error', (err: Error) => {
      if (this.closed) return;
      const redacted = new Error(redactErrorMessage(err, this.secretValues));
      for (const listener of [...this.errorListeners]) {
        listener(redacted);
      }
      this.finalizeClose(1006, redacted.message);
    });

    this.socket.on('end', () => {
      this.finalizeClose(1000, '');
    });

    this.socket.on('close', () => {
      this.finalizeClose(1006, '');
    });

    if (this.initialHead) {
      const head = this.initialHead;
      this.initialHead = null;
      this.ingestBytes(head);
    }

    if (!this.closed && !this.socket.destroyed) {
      this.socket.resume();
    }
  }

  public sendBinary(payload: Buffer): boolean {
    if (!this.isOpen || this.closeSent) return false;
    try {
      const frame = encodeMaskedClientFrame(0x02, payload, true);
      this.socket.write(frame);
      return true;
    } catch {
      return false;
    }
  }

  public sendChannel(channel: number, payload: Buffer | string): boolean {
    const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8');
    const framed = Buffer.allocUnsafe(1 + body.byteLength);
    framed[0] = channel & 0xff;
    body.copy(framed, 1);
    return this.sendBinary(framed);
  }

  public sendPing(payload: Buffer = Buffer.alloc(0)): boolean {
    if (!this.isOpen || this.closeSent) return false;
    try {
      this.socket.write(encodeMaskedClientFrame(0x09, payload.subarray(0, 125), true));
      return true;
    } catch {
      return false;
    }
  }

  public close(code = 1000, reason = ''): void {
    if (this.closed) return;
    if (!this.closeSent && !this.socket.destroyed && this.socket.writable) {
      this.closeSent = true;
      const reasonBuf = Buffer.from(reason, 'utf8').subarray(0, 123);
      const payload = Buffer.allocUnsafe(2 + reasonBuf.byteLength);
      payload.writeUInt16BE(code, 0);
      reasonBuf.copy(payload, 2);
      try {
        this.socket.write(encodeMaskedClientFrame(0x08, payload, true));
        this.socket.end();
      } catch {
        this.finalizeClose(code, reason);
        return;
      }
      // Allow Close frame to flush cleanly before forceful socket teardown
      this.closeTimer = setTimeout(() => {
        this.finalizeClose(code, reason);
      }, 500);
      this.closeTimer.unref();
      return;
    }
    this.finalizeClose(code, reason);
  }

  private sendPong(payload: Buffer): void {
    if (this.closed || this.socket.destroyed) return;
    try {
      this.socket.write(encodeMaskedClientFrame(0x0a, payload.subarray(0, 125), true));
    } catch {
      // ignore pong write errors
    }
  }

  private finalizeClose(code: number, reason: string): void {
    if (this.closed) return;
    this.closed = true;
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
      this.closeTimer = undefined;
    }
    this.onDispose();
    if (!this.socket.destroyed) {
      try {
        this.socket.destroy();
      } catch {
        // ignore
      }
    }
    for (const listener of [...this.closeListeners]) {
      listener(code, reason);
    }
  }

  private ingestBytes(chunk: Buffer): void {
    this.recvBuffer =
      this.recvBuffer.byteLength === 0 ? chunk : Buffer.concat([this.recvBuffer, chunk]);

    while (!this.closed && this.recvBuffer.byteLength >= 2) {
      const b0 = this.recvBuffer[0]!;
      const b1 = this.recvBuffer[1]!;
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.recvBuffer.byteLength < offset + 2) return;
        payloadLen = this.recvBuffer.readUInt16BE(offset);
        offset += 2;
      } else if (payloadLen === 127) {
        if (this.recvBuffer.byteLength < offset + 8) return;
        const bigLen = this.recvBuffer.readBigUInt64BE(offset);
        if (bigLen > BigInt(this.maxMessageBytes)) {
          this.failProtocol('WebSocket frame exceeds maximum allowed message size.');
          return;
        }
        payloadLen = Number(bigLen);
        offset += 8;
      }

      if (payloadLen > this.maxMessageBytes) {
        this.failProtocol('WebSocket frame exceeds maximum allowed message size.');
        return;
      }

      const maskLen = masked ? 4 : 0;
      if (this.recvBuffer.byteLength < offset + maskLen + payloadLen) {
        return;
      }

      let payload: Buffer;
      if (masked) {
        const maskKey = this.recvBuffer.subarray(offset, offset + 4);
        offset += 4;
        payload = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i += 1) {
          payload[i] = this.recvBuffer[offset + i]! ^ maskKey[i & 3]!;
        }
      } else {
        payload = Buffer.from(this.recvBuffer.subarray(offset, offset + payloadLen));
      }

      this.recvBuffer = this.recvBuffer.subarray(offset + payloadLen);
      this.handleFrame(fin, opcode, payload);
    }
  }

  private handleFrame(fin: boolean, opcode: number, payload: Buffer): void {
    // Control frames (ping=0x9, pong=0xa, close=0x8)
    if (opcode === 0x09) {
      this.sendPong(payload);
      return;
    }
    if (opcode === 0x0a) {
      return;
    }
    if (opcode === 0x08) {
      let code = 1000;
      let reason = '';
      if (payload.byteLength >= 2) {
        code = payload.readUInt16BE(0);
        reason = payload.subarray(2).toString('utf8');
      }
      if (!this.closeSent && !this.socket.destroyed) {
        this.closeSent = true;
        try {
          const reply = Buffer.allocUnsafe(2);
          reply.writeUInt16BE(code, 0);
          this.socket.write(encodeMaskedClientFrame(0x08, reply, true));
          this.socket.end();
        } catch {
          // ignore
        }
      }
      this.finalizeClose(code, reason);
      return;
    }

    // Data frames (text=0x1, binary=0x2, continuation=0x0)
    if (opcode === 0x01 || opcode === 0x02) {
      if (fin && this.fragOpcode === null) {
        this.dispatchDataMessage(payload);
        return;
      }
      this.fragOpcode = opcode;
      this.fragChunks = [payload];
      this.fragBytes = payload.byteLength;
      if (fin) {
        this.flushFragmentedMessage();
      }
      return;
    }

    if (opcode === 0x00) {
      if (this.fragOpcode === null) {
        this.failProtocol('Received unexpected WebSocket continuation frame.');
        return;
      }
      this.fragBytes += payload.byteLength;
      if (this.fragBytes > this.maxMessageBytes) {
        this.failProtocol('Fragmented WebSocket message exceeds maximum allowed size.');
        return;
      }
      this.fragChunks.push(payload);
      if (fin) {
        this.flushFragmentedMessage();
      }
    }
  }

  private flushFragmentedMessage(): void {
    const full = Buffer.concat(this.fragChunks, this.fragBytes);
    this.fragOpcode = null;
    this.fragChunks = [];
    this.fragBytes = 0;
    this.dispatchDataMessage(full);
  }

  private dispatchDataMessage(payload: Buffer): void {
    if (payload.byteLength < 1) return;
    const channel = payload[0]!;
    const data = payload.subarray(1);
    for (const listener of [...this.channelListeners]) {
      listener(channel, data);
    }
  }

  private failProtocol(message: string): void {
    const err = new Error(message);
    for (const listener of [...this.errorListeners]) {
      listener(err);
    }
    this.close(1002, message.slice(0, 100));
  }
}

export class K8sWsClient {
  private readonly transport: K8sTransport;
  private readonly defaultConnectTimeoutMs: number;
  private readonly activeRequests = new Set<ClientRequest>();
  private readonly activeConnections = new Set<K8sWsConnection>();

  constructor(options: { transport: K8sTransport; defaultConnectTimeoutMs?: number }) {
    this.transport = options.transport;
    this.defaultConnectTimeoutMs = options.defaultConnectTimeoutMs ?? DEFAULT_WS_CONNECT_TIMEOUT_MS;
  }

  public activeCount(): number {
    return this.activeConnections.size;
  }

  public close(): void {
    for (const req of this.activeRequests) {
      try {
        req.destroy(new Error('WebSocket client closed'));
      } catch {
        // ignore
      }
    }
    this.activeRequests.clear();

    for (const conn of [...this.activeConnections]) {
      try {
        conn.close(1001, 'Worker shutting down');
      } catch {
        // ignore
      }
    }
    this.activeConnections.clear();
  }

  public async connect(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    options: K8sWsConnectOptions
  ): Promise<K8sWsConnection> {
    const auth: ResolvedClusterAuth = await this.transport.resolveAuth(
      snapshot,
      contextName,
      options.signal
    );

    const url = buildWsTargetUrl(auth.server, options.path, options.query);
    const protocols = options.protocols && options.protocols.length > 0
      ? [...options.protocols]
      : [...DEFAULT_WS_PROTOCOLS];
    const connectTimeoutMs = options.connectTimeoutMs ?? this.defaultConnectTimeoutMs;
    const maxMessageBytes = options.maxMessageBytes ?? DEFAULT_MAX_WS_MESSAGE_BYTES;
    const detachSignalOnResolve = options.detachSignalOnResolve !== false;

    const wsKey = randomBytes(16).toString('base64');
    const expectedAccept = createHash('sha1').update(wsKey + WS_GUID).digest('base64');

    const headers: Record<string, string> = {
      Connection: 'Upgrade',
      Upgrade: 'websocket',
      'Sec-WebSocket-Version': '13',
      'Sec-WebSocket-Key': wsKey,
      'Sec-WebSocket-Protocol': protocols.join(', '),
      'User-Agent': 'orca-kubernetes/1.0.0',
      ...auth.headers,
    };

    return new Promise<K8sWsConnection>((resolve, reject) => {
      if (options.signal?.aborted) {
        reject(new K8sTransportError('CANCELLED', 'Kubernetes WebSocket connection was cancelled.'));
        return;
      }

      let settled = false;
      let activeConn: K8sWsConnection | undefined;

      const isHttps = url.protocol === 'https:';
      const requestFn = isHttps ? https.request : http.request;

      const reqOptions: https.RequestOptions = {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        headers,
        agent: false,
        ...(isHttps
          ? {
              ca: auth.ca,
              cert: auth.cert,
              key: auth.key,
              rejectUnauthorized: auth.rejectUnauthorized,
            }
          : {}),
      };

      const cleanupHandshake = (): void => {
        clearTimeout(connectTimer);
        this.activeRequests.delete(req);
      };

      const rejectOnce = (err: K8sTransportError): void => {
        if (settled) return;
        settled = true;
        cleanupHandshake();
        options.signal?.removeEventListener('abort', onAbort);
        try {
          req.destroy();
        } catch {
          // ignore
        }
        reject(err);
      };

      const req = requestFn(reqOptions);
      this.activeRequests.add(req);

      const onAbort = (): void => {
        if (!settled) {
          rejectOnce(new K8sTransportError('CANCELLED', 'Kubernetes WebSocket connection was cancelled.'));
        } else if (!detachSignalOnResolve && activeConn) {
          activeConn.close(1001, 'Cancelled');
        }
      };
      options.signal?.addEventListener('abort', onAbort, { once: true });

      const connectTimer = setTimeout(() => {
        rejectOnce(
          new K8sTransportError(
            'TIMEOUT',
            `Kubernetes WebSocket upgrade timed out after ${connectTimeoutMs}ms.`
          )
        );
      }, connectTimeoutMs);

      req.on('upgrade', (res: IncomingMessage, socket: Duplex, head: Buffer) => {
        if (settled) {
          socket.destroy();
          return;
        }

        const statusCode = res.statusCode ?? 0;
        if (statusCode !== 101) {
          socket.destroy();
          rejectOnce(
            new K8sTransportError(
              mapHttpErrorCode(statusCode),
              `Expected HTTP 101 Switching Protocols, received HTTP ${statusCode}.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }

        const actualAccept = String(res.headers['sec-websocket-accept'] ?? '').trim();
        if (actualAccept !== expectedAccept) {
          socket.destroy();
          rejectOnce(
            new K8sTransportError(
              'UNAVAILABLE',
              'Kubernetes WebSocket handshake failed: invalid Sec-WebSocket-Accept header.',
              502,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }

        const negotiated = String(res.headers['sec-websocket-protocol'] ?? '').trim();
        if (negotiated && !protocols.includes(negotiated)) {
          socket.destroy();
          rejectOnce(
            new K8sTransportError(
              'UNAVAILABLE',
              `Kubernetes WebSocket negotiated unexpected subprotocol "${negotiated}".`,
              502,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }

        settled = true;
        cleanupHandshake();
        if (detachSignalOnResolve) {
          options.signal?.removeEventListener('abort', onAbort);
        }

        const conn = new K8sWsConnection({
          socket,
          head,
          negotiatedProtocol: negotiated || protocols[0]!,
          secretValues: auth.secretValues,
          maxMessageBytes,
          onDispose: () => {
            this.activeConnections.delete(conn);
            options.signal?.removeEventListener('abort', onAbort);
          },
        });
        activeConn = conn;
        this.activeConnections.add(conn);
        resolve(conn);
      });

      req.on('response', (res: IncomingMessage) => {
        if (settled) {
          res.resume();
          return;
        }
        const statusCode = res.statusCode ?? 0;
        if (statusCode >= 300 && statusCode < 400) {
          res.resume();
          rejectOnce(
            new K8sTransportError(
              'REDIRECT_REFUSED',
              `Kubernetes WebSocket endpoint returned HTTP ${statusCode} redirect, which is refused.`,
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
          return;
        }

        const errChunks: Buffer[] = [];
        let errBytes = 0;
        const MAX_ERR_BODY = 64 * 1024;
        res.on('data', (chunk: Buffer | string) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (errBytes < MAX_ERR_BODY) {
            const take = Math.min(buf.byteLength, MAX_ERR_BODY - errBytes);
            errChunks.push(buf.subarray(0, take));
            errBytes += take;
          }
        });

        const finalize = (): void => {
          const body = Buffer.concat(errChunks, errBytes).toString('utf8');
          if (statusCode === 401) {
            // Strictly invalidate cached credentials WITHOUT replaying the failed handshake
            this.transport.invalidateAuth(auth.cacheKey);
            rejectOnce(
              new K8sTransportError(
                'UNAUTHORIZED',
                redactErrorMessage(extractStatusMessage(body, statusCode), auth.secretValues),
                401,
                { endpoint: redactUrl(url.toString()) }
              )
            );
            return;
          }
          rejectOnce(
            new K8sTransportError(
              mapHttpErrorCode(statusCode),
              redactErrorMessage(extractStatusMessage(body, statusCode), auth.secretValues),
              statusCode,
              { endpoint: redactUrl(url.toString()) }
            )
          );
        };

        res.once('end', finalize);
        res.once('error', finalize);
      });

      req.on('error', (err: Error) => {
        if (settled) return;
        const msg = redactErrorMessage(err, auth.secretValues);
        rejectOnce(
          new K8sTransportError(
            'UNAVAILABLE',
            `Kubernetes WebSocket connection failed (${redactUrl(url.toString())}): ${msg}`
          )
        );
      });

      req.end();
    });
  }
}
