import { StringDecoder } from 'node:string_decoder';
import { MAX_RESPONSE_BYTES } from '../../protocol.ts';
import type { ExecRunRequest, ExecRunResult } from '../../shared/session-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';
import { K8sTransportError, type K8sTransport } from '../k8s/transport.ts';
import { encodeSeg } from '../k8s/tree-projection.ts';
import {
  DEFAULT_WS_PROTOCOLS,
  K8S_CHANNEL_ERROR,
  K8S_CHANNEL_STDERR,
  K8S_CHANNEL_STDOUT,
  parseK8sExecStatus,
  type K8sWsClient,
  type ParsedK8sExecStatus,
} from '../k8s/ws-client.ts';
import { verifyLivePodContainer } from './terminal-manager.ts';

export const DEFAULT_EXEC_TIMEOUT_MS = 30_000;
export const MAX_EXEC_TIMEOUT_MS = 115_000;
export const MIN_EXEC_TIMEOUT_MS = 1_000;
export const MAX_EXEC_ARGS = 64;
export const MAX_EXEC_TOTAL_ARG_BYTES = 16 * 1024;
// Split safe 820 KiB response budget cleanly between stdout & stderr (leaving ample room for JSON envelope)
export const MAX_EXEC_STREAM_BYTES = Math.floor((MAX_RESPONSE_BYTES - 24 * 1024) / 2);

export interface ExecServiceOptions {
  transport: K8sTransport;
  wsClient: K8sWsClient;
  isReadOnly: () => boolean;
  maxStreamBytes?: number;
}

export class ExecService {
  private readonly transport: K8sTransport;
  private readonly wsClient: K8sWsClient;
  private readonly isReadOnly: () => boolean;
  private readonly maxStreamBytes: number;

  constructor(options: ExecServiceOptions) {
    this.transport = options.transport;
    this.wsClient = options.wsClient;
    this.isReadOnly = options.isReadOnly;
    this.maxStreamBytes = options.maxStreamBytes ?? MAX_EXEC_STREAM_BYTES;
  }

