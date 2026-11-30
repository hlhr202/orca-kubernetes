import { randomBytes } from 'node:crypto';
import {
  WRITE_OPERATIONS,
  isWriteOperation,
  type WriteOperationName,
} from '../../shared/mutation-types.ts';
import type { QueryCoordinator } from '../k8s/coordinator.ts';
import { K8sTransportError, type K8sTransport } from '../k8s/transport.ts';
import { getMetadata, isRecord } from '../k8s/tree-projection.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { sanitizeKubernetesObject } from '../security/kubernetes.ts';
import type { WorkerLogger } from '../security/logs.ts';
import { redactErrorMessage, redactUnknown } from '../security/redact.ts';

export { WRITE_OPERATIONS, isWriteOperation, type WriteOperationName };

export interface WriteGateOptions {
  isReadOnly: () => boolean;
  getCurrentEpoch: () => string;
  coordinator: QueryCoordinator;
  logger: WorkerLogger;
  now?: () => number;
  confirmTokenTtlMs?: number;
}

export interface WriteGateExecution<T> {
  op: WriteOperationName;
  clientEpoch?: string;
  /** Require clientEpoch to be present and equal to the current worker epoch. Defaults to true. */
  requireEpoch?: boolean;
  /** Deduplication key preventing concurrent identical write execution (`409 CONFLICT`). */
  dedupeKey: string;
  /** Human-readable non-secret target summary for audit logs (e.g. `Deployment default/web`). */
  targetLabel: string;
  /** If set, `confirmName` MUST strictly equal this exact string (e.g. resource name on Delete). */
  requireConfirmName?: string;
  confirmName?: string;
  /** If true, `confirmed` MUST strictly equal `true`. */
  requireConfirmedFlag?: boolean;
  confirmed?: boolean;
  /** Optional single-use time-limited confirmation token previously issued by WriteGate. */
  confirmationToken?: string;
  /** Scope prefixes to invalidate on QueryCoordinator ONLY after confirmed success; `'ALL'` clears all. */
  invalidateScopes?: string[] | 'ALL';
  /** Optional predicate controlling whether confirmed success invalidates cache (e.g. false on no-op). */
  shouldInvalidate?: (result: T) => boolean;
  /** Extra secret strings (e.g. Secret key value, kubeconfig tokens) to scrub from all logs/errors. */
  extraSecrets?: readonly string[];
  /** Custom validator executed before in-flight acquisition; throw K8sTransportError('INVALID_PARAMS', ...) on failure. */
  validate?: () => void;
  /** Non-retried write execution callback. May register additional secrets discovered at runtime. */
  run: (ctx: { addSecrets: (secrets: readonly string[]) => void }) => Promise<T>;
}

interface StoredConfirmationToken {
  op: WriteOperationName;
  targetKey: string;
  expiresAt: number;
}

export interface LiveTargetVerification {
  liveObject: Record<string, unknown>;
  uid?: string;
  resourceVersion?: string;
}

/**
 * Fetches the live Kubernetes resource and verifies optional `expectedUid` and `expectedResourceVersion`.
 * Throws `409 RESOURCE_CHANGED` if either drifted so stale edits/scales/deletes never clobber a newer object.
 */
export async function verifyLiveTargetFreshness(
  transport: K8sTransport,
  snapshot: KubeconfigSnapshot,
  contextName: string,
  itemPath: string,
  options: {
    expectedUid?: string;
    expectedResourceVersion?: string;
    targetLabel?: string;
    signal?: AbortSignal;
  } = {}
): Promise<LiveTargetVerification> {
  const res = await transport.requestJson<Record<string, unknown>>(snapshot, contextName, {
    path: itemPath,
    preferPartialMetadata: false,
    signal: options.signal,
  });

  const liveObject = isRecord(res.data) ? res.data : {};
  const meta = getMetadata(liveObject);
  const label = options.targetLabel ?? itemPath;

  if (options.expectedUid && meta.uid && meta.uid !== options.expectedUid) {
    throw new K8sTransportError(
      'RESOURCE_CHANGED',
      `Target "${label}" was replaced in the cluster (UID changed). Reload before retrying.`,
      409,
      {
        expectedUid: options.expectedUid,
        liveUid: meta.uid,
        liveResourceVersion: meta.resourceVersion,
      }
    );
  }

  if (
    options.expectedResourceVersion &&
    meta.resourceVersion &&
    meta.resourceVersion !== options.expectedResourceVersion
  ) {
    throw new K8sTransportError(
      'RESOURCE_CHANGED',
      `Target "${label}" was modified in the cluster (resourceVersion ${options.expectedResourceVersion} -> ${meta.resourceVersion}). Reload before retrying.`,
      409,
      {
        expectedResourceVersion: options.expectedResourceVersion,
        liveResourceVersion: meta.resourceVersion,
        liveUid: meta.uid,
      }
    );
  }

  return {
    liveObject,
    uid: meta.uid,
    resourceVersion: meta.resourceVersion,
  };
}

