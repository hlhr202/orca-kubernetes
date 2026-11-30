const REDACTED = '[REDACTED]';

const PEM_PRIVATE_KEY_RE =
  /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g;

const AUTH_HEADER_VALUE_RE =
  /\b(Bearer|Basic)\s+[A-Za-z0-9\-._~+/=]{4,}/gi;

const INLINE_SECRET_KV_RE =
  /((?:"|')?(?:client-key-data|clientKeyData|password|token|id-token|refresh-token|access-token|client-secret|authorization|x-api-key)(?:"|')?\s*[:=]\s*(?:"|')?)([^\s"',}\]]+)/gi;

const URL_USERINFO_RE = /(https?:\/\/)([^/\s:@]+):([^/\s@]+)@/gi;

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'id_token',
  'refresh_token',
  'auth',
  'key',
  'api_key',
  'apikey',
  'password',
  'passwd',
  'secret',
  'client_secret',
]);

const SENSITIVE_OBJECT_KEYS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'token',
  'access_token',
  'access-token',
  'id_token',
  'id-token',
  'refresh_token',
  'refresh-token',
  'password',
  'passwd',
  'secret',
  'client-secret',
  'client_secret',
  'client-key-data',
  'clientkeydata',
  'privatekey',
  'private_key',
  'private-key',
]);

export function redactUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.username || parsed.password) {
      parsed.username = parsed.username ? REDACTED : '';
      parsed.password = parsed.password ? REDACTED : '';
    }
    for (const key of [...parsed.searchParams.keys()]) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        parsed.searchParams.set(key, REDACTED);
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl
      .replace(URL_USERINFO_RE, `$1${REDACTED}:${REDACTED}@`)
      .replace(
        /([?&](?:token|access_token|id_token|refresh_token|auth|key|api_key|password|secret|client_secret)=)([^&#\s]+)/gi,
        `$1${REDACTED}`
      );
  }
}

export function redactText(input: string, extraSecrets?: readonly string[]): string {
  if (!input) {
    return input;
  }

  let output = input;
  output = output.replace(PEM_PRIVATE_KEY_RE, `-----BEGIN PRIVATE KEY-----\n${REDACTED}\n-----END PRIVATE KEY-----`);
  output = output.replace(AUTH_HEADER_VALUE_RE, (_m, scheme: string) => `${scheme} ${REDACTED}`);
  output = output.replace(URL_USERINFO_RE, `$1${REDACTED}:${REDACTED}@`);
  output = output.replace(
    /([?&](?:token|access_token|id_token|refresh_token|auth|key|api_key|password|secret|client_secret)=)([^&#\s]+)/gi,
    `$1${REDACTED}`
  );
  output = output.replace(INLINE_SECRET_KV_RE, (_m, prefix: string) => `${prefix}${REDACTED}`);

  if (extraSecrets && extraSecrets.length > 0) {
    for (const secret of extraSecrets) {
      if (secret && secret.length >= 6) {
        output = output.split(secret).join(REDACTED);
      }
    }
  }

  return output;
}

export function redactHeaders(
  headers: Record<string, string | string[] | number | undefined>
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, rawValue] of Object.entries(headers)) {
    if (rawValue === undefined) continue;
    const lower = key.toLowerCase();
    if (SENSITIVE_OBJECT_KEYS.has(lower)) {
      result[key] = REDACTED;
      continue;
    }
    const serialized = Array.isArray(rawValue) ? rawValue.join(', ') : String(rawValue);
    result[key] = redactText(serialized);
  }
  return result;
}

export function redactUnknown(
  value: unknown,
  extraSecrets?: readonly string[],
  seen = new WeakSet<object>()
): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    return redactText(value, extraSecrets);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactText(value.message, extraSecrets),
    };
  }
  if (Buffer.isBuffer(value)) {
    return `<Buffer ${value.byteLength} bytes>`;
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    return value.map((item) => redactUnknown(item, extraSecrets, seen));
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_OBJECT_KEYS.has(k.toLowerCase())) {
        out[k] = REDACTED;
      } else {
        out[k] = redactUnknown(v, extraSecrets, seen);
      }
    }
    return out;
  }
  return redactText(String(value), extraSecrets);
}

export function redactErrorMessage(error: unknown, extraSecrets?: readonly string[]): string {
  const raw =
    error instanceof Error
      ? error.message || error.name
      : typeof error === 'string'
        ? error
        : String(error);
  return redactText(raw, extraSecrets);
}

export { REDACTED };
