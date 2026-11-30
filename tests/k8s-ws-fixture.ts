import { createHash } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { TLSSocket } from 'node:tls';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

export interface RecordedExecWsCall {
  namespace: string;
  podName: string;
  container: string;
  tty: boolean;
  stdin: boolean;
  stdout: boolean;
  stderr: boolean;
  command: string[];
  protocol: string;
}

export interface RecordedResizeEvent {
  podName: string;
  width: number;
  height: number;
}

export interface RecordedPortForwardCall {
  namespace: string;
  podName: string;
  ports: number[];
  protocol: string;
}

export interface MockWsFaults {
  expectedBearerToken?: string;
  expectedBasicAuth?: string;
  requireMtls?: boolean;
  wsRedirectPath?: string;
  wsFail401Count?: number;
  portForwardErrorOnData?: string;
}

function encodeUnmaskedServerFrame(opcode: number, payload: Buffer, fin = true): Buffer {
  const len = payload.byteLength;
  let headerLen = 2;
  if (len >= 126 && len <= 0xffff) headerLen += 2;
  else if (len > 0xffff) headerLen += 8;

  const out = Buffer.allocUnsafe(headerLen + len);
  out[0] = (fin ? 0x80 : 0x00) | (opcode & 0x0f);
  if (len < 126) {
    out[1] = len;
    payload.copy(out, 2);
  } else if (len <= 0xffff) {
    out[1] = 126;
    out.writeUInt16BE(len, 2);
    payload.copy(out, 4);
  } else {
    out[1] = 127;
    out.writeBigUInt64BE(BigInt(len), 2);
    payload.copy(out, 10);
  }
  return out;
}

function sendChannelFrame(socket: Duplex, channel: number, payload: Buffer | string): void {
  if (socket.destroyed) return;
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8');
  const framed = Buffer.allocUnsafe(1 + body.byteLength);
  framed[0] = channel & 0xff;
  body.copy(framed, 1);
  socket.write(encodeUnmaskedServerFrame(0x02, framed, true));
}

function sendCloseFrame(socket: Duplex, code = 1000, reason = ''): void {
  if (socket.destroyed) return;
  const reasonBuf = Buffer.from(reason, 'utf8');
  const payload = Buffer.allocUnsafe(2 + reasonBuf.byteLength);
  payload.writeUInt16BE(code, 0);
  reasonBuf.copy(payload, 2);
  socket.write(encodeUnmaskedServerFrame(0x08, payload, true));
  socket.end();
}

function writeHttpRejection(socket: Duplex, status: number, reason: string, extraHeaders: Record<string, string> = {}, body = ''): void {
  const lines = [
    `HTTP/1.1 ${status} ${reason}`,
    `Content-Length: ${Buffer.byteLength(body, 'utf8')}`,
    'Connection: close',
    ...Object.entries(extraHeaders).map(([k, v]) => `${k}: ${v}`),
    '',
    body,
  ];
  socket.write(lines.join('\r\n'));
  socket.end();
}

export class MockK8sWsHandler {
  public readonly execCalls: RecordedExecWsCall[] = [];
  public readonly resizes: RecordedResizeEvent[] = [];
  public readonly portForwardCalls: RecordedPortForwardCall[] = [];
  public readonly receivedPongs: Buffer[] = [];
  public faults: MockWsFaults = {};

  private readonly openSockets = new Set<Duplex>();

  public reset(): void {
    this.execCalls.length = 0;
    this.resizes.length = 0;
    this.portForwardCalls.length = 0;
    this.receivedPongs.length = 0;
  }

  public closeAll(): void {
    for (const s of [...this.openSockets]) {
      try {
        s.destroy();
      } catch {
        // ignore
      }
    }
    this.openSockets.clear();
  }

  public handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    const parsedUrl = new URL(req.url ?? '/', 'https://127.0.0.1');
    const pathname = parsedUrl.pathname;

    // 3xx redirect fault
    if (this.faults.wsRedirectPath && pathname === this.faults.wsRedirectPath) {
      writeHttpRejection(socket, 302, 'Found', { Location: 'https://127.0.0.1/redirected' });
      return;
    }