export function extractSensitiveStringsFromObject(obj: unknown): string[] {
  const secrets: string[] = [];
  const collect = (node: unknown, seen = new WeakSet<object>()): void => {
    if (!node || typeof node !== 'object') return;
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      for (const item of node) collect(item, seen);
      return;
    }

    const rec = node as Record<string, unknown>;
    if (rec.kind === 'Secret') {
      if (isRecord(rec.data)) {
        for (const v of Object.values(rec.data)) {
          if (typeof v === 'string' && v.length >= 6) {
            secrets.push(v);
            try {
              const decoded = Buffer.from(v, 'base64').toString('utf8');
              if (decoded.length >= 6) secrets.push(decoded);
            } catch {
              // ignore non-base64
            }
          }
        }
      }
      if (isRecord(rec.stringData)) {
        for (const v of Object.values(rec.stringData)) {
          if (typeof v === 'string' && v.length >= 6) {
            secrets.push(v);
          }
        }
      }
    }

    for (const [k, v] of Object.entries(rec)) {
      const lower = k.toLowerCase();
      if (
        typeof v === 'string' &&
        v.length >= 6 &&
        (lower === 'token' ||
          lower === 'password' ||
          lower === 'client-key-data' ||
          lower === 'clientkeydata' ||
          lower === 'client-secret' ||
          lower === 'id-token' ||
          lower === 'refresh-token')
      ) {
        secrets.push(v);
      } else if (typeof v === 'object' && v !== null) {
        collect(v, seen);
      }
    }
  };
  collect(obj);
  return secrets;
}

/**
 * Centralized Worker Write Gate enforcing:
 * 1. Static WRITE_OPERATIONS allowlist
 * 2. readOnlyMode gate (403 FORBIDDEN)
 * 3. identityEpoch verification (410 EXPIRED)
 * 4. Strict runtime validation & confirmation binding (exact name / confirmed flag / token)
 * 5. In-flight mutation deduplication (409 CONFLICT)
 * 6. Zero automatic retries on writes
 * 7. Immediate QueryCoordinator cache invalidation on confirmed success
 * 8. Three-layer secret redaction in all audit logs & errors
 */
export class WriteGate {
  private readonly isReadOnly: () => boolean;
  private readonly getCurrentEpoch: () => string;
  private readonly coordinator: QueryCoordinator;
  private readonly logger: WorkerLogger;
  private readonly now: () => number;
  private readonly confirmTokenTtlMs: number;

  private readonly inFlight = new Set<string>();
  private readonly confirmationTokens = new Map<string, StoredConfirmationToken>();

  constructor(options: WriteGateOptions) {
    this.isReadOnly = options.isReadOnly;
    this.getCurrentEpoch = options.getCurrentEpoch;
    this.coordinator = options.coordinator;
    this.logger = options.logger;
    this.now = options.now ?? (() => Date.now());
    this.confirmTokenTtlMs = options.confirmTokenTtlMs ?? 120_000;
  }

  public issueConfirmationToken(op: WriteOperationName, targetKey: string): string {
    this.pruneExpiredTokens();
    const token = `cfm-${randomBytes(16).toString('hex')}`;
    this.confirmationTokens.set(token, {
      op,
      targetKey,
      expiresAt: this.now() + this.confirmTokenTtlMs,
    });
    return token;
  }

  public verifyAndConsumeToken(token: string, op: WriteOperationName, targetKey: string): boolean {
    this.pruneExpiredTokens();
    const entry = this.confirmationTokens.get(token);
    if (!entry) return false;
    if (entry.op !== op || entry.targetKey !== targetKey || entry.expiresAt <= this.now()) {
      this.confirmationTokens.delete(token);
      return false;
    }
    this.confirmationTokens.delete(token);
    return true;
  }

  public clearState(): void {
    this.confirmationTokens.clear();
  }

  public activeInFlightCount(): number {
    return this.inFlight.size;
  }

