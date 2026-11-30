import { REDACTED, redactText } from './redact.ts';

const LAST_APPLIED_ANNOTATION = 'kubectl.kubernetes.io/last-applied-configuration';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  if (
    Buffer.isBuffer(value) ||
    value instanceof Error ||
    value instanceof Date ||
    value instanceof RegExp ||
    value instanceof Map ||
    value instanceof Set
  ) {
    return false;
  }
  return true;
}

function redactRecordValues(map: unknown): Record<string, string> | undefined {
  if (!isPlainRecord(map)) {
    return undefined;
  }
  const out: Record<string, string> = {};
  for (const key of Object.keys(map)) {
    out[key] = REDACTED;
  }
  return out;
}

function sanitizeLastAppliedAnnotation(rawValue: unknown, parentIsSecret: boolean): unknown {
  if (typeof rawValue !== 'string') {
    return rawValue;
  }
  try {
    const parsed: unknown = JSON.parse(rawValue);
    if (isPlainRecord(parsed)) {
      const isSecret = parentIsSecret || parsed.kind === 'Secret';
      if (isSecret) {
        const sanitized = sanitizeKubernetesObject(parsed);
        return JSON.stringify(sanitized);
      }
    }
  } catch {
    if (parentIsSecret) {
      return REDACTED;
    }
  }
  return redactText(rawValue);
}

/**
 * Recursively sanitizes Kubernetes objects (including nested Secret, SecretList,
 * List, ExecCredential under arbitrary wrapper keys) so Secret `data`/`stringData`,
 * `last-applied-configuration` secrets, and ExecCredential tokens/private keys
 * are always replaced with `[REDACTED]` while preserving key names and metadata.
 */
export function sanitizeKubernetesObject<T>(obj: T, seen = new WeakSet<object>()): T {
  if (Array.isArray(obj)) {
    if (seen.has(obj)) {
      return '[Circular]' as unknown as T;
    }
    seen.add(obj);
    return obj.map((item) => sanitizeKubernetesObject(item, seen)) as unknown as T;
  }

  if (!isPlainRecord(obj)) {
    return obj;
  }

  if (seen.has(obj)) {
    return '[Circular]' as unknown as T;
  }
  seen.add(obj);

  const kind = typeof obj.kind === 'string' ? obj.kind : '';
  const isSecret = kind === 'Secret';
  const isExecCred = kind === 'ExecCredential';

  const clone: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (isSecret && (key === 'data' || key === 'stringData')) {
      clone[key] = redactRecordValues(value);
      continue;
    }

    if (isExecCred && key === 'status' && isPlainRecord(value)) {
      const statusClone: Record<string, unknown> = {};
      for (const [sk, sv] of Object.entries(value)) {
        if ((sk === 'token' || sk === 'clientKeyData') && typeof sv === 'string') {
          statusClone[sk] = REDACTED;
        } else {
          statusClone[sk] = sanitizeKubernetesObject(sv, seen);
        }
      }
      clone[key] = statusClone;
      continue;
    }

    if (key === 'metadata' && isPlainRecord(value)) {
      const metaClone: Record<string, unknown> = {};
      for (const [mk, mv] of Object.entries(value)) {
        if (mk === 'annotations' && isPlainRecord(mv)) {
          const annotationsClone: Record<string, unknown> = {};
          for (const [ak, av] of Object.entries(mv)) {
            if (ak === LAST_APPLIED_ANNOTATION) {
              annotationsClone[ak] = sanitizeLastAppliedAnnotation(av, isSecret);
            } else {
              annotationsClone[ak] = sanitizeKubernetesObject(av, seen);
            }
          }
          metaClone[mk] = annotationsClone;
        } else {
          metaClone[mk] = sanitizeKubernetesObject(mv, seen);
        }
      }
      clone[key] = metaClone;
      continue;
    }

    clone[key] = sanitizeKubernetesObject(value, seen);
  }

  return clone as T;
}

/**
 * Extracts ONLY sorted unique key names from a Kubernetes Secret (`data` + `stringData`).
 * All secret values are immediately ignored and never returned.
 */
export function extractSecretKeyNames(secretObj: unknown): string[] {
  if (!isPlainRecord(secretObj)) {
    return [];
  }
  const keys = new Set<string>();
  if (isPlainRecord(secretObj.data)) {
    for (const key of Object.keys(secretObj.data)) {
      keys.add(key);
    }
  }
  if (isPlainRecord(secretObj.stringData)) {
    for (const key of Object.keys(secretObj.stringData)) {
      keys.add(key);
    }
  }
  return [...keys].sort((a, b) => a.localeCompare(b));
}

/**
 * Extracts ONLY sorted unique key names from a Kubernetes ConfigMap (`data` + `binaryData`).
 * All values are immediately ignored and never returned in tree DTOs.
 */
export function extractConfigMapKeyNames(configMapObj: unknown): string[] {
  if (!isPlainRecord(configMapObj)) {
    return [];
  }
  const keys = new Set<string>();
  if (isPlainRecord(configMapObj.data)) {
    for (const key of Object.keys(configMapObj.data)) {
      keys.add(key);
    }
  }
  if (isPlainRecord(configMapObj.binaryData)) {
    for (const key of Object.keys(configMapObj.binaryData)) {
      keys.add(key);
    }
  }
  return [...keys].sort((a, b) => a.localeCompare(b));
}
