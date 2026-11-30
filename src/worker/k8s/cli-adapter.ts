import { execFile, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';
import { K8sTransportError } from './transport.ts';

export const DEFAULT_CLI_TIMEOUT_MS = 15_000;
export const DEFAULT_CLI_MAX_OUTPUT_BYTES = 512 * 1024;

export interface CliRunOptions {
  kubectlPath?: string;
  timeoutMs?: number;
  maxBytes?: number;
  signal?: AbortSignal;
}

export interface CliRunResult {
  stdout: string;
  stderr: string;
  truncated: boolean;
}

function assertSafeArgValue(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith('-') || /[\0\r\n]/.test(trimmed)) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      `Invalid ${label} argument for kubectl adapter.`
    );
  }
  return trimmed;
}

/**
 * Fixed-argument, shell-free `execFile` adapter for optional local `kubectl` (`describe`, `explain`).
 * - Never invokes a shell (`shell: false`).
 * - Never writes credential-bearing kubeconfigs to temporary files; reuses existing source paths via `KUBECONFIG`.
 * - Enforces bounded timeout, bounded output bytes, three-layer redaction, and clean `UNAVAILABLE` if missing.
 */
export class KubectlCliAdapter {
  private readonly activeChildren = new Set<ChildProcess>();

  public close(): void {
    for (const child of this.activeChildren) {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore kill error
      }
    }
    this.activeChildren.clear();
  }

  public async describe(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    params: { kind: string; name: string; namespace?: string },
    options: CliRunOptions = {}
  ): Promise<CliRunResult> {
    const safeContext = assertSafeArgValue(contextName, 'context');
    const safeKind = assertSafeArgValue(params.kind, 'kind');
    const safeName = assertSafeArgValue(params.name, 'name');

    const args: string[] = ['--context', safeContext, 'describe', safeKind, safeName];
    if (params.namespace) {
      const safeNs = assertSafeArgValue(params.namespace, 'namespace');
      args.push('--namespace', safeNs);
    }

    return this.runKubectl(snapshot, args, options);
  }

  public async explain(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    fieldPath: string,
    options: CliRunOptions = {}
  ): Promise<CliRunResult> {
    const safeContext = assertSafeArgValue(contextName, 'context');
    const safeFieldPath = assertSafeArgValue(fieldPath, 'fieldPath');

    const args: string[] = ['--context', safeContext, 'explain', safeFieldPath];
    return this.runKubectl(snapshot, args, options);
  }

  private runKubectl(
    snapshot: KubeconfigSnapshot,
    args: string[],
    options: CliRunOptions
  ): Promise<CliRunResult> {
    const binary = options.kubectlPath?.trim() || 'kubectl';
    const timeoutMs = options.timeoutMs ?? DEFAULT_CLI_TIMEOUT_MS;
    const maxBytes = options.maxBytes ?? DEFAULT_CLI_MAX_OUTPUT_BYTES;

    if (options.signal?.aborted) {
      return Promise.reject(new K8sTransportError('CANCELLED', 'kubectl command was cancelled.'));
    }

    if (snapshot.existingSources.length === 0) {
      return Promise.reject(
        new K8sTransportError(
          'UNAVAILABLE',
          'No existing kubeconfig sources are available for kubectl adapter; refusing to fall back to default host kubeconfig.'
        )
      );
    }

    const env: NodeJS.ProcessEnv = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      LANG: process.env.LANG,
      KUBECONFIG: snapshot.existingSources.join(path.delimiter),
    };

    return new Promise<CliRunResult>((resolve, reject) => {
      let settled = false;
      const finishError = (err: K8sTransportError): void => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener('abort', onAbort);
        reject(err);
      };

      const finishOk = (res: CliRunResult): void => {
        if (settled) return;
        settled = true;
        options.signal?.removeEventListener('abort', onAbort);
        resolve(res);
      };

      const child = execFile(
        binary,
        args,
        {
          env,
          timeout: timeoutMs,
          maxBuffer: maxBytes,
          windowsHide: true,
          shell: false,
        },
        (error, stdout, stderr) => {
          this.activeChildren.delete(child);
          const safeStdout = redactText(String(stdout ?? ''));
          const safeStderr = redactText(String(stderr ?? ''));

          if (error) {
            const errObj = error as NodeJS.ErrnoException & { killed?: boolean; signal?: string };
            if (options.signal?.aborted) {
              finishError(new K8sTransportError('CANCELLED', 'kubectl command was cancelled.'));
              return;
            }
            if (errObj.code === 'ENOENT' || errObj.code === 'EACCES') {
              finishError(
                new K8sTransportError(
                  'UNAVAILABLE',
                  `kubectl binary "${binary}" is not available. Configure settings.kubectlPath or install kubectl on PATH.`,
                  undefined,
                  { binary, reason: errObj.code }
                )
              );
              return;
            }
            if (errObj.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') {
              finishError(
                new K8sTransportError(
                  'TOO_LARGE',
                  `kubectl output exceeded the ${Math.floor(maxBytes / 1024)} KiB output limit.`
                )
              );
              return;
            }
            if (errObj.killed) {
              finishError(
                new K8sTransportError(
                  'TIMEOUT',
                  `kubectl command timed out after ${timeoutMs}ms.`
                )
              );
              return;
            }
            const detail = safeStderr.trim() || redactErrorMessage(error);
            finishError(
              new K8sTransportError('UNAVAILABLE', `kubectl exited with error: ${detail}`)
            );
            return;
          }

          finishOk({
            stdout: safeStdout,
            stderr: safeStderr,
            truncated: false,
          });
        }
      );

      this.activeChildren.add(child);

      const onAbort = (): void => {
        try {
          child.kill('SIGTERM');
        } catch {
          // ignore
        }
        finishError(new K8sTransportError('CANCELLED', 'kubectl command was cancelled.'));
      };
      options.signal?.addEventListener('abort', onAbort, { once: true });
    });
  }
}
