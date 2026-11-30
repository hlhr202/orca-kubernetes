import { REDACTED, redactText } from './redact.ts';

const LAST_APPLIED_ANNOTATION = 'kubectl.kubernetes.io/last-applied-configuration';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function redactRecordValues(map: unknown): Record<string, string> | undefined {
  if (!isRecord(map)) {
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
    if (isRecord(parsed)) {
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
 * Sanitizes Kubernetes objects (including Secret, SecretList, List, ExecCredential)
 * so Secret `data`/`stringData` values and `last-applied-configuration` secrets
 * are always replaced with `[REDACTED]` while preserving key names and metadata.
 */
export function sanitizeKubernetesObject<T>(obj: T): T {
  if (!isRecord(obj)) {
    return obj;
  }

  const clone: Record<string, unknown> = { ...obj };
  const kind = typeof clone.kind === 'string' ? clone.kind : '';
  const isSecret = kind === 'Secret';

  if (isSecret) {
    if ('data' in clone) {
      clone.data = redactRecordValues(clone.data);
    }
    if ('stringData' in clone) {
      clone.stringData = redactRecordValues(clone.stringData);
    }
  }

  if (kind === 'ExecCredential' && isRecord(clone.status)) {
    const statusClone: Record<string, unknown> = { ...clone.status };
    if (typeof statusClone.token === 'string') {
      statusClone.token = REDACTED;
    }
    if (typeof statusClone.clientKeyData === 'string') {
      statusClone.clientKeyData = REDACTED;
    }
    clone.status = statusClone;
  }

  if (isRecord(clone.metadata)) {
    const metaClone: Record<string, unknown> = { ...clone.metadata };
    if (isRecord(metaClone.annotations)) {
      const annotationsClone: Record<string, unknown> = { ...metaClone.annotations };
      if (LAST_APPLIED_ANNOTATION in annotationsClone) {
        annotationsClone[LAST_APPLIED_ANNOTATION] = sanitizeLastAppliedAnnotation(
          annotationsClone[LAST_APPLIED_ANNOTATION],
          isSecret
        );
      }
      metaClone.annotations = annotationsClone;
    }
    clone.metadata = metaClone;
  }

  if (Array.isArray(clone.items)) {
    clone.items = clone.items.map((item) => sanitizeKubernetesObject(item));
  }

  return clone as T;
}

/**
 * Extracts ONLY sorted unique key names from a Kubernetes Secret (`data` + `stringData`).
 * All secret values are immediately ignored and never returned.
 */
export function extractSecretKeyNames(secretObj: unknown): string[] {
  if (!isRecord(secretObj)) {
    return [];
  }
  const keys = new Set<string>();
  if (isRecord(secretObj.data)) {
    for (const key of Object.keys(secretObj.data)) {
      keys.add(key);
    }
  }
  if (isRecord(secretObj.stringData)) {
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
  if (!isRecord(configMapObj)) {
    return [];
  }
  const keys = new Set<string>();
  if (isRecord(configMapObj.data)) {
    for (const key of Object.keys(configMapObj.data)) {
      keys.add(key);
    }
  }
  if (isRecord(configMapObj.binaryData)) {
    for (const key of Object.keys(configMapObj.binaryData)) {
      keys.add(key);
    }
  }
  return [...keys].sort((a, b) => a.localeCompare(b));
}