    // 401 auth fault
    if (this.faults.wsFail401Count && this.faults.wsFail401Count > 0) {
      this.faults.wsFail401Count -= 1;
      writeHttpRejection(
        socket,
        401,
        'Unauthorized',
        { 'Content-Type': 'application/json' },
        JSON.stringify({ kind: 'Status', status: 'Failure', message: 'Unauthorized WS token', code: 401 })
      );
      return;
    }

    const tlsSocket = req.socket as TLSSocket;
    if (this.faults.requireMtls && !tlsSocket.authorized) {
      writeHttpRejection(
        socket,
        401,
        'Unauthorized',
        { 'Content-Type': 'application/json' },
        JSON.stringify({ kind: 'Status', status: 'Failure', message: 'mTLS required for WebSocket', code: 401 })
      );
      return;
    }
    if (this.faults.expectedBearerToken && req.headers.authorization !== `Bearer ${this.faults.expectedBearerToken}`) {
      writeHttpRejection(
        socket,
        401,
        'Unauthorized',
        { 'Content-Type': 'application/json' },
        JSON.stringify({ kind: 'Status', status: 'Failure', message: 'Invalid bearer token', code: 401 })
      );
      return;
    }
    if (this.faults.expectedBasicAuth && req.headers.authorization !== `Basic ${this.faults.expectedBasicAuth}`) {
      writeHttpRejection(
        socket,
        401,
        'Unauthorized',
        { 'Content-Type': 'application/json' },
        JSON.stringify({ kind: 'Status', status: 'Failure', message: 'Invalid basic auth', code: 401 })
      );
      return;
    }

    const execMatch = /^\/api\/v1\/namespaces\/([^/]+)\/pods\/([^/]+)\/exec$/.exec(pathname);
    const pfMatch = /^\/api\/v1\/namespaces\/([^/]+)\/pods\/([^/]+)\/portforward$/.exec(pathname);
    if (!execMatch && !pfMatch) {
      writeHttpRejection(
        socket,
        404,
        'Not Found',
        { 'Content-Type': 'application/json' },
        JSON.stringify({ kind: 'Status', status: 'Failure', message: `Unknown WS path ${pathname}`, code: 404 })
      );
      return;
    }

    const wsKey = String(req.headers['sec-websocket-key'] ?? '').trim();
    if (!wsKey) {
      writeHttpRejection(socket, 400, 'Bad Request');
      return;
    }

    const requestedProtocols = String(req.headers['sec-websocket-protocol'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const negotiated =
      requestedProtocols.find((p) => p === 'v4.channel.k8s.io' || p === 'v5.channel.k8s.io') ??
      'v4.channel.k8s.io';

    const accept = createHash('sha1').update(wsKey + WS_GUID).digest('base64');
    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        `Sec-WebSocket-Protocol: ${negotiated}`,
        '',
        '',
      ].join('\r\n')
    );

    this.openSockets.add(socket);
    socket.once('close', () => this.openSockets.delete(socket));
    socket.once('error', () => this.openSockets.delete(socket));