  public async runExec(
    snapshot: KubeconfigSnapshot,
    req: ExecRunRequest,
    signal?: AbortSignal
  ): Promise<ExecRunResult> {
    if (this.isReadOnly()) {
      throw new K8sTransportError(
        'FORBIDDEN',
        'Container Exec is blocked while Read-Only Mode is enabled.',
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
        'exec.run requires context, namespace, podName, podUid, and container.'
      );
    }

    // Strict fixed argument array ONLY — zero server-side shell interpolation
    if (
      !Array.isArray(req.command) ||
      req.command.length === 0 ||
      req.command.length > MAX_EXEC_ARGS ||
      !req.command.every((arg) => typeof arg === 'string') ||
      req.command[0]!.trim().length === 0
    ) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `exec.run requires command to be a non-empty string[] (1..${MAX_EXEC_ARGS} arguments) with a non-empty executable.`
      );
    }

    const command = [...req.command];
    const totalArgBytes = command.reduce((acc, arg) => acc + Buffer.byteLength(arg, 'utf8'), 0);
    if (totalArgBytes > MAX_EXEC_TOTAL_ARG_BYTES) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `exec.run command arguments exceed the ${MAX_EXEC_TOTAL_ARG_BYTES}-byte limit.`
      );
    }

    const timeoutMs =
      typeof req.timeoutMs === 'number' && Number.isFinite(req.timeoutMs)
        ? Math.min(MAX_EXEC_TIMEOUT_MS, Math.max(MIN_EXEC_TIMEOUT_MS, Math.trunc(req.timeoutMs)))
        : DEFAULT_EXEC_TIMEOUT_MS;

    const startedAt = Date.now();

    await verifyLivePodContainer(
      this.transport,
      snapshot,
      { context, namespace, podName, podUid, container },
      signal
    );

    const query: Array<[string, string]> = [
      ['container', container],
      ['stdin', 'false'],
      ['stdout', 'true'],
      ['stderr', 'true'],
      ['tty', 'false'],
      ...command.map((arg): [string, string] => ['command', arg]),
    ];

    const conn = await this.wsClient.connect(snapshot, context, {
      path: `/api/v1/namespaces/${encodeSeg(namespace)}/pods/${encodeSeg(podName)}/exec`,
      query,
      protocols: DEFAULT_WS_PROTOCOLS,
      connectTimeoutMs: Math.min(timeoutMs, 20_000),
      signal,
      detachSignalOnResolve: false,
    });

    return new Promise<ExecRunResult>((resolve, reject) => {
      let settled = false;
      const stdoutDecoder = new StringDecoder('utf8');
      const stderrDecoder = new StringDecoder('utf8');
      const stdoutChunks: string[] = [];
      const stderrChunks: string[] = [];
      let stdoutBytes = 0;
      let stderrBytes = 0;
      let truncatedStdout = false;
      let truncatedStderr = false;
      const statusChunks: Buffer[] = [];
      let parsedStatus: ParsedK8sExecStatus | null = null;

      const appendBounded = (
        text: string,
        chunks: string[],
        currentBytes: number
      ): { nextBytes: number; truncated: boolean } => {
        if (!text) return { nextBytes: currentBytes, truncated: false };
        if (currentBytes >= this.maxStreamBytes) {
          return { nextBytes: currentBytes, truncated: true };
        }
        const rawBuf = Buffer.from(text, 'utf8');
        if (currentBytes + rawBuf.byteLength <= this.maxStreamBytes) {
          chunks.push(text);
          return { nextBytes: currentBytes + rawBuf.byteLength, truncated: false };
        }
        let take = this.maxStreamBytes - currentBytes;
        while (take > 0 && (rawBuf[take]! & 0xc0) === 0x80) {
          take -= 1;
        }
        if (take > 0) {
          chunks.push(rawBuf.subarray(0, take).toString('utf8'));
        }
        return { nextBytes: this.maxStreamBytes, truncated: true };
      };

      const cleanup = (): void => {
        clearTimeout(execTimer);
        signal?.removeEventListener('abort', onAbort);
      };

      const failOnce = (err: K8sTransportError): void => {
        if (settled) return;
        settled = true;
        cleanup();
        conn.close(1001, 'Aborted');
        reject(err);
      };

      const finishOnce = (): void => {
        if (settled) return;
        settled = true;
        cleanup();

        const tailOut = stdoutDecoder.end();
        if (tailOut) {
          const r = appendBounded(tailOut, stdoutChunks, stdoutBytes);
          stdoutBytes = r.nextBytes;
          if (r.truncated) truncatedStdout = true;
        }
        const tailErr = stderrDecoder.end();
        if (tailErr) {
          const r = appendBounded(tailErr, stderrChunks, stderrBytes);
          stderrBytes = r.nextBytes;
          if (r.truncated) truncatedStderr = true;
        }

        if (!parsedStatus && statusChunks.length > 0) {
          parsedStatus = parseK8sExecStatus(Buffer.concat(statusChunks), conn.secretValues);
        }

        const finalStatus: ParsedK8sExecStatus = parsedStatus ?? { status: 'Success', exitCode: 0 };
        let stdout = redactText(stdoutChunks.join(''), conn.secretValues);
        let stderr = redactText(stderrChunks.join(''), conn.secretValues);

        const fitJsonString = (value: string, maxJsonBytes: number): { text: string; trimmed: boolean } => {
          if (Buffer.byteLength(JSON.stringify(value), 'utf8') <= maxJsonBytes) {
            return { text: value, trimmed: false };
          }
          let low = 0;
          let high = value.length;
          let best = 0;
          while (low <= high) {
            const mid = Math.floor((low + high) / 2);
            let cut = mid;
            if (cut > 0 && cut < value.length) {
              const prev = value.charCodeAt(cut - 1);
              if (prev >= 0xd800 && prev <= 0xdbff) cut -= 1;
            }
            if (Buffer.byteLength(JSON.stringify(value.slice(0, cut)), 'utf8') <= maxJsonBytes) {
              best = cut;
              low = mid + 1;
            } else {
              high = mid - 1;
            }
          }
          return { text: value.slice(0, best), trimmed: true };
        };

        // Guard serialized JSON size against escape expansion (e.g. ANSI \x1b -> \u001b 6x)
        const buildResult = (): ExecRunResult => ({
          context,
          namespace,
          podName,
          podUid,
          container,
          command,
          stdout,
          stderr,
          exitCode: finalStatus.exitCode,
          status: finalStatus.status,
          ...(finalStatus.message ? { statusMessage: finalStatus.message } : {}),
          ...(truncatedStdout ? { truncatedStdout: true } : {}),
          ...(truncatedStderr ? { truncatedStderr: true } : {}),
          durationMs: Math.max(0, Date.now() - startedAt),
        });

        let result = buildResult();
        if (Buffer.byteLength(JSON.stringify(result), 'utf8') > MAX_RESPONSE_BYTES) {
          const perStreamJsonCap = Math.max(1024, Math.floor((MAX_RESPONSE_BYTES - 16 * 1024) / 2));
          const fittedOut = fitJsonString(stdout, perStreamJsonCap);
          if (fittedOut.trimmed) {
            stdout = fittedOut.text;
            truncatedStdout = true;
          }
          const fittedErr = fitJsonString(stderr, perStreamJsonCap);
          if (fittedErr.trimmed) {
            stderr = fittedErr.text;
            truncatedStderr = true;
          }
          result = buildResult();
        }

        resolve(result);
      };

      const onAbort = (): void => {
        failOnce(new K8sTransportError('CANCELLED', 'Container Exec was cancelled.'));
      };
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener('abort', onAbort, { once: true });

      const execTimer = setTimeout(() => {
        failOnce(
          new K8sTransportError(
            'TIMEOUT',
            `Container Exec timed out after ${timeoutMs}ms.`
          )
        );
      }, timeoutMs);

      conn.onChannel((channel, data) => {
        if (settled) return;
        if (channel === K8S_CHANNEL_STDOUT) {
          const text = stdoutDecoder.write(data);
          const r = appendBounded(text, stdoutChunks, stdoutBytes);
          stdoutBytes = r.nextBytes;
          if (r.truncated) truncatedStdout = true;
        } else if (channel === K8S_CHANNEL_STDERR) {
          const text = stderrDecoder.write(data);
          const r = appendBounded(text, stderrChunks, stderrBytes);
          stderrBytes = r.nextBytes;
          if (r.truncated) truncatedStderr = true;
        } else if (channel === K8S_CHANNEL_ERROR) {
          if (data.byteLength > 0) {
            statusChunks.push(Buffer.from(data));
          }
        }
      });

      conn.onError((err) => {
        failOnce(
          new K8sTransportError(
            'UNAVAILABLE',
            `Container Exec failed: ${redactErrorMessage(err, conn.secretValues)}`
          )
        );
      });

      conn.onClose(() => {
        finishOnce();
      });

      conn.start();
    });
  }
}
