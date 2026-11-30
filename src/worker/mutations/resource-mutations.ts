import { randomBytes } from 'node:crypto';
import {
  EXPOSABLE_KINDS,
  SCALABLE_KINDS,
  type AddConfigKeyRequest,
  type ApplyManifestRequest,
  type ApplyPatchMode,
  type ConfigKeyMutateResult,
  type CreateManifestRequest,
  type DeleteConfigKeyRequest,
  type DeleteNamespaceRequest,
  type DeleteNamespaceResult,
  type DeleteNamespaceStep,
  type DeleteResourceRequest,
  type DeleteResourceResult,
  type ExposeProtocol,
  type ExposeResourceRequest,
  type ExposeServiceType,
  type MultiDocExecuteRequest,
  type MultiDocItemOutcome,
  type MultiDocOperationResult,
  type MultiDocPreviewRequest,
  type MultiDocPreviewResponse,
  type MutationResourceResult,
  type RunCronJobNowRequest,
  type ScaleWorkloadRequest,
} from '../../shared/mutation-types.ts';
import type { ResourceRef } from '../../shared/tree-types.ts';
import {
  buildCollectionPath,
  buildResourceItemPath,
  resolveGvrFromManifest,
  type BuiltinGvr,
} from '../k8s/resource-paths.ts';
import { K8sTransportError, type K8sTransport } from '../k8s/transport.ts';
import { encodeSeg, getMetadata, isRecord, type K8sListResponse } from '../k8s/tree-projection.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { redactErrorMessage, REDACTED } from '../security/redact.ts';
import {
  buildMultiDocPreview,
  parseMultiDocManifests,
  resolvePayloadInput,
  type ParsedManifestDocument,
  type PayloadStagingStore,
} from './staging.ts';
import {
  extractSensitiveStringsFromObject,
  verifyLiveTargetFreshness,
  type WriteGate,
} from './write-gate.ts';

const DNS_1035_LABEL_RE = /^[a-z](?:[-a-z0-9]{0,61}[a-z0-9])?$/;
const DNS_1123_LABEL_RE = /^[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?$/;
const CONFIG_KEY_RE = /^[-._a-zA-Z0-9]{1,253}$/;
const PORT_NAME_RE = /^[a-z0-9](?:[-a-z0-9]{0,13}[a-z0-9])?$/;

const ALLOWED_PROTOCOLS = new Set<ExposeProtocol>(['TCP', 'UDP', 'SCTP']);
const ALLOWED_SERVICE_TYPES = new Set<ExposeServiceType>(['ClusterIP', 'NodePort', 'LoadBalancer']);

const STRATEGIC_PATCH_GROUPS = new Set(['', 'apps', 'batch', 'extensions', 'policy', 'autoscaling', 'networking.k8s.io', 'storage.k8s.io', 'rbac.authorization.k8s.io']);

export interface ResourceMutationServiceOptions {
  transport: K8sTransport;
  writeGate: WriteGate;
  staging: PayloadStagingStore;
}

function getContextScopePrefix(snapshot: KubeconfigSnapshot, contextName: string): string {
  return `${snapshot.identityEpoch}:${contextName}`;
}

function getEffectiveNamespace(
  snapshot: KubeconfigSnapshot,
  contextName: string,
  explicit?: string
): string {
  if (explicit && explicit.trim().length > 0) return explicit.trim();
  const ctx = snapshot.contexts.get(contextName);
  if (snapshot.activeContext === contextName && snapshot.activeNamespace) {
    return snapshot.activeNamespace;
  }
  return ctx?.namespace ?? 'default';
}

function extractStringMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === 'string' && k.trim().length > 0) {
      out[k] = v;
    }
  }
  return out;
}

function stripStatusForPatch(obj: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...obj };
  delete clone.status;
  if (isRecord(clone.metadata)) {
    const metaClone = { ...clone.metadata };
    delete metaClone.managedFields;
    delete metaClone.creationTimestamp;
    delete metaClone.generation;
    delete metaClone.uid;
    if (clone.kind === 'Secret' && isRecord(metaClone.annotations)) {
      const annClone = { ...metaClone.annotations };
      const lastApplied = annClone['kubectl.kubernetes.io/last-applied-configuration'];
      if (typeof lastApplied === 'string' && lastApplied.includes(REDACTED)) {
        delete annClone['kubectl.kubernetes.io/last-applied-configuration'];
      }
      metaClone.annotations = annClone;
    }
    clone.metadata = metaClone;
  }
  return clone;
}

function hasRedactedSecretEntries(obj: Record<string, unknown>): boolean {
  if (obj.kind !== 'Secret') return false;
  for (const field of ['data', 'stringData'] as const) {
    const map = obj[field];
    if (!isRecord(map)) continue;
    for (const val of Object.values(map)) {
      if (val === REDACTED) return true;
    }
  }
  return false;
}

/**
 * Rejects creating a new Secret that contains literal `[REDACTED]` placeholder values.
 */
function assertNoRedactedSecretOnCreate(obj: Record<string, unknown>): void {
  if (hasRedactedSecretEntries(obj)) {
    throw new K8sTransportError(
      'INVALID_PARAMS',
      'Refusing to create Secret with literal "[REDACTED]" placeholder values. Supply real values or use Add Key.',
      400
    );
  }
}

/**
 * Strips literal `[REDACTED]` placeholder entries from Secret `data` / `stringData`
 * before applying a patch so metadata/label/annotation edits preserve live Secret values untouched.
 */
function stripRedactedSecretDataForApply(obj: Record<string, unknown>): Record<string, unknown> {
  if (obj.kind !== 'Secret') return obj;
  const clone: Record<string, unknown> = { ...obj };
  for (const field of ['data', 'stringData'] as const) {
    const map = clone[field];
    if (!isRecord(map)) continue;
    const filtered: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(map)) {
      if (v !== REDACTED) {
        filtered[k] = v;
      }
    }
    if (Object.keys(filtered).length === 0) {
      delete clone[field];
    } else {
      clone[field] = filtered;
    }
  }
  return clone;
}

