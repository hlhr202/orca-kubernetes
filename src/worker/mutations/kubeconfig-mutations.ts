import { createHash, randomBytes } from 'node:crypto';
import { chmod, lstat, open, readFile, realpath, rename, stat, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import type {
  DeleteContextPlanDto,
  DeleteContextRequest,
  KubeconfigMutationResult,
  MergeKubeconfigRequest,
  SaveKubeconfigRequest,
  SetKubeconfigPathsRequest,
  SetKubeconfigPathsResult,
  UseContextRequest,
  UseNamespaceRequest,
} from '../../shared/mutation-types.ts';
import { K8sTransportError } from '../k8s/transport.ts';
import { isRecord } from '../k8s/tree-projection.ts';
import { expandHomePath, type KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage } from '../security/redact.ts';
import { resolvePayloadInput, type PayloadStagingStore } from './staging.ts';
import { extractSensitiveStringsFromObject, type WriteGate } from './write-gate.ts';

const DNS_1123_LABEL_RE = /^[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?$/;

export interface KubeconfigMutationServiceOptions {
  writeGate: WriteGate;
  staging: PayloadStagingStore;
  /** Persists `settings.kubeconfigPath` (ordered paths ONLY, NEVER contents) and returns new epoch. */
  persistKubeconfigPaths: (joinedPath: string) => Promise<string>;
  /** Reloads worker kubeconfig snapshot (clearing overrides, stopping streams, rotating epoch). */
  onKubeconfigMutated: (opts?: { clearOverrides?: boolean }) => Promise<KubeconfigSnapshot>;
  homeDir?: string;
}

interface ResolvedFileTarget {
  originalPath: string;
  realTargetPath: string;
  exists: boolean;
  mtimeMs?: number;
  sha256?: string;
  content?: string;
}

function sha256Hex(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

function normalizeYamlDoc(obj: Record<string, unknown>): string {
  return stringifyYaml(obj, { lineWidth: 0 });
}

function getNamedArray(doc: Record<string, unknown>, key: 'clusters' | 'contexts' | 'users'): Record<string, unknown>[] {
  const raw = doc[key];
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord);
}

function validateKubeconfigObject(raw: unknown, label: string): Record<string, unknown> {
  if (!isRecord(raw)) {
    throw new K8sTransportError('INVALID_PARAMS', `${label} must be a YAML/JSON object.`, 400);
  }
  const hasKubeKeys =
    'clusters' in raw ||
    'contexts' in raw ||
    'users' in raw ||
    'current-context' in raw ||
    raw.kind === 'Config';
  if (!hasKubeKeys) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      `${label} does not appear to be a valid kubeconfig (missing clusters/contexts/users/kind: Config).`,
      400
    );
  }
  for (const field of ['clusters', 'contexts', 'users'] as const) {
    if (field in raw && raw[field] !== undefined && !Array.isArray(raw[field])) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `${label} field "${field}" must be an array.`,
        400
      );
    }
  }
  return raw;
}

function parseKubeconfigYamlOrThrow(rawText: string, label: string): Record<string, unknown> {
  if (!rawText.trim()) {
    return {
      apiVersion: 'v1',
      kind: 'Config',
      clusters: [],
      contexts: [],
      users: [],
    };
  }
  let parsed: unknown;
  try {
    // prettyErrors: false prevents raw kubeconfig credential/token lines from being echoed in errors
    parsed = parseYaml(rawText, { prettyErrors: false });
  } catch (err) {
    const firstLine = redactErrorMessage(err).split(/\r?\n/)[0]?.trim() || 'invalid YAML';
    throw new K8sTransportError('INVALID_PARAMS', `Failed to parse ${label}: ${firstLine}`, 400);
  }
  return validateKubeconfigObject(parsed, label);
}

/**
 * Atomic, locked, readback-verified kubeconfig mutation service.
 * Never logs credentials, tokens, passwords, or private keys.
 */