  public async execute<T>(req: WriteGateExecution<T>): Promise<T> {
    const startedAt = this.now();
    const extraSecrets: string[] = [...(req.extraSecrets ?? [])];
    const addSecrets = (secrets: readonly string[]): void => {
      for (const s of secrets) {
        if (s && !extraSecrets.includes(s)) {
          extraSecrets.push(s);
        }
      }
    };

    // 1. Static allowlist
    if (!isWriteOperation(req.op)) {
      throw new K8sTransportError(
        'FORBIDDEN',
        `Operation "${String(req.op)}" is not on the static write-operation allowlist.`,
        403
      );
    }

    // 2. Read-Only Mode gate
    if (this.isReadOnly()) {
      this.auditLog('blocked-readonly', req.op, req.targetLabel, 0, extraSecrets);
      throw new K8sTransportError(
        'FORBIDDEN',
        `Write operation "${req.op}" is blocked because Read-Only Mode is enabled.`,
        403,
        { op: req.op, readOnlyMode: true }
      );
    }

    // 3. identityEpoch verification
    const currentEpoch = this.getCurrentEpoch();
    const requireEpoch = req.requireEpoch !== false;
    if (requireEpoch) {
      if (!req.clientEpoch || req.clientEpoch !== currentEpoch) {
        this.auditLog('blocked-epoch', req.op, req.targetLabel, 0, extraSecrets);
        throw new K8sTransportError(
          'EXPIRED',
          'Client identityEpoch is missing or stale. Refresh explorer state before retrying.',
          410,
          { expectedEpoch: currentEpoch }
        );
      }
    } else if (req.clientEpoch && req.clientEpoch !== currentEpoch) {
      this.auditLog('blocked-epoch', req.op, req.targetLabel, 0, extraSecrets);
      throw new K8sTransportError(
        'EXPIRED',
        'Client identityEpoch is stale. Refresh explorer state before retrying.',
        410,
        { expectedEpoch: currentEpoch }
      );
    }

    // 4. Explicit confirmation checks
    if (req.requireConfirmName !== undefined) {
      if (typeof req.confirmName !== 'string' || req.confirmName !== req.requireConfirmName) {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          `Confirmation mismatch: type the exact target name "${req.requireConfirmName}" to confirm.`,
          400,
          { op: req.op }
        );
      }
    }

    if (req.requireConfirmedFlag && req.confirmed !== true) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `Explicit user confirmation is required before executing "${req.op}".`,
        400,
        { op: req.op }
      );
    }

    if (req.confirmationToken !== undefined) {
      if (!this.verifyAndConsumeToken(req.confirmationToken, req.op, req.dedupeKey)) {
        throw new K8sTransportError(
          'EXPIRED',
          'Confirmation token is invalid or has expired. Re-confirm the action.',
          410,
          { op: req.op }
        );
      }
    }

    // 5. Strict runtime validation
    if (req.validate) {
      req.validate();
    }

    // 6. In-flight deduplication
    const fullKey = `${req.op}::${req.dedupeKey}`;
    if (this.inFlight.has(fullKey)) {
      this.auditLog('blocked-inflight', req.op, req.targetLabel, 0, extraSecrets);
      throw new K8sTransportError(
        'CONFLICT',
        `An identical mutation (${req.op}) for "${req.targetLabel}" is already in progress.`,
        409,
        { op: req.op }
      );
    }

    this.inFlight.add(fullKey);
    try {
      // 7. Single-shot execution (ZERO automatic retries on writes!)
      const result = await req.run({ addSecrets });

      // 8. Immediate scope cache invalidation on confirmed success (unless skipped by shouldInvalidate)
      const doInvalidate = req.shouldInvalidate ? req.shouldInvalidate(result) : true;
      if (doInvalidate) {
        if (req.invalidateScopes === 'ALL') {
          this.coordinator.clearAll();
        } else if (Array.isArray(req.invalidateScopes)) {
          for (const prefix of req.invalidateScopes) {
            this.coordinator.invalidateScope(prefix);
          }
        }
      }

      const durationMs = Math.max(0, this.now() - startedAt);
      this.auditLog('succeeded', req.op, req.targetLabel, durationMs, extraSecrets);
      return result;
    } catch (err) {
      const durationMs = Math.max(0, this.now() - startedAt);
      const sanitizedMsg = redactErrorMessage(err, extraSecrets);
      this.auditLog('failed', req.op, req.targetLabel, durationMs, extraSecrets, sanitizedMsg);

      if (err instanceof K8sTransportError) {
        const safeDetails = err.details
          ? (redactUnknown(sanitizeKubernetesObject(err.details), extraSecrets) as Record<string, unknown>)
          : undefined;
        throw new K8sTransportError(err.code, sanitizedMsg, err.statusCode, safeDetails);
      }
      throw new K8sTransportError('INTERNAL_ERROR', sanitizedMsg);
    } finally {
      this.inFlight.delete(fullKey);
    }
  }

  private pruneExpiredTokens(): void {
    const nowMs = this.now();
    for (const [token, entry] of this.confirmationTokens.entries()) {
      if (entry.expiresAt <= nowMs) {
        this.confirmationTokens.delete(token);
      }
    }
  }

  private auditLog(
    outcome: 'succeeded' | 'failed' | 'blocked-readonly' | 'blocked-epoch' | 'blocked-inflight',
    op: WriteOperationName,
    targetLabel: string,
    durationMs: number,
    extraSecrets: readonly string[],
    errorMessage?: string
  ): void {
    const meta = redactUnknown(
      {
        op,
        target: targetLabel,
        outcome,
        durationMs,
        ...(errorMessage ? { error: errorMessage } : {}),
      },
      extraSecrets
    ) as Record<string, unknown>;

    if (outcome === 'succeeded') {
      this.logger.info('write-gate audit', meta);
    } else if (outcome === 'failed') {
      this.logger.error('write-gate audit', meta);
    } else {
      this.logger.warn('write-gate audit', meta);
    }
  }
}
