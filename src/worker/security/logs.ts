import { sanitizeKubernetesObject } from './kubernetes.ts';
import { redactText, redactUnknown } from './redact.ts';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface WorkerLogger {
  debug: (message: string, meta?: unknown) => void;
  info: (message: string, meta?: unknown) => void;
  warn: (message: string, meta?: unknown) => void;
  error: (message: string, meta?: unknown) => void;
}

function formatMeta(meta: unknown): string {
  if (meta === undefined) {
    return '';
  }
  try {
    const sanitized = redactUnknown(sanitizeKubernetesObject(meta));
    const json = JSON.stringify(sanitized);
    if (!json) return '';
    return ` ${redactText(json)}`;
  } catch {
    return ` ${redactText(String(meta))}`;
  }
}

export function createWorkerLogger(
  sink: (line: string) => void,
  prefix = '[kubernetes]'
): WorkerLogger {
  const emit = (level: LogLevel, message: string, meta?: unknown): void => {
    const safeMsg = redactText(message);
    const safeMeta = formatMeta(meta);
    sink(`${prefix} [${level.toUpperCase()}] ${safeMsg}${safeMeta}`);
  };

  return {
    debug: (message, meta) => emit('debug', message, meta),
    info: (message, meta) => emit('info', message, meta),
    warn: (message, meta) => emit('warn', message, meta),
    error: (message, meta) => emit('error', message, meta),
  };
}