function resolvePatchContentType(mode: ApplyPatchMode, gvr: BuiltinGvr): {
  contentType: string;
  query?: Record<string, string | number | boolean>;
  effectiveMode: ApplyPatchMode;
} {
  if (mode === 'server-side') {
    return {
      contentType: 'application/apply-patch+json',
      query: { fieldManager: 'orca-kubernetes' },
      effectiveMode: 'server-side',
    };
  }
  if (mode === 'strategic' && STRATEGIC_PATCH_GROUPS.has(gvr.group)) {
    return {
      contentType: 'application/strategic-merge-patch+json',
      effectiveMode: 'strategic',
    };
  }
  return {
    contentType: 'application/merge-patch+json',
    effectiveMode: 'merge',
  };
}

export class ResourceMutationService {
  private readonly transport: K8sTransport;
  private readonly writeGate: WriteGate;
  private readonly staging: PayloadStagingStore;

  constructor(options: ResourceMutationServiceOptions) {
    this.transport = options.transport;
    this.writeGate = options.writeGate;
    this.staging = options.staging;
  }

  public async previewMultiDoc(
    snapshot: KubeconfigSnapshot,
    req: MultiDocPreviewRequest
  ): Promise<MultiDocPreviewResponse> {
    const defaultNs = getEffectiveNamespace(snapshot, req.context);
    const resolved = await resolvePayloadInput(this.staging, req, {
      consumeUpload: false,
      allowFilePath: true,
    });
    const bundle = parseMultiDocManifests(resolved.text, defaultNs);
    return buildMultiDocPreview(resolved, bundle);
  }

