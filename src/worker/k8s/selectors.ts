const LABEL_PREFIX_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const LABEL_NAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,61}[A-Za-z0-9])?$/;
const LABEL_VALUE_RE = /^(?:[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,61}[A-Za-z0-9])?)?$/;

export type SelectorBuildResult =
  | { valid: true; selector: string }
  | { valid: false; reason: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidLabelKey(key: string): boolean {
  if (!key || key.length > 317) return false;
  const slashIdx = key.indexOf('/');
  if (slashIdx === -1) {
    return key.length <= 63 && LABEL_NAME_RE.test(key);
  }
  const prefix = key.slice(0, slashIdx);
  const name = key.slice(slashIdx + 1);
  if (!prefix || prefix.length > 253 || !name || name.length > 63 || name.includes('/')) {
    return false;
  }
  return LABEL_PREFIX_RE.test(prefix) && LABEL_NAME_RE.test(name);
}

export function isValidLabelValue(value: string): boolean {
  return value.length <= 63 && LABEL_VALUE_RE.test(value);
}

/**
 * Serializes a Kubernetes controller `spec.selector` (`matchLabels` + `matchExpressions`).
 * Rejects empty or malformed selectors so callers NEVER fall back to an unfiltered Pod list.
 */
export function buildControllerLabelSelector(rawSelector: unknown): SelectorBuildResult {
  if (!isRecord(rawSelector)) {
    return { valid: false, reason: 'Selector is missing or not an object.' };
  }

  const clauses: string[] = [];

  if (rawSelector.matchLabels !== undefined) {
    if (!isRecord(rawSelector.matchLabels)) {
      return { valid: false, reason: 'selector.matchLabels must be a key-value map.' };
    }
    const entries = Object.entries(rawSelector.matchLabels).sort(([a], [b]) => a.localeCompare(b));
    for (const [key, val] of entries) {
      if (typeof val !== 'string') {
        return { valid: false, reason: `Label value for "${key}" must be a string.` };
      }
      if (!isValidLabelKey(key)) {
        return { valid: false, reason: `Invalid label key "${key}".` };
      }
      if (!isValidLabelValue(val)) {
        return { valid: false, reason: `Invalid label value for "${key}".` };
      }
      clauses.push(`${key}=${val}`);
    }
  }

  if (rawSelector.matchExpressions !== undefined) {
    if (!Array.isArray(rawSelector.matchExpressions)) {
      return { valid: false, reason: 'selector.matchExpressions must be an array.' };
    }
    for (const expr of rawSelector.matchExpressions) {
      if (!isRecord(expr)) {
        return { valid: false, reason: 'matchExpressions entry must be an object.' };
      }
      const key = typeof expr.key === 'string' ? expr.key : '';
      const operator = typeof expr.operator === 'string' ? expr.operator : '';
      if (!isValidLabelKey(key)) {
        return { valid: false, reason: `Invalid matchExpression label key "${key}".` };
      }

      if (operator === 'Exists') {
        if (Array.isArray(expr.values) && expr.values.length > 0) {
          return { valid: false, reason: `Operator "Exists" for "${key}" must not specify values.` };
        }
        clauses.push(key);
      } else if (operator === 'DoesNotExist') {
        if (Array.isArray(expr.values) && expr.values.length > 0) {
          return {
            valid: false,
            reason: `Operator "DoesNotExist" for "${key}" must not specify values.`,
          };
        }
        clauses.push(`!${key}`);
      } else if (operator === 'In' || operator === 'NotIn') {
        if (!Array.isArray(expr.values) || expr.values.length === 0) {
          return {
            valid: false,
            reason: `Operator "${operator}" for "${key}" requires non-empty values.`,
          };
        }
        const validatedValues: string[] = [];
        for (const item of expr.values) {
          if (typeof item !== 'string' || !isValidLabelValue(item)) {
            return {
              valid: false,
              reason: `Invalid matchExpression value for "${key}".`,
            };
          }
          validatedValues.push(item);
        }
        const opToken = operator === 'In' ? 'in' : 'notin';
        clauses.push(`${key} ${opToken} (${validatedValues.join(',')})`);
      } else {
        return { valid: false, reason: `Unsupported matchExpression operator "${operator}".` };
      }
    }
  }

  if (clauses.length === 0) {
    return { valid: false, reason: 'Selector is empty and would match all Pods.' };
  }

  return { valid: true, selector: clauses.join(',') };
}

/**
 * Serializes a Kubernetes Service `spec.selector` (`Record<string, string>`).
 * Rejects empty or malformed selectors so selectorless / ExternalName services NEVER match all Pods.
 */
export function buildServiceLabelSelector(rawSelector: unknown): SelectorBuildResult {
  if (!isRecord(rawSelector)) {
    return { valid: false, reason: 'Service has no selector.' };
  }
  const entries = Object.entries(rawSelector).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) {
    return { valid: false, reason: 'Service selector is empty.' };
  }
  const clauses: string[] = [];
  for (const [key, val] of entries) {
    if (typeof val !== 'string') {
      return { valid: false, reason: `Service selector value for "${key}" must be a string.` };
    }
    if (!isValidLabelKey(key)) {
      return { valid: false, reason: `Invalid Service selector key "${key}".` };
    }
    if (!isValidLabelValue(val)) {
      return { valid: false, reason: `Invalid Service selector value for "${key}".` };
    }
    clauses.push(`${key}=${val}`);
  }
  return { valid: true, selector: clauses.join(',') };
}

export function formatNodeFieldSelector(nodeName: string): string {
  return `spec.nodeName=${nodeName}`;
}