export class KubeconfigMutationService {
  private readonly writeGate: WriteGate;
  private readonly staging: PayloadStagingStore;
  private readonly persistKubeconfigPaths: (joinedPath: string) => Promise<string>;
  private readonly onKubeconfigMutated: (opts?: { clearOverrides?: boolean }) => Promise<KubeconfigSnapshot>;
  private readonly homeDir: string;
  private readonly fileLocks = new Map<string, Promise<void>>();

  constructor(options: KubeconfigMutationServiceOptions) {
    this.writeGate = options.writeGate;
    this.staging = options.staging;
    this.persistKubeconfigPaths = options.persistKubeconfigPaths;
    this.onKubeconfigMutated = options.onKubeconfigMutated;
    this.homeDir = options.homeDir ?? homedir();
  }

  /**
   * Updates ONLY ordered kubeconfig file paths in settings (`settings.kubeconfigPath`).
   * Never stores kubeconfig file contents.
   */
  public async setKubeconfigPaths(
    req: SetKubeconfigPathsRequest
  ): Promise<SetKubeconfigPathsResult> {
    if (!Array.isArray(req.paths)) {
      throw new K8sTransportError('INVALID_PARAMS', 'paths must be an array of file paths.', 400);
    }

    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const raw of req.paths) {
      if (typeof raw !== 'string') {
        throw new K8sTransportError('INVALID_PARAMS', 'Each kubeconfig path must be a string.', 400);
      }
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (trimmed.includes('\0') || trimmed.includes('\n') || trimmed.includes('\r')) {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          'Kubeconfig paths cannot contain NUL or newline characters (store file paths only, never file contents).',
          400
        );
      }
      if (/^(?:apiVersion:|kind:\s*Config|clusters:|contexts:|users:)/m.test(trimmed)) {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          'Kubeconfig settings store file paths only — never raw kubeconfig YAML contents.',
          400
        );
      }
      const resolved = path.resolve(expandHomePath(trimmed, this.homeDir));
      if (!seen.has(resolved)) {
        seen.add(resolved);
        normalized.push(resolved);
      }
    }

    const joined = normalized.join(path.delimiter);
    const identityEpoch = await this.persistKubeconfigPaths(joined);
    return {
      kubeconfigPath: joined,
      paths: normalized,
      identityEpoch,
    };
  }

  /**
   * Updates ONLY `current-context` in the first existing kubeconfig source file,
   * verifies readback, rotates identityEpoch, and stops active streams.
   */
  public async useContext(
    snapshot: KubeconfigSnapshot,
    req: UseContextRequest,
    clientEpoch?: string
  ): Promise<KubeconfigMutationResult> {
    const contextName = typeof req.contextName === 'string' ? req.contextName.trim() : '';

    return this.writeGate.execute({
      op: 'kubeconfig.useContext',
      clientEpoch,
      dedupeKey: `useContext:${contextName}`,
      targetLabel: `Use Context "${contextName}"`,
      invalidateScopes: 'ALL',
      validate: () => {
        if (!contextName) {
          throw new K8sTransportError('INVALID_PARAMS', 'contextName is required.', 400);
        }
        if (!snapshot.contexts.has(contextName)) {
          throw new K8sTransportError(
            'NOT_FOUND',
            `Kubernetes context "${contextName}" was not found in active kubeconfig sources.`,
            404
          );
        }
        if (snapshot.existingSources.length === 0) {
          throw new K8sTransportError(
            'NOT_FOUND',
            'No existing kubeconfig source file found to update current-context.',
            404
          );
        }
      },
      run: async () => {
        const targetFile = snapshot.existingSources[0]!;
        const writeMeta = await this.withLockedAtomicUpdate(targetFile, {
          mustExist: true,
          transform: (doc) => {
            doc['current-context'] = contextName;
            return doc;
          },
          verifyReadback: (readDoc) => {
            if (readDoc['current-context'] !== contextName) {
              throw new Error(`Readback mismatch: current-context is "${String(readDoc['current-context'])}".`);
            }
          },
        });

        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: true });
        return {
          action: 'use-context',
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          message: `Switched current-context to "${contextName}".`,
        };
      },
    });
  }

  /**
   * Updates ONLY the kubeconfig file defining the target context; returns no-op if already selected;
   * verifies readback and rotates identityEpoch when changed.
   */
  public async useNamespace(
    snapshot: KubeconfigSnapshot,
    req: UseNamespaceRequest,
    clientEpoch?: string
  ): Promise<KubeconfigMutationResult> {
    const contextName = typeof req.context === 'string' ? req.context.trim() : '';
    const namespace = typeof req.namespace === 'string' ? req.namespace.trim() : '';

    return this.writeGate.execute({
      op: 'kubeconfig.useNamespace',
      clientEpoch,
      dedupeKey: `useNamespace:${contextName}:${namespace}`,
      targetLabel: `Use Namespace "${namespace}" on context "${contextName}"`,
      invalidateScopes: 'ALL',
      shouldInvalidate: (result) => result.changed && !result.noOp,
      validate: () => {
        if (!contextName || !namespace) {
          throw new K8sTransportError('INVALID_PARAMS', 'context and namespace are required.', 400);
        }
        if (!DNS_1123_LABEL_RE.test(namespace)) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Invalid namespace name "${namespace}".`,
            400
          );
        }
        if (!snapshot.contexts.has(contextName)) {
          throw new K8sTransportError(
            'NOT_FOUND',
            `Context "${contextName}" was not found in kubeconfig.`,
            404
          );
        }
      },
      run: async () => {
        const ctxEntry = snapshot.contexts.get(contextName)!;
        const currentEffective =
          (snapshot.activeContext === contextName ? snapshot.activeNamespace : undefined) ??
          ctxEntry.namespace ??
          'default';

        // No-op when already selected in defining context (avoids unnecessary disk churn)
        if (currentEffective === namespace && (ctxEntry.namespace === namespace || (!ctxEntry.namespace && namespace === 'default'))) {
          return {
            action: 'use-namespace',
            changed: false,
            noOp: true,
            targetPath: ctxEntry.sourcePath,
            activeContext: snapshot.activeContext,
            activeNamespace: currentEffective,
            identityEpoch: snapshot.identityEpoch,
            message: `Namespace "${namespace}" is already selected for context "${contextName}".`,
          };
        }

        const writeMeta = await this.withLockedAtomicUpdate(ctxEntry.sourcePath, {
          mustExist: true,
          transform: (doc) => {
            const contexts = getNamedArray(doc, 'contexts');
            const match = contexts.find((c) => c.name === contextName);
            if (!match) {
              throw new K8sTransportError(
                'NOT_FOUND',
                `Context "${contextName}" was not found in defining file "${ctxEntry.sourcePath}".`,
                404
              );
            }
            const inner = isRecord(match.context) ? { ...match.context } : {};
            inner.namespace = namespace;
            match.context = inner;
            doc.contexts = contexts;
            return doc;
          },
          verifyReadback: (readDoc) => {
            const contexts = getNamedArray(readDoc, 'contexts');
            const match = contexts.find((c) => c.name === contextName);
            const inner = match && isRecord(match.context) ? match.context : undefined;
            if (!inner || inner.namespace !== namespace) {
              throw new Error(`Readback mismatch: context "${contextName}" namespace was not updated.`);
            }
          },
        });

        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: true });
        return {
          action: 'use-namespace',
          changed: true,
          noOp: false,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          message: `Switched namespace for context "${contextName}" to "${namespace}".`,
        };
      },
    });
  }

  /**
   * Read-only dependency check before Delete Context: inspects all contexts across merged
   * kubeconfig sources to identify shared cluster and user references.
   */
  public planDeleteContext(
    snapshot: KubeconfigSnapshot,
    contextName: string
  ): DeleteContextPlanDto {
    const trimmed = contextName.trim();
    const target = snapshot.contexts.get(trimmed);
    if (!target) {
      throw new K8sTransportError(
        'NOT_FOUND',
        `Context "${trimmed}" was not found in kubeconfig.`,
        404
      );
    }

    const clusterSharedBy: string[] = [];
    const userSharedBy: string[] = [];
    for (const other of snapshot.contexts.values()) {
      if (other.name === target.name) continue;
      if (target.cluster && other.cluster === target.cluster) {
        clusterSharedBy.push(other.name);
      }
      if (target.user && other.user === target.user) {
        userSharedBy.push(other.name);
      }
    }

    const warnings: string[] = [];
    const isCurrentContext = snapshot.activeContext === target.name || snapshot.currentContext === target.name;
    if (isCurrentContext) {
      warnings.push(`"${target.name}" is the active current-context; deleting it will clear current-context.`);
    }
    if (clusterSharedBy.length > 0) {
      warnings.push(
        `Cluster "${target.cluster}" is shared by ${clusterSharedBy.join(', ')} and will be preserved.`
      );
    }
    if (userSharedBy.length > 0) {
      warnings.push(
        `User "${target.user}" is shared by ${userSharedBy.join(', ')} and will be preserved.`
      );
    }

    return {
      contextName: target.name,
      sourcePath: target.sourcePath,
      clusterName: target.cluster || undefined,
      userName: target.user || undefined,
      clusterSharedBy,
      userSharedBy,
      canDeleteCluster: Boolean(target.cluster) && clusterSharedBy.length === 0,
      canDeleteUser: Boolean(target.user) && userSharedBy.length === 0,
      isCurrentContext,
      warnings,
    };
  }

  public async deleteContext(
    snapshot: KubeconfigSnapshot,
    req: DeleteContextRequest,
    clientEpoch?: string
  ): Promise<KubeconfigMutationResult> {
    const contextName = typeof req.contextName === 'string' ? req.contextName.trim() : '';

    return this.writeGate.execute({
      op: 'kubeconfig.deleteContext',
      clientEpoch,
      dedupeKey: `deleteContext:${contextName}`,
      targetLabel: `Delete Context "${contextName}"`,
      requireConfirmName: contextName,
      confirmName: req.confirmName,
      invalidateScopes: 'ALL',
      validate: () => {
        if (!contextName) {
          throw new K8sTransportError('INVALID_PARAMS', 'contextName is required.', 400);
        }
        if (!snapshot.contexts.has(contextName)) {
          throw new K8sTransportError(
            'NOT_FOUND',
            `Context "${contextName}" was not found in kubeconfig.`,
            404
          );
        }
      },
      run: async () => {
        // Recompute shared-reference plan authoritatively inside worker
        const plan = this.planDeleteContext(snapshot, contextName);
        const warnings: string[] = [];

        const shouldDeleteCluster = Boolean(req.deleteUnusedCluster) && plan.canDeleteCluster;
        const shouldDeleteUser = Boolean(req.deleteUnusedUser) && plan.canDeleteUser;

        if (req.deleteUnusedCluster && !plan.canDeleteCluster && plan.clusterName) {
          warnings.push(
            `Preserved cluster "${plan.clusterName}" because it is referenced by: ${plan.clusterSharedBy.join(', ')}.`
          );
        }
        if (req.deleteUnusedUser && !plan.canDeleteUser && plan.userName) {
          warnings.push(
            `Preserved user "${plan.userName}" because it is referenced by: ${plan.userSharedBy.join(', ')}.`
          );
        }

        const writeMeta = await this.withLockedAtomicUpdate(plan.sourcePath, {
          mustExist: true,
          transform: (doc) => {
            doc.contexts = getNamedArray(doc, 'contexts').filter((c) => c.name !== contextName);
            if (doc['current-context'] === contextName) {
              doc['current-context'] = '';
            }
            if (shouldDeleteCluster && plan.clusterName) {
              doc.clusters = getNamedArray(doc, 'clusters').filter((c) => c.name !== plan.clusterName);
            }
            if (shouldDeleteUser && plan.userName) {
              doc.users = getNamedArray(doc, 'users').filter((u) => u.name !== plan.userName);
            }
            return doc;
          },
          verifyReadback: (readDoc) => {
            const remaining = getNamedArray(readDoc, 'contexts');
            if (remaining.some((c) => c.name === contextName)) {
              throw new Error(`Readback mismatch: context "${contextName}" still present.`);
            }
          },
        });

        // If deleting the active current-context and the first existing source is a different file, clear current-context there too
        const primarySource = snapshot.existingSources[0];
        if (
          plan.isCurrentContext &&
          primarySource &&
          path.resolve(primarySource) !== path.resolve(plan.sourcePath)
        ) {
          await this.withLockedAtomicUpdate(primarySource, {
            mustExist: true,
            transform: (doc) => {
              if (doc['current-context'] === contextName) {
                doc['current-context'] = '';
              }
              return doc;
            },
            verifyReadback: (readDoc) => {
              if (readDoc['current-context'] === contextName) {
                throw new Error('Readback mismatch: primary current-context was not cleared.');
              }
            },
          });
        }

        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: true });
        return {
          action: 'delete-context',
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          ...(warnings.length > 0 ? { warnings } : {}),
          message: `Deleted context "${contextName}".`,
        };
      },
    });
  }

  public async mergeIntoKubeconfig(
    snapshot: KubeconfigSnapshot,
    req: MergeKubeconfigRequest,
    clientEpoch?: string
  ): Promise<KubeconfigMutationResult> {
    const rawTargetPath =
      req.targetPath?.trim() ||
      snapshot.existingSources[0] ||
      snapshot.candidatePaths[0] ||
      '';

    // Enter WriteGate FIRST before consuming uploadId or parsing kubeconfig YAML
    return this.writeGate.execute({
      op: 'kubeconfig.merge',
      clientEpoch,
      dedupeKey: `merge:${rawTargetPath}`,
      targetLabel: `Merge kubeconfig into ${rawTargetPath}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: 'ALL',
      validate: () => {
        if (!rawTargetPath || rawTargetPath.includes('\0')) {
          throw new K8sTransportError('INVALID_PARAMS', 'Target kubeconfig path could not be resolved.', 400);
        }
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError('INVALID_PARAMS', 'Provide kubeconfig YAML or uploadId.', 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolvedInput = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false,
        });
        const incomingDoc = parseKubeconfigYamlOrThrow(resolvedInput.text, 'Incoming kubeconfig');
        const extraSecrets = extractSensitiveStringsFromObject(incomingDoc);
        addSecrets(extraSecrets);

        const resolvedTarget = path.resolve(expandHomePath(rawTargetPath, this.homeDir));
        const addedContexts: string[] = [];
        const addedClusters: string[] = [];
        const addedUsers: string[] = [];

        const writeMeta = await this.withLockedAtomicUpdate(resolvedTarget, {
          mustExist: false,
          extraSecrets,
          transform: (existingDoc) => {
            const mergeSection = (
              section: 'clusters' | 'contexts' | 'users',
              addedOut: string[]
            ): string[] => {
              const baseItems = getNamedArray(existingDoc, section);
              const incomingItems = getNamedArray(incomingDoc, section);
              const conflicts: string[] = [];

              for (const inc of incomingItems) {
                const name = typeof inc.name === 'string' ? inc.name.trim() : '';
                if (!name) continue;
                const existingIdx = baseItems.findIndex((item) => item.name === name);
                if (existingIdx >= 0) {
                  if (req.overwriteConflicts === true) {
                    baseItems[existingIdx] = inc;
                    addedOut.push(name);
                  } else {
                    conflicts.push(name);
                  }
                } else {
                  baseItems.push(inc);
                  addedOut.push(name);
                }
              }
              existingDoc[section] = baseItems;
              return conflicts;
            };

            const clusterConflicts = mergeSection('clusters', addedClusters);
            const userConflicts = mergeSection('users', addedUsers);
            const contextConflicts = mergeSection('contexts', addedContexts);

            if (
              clusterConflicts.length > 0 ||
              userConflicts.length > 0 ||
              contextConflicts.length > 0
            ) {
              throw new K8sTransportError(
                'CONFLICT',
                `Kubeconfig merge conflict: existing entries would be overwritten (${[
                  ...contextConflicts.map((n) => `context:${n}`),
                  ...clusterConflicts.map((n) => `cluster:${n}`),
                  ...userConflicts.map((n) => `user:${n}`),
                ].join(', ')}). Enable overwrite to replace them.`,
                409,
                {
                  conflicts: {
                    contexts: contextConflicts,
                    clusters: clusterConflicts,
                    users: userConflicts,
                  },
                }
              );
            }

            if (
              (!existingDoc['current-context'] || String(existingDoc['current-context']).trim() === '') &&
              typeof incomingDoc['current-context'] === 'string' &&
              incomingDoc['current-context'].trim().length > 0
            ) {
              existingDoc['current-context'] = incomingDoc['current-context'].trim();
            }

            existingDoc.apiVersion = existingDoc.apiVersion ?? 'v1';
            existingDoc.kind = existingDoc.kind ?? 'Config';
            return existingDoc;
          },
          verifyReadback: (readDoc) => {
            const readCtxNames = new Set(getNamedArray(readDoc, 'contexts').map((c) => String(c.name ?? '')));
            for (const ctxName of addedContexts) {
              if (!readCtxNames.has(ctxName)) {
                throw new Error(`Readback mismatch: merged context "${ctxName}" missing.`);
              }
            }
          },
        });

        const nextSnapshot = await this.onKubeconfigMutated({ clearOverrides: false });
        return {
          action: 'merge',
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          addedContexts,
          addedClusters,
          addedUsers,
          message: `Merged ${addedContexts.length} context(s), ${addedClusters.length} cluster(s), and ${addedUsers.length} user(s) into "${writeMeta.realTargetPath}".`,
        };
      },
    });
  }

  public async saveKubeconfig(
    snapshot: KubeconfigSnapshot,
    req: SaveKubeconfigRequest,
    clientEpoch?: string
  ): Promise<KubeconfigMutationResult> {
    const rawTarget = typeof req.targetPath === 'string' ? req.targetPath.trim() : '';

    // Enter WriteGate FIRST before consuming uploadId or parsing kubeconfig YAML
    return this.writeGate.execute({
      op: 'kubeconfig.save',
      clientEpoch,
      dedupeKey: `save:${rawTarget}`,
      targetLabel: `Save kubeconfig to ${rawTarget}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: 'ALL',
      validate: () => {
        if (!rawTarget || rawTarget.includes('\0')) {
          throw new K8sTransportError('INVALID_PARAMS', 'targetPath is required.', 400);
        }
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError('INVALID_PARAMS', 'Provide kubeconfig YAML or uploadId.', 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolvedInput = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false,
        });
        const parsedDoc = parseKubeconfigYamlOrThrow(resolvedInput.text, 'Kubeconfig');
        const extraSecrets = extractSensitiveStringsFromObject(parsedDoc);
        addSecrets(extraSecrets);

        const resolvedTarget = path.resolve(expandHomePath(rawTarget, this.homeDir));
        const writeMeta = await this.withLockedAtomicUpdate(resolvedTarget, {
          mustExist: false,
          expectedMtimeMs: req.expectedMtimeMs,
          forbidExistingUnlessAllowOverwrite: req.allowOverwrite !== true,
          extraSecrets,
          transform: () => parsedDoc,
          verifyReadback: (readDoc) => {
            validateKubeconfigObject(readDoc, 'Saved kubeconfig');
          },
        });

        const isActiveSource = snapshot.candidatePaths.some(
          (p) => path.resolve(p) === path.resolve(resolvedTarget) || path.resolve(p) === writeMeta.realTargetPath
        );
        const nextSnapshot = isActiveSource
          ? await this.onKubeconfigMutated({ clearOverrides: false })
          : snapshot;

        return {
          action: 'save',
          changed: true,
          targetPath: writeMeta.realTargetPath,
          activeContext: nextSnapshot.activeContext,
          activeNamespace: nextSnapshot.activeNamespace,
          identityEpoch: nextSnapshot.identityEpoch,
          mtimeMs: writeMeta.mtimeMs,
          sha256: writeMeta.sha256,
          message: `Saved kubeconfig to "${writeMeta.realTargetPath}".`,
        };
      },
    });
  }

  private async resolveTargetFile(rawPath: string, mustExist: boolean): Promise<ResolvedFileTarget> {
    const candidate = path.resolve(expandHomePath(rawPath, this.homeDir));
    try {
      await lstat(candidate);
    } catch {
      if (mustExist) {
        throw new K8sTransportError('NOT_FOUND', `Kubeconfig file not found: ${candidate}`, 404);
      }
      // Target does not exist yet: verify parent directory exists and resolve parent realpath
      const parentDir = path.dirname(candidate);
      let realParent: string;
      try {
        realParent = await realpath(parentDir);
      } catch {
        throw new K8sTransportError(
          'NOT_FOUND',
          `Parent directory does not exist for kubeconfig path: ${candidate}`,
          404
        );
      }
      const parentInfo = await stat(realParent);
      if (!parentInfo.isDirectory()) {
        throw new K8sTransportError(
          'INVALID_PARAMS',
          `Parent path "${realParent}" is not a directory.`,
          400
        );
      }
      return {
        originalPath: candidate,
        realTargetPath: path.join(realParent, path.basename(candidate)),
        exists: false,
      };
    }

    // Target exists (regular file or symlink): resolve realpath and verify regular file
    let realTargetPath: string;
    try {
      realTargetPath = await realpath(candidate);
    } catch (err) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `Kubeconfig symlink target is invalid or dangling (${candidate}): ${redactErrorMessage(err)}`,
        400
      );
    }

    const info = await stat(realTargetPath);
    if (!info.isFile()) {
      throw new K8sTransportError(
        'INVALID_PARAMS',
        `Kubeconfig path "${realTargetPath}" must resolve to a regular file.`,
        400
      );
    }

    const content = await readFile(realTargetPath, 'utf8');
    return {
      originalPath: candidate,
      realTargetPath,
      exists: true,
      mtimeMs: Math.trunc(info.mtimeMs),
      sha256: sha256Hex(content),
      content,
    };
  }

  private async withFileLock<T>(lockKey: string, task: () => Promise<T>): Promise<T> {
    const prev = this.fileLocks.get(lockKey) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => next);
    this.fileLocks.set(lockKey, chained);

    await prev;
    try {
      return await task();
    } finally {
      release();
      if (this.fileLocks.get(lockKey) === chained) {
        this.fileLocks.delete(lockKey);
      }
    }
  }

  private async withLockedAtomicUpdate(
    rawPath: string,
    options: {
      mustExist: boolean;
      expectedMtimeMs?: number;
      forbidExistingUnlessAllowOverwrite?: boolean;
      extraSecrets?: readonly string[];
      transform: (doc: Record<string, unknown>) => Record<string, unknown>;
      verifyReadback: (doc: Record<string, unknown>) => void;
    }
  ): Promise<{ realTargetPath: string; mtimeMs: number; sha256: string }> {
    const preResolved = await this.resolveTargetFile(rawPath, options.mustExist);

    return this.withFileLock(preResolved.realTargetPath, async () => {
      // Re-resolve inside the lock so mtimeMs and content are authoritative
      const target = await this.resolveTargetFile(rawPath, options.mustExist);

      if (target.exists && options.forbidExistingUnlessAllowOverwrite) {
        throw new K8sTransportError(
          'CONFLICT',
          `File "${target.realTargetPath}" already exists. Enable overwrite to replace it.`,
          409,
          { exists: true, mtimeMs: target.mtimeMs }
        );
      }

      if (
        options.expectedMtimeMs !== undefined &&
        target.exists &&
        target.mtimeMs !== undefined &&
        Math.trunc(options.expectedMtimeMs) !== target.mtimeMs
      ) {
        throw new K8sTransportError(
          'CONFLICT',
          `Kubeconfig file "${target.realTargetPath}" changed on disk since last load (expected mtime ${Math.trunc(
            options.expectedMtimeMs
          )}, actual ${target.mtimeMs}).`,
          409,
          {
            expectedMtimeMs: Math.trunc(options.expectedMtimeMs),
            actualMtimeMs: target.mtimeMs,
          }
        );
      }

      const existingDoc = target.exists
        ? parseKubeconfigYamlOrThrow(target.content ?? '', `Kubeconfig ${target.realTargetPath}`)
        : {
            apiVersion: 'v1',
            kind: 'Config',
            clusters: [],
            contexts: [],
            users: [],
          };

      const nextDoc = options.transform(existingDoc);
      const serialized = normalizeYamlDoc(nextDoc);
      const expectedSha = sha256Hex(serialized);

      // Re-verify file didn't change on disk between read and commit
      if (target.exists) {
        const checkInfo = await stat(target.realTargetPath);
        if (Math.trunc(checkInfo.mtimeMs) !== target.mtimeMs) {
          throw new K8sTransportError(
            'CONFLICT',
            `Concurrent external modification detected on "${target.realTargetPath}". Retry the operation.`,
            409
          );
        }
        const checkContent = await readFile(target.realTargetPath, 'utf8');
        if (sha256Hex(checkContent) !== target.sha256) {
          throw new K8sTransportError(
            'CONFLICT',
            `Concurrent external content change detected on "${target.realTargetPath}". Retry the operation.`,
            409
          );
        }
      }

      // Same-directory atomic temp file + fsync + chmod 0o600 + rename
      const dir = path.dirname(target.realTargetPath);
      const base = path.basename(target.realTargetPath);
      const tmpPath = path.join(dir, `.${base}.orca-tmp-${randomBytes(8).toString('hex')}`);

      try {
        const fh = await open(tmpPath, 'wx', 0o600);
        try {
          await fh.writeFile(serialized, 'utf8');
          await fh.sync();
        } finally {
          await fh.close();
        }
        await chmod(tmpPath, 0o600);
        await rename(tmpPath, target.realTargetPath);
      } catch (err) {
        await unlink(tmpPath).catch(() => {});
        throw new K8sTransportError(
          'UNAVAILABLE',
          `Atomic kubeconfig write failed: ${redactErrorMessage(err, options.extraSecrets)}`,
          500
        );
      }

      // Post-write readback verification
      const readbackRaw = await readFile(target.realTargetPath, 'utf8');
      const readbackSha = sha256Hex(readbackRaw);
      if (readbackSha !== expectedSha) {
        throw new K8sTransportError(
          'CONFLICT',
          'Post-write kubeconfig readback checksum mismatch.',
          409
        );
      }
      const readbackDoc = parseKubeconfigYamlOrThrow(readbackRaw, 'Post-write kubeconfig readback');
      options.verifyReadback(readbackDoc);

      const finalStat = await stat(target.realTargetPath);
      return {
        realTargetPath: target.realTargetPath,
        mtimeMs: Math.trunc(finalStat.mtimeMs),
        sha256: readbackSha,
      };
    });
  }
}