  public async applyManifest(
    snapshot: KubeconfigSnapshot,
    req: ApplyManifestRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<MutationResourceResult> {
    const defaultNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const mode: ApplyPatchMode = req.mode ?? 'merge';
    const dedupeSuffix = req.resource?.name
      ? `${req.resource.kind ?? 'res'}:${req.resource.namespace ?? defaultNs}:${req.resource.name}`
      : req.uploadId?.trim() || 'inline';

    // Enter WriteGate FIRST before consuming uploadId or parsing YAML
    return this.writeGate.execute({
      op: 'mutations.apply',
      clientEpoch,
      dedupeKey: `${req.context}:apply:${dedupeSuffix}`,
      targetLabel: req.resource?.name
        ? `${req.resource.kind ?? 'Resource'} ${req.resource.namespace ? `${req.resource.namespace}/` : ''}${req.resource.name}`
        : `Manifest apply (${req.context})`,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError('INVALID_PARAMS', 'Provide manifest YAML or uploadId.', 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolved = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false,
        });
        const bundle = parseMultiDocManifests(resolved.text, defaultNs);
        if (bundle.documents.length !== 1) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Single-resource Apply expects 1 document (received ${bundle.documents.length}). Use Apply File for multi-document YAML.`,
            400
          );
        }
        const doc = bundle.documents[0]!;
        if (!doc.valid || !doc.object || !doc.gvr) {
          throw new K8sTransportError('INVALID_PARAMS', doc.error ?? 'Invalid manifest YAML.', 400);
        }

        const extraSecrets = extractSensitiveStringsFromObject(doc.object);
        addSecrets(extraSecrets);

        const gvr = resolveGvrFromManifest(doc.apiVersion, doc.kind, req.resource);
        const meta = getMetadata(doc.object);
        const name = meta.name?.trim();
        if (!name) {
          throw new K8sTransportError('INVALID_PARAMS', 'Apply requires metadata.name.', 400);
        }
        const namespace = gvr.namespaced
          ? (meta.namespace?.trim() || req.resource?.namespace || defaultNs)
          : undefined;
        const itemPath = `${buildCollectionPath(gvr, namespace)}/${encodeSeg(name)}`;

        return this.applySingleParsedDocument(snapshot, req.context, doc, gvr, name, namespace, itemPath, {
          mode,
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          extraSecrets,
          signal,
        });
      },
    });
  }

  public async createManifest(
    snapshot: KubeconfigSnapshot,
    req: CreateManifestRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<MutationResourceResult> {
    const defaultNs = getEffectiveNamespace(snapshot, req.context, req.namespace);

    // Enter WriteGate FIRST before consuming uploadId or parsing YAML
    return this.writeGate.execute({
      op: 'mutations.create',
      clientEpoch,
      dedupeKey: `${req.context}:create:${req.uploadId?.trim() || defaultNs}`,
      targetLabel: `Manifest create (${req.context}/${defaultNs})`,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!req.uploadId?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError('INVALID_PARAMS', 'Provide manifest YAML or uploadId.', 400);
        }
      },
      run: async ({ addSecrets }) => {
        const resolved = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: false,
        });
        const bundle = parseMultiDocManifests(resolved.text, defaultNs);
        if (bundle.documents.length !== 1) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Single-resource Create expects 1 document (received ${bundle.documents.length}). Use Create File for multi-document YAML.`,
            400
          );
        }
        const doc = bundle.documents[0]!;
        if (!doc.valid || !doc.object || !doc.gvr) {
          throw new K8sTransportError('INVALID_PARAMS', doc.error ?? 'Invalid manifest YAML.', 400);
        }

        const extraSecrets = extractSensitiveStringsFromObject(doc.object);
        addSecrets(extraSecrets);
        assertNoRedactedSecretOnCreate(doc.object);

        const gvr = doc.gvr;
        const namespace = gvr.namespaced ? (doc.namespace ?? defaultNs) : undefined;
        const collectionPath = buildCollectionPath(gvr, namespace);
        const bodyObj = this.prepareCreateBody(doc.object, namespace, gvr.namespaced);
        const res = await this.transport.requestMutate<Record<string, unknown>>(
          snapshot,
          req.context,
          {
            method: 'POST',
            path: collectionPath,
            body: bodyObj,
            contentType: 'application/json',
            extraSecrets,
            signal,
          }
        );
        const createdMeta = getMetadata(res.data);
        const createdName = createdMeta.name ?? doc.name;
        return {
          action: 'created',
          kind: gvr.kind,
          name: createdName,
          namespace: createdMeta.namespace ?? namespace,
          uid: createdMeta.uid,
          resourceVersion: createdMeta.resourceVersion,
          message: `Created ${gvr.kind} "${namespace ? `${namespace}/${createdName}` : createdName}".`,
        };
      },
    });
  }

  public async deleteResource(
    snapshot: KubeconfigSnapshot,
    req: DeleteResourceRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<DeleteResourceResult> {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(req.resource, fallbackNs);
    const deleteNow = req.deleteNow === true;

    return this.writeGate.execute({
      op: 'mutations.delete',
      clientEpoch,
      dedupeKey: `${req.context}:${target.path}:${deleteNow ? 'now' : 'std'}`,
      targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
      requireConfirmName: target.name,
      confirmName: req.confirmName,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      run: async () => {
        let verifiedUid = req.expectedUid;
        if (req.expectedUid || req.expectedResourceVersion) {
          const live = await verifyLiveTargetFreshness(snapshotTransport(this.transport), snapshot, req.context, target.path, {
            expectedUid: req.expectedUid,
            expectedResourceVersion: req.expectedResourceVersion,
            targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
            signal,
          });
          verifiedUid = live.uid ?? verifiedUid;
        }

        // Delete Now strictly sends gracePeriodSeconds=0 — NEVER force-stripping finalizers!
        const deleteOptions = deleteNow
          ? { apiVersion: 'v1', kind: 'DeleteOptions', gracePeriodSeconds: 0 }
          : { apiVersion: 'v1', kind: 'DeleteOptions', propagationPolicy: 'Background' };

        const res = await this.transport.requestMutate<Record<string, unknown>>(
          snapshot,
          req.context,
          {
            method: 'DELETE',
            path: target.path,
            query: deleteNow ? { gracePeriodSeconds: 0 } : undefined,
            body: deleteOptions,
            contentType: 'application/json',
            signal,
          }
        );

        const statusStr = typeof res.data.status === 'string' ? res.data.status : 'Deleted';
        return {
          action: deleteNow ? 'deleted-now' : 'deleted',
          kind: target.gvr.kind,
          name: target.name,
          namespace: target.namespace,
          uid: verifiedUid,
          ...(deleteNow ? { gracePeriodSeconds: 0 } : {}),
          status: statusStr,
          message: deleteNow
            ? `Deleted ${target.gvr.kind} "${target.name}" immediately (gracePeriodSeconds=0).`
            : `Deleted ${target.gvr.kind} "${target.name}".`,
        };
      },
    });
  }

  public async executeMultiDoc(
    snapshot: KubeconfigSnapshot,
    operation: 'apply' | 'create' | 'delete',
    req: MultiDocExecuteRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<MultiDocOperationResult> {
    const opName =
      operation === 'apply'
        ? 'mutations.applyMultiDoc'
        : operation === 'create'
          ? 'mutations.createMultiDoc'
          : 'mutations.deleteMultiDoc';

    const defaultNs = getEffectiveNamespace(snapshot, req.context);
    const sourceKey = req.uploadId?.trim() || req.filePath?.trim() || 'inline';

    // Enter WriteGate FIRST before reading filePath, consuming uploadId, or parsing YAML
    return this.writeGate.execute({
      op: opName,
      clientEpoch,
      dedupeKey: `${req.context}:${operation}:multidoc:${sourceKey}`,
      targetLabel: `Multi-doc ${operation} (${req.context})`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      shouldInvalidate: (result) => result.succeeded > 0,
      validate: () => {
        if (!req.uploadId?.trim() && !req.filePath?.trim() && !req.yaml?.trim()) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            'Provide manifest YAML content, a staged uploadId, or a local filePath.',
            400
          );
        }
      },
      run: async ({ addSecrets }) => {
        const resolved = await resolvePayloadInput(this.staging, req, {
          consumeUpload: true,
          allowFilePath: true,
        });
        const bundle = parseMultiDocManifests(resolved.text, defaultNs);
        const extraSecrets = bundle.documents.flatMap((d) =>
          d.object ? extractSensitiveStringsFromObject(d.object) : []
        );
        addSecrets(extraSecrets);

        const outcomes: MultiDocItemOutcome[] = [];
        let succeeded = 0;
        let failed = 0;

        // Strictly sequential per-document execution; never auto-retry or roll back prior docs
        for (const doc of bundle.documents) {
          if (!doc.valid || !doc.object || !doc.gvr) {
            failed += 1;
            outcomes.push({
              index: doc.index,
              kind: doc.kind || 'Unknown',
              name: doc.name || `doc-${doc.index + 1}`,
              namespace: doc.namespace,
              ok: false,
              action: 'failed',
              errorCode: 'INVALID_PARAMS',
              message: doc.error ?? 'Invalid manifest document.',
            });
            continue;
          }

          const gvr = doc.gvr;
          const namespace = gvr.namespaced ? (doc.namespace ?? defaultNs) : undefined;
          const docSecrets = extractSensitiveStringsFromObject(doc.object);

          try {
            if (operation === 'create') {
              assertNoRedactedSecretOnCreate(doc.object);
              const collectionPath = buildCollectionPath(gvr, namespace);
              const bodyObj = this.prepareCreateBody(doc.object, namespace, gvr.namespaced);
              const res = await this.transport.requestMutate<Record<string, unknown>>(
                snapshot,
                req.context,
                {
                  method: 'POST',
                  path: collectionPath,
                  body: bodyObj,
                  contentType: 'application/json',
                  extraSecrets: docSecrets,
                  signal,
                }
              );
              const meta = getMetadata(res.data);
              succeeded += 1;
              outcomes.push({
                index: doc.index,
                kind: gvr.kind,
                name: meta.name ?? doc.name,
                namespace: meta.namespace ?? namespace,
                ok: true,
                action: 'created',
                uid: meta.uid,
                resourceVersion: meta.resourceVersion,
                message: `Created ${gvr.kind} "${meta.name ?? doc.name}".`,
              });
            } else if (operation === 'apply') {
              const metaName = getMetadata(doc.object).name?.trim();
              if (!metaName) {
                throw new K8sTransportError('INVALID_PARAMS', 'Apply requires metadata.name.', 400);
              }
              const itemPath = `${buildCollectionPath(gvr, namespace)}/${encodeSeg(metaName)}`;
              const res = await this.applySingleParsedDocument(
                snapshot,
                req.context,
                doc,
                gvr,
                metaName,
                namespace,
                itemPath,
                { mode: req.mode ?? 'merge', extraSecrets: docSecrets, signal }
              );
              succeeded += 1;
              outcomes.push({
                index: doc.index,
                kind: gvr.kind,
                name: res.name,
                namespace: res.namespace,
                ok: true,
                action: res.action === 'created' ? 'created' : 'applied',
                uid: res.uid,
                resourceVersion: res.resourceVersion,
                message: res.message,
              });
            } else {
              const metaName = getMetadata(doc.object).name?.trim();
              if (!metaName) {
                throw new K8sTransportError('INVALID_PARAMS', 'Delete requires metadata.name.', 400);
              }
              const itemPath = `${buildCollectionPath(gvr, namespace)}/${encodeSeg(metaName)}`;
              const deleteNow = req.deleteNow === true;
              const deleteOptions = deleteNow
                ? { apiVersion: 'v1', kind: 'DeleteOptions', gracePeriodSeconds: 0 }
                : { apiVersion: 'v1', kind: 'DeleteOptions', propagationPolicy: 'Background' };
              await this.transport.requestMutate<Record<string, unknown>>(snapshot, req.context, {
                method: 'DELETE',
                path: itemPath,
                query: deleteNow ? { gracePeriodSeconds: 0 } : undefined,
                body: deleteOptions,
                contentType: 'application/json',
                extraSecrets: docSecrets,
                signal,
              });
              succeeded += 1;
              outcomes.push({
                index: doc.index,
                kind: gvr.kind,
                name: metaName,
                namespace,
                ok: true,
                action: deleteNow ? 'deleted-now' : 'deleted',
                message: deleteNow
                  ? `Deleted ${gvr.kind} "${metaName}" immediately (gracePeriodSeconds=0).`
                  : `Deleted ${gvr.kind} "${metaName}".`,
              });
            }
          } catch (err) {
            failed += 1;
            outcomes.push({
              index: doc.index,
              kind: gvr.kind,
              name: doc.name,
              namespace,
              ok: false,
              action: 'failed',
              errorCode: err instanceof K8sTransportError ? err.code : 'INTERNAL_ERROR',
              message: redactErrorMessage(err, docSecrets),
            });
          }
        }

        return {
          operation,
          total: bundle.documents.length,
          succeeded,
          failed,
          outcomes,
        };
      },
    });
  }

  public async scaleWorkload(
    snapshot: KubeconfigSnapshot,
    req: ScaleWorkloadRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<MutationResourceResult> {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(req.resource, fallbackNs);

    return this.writeGate.execute({
      op: 'mutations.scale',
      clientEpoch,
      dedupeKey: `${req.context}:scale:${target.path}`,
      targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!SCALABLE_KINDS.has(target.gvr.kind)) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Kind "${target.gvr.kind}" cannot be scaled. Supported kinds: Deployment, StatefulSet, ReplicaSet, Job, ReplicationController.`,
            400
          );
        }
        if (
          typeof req.replicas !== 'number' ||
          !Number.isInteger(req.replicas) ||
          req.replicas < 0 ||
          req.replicas > 10_000
        ) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            'replicas must be an integer between 0 and 10000.',
            400
          );
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, target.path, {
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
          signal,
        });

        // Job scales via spec.parallelism; Deployment/StatefulSet/ReplicaSet/ReplicationController use /scale
        const isJob = target.gvr.kind === 'Job';
        const patchPath = isJob ? target.path : `${target.path}/scale`;
        const patchBody = isJob
          ? { spec: { parallelism: req.replicas } }
          : { spec: { replicas: req.replicas } };

        const res = await this.transport.requestMutate<Record<string, unknown>>(
          snapshot,
          req.context,
          {
            method: 'PATCH',
            path: patchPath,
            body: patchBody,
            contentType: 'application/merge-patch+json',
            signal,
          }
        );

        const resMeta = getMetadata(res.data);
        return {
          action: 'scaled',
          kind: target.gvr.kind,
          name: target.name,
          namespace: target.namespace,
          uid: resMeta.uid ?? live.uid,
          resourceVersion: resMeta.resourceVersion ?? live.resourceVersion,
          message: `Scaled ${target.gvr.kind} "${target.name}" to ${req.replicas} ${isJob ? 'parallelism' : 'replica(s)'}.`,
          details: { replicas: req.replicas },
        };
      },
    });
  }

  public async exposeResource(
    snapshot: KubeconfigSnapshot,
    req: ExposeResourceRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<MutationResourceResult> {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(req.resource, fallbackNs);
    const serviceName = typeof req.serviceName === 'string' ? req.serviceName.trim() : '';
    const protocol: ExposeProtocol = req.protocol ?? 'TCP';
    const serviceType: ExposeServiceType = req.serviceType ?? 'ClusterIP';

    return this.writeGate.execute({
      op: 'mutations.expose',
      clientEpoch,
      dedupeKey: `${req.context}:expose:${target.namespace ?? 'default'}:${serviceName}`,
      targetLabel: `Expose ${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name} -> Service ${serviceName}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!EXPOSABLE_KINDS.has(target.gvr.kind)) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Kind "${target.gvr.kind}" cannot be exposed. Supported kinds: Deployment, Pod, Service.`,
            400
          );
        }
        if (!DNS_1035_LABEL_RE.test(serviceName)) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            'Service name must be a valid DNS-1035 label (lowercase alphanumeric and hyphens, starting with a letter, <= 63 chars).',
            400
          );
        }
        if (
          typeof req.port !== 'number' ||
          !Number.isInteger(req.port) ||
          req.port < 1 ||
          req.port > 65535
        ) {
          throw new K8sTransportError('INVALID_PARAMS', 'Port must be an integer between 1 and 65535.', 400);
        }
        if (req.targetPort !== undefined && req.targetPort !== '') {
          if (typeof req.targetPort === 'number') {
            if (!Number.isInteger(req.targetPort) || req.targetPort < 1 || req.targetPort > 65535) {
              throw new K8sTransportError('INVALID_PARAMS', 'targetPort must be between 1 and 65535.', 400);
            }
          } else if (typeof req.targetPort === 'string') {
            const trimmed = req.targetPort.trim();
            const asNum = Number(trimmed);
            if (/^\d+$/.test(trimmed)) {
              if (!Number.isInteger(asNum) || asNum < 1 || asNum > 65535) {
                throw new K8sTransportError('INVALID_PARAMS', 'targetPort must be between 1 and 65535.', 400);
              }
            } else if (!PORT_NAME_RE.test(trimmed)) {
              throw new K8sTransportError('INVALID_PARAMS', 'Named targetPort must be a valid IANA port name.', 400);
            }
          } else {
            throw new K8sTransportError('INVALID_PARAMS', 'Invalid targetPort value.', 400);
          }
        }
        if (!ALLOWED_PROTOCOLS.has(protocol)) {
          throw new K8sTransportError('INVALID_PARAMS', `Unsupported protocol "${String(protocol)}".`, 400);
        }
        if (!ALLOWED_SERVICE_TYPES.has(serviceType)) {
          throw new K8sTransportError('INVALID_PARAMS', `Unsupported serviceType "${String(serviceType)}".`, 400);
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, target.path, {
          expectedUid: req.expectedUid,
          targetLabel: `${target.gvr.kind} ${target.namespace ? `${target.namespace}/${target.name}` : target.name}`,
          signal,
        });

        const spec = isRecord(live.liveObject.spec) ? live.liveObject.spec : {};
        const meta = getMetadata(live.liveObject);
        let selector: Record<string, string> = {};

        if (target.gvr.kind === 'Deployment') {
          const selObj = isRecord(spec.selector) ? spec.selector : {};
          selector = extractStringMap(selObj.matchLabels);
        } else if (target.gvr.kind === 'Pod') {
          selector = extractStringMap(meta.labels);
        } else if (target.gvr.kind === 'Service') {
          selector = extractStringMap(spec.selector);
        }

        if (Object.keys(selector).length === 0) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `Target ${target.gvr.kind} "${target.name}" has no usable label selector; refusing to create an unscoped Service.`,
            400
          );
        }

        const ns = target.namespace ?? fallbackNs;
        let normalizedTargetPort: number | string = req.port;
        if (req.targetPort !== undefined && req.targetPort !== '') {
          if (typeof req.targetPort === 'number') {
            normalizedTargetPort = req.targetPort;
          } else if (/^\d+$/.test(req.targetPort.trim())) {
            normalizedTargetPort = Number(req.targetPort.trim());
          } else {
            normalizedTargetPort = req.targetPort.trim();
          }
        }

        const serviceManifest = {
          apiVersion: 'v1',
          kind: 'Service',
          metadata: {
            name: serviceName,
            namespace: ns,
            labels: { ...selector },
          },
          spec: {
            type: serviceType,
            selector,
            ports: [
              {
                protocol,
                port: req.port,
                targetPort: normalizedTargetPort,
              },
            ],
          },
        };

        const res = await this.transport.requestMutate<Record<string, unknown>>(
          snapshot,
          req.context,
          {
            method: 'POST',
            path: `/api/v1/namespaces/${encodeSeg(ns)}/services`,
            body: serviceManifest,
            contentType: 'application/json',
            signal,
          }
        );

        const createdMeta = getMetadata(res.data);
        return {
          action: 'exposed',
          kind: 'Service',
          name: createdMeta.name ?? serviceName,
          namespace: createdMeta.namespace ?? ns,
          uid: createdMeta.uid,
          resourceVersion: createdMeta.resourceVersion,
          message: `Exposed ${target.gvr.kind} "${target.name}" as Service "${serviceName}" (${serviceType} ${req.port}/${protocol}).`,
          details: { selector, port: req.port, targetPort: normalizedTargetPort, serviceType },
        };
      },
    });
  }

  public async runCronJobNow(
    snapshot: KubeconfigSnapshot,
    req: RunCronJobNowRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<MutationResourceResult> {
    const fallbackNs = getEffectiveNamespace(snapshot, req.context, req.resource?.namespace);
    const target = buildResourceItemPath(
      { ...req.resource, group: 'batch', version: 'v1', kind: 'CronJob', plural: 'cronjobs', namespaced: true },
      fallbackNs
    );
    const customJobName = typeof req.jobName === 'string' && req.jobName.trim().length > 0
      ? req.jobName.trim()
      : undefined;

    return this.writeGate.execute({
      op: 'mutations.runCronJobNow',
      clientEpoch,
      dedupeKey: `${req.context}:cronjob-run:${target.path}:${customJobName ?? 'auto'}`,
      targetLabel: `CronJob ${target.namespace}/${target.name}`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (customJobName && !DNS_1123_LABEL_RE.test(customJobName)) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            'Manual Job name must be a valid DNS-1123 label (<= 63 lowercase alphanumeric/hyphen chars).',
            400
          );
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, target.path, {
          expectedUid: req.expectedUid,
          targetLabel: `CronJob ${target.namespace}/${target.name}`,
          signal,
        });

        const liveUid = live.uid;
        if (!liveUid) {
          throw new K8sTransportError(
            'UNAVAILABLE',
            `CronJob "${target.name}" is missing a live UID; cannot bind manual Job ownerReferences safely.`,
            500
          );
        }

        const spec = isRecord(live.liveObject.spec) ? live.liveObject.spec : {};
        const jobTemplate = isRecord(spec.jobTemplate) ? spec.jobTemplate : undefined;
        if (!jobTemplate || !isRecord(jobTemplate.spec)) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            `CronJob "${target.name}" does not contain a valid spec.jobTemplate.spec.`,
            400
          );
        }

        const tplMeta = isRecord(jobTemplate.metadata) ? jobTemplate.metadata : {};
        const tplAnnotations = extractStringMap(tplMeta.annotations);
        const tplLabels = extractStringMap(tplMeta.labels);

        const suffix = `manual-${randomBytes(3).toString('hex')}`;
        const maxPrefixLen = Math.max(1, 63 - suffix.length - 1);
        const prefix = target.name.slice(0, maxPrefixLen).replace(/-+$/, '') || 'job';
        const jobName = customJobName ?? `${prefix}-${suffix}`;
        const ns = target.namespace ?? fallbackNs;

        const jobManifest = {
          apiVersion: 'batch/v1',
          kind: 'Job',
          metadata: {
            name: jobName,
            namespace: ns,
            labels: tplLabels,
            annotations: {
              ...tplAnnotations,
              'cronjob.kubernetes.io/instantiate': 'manual',
            },
            ownerReferences: [
              {
                apiVersion: 'batch/v1',
                kind: 'CronJob',
                name: target.name,
                uid: liveUid,
                controller: true,
                blockOwnerDeletion: true,
              },
            ],
          },
          spec: structuredClone(jobTemplate.spec),
        };

        const res = await this.transport.requestMutate<Record<string, unknown>>(
          snapshot,
          req.context,
          {
            method: 'POST',
            path: `/apis/batch/v1/namespaces/${encodeSeg(ns)}/jobs`,
            body: jobManifest,
            contentType: 'application/json',
            signal,
          }
        );

        const createdMeta = getMetadata(res.data);
        return {
          action: 'cronjob-triggered',
          kind: 'Job',
          name: createdMeta.name ?? jobName,
          namespace: createdMeta.namespace ?? ns,
          uid: createdMeta.uid,
          resourceVersion: createdMeta.resourceVersion,
          message: `Created manual Job "${createdMeta.name ?? jobName}" from CronJob "${target.name}".`,
          details: { cronJobName: target.name, cronJobUid: liveUid },
        };
      },
    });
  }

  public async addConfigKey(
    snapshot: KubeconfigSnapshot,
    req: AddConfigKeyRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<ConfigKeyMutateResult> {
    const isSecret = req.kind === 'Secret';
    const plural = isSecret ? 'secrets' : 'configmaps';
    const ns = req.namespace.trim() || getEffectiveNamespace(snapshot, req.context);
    const name = req.name.trim();
    const key = req.key.trim();
    const itemPath = `/api/v1/namespaces/${encodeSeg(ns)}/${plural}/${encodeSeg(name)}`;

    const extraSecrets: string[] = [];
    if (isSecret && typeof req.value === 'string' && req.value.length > 0) {
      extraSecrets.push(req.value);
      const b64 = Buffer.from(req.value, 'utf8').toString('base64');
      if (b64.length > 0) extraSecrets.push(b64);
    }

    return this.writeGate.execute({
      op: 'mutations.addConfigKey',
      clientEpoch,
      dedupeKey: `${req.context}:${plural}:${ns}:${name}:add:${key}`,
      targetLabel: `${req.kind} ${ns}/${name} key "${key}"`,
      requireConfirmedFlag: true,
      confirmed: req.confirmed,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      extraSecrets,
      validate: () => {
        if (req.kind !== 'ConfigMap' && req.kind !== 'Secret') {
          throw new K8sTransportError('INVALID_PARAMS', 'kind must be "ConfigMap" or "Secret".', 400);
        }
        if (!name) {
          throw new K8sTransportError('INVALID_PARAMS', `${req.kind} name is required.`, 400);
        }
        if (!CONFIG_KEY_RE.test(key)) {
          throw new K8sTransportError(
            'INVALID_PARAMS',
            'Key name must match ^[-._a-zA-Z0-9]{1,253}$.',
            400
          );
        }
        if (typeof req.value !== 'string') {
          throw new K8sTransportError('INVALID_PARAMS', 'Key value must be a string.', 400);
        }
      },
      run: async ({ addSecrets }) => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, itemPath, {
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          targetLabel: `${req.kind} ${ns}/${name}`,
          signal,
        });

        const liveSecrets = isSecret ? extractSensitiveStringsFromObject(live.liveObject) : [];
        if (liveSecrets.length > 0) addSecrets(liveSecrets);
        const allSecrets = liveSecrets.length > 0 ? [...extraSecrets, ...liveSecrets] : extraSecrets;

        const liveData = isRecord(live.liveObject.data)
          ? { ...(live.liveObject.data as Record<string, string>) }
          : {};
        const liveBinaryData = isRecord(live.liveObject.binaryData)
          ? { ...(live.liveObject.binaryData as Record<string, string>) }
          : undefined;

        const keyExists =
          Object.prototype.hasOwnProperty.call(liveData, key) ||
          Boolean(liveBinaryData && Object.prototype.hasOwnProperty.call(liveBinaryData, key));

        if (keyExists && req.allowOverwrite !== true) {
          throw new K8sTransportError(
            'CONFLICT',
            `Key "${key}" already exists in ${req.kind} "${ns}/${name}". Confirm overwrite to replace it.`,
            409,
            { keyExists: true, key }
          );
        }

        // Preserve ALL sibling keys; remove from binaryData if overwriting a binary ConfigMap key with text
        if (!isSecret && liveBinaryData && Object.prototype.hasOwnProperty.call(liveBinaryData, key)) {
          delete liveBinaryData[key];
        }

        liveData[key] = isSecret
          ? Buffer.from(req.value, 'utf8').toString('base64')
          : req.value;

        const updatedObj: Record<string, unknown> = {
          ...live.liveObject,
          apiVersion: 'v1',
          kind: req.kind,
          data: liveData,
          ...(liveBinaryData ? { binaryData: liveBinaryData } : {}),
        };
        delete updatedObj.stringData;

        const res = await this.transport.requestMutate<Record<string, unknown>>(
          snapshot,
          req.context,
          {
            method: 'PUT',
            path: itemPath,
            body: updatedObj,
            contentType: 'application/json',
            extraSecrets: allSecrets,
            signal,
          }
        );

        const resMeta = getMetadata(res.data);
        const finalCount =
          (isRecord(res.data.data) ? Object.keys(res.data.data).length : Object.keys(liveData).length) +
          (isRecord(res.data.binaryData) ? Object.keys(res.data.binaryData).length : 0);

        return {
          action: keyExists ? 'updated' : 'added',
          kind: req.kind,
          name,
          namespace: ns,
          key,
          uid: resMeta.uid ?? live.uid,
          resourceVersion: resMeta.resourceVersion,
          keyCount: finalCount,
          overwritten: keyExists,
          message: keyExists
            ? `Updated key "${key}" in ${req.kind} "${ns}/${name}".`
            : `Added key "${key}" to ${req.kind} "${ns}/${name}".`,
        };
      },
    });
  }

  public async deleteConfigKey(
    snapshot: KubeconfigSnapshot,
    req: DeleteConfigKeyRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<ConfigKeyMutateResult> {
    const isSecret = req.kind === 'Secret';
    const plural = isSecret ? 'secrets' : 'configmaps';
    const ns = req.namespace.trim() || getEffectiveNamespace(snapshot, req.context);
    const name = req.name.trim();
    const key = req.key.trim();
    const itemPath = `/api/v1/namespaces/${encodeSeg(ns)}/${plural}/${encodeSeg(name)}`;

    return this.writeGate.execute({
      op: 'mutations.deleteConfigKey',
      clientEpoch,
      dedupeKey: `${req.context}:${plural}:${ns}:${name}:del:${key}`,
      targetLabel: `${req.kind} ${ns}/${name} key "${key}"`,
      requireConfirmName: key,
      confirmName: req.confirmName,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (req.kind !== 'ConfigMap' && req.kind !== 'Secret') {
          throw new K8sTransportError('INVALID_PARAMS', 'kind must be "ConfigMap" or "Secret".', 400);
        }
        if (!name || !key) {
          throw new K8sTransportError('INVALID_PARAMS', `${req.kind} name and key are required.`, 400);
        }
      },
      run: async () => {
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, itemPath, {
          expectedUid: req.expectedUid,
          expectedResourceVersion: req.expectedResourceVersion,
          targetLabel: `${req.kind} ${ns}/${name}`,
          signal,
        });

        const liveSecrets = isSecret ? extractSensitiveStringsFromObject(live.liveObject) : [];
        const liveData = isRecord(live.liveObject.data)
          ? { ...(live.liveObject.data as Record<string, string>) }
          : {};
        const liveBinaryData = isRecord(live.liveObject.binaryData)
          ? { ...(live.liveObject.binaryData as Record<string, string>) }
          : undefined;

        const inData = Object.prototype.hasOwnProperty.call(liveData, key);
        const inBinary = Boolean(liveBinaryData && Object.prototype.hasOwnProperty.call(liveBinaryData, key));

        if (!inData && !inBinary) {
          throw new K8sTransportError(
            'NOT_FOUND',
            `Key "${key}" does not exist in ${req.kind} "${ns}/${name}".`,
            404
          );
        }

        if (inData) delete liveData[key];
        if (inBinary && liveBinaryData) delete liveBinaryData[key];

        const updatedObj: Record<string, unknown> = {
          ...live.liveObject,
          apiVersion: 'v1',
          kind: req.kind,
          data: liveData,
          ...(liveBinaryData ? { binaryData: liveBinaryData } : {}),
        };

        const res = await this.transport.requestMutate<Record<string, unknown>>(
          snapshot,
          req.context,
          {
            method: 'PUT',
            path: itemPath,
            body: updatedObj,
            contentType: 'application/json',
            extraSecrets: liveSecrets,
            signal,
          }
        );

        const resMeta = getMetadata(res.data);
        const finalCount =
          (isRecord(res.data.data) ? Object.keys(res.data.data).length : Object.keys(liveData).length) +
          (isRecord(res.data.binaryData) ? Object.keys(res.data.binaryData).length : 0);

        return {
          action: 'deleted',
          kind: req.kind,
          name,
          namespace: ns,
          key,
          uid: resMeta.uid ?? live.uid,
          resourceVersion: resMeta.resourceVersion,
          keyCount: finalCount,
          message: `Deleted key "${key}" from ${req.kind} "${ns}/${name}".`,
        };
      },
    });
  }

  public async deleteNamespace(
    snapshot: KubeconfigSnapshot,
    req: DeleteNamespaceRequest,
    clientEpoch?: string,
    signal?: AbortSignal
  ): Promise<DeleteNamespaceResult> {
    const name = typeof req.name === 'string' ? req.name.trim() : '';

    return this.writeGate.execute({
      op: 'mutations.deleteNamespace',
      clientEpoch,
      dedupeKey: `${req.context}:delete-namespace:${name}`,
      targetLabel: `Namespace ${name}`,
      requireConfirmName: name,
      confirmName: req.confirmName,
      invalidateScopes: [getContextScopePrefix(snapshot, req.context)],
      validate: () => {
        if (!name) {
          throw new K8sTransportError('INVALID_PARAMS', 'Namespace name is required.', 400);
        }
      },
      run: async () => {
        const steps: DeleteNamespaceStep[] = [];
        const nsPath = `/api/v1/namespaces/${encodeSeg(name)}`;

        // Step 1: Verify Namespace exists & matches expected UID
        const live = await verifyLiveTargetFreshness(this.transport, snapshot, req.context, nsPath, {
          expectedUid: req.expectedUid,
          targetLabel: `Namespace ${name}`,
          signal,
        });
        steps.push({
          step: 'verify-namespace',
          ok: true,
          detail: `Verified Namespace "${name}" (UID: ${live.uid ?? 'unknown'}).`,
        });

        // Step 2: Inspect active resources inside Namespace (non-fatal partial reporting)
        const summary: Record<string, number> = {};
        const inspectTargets: Array<{ key: string; path: string }> = [
          { key: 'pods', path: `/api/v1/namespaces/${encodeSeg(name)}/pods` },
          { key: 'deployments', path: `/apis/apps/v1/namespaces/${encodeSeg(name)}/deployments` },
          { key: 'services', path: `/api/v1/namespaces/${encodeSeg(name)}/services` },
          { key: 'configmaps', path: `/api/v1/namespaces/${encodeSeg(name)}/configmaps` },
          { key: 'secrets', path: `/api/v1/namespaces/${encodeSeg(name)}/secrets` },
          { key: 'persistentvolumeclaims', path: `/api/v1/namespaces/${encodeSeg(name)}/persistentvolumeclaims` },
        ];

        for (const check of inspectTargets) {
          try {
            const listRes = await this.transport.requestJson<K8sListResponse>(
              snapshot,
              req.context,
              {
                path: check.path,
                preferPartialMetadata: true,
                signal,
              }
            );
            const count = Array.isArray(listRes.data.items) ? listRes.data.items.length : 0;
            summary[check.key] = count;
            steps.push({
              step: `inspect:${check.key}`,
              ok: true,
              detail: `${count} active ${check.key}`,
            });
          } catch (err) {
            steps.push({
              step: `inspect:${check.key}`,
              ok: false,
              detail: `Skipped (${redactErrorMessage(err)})`,
            });
          }
        }

        // Step 3: Delete Namespace
        await this.transport.requestMutate<Record<string, unknown>>(snapshot, req.context, {
          method: 'DELETE',
          path: nsPath,
          body: { apiVersion: 'v1', kind: 'DeleteOptions', propagationPolicy: 'Background' },
          contentType: 'application/json',
          signal,
        });
        steps.push({
          step: 'delete-namespace',
          ok: true,
          detail: `Issued DELETE for Namespace "${name}".`,
        });

        return {
          name,
          uid: live.uid,
          deleted: true,
          activeResourceSummary: summary,
          steps,
          message: `Namespace "${name}" deletion initiated.`,
        };
      },
    });
  }

  private prepareCreateBody(
    raw: Record<string, unknown>,
    namespace: string | undefined,
    namespaced: boolean
  ): Record<string, unknown> {
    const clone: Record<string, unknown> = { ...raw };
    delete clone.status;
    if (isRecord(clone.metadata)) {
      const metaClone = { ...clone.metadata };
      delete metaClone.resourceVersion;
      delete metaClone.uid;
      delete metaClone.creationTimestamp;
      delete metaClone.managedFields;
      if (namespaced && namespace && !metaClone.namespace) {
        metaClone.namespace = namespace;
      }
      if (!namespaced) {
        delete metaClone.namespace;
      }
      clone.metadata = metaClone;
    }
    return clone;
  }

  private async applySingleParsedDocument(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    doc: ParsedManifestDocument,
    gvr: BuiltinGvr,
    name: string,
    namespace: string | undefined,
    itemPath: string,
    options: {
      mode: ApplyPatchMode;
      expectedUid?: string;
      expectedResourceVersion?: string;
      extraSecrets: readonly string[];
      signal?: AbortSignal;
    }
  ): Promise<MutationResourceResult> {
    let exists = true;
    try {
      await verifyLiveTargetFreshness(this.transport, snapshot, contextName, itemPath, {
        expectedUid: options.expectedUid,
        expectedResourceVersion: options.expectedResourceVersion,
        targetLabel: `${gvr.kind} ${namespace ? `${namespace}/${name}` : name}`,
        signal: options.signal,
      });
    } catch (err) {
      if (err instanceof K8sTransportError && err.code === 'NOT_FOUND' && !options.expectedUid) {
        exists = false;
      } else {
        throw err;
      }
    }

    if (!exists && options.mode !== 'server-side') {
      assertNoRedactedSecretOnCreate(doc.object!);
      const collectionPath = buildCollectionPath(gvr, namespace);
      const createBody = this.prepareCreateBody(doc.object!, namespace, gvr.namespaced);
      const created = await this.transport.requestMutate<Record<string, unknown>>(
        snapshot,
        contextName,
        {
          method: 'POST',
          path: collectionPath,
          body: createBody,
          contentType: 'application/json',
          extraSecrets: options.extraSecrets,
          signal: options.signal,
        }
      );
      const createdMeta = getMetadata(created.data);
      return {
        action: 'created',
        kind: gvr.kind,
        name: createdMeta.name ?? name,
        namespace: createdMeta.namespace ?? namespace,
        uid: createdMeta.uid,
        resourceVersion: createdMeta.resourceVersion,
        message: `Created ${gvr.kind} "${namespace ? `${namespace}/${name}` : name}".`,
      };
    }

    if (!exists && options.mode === 'server-side') {
      assertNoRedactedSecretOnCreate(doc.object!);
    }

    // Strip any literal "[REDACTED]" placeholder entries from Secret data/stringData so masked drafts
    // can safely patch metadata/labels/annotations without clobbering live Secret values
    const safeObj = stripRedactedSecretDataForApply(doc.object!);
    const patchBody = stripStatusForPatch(safeObj);
    if (isRecord(patchBody.metadata)) {
      if (gvr.namespaced && namespace && !patchBody.metadata.namespace) {
        patchBody.metadata.namespace = namespace;
      } else if (!gvr.namespaced) {
        delete patchBody.metadata.namespace;
      }
    }

    const { contentType, query, effectiveMode } = resolvePatchContentType(options.mode, gvr);
    const patched = await this.transport.requestMutate<Record<string, unknown>>(
      snapshot,
      contextName,
      {
        method: 'PATCH',
        path: itemPath,
        query,
        body: patchBody,
        contentType,
        extraSecrets: options.extraSecrets,
        signal: options.signal,
      }
    );

    const patchedMeta = getMetadata(patched.data);
    return {
      action: 'applied',
      kind: gvr.kind,
      name: patchedMeta.name ?? name,
      namespace: patchedMeta.namespace ?? namespace,
      uid: patchedMeta.uid,
      resourceVersion: patchedMeta.resourceVersion,
      message: `Applied ${gvr.kind} "${namespace ? `${namespace}/${name}` : name}" (${effectiveMode}).`,
      details: { mode: effectiveMode },
    };
  }
}

function snapshotTransport(transport: K8sTransport): K8sTransport {
  return transport;
}