    if (execMatch) {
      const namespace = decodeURIComponent(execMatch[1]!);
      const podName = decodeURIComponent(execMatch[2]!);
      this.handleExecSocket(socket, head, namespace, podName, parsedUrl, negotiated);
    } else if (pfMatch) {
      const namespace = decodeURIComponent(pfMatch[1]!);
      const podName = decodeURIComponent(pfMatch[2]!);
      this.handlePortForwardSocket(socket, head, namespace, podName, parsedUrl, negotiated);
    }
  }

  private attachFrameReader(
    socket: Duplex,
    initialHead: Buffer,
    onMessage: (opcode: number, payload: Buffer) => void
  ): void {
    let buf: Buffer = initialHead.byteLength > 0 ? Buffer.from(initialHead) : Buffer.alloc(0);

    const processBuffer = (): void => {
      while (!socket.destroyed && buf.byteLength >= 2) {
        const b0 = buf[0]!;
        const b1 = buf[1]!;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let payloadLen = b1 & 0x7f;
        let offset = 2;

        if (payloadLen === 126) {
          if (buf.byteLength < offset + 2) return;
          payloadLen = buf.readUInt16BE(offset);
          offset += 2;
        } else if (payloadLen === 127) {
          if (buf.byteLength < offset + 8) return;
          payloadLen = Number(buf.readBigUInt64BE(offset));
          offset += 8;
        }

        const maskLen = masked ? 4 : 0;
        if (buf.byteLength < offset + maskLen + payloadLen) return;

        let payload: Buffer;
        if (masked) {
          const maskKey = buf.subarray(offset, offset + 4);
          offset += 4;
          payload = Buffer.allocUnsafe(payloadLen);
          for (let i = 0; i < payloadLen; i += 1) {
            payload[i] = buf[offset + i]! ^ maskKey[i & 3]!;
          }
        } else {
          payload = Buffer.from(buf.subarray(offset, offset + payloadLen));
        }

        buf = buf.subarray(offset + payloadLen);

        if (opcode === 0x08) {
          sendCloseFrame(socket, 1000, '');
          return;
        }
        if (opcode === 0x09) {
          socket.write(encodeUnmaskedServerFrame(0x0a, payload, true));
          continue;
        }
        if (opcode === 0x0a) {
          this.receivedPongs.push(payload);
          continue;
        }
        onMessage(opcode, payload);
      }
    };

    socket.on('data', (chunk: Buffer | string) => {
      const next = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      buf = buf.byteLength === 0 ? next : Buffer.concat([buf, next]);
      processBuffer();
    });

    if (buf.byteLength > 0) {
      processBuffer();
    }
  }

  private handleExecSocket(
    socket: Duplex,
    head: Buffer,
    namespace: string,
    podName: string,
    url: URL,
    protocol: string
  ): void {
    const container = url.searchParams.get('container') ?? '';
    const tty = url.searchParams.get('tty') === 'true';
    const stdin = url.searchParams.get('stdin') === 'true';
    const stdout = url.searchParams.get('stdout') === 'true';
    const stderr = url.searchParams.get('stderr') === 'true';
    const command = url.searchParams.getAll('command');

    this.execCalls.push({
      namespace,
      podName,
      container,
      tty,
      stdin,
      stdout,
      stderr,
      command,
      protocol,
    });

    // Non-interactive Exec mode (tty=false)
    if (!tty) {
      const cmd0 = command[0] ?? '';
      if (cmd0 === 'hang') {
        // Stay open until client times out or aborts
        this.attachFrameReader(socket, head, () => {});
        return;
      }

      if (cmd0 === 'stderr-fail') {
        sendChannelFrame(socket, 1, `out:${command.slice(1).join('|')}\n`);
        sendChannelFrame(socket, 2, 'fatal: simulated container error\n');
        sendChannelFrame(
          socket,
          3,
          JSON.stringify({
            metadata: {},
            status: 'Failure',
            message: 'command terminated with exit code 42',
            reason: 'NonZeroExitCode',
            details: { causes: [{ reason: 'ExitCode', message: '42' }] },
          })
        );
        sendCloseFrame(socket, 1000, 'done');
        return;
      }

      if (cmd0 === 'secret-leak') {
        sendChannelFrame(socket, 1, 'stdout Authorization: Bearer SUPER_SECRET_EXEC_TOKEN_12345\n');
        sendChannelFrame(socket, 2, 'stderr token=SUPER_SECRET_EXEC_TOKEN_12345\n');
        sendChannelFrame(socket, 3, JSON.stringify({ metadata: {}, status: 'Success' }));
        sendCloseFrame(socket, 1000, 'done');
        return;
      }

      if (cmd0 === 'ansi-huge') {
        // 200 KiB raw ANSI escape bytes -> 1.2 MiB when JSON-escaped (\u001b = 6x)
        sendChannelFrame(socket, 1, '\x1b'.repeat(200_000));
        sendChannelFrame(socket, 3, JSON.stringify({ metadata: {}, status: 'Success' }));
        sendCloseFrame(socket, 1000, 'done');
        return;
      }

      // Default: echo exact argv array cleanly (proving zero shell interpolation!)
      sendChannelFrame(socket, 1, `ARGV=${JSON.stringify(command)}\n`);
      sendChannelFrame(socket, 3, JSON.stringify({ metadata: {}, status: 'Success' }));
      sendCloseFrame(socket, 1000, 'done');
      return;
    }

    // Interactive TTY mode (tty=true)
    sendChannelFrame(socket, 1, `PTY_READY(${podName}/${container})\r\n`);

    this.attachFrameReader(socket, head, (_opcode, payload) => {
      if (payload.byteLength < 1) return;
      const channel = payload[0]!;
      const body = payload.subarray(1);

      if (channel === 4) {
        try {
          const parsed = JSON.parse(body.toString('utf8')) as { Width?: number; Height?: number };
          if (typeof parsed.Width === 'number' && typeof parsed.Height === 'number') {
            this.resizes.push({ podName, width: parsed.Width, height: parsed.Height });
          }
        } catch {
          // ignore malformed resize
        }
        return;
      }

      if (channel === 0) {
        const text = body.toString('utf8');
        if (text.includes('PING_ME')) {
          socket.write(encodeUnmaskedServerFrame(0x09, Buffer.from('k8s-ping'), true));
          sendChannelFrame(socket, 1, 'PING_SENT\r\n');
          return;
        }
        if (text.includes('ANSI_BURST')) {
          // 40 KiB of \x1b -> 240 KiB JSON-serialized (> 180 KiB MAX_PUSH_BATCH_BYTES)
          sendChannelFrame(socket, 1, `${'\x1b'.repeat(40_000)}ANSI_END`);
          return;
        }
        if (text.includes('BURST')) {
          for (let i = 0; i < 40; i += 1) {
            sendChannelFrame(socket, 1, `chunk-${i};`);
          }
          return;
        }
        if (text.includes('SECRET')) {
          sendChannelFrame(socket, 1, 'Bearer PTY_SECRET_TOKEN_987654\r\n');
          return;
        }
        if (text.includes('EXIT42')) {
          sendChannelFrame(socket, 1, 'bye-42\r\n');
          sendChannelFrame(
            socket,
            3,
            JSON.stringify({
              metadata: {},
              status: 'Failure',
              reason: 'NonZeroExitCode',
              message: 'command terminated with exit code 42',
              details: { causes: [{ reason: 'ExitCode', message: '42' }] },
            })
          );
          sendCloseFrame(socket, 1000, 'exited');
          return;
        }
        if (text.includes('EXIT0')) {
          sendChannelFrame(socket, 1, 'bye-0\r\n');
          sendChannelFrame(socket, 3, JSON.stringify({ metadata: {}, status: 'Success' }));
          sendCloseFrame(socket, 1000, 'exited');
          return;
        }
        sendChannelFrame(socket, 1, `ECHO:${text}`);
      }
    });
  }

  private handlePortForwardSocket(
    socket: Duplex,
    head: Buffer,
    namespace: string,
    podName: string,
    url: URL,
    protocol: string
  ): void {
    const ports = url.searchParams
      .getAll('ports')
      .flatMap((p) => p.split(','))
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n));

    this.portForwardCalls.push({ namespace, podName, ports, protocol });

    const portNum = ports[0] ?? 80;
    const portAck = Buffer.allocUnsafe(2);
    portAck.writeUInt16LE(portNum, 0);

    // Kubernetes v4.channel.k8s.io sends 2-byte LE port ack on Channels 0 and 1
    sendChannelFrame(socket, 0, portAck);
    sendChannelFrame(socket, 1, portAck);

    this.attachFrameReader(socket, head, (_opcode, payload) => {
      if (payload.byteLength < 1) return;
      const channel = payload[0]!;
      const body = payload.subarray(1);
      if (channel !== 0) return;

      const text = body.toString('utf8');
      if (text.includes('ERR_CH1') || (this.faults.portForwardErrorOnData && text.includes(this.faults.portForwardErrorOnData))) {
        sendChannelFrame(socket, 1, Buffer.from(`error forwarding port ${portNum} to pod ${podName}: connection refused`, 'utf8'));
        sendCloseFrame(socket, 1000, 'forward error');
        return;
      }

      if (text.includes('HALF_CLOSE')) {
        setTimeout(() => {
          sendChannelFrame(socket, 0, Buffer.from(`PF_HALF_CLOSE_OK[${podName}:${portNum}]`, 'utf8'));
          sendCloseFrame(socket, 1000, 'done');
        }, 40);
        return;
      }

      // Echo payload back with pod+port tag so tests prove exact Service/Deployment target routing!
      sendChannelFrame(socket, 0, Buffer.from(`PF[${podName}:${portNum}]:${text}`, 'utf8'));
    });
  }
}
