import type { ApiErrorCode } from '../protocol.ts';
import type { ResourceRef } from './tree-types.ts';

/**
 * Static allowlist of all worker operations that perform state mutations
 * (Kubernetes API writes or local kubeconfig writes) and MUST pass through WriteGate.
 */
export const WRITE_OPERATIONS = Object.freeze([
  'mutations.uploadChunk',
  'mutations.apply',
  'mutations.create',
  'mutations.delete',
  'mutations.applyMultiDoc',
  'mutations.createMultiDoc',
  'mutations.deleteMultiDoc',
  'mutations.scale',
  'mutations.expose',
  'mutations.runCronJobNow',
  'mutations.addConfigKey',
  'mutations.deleteConfigKey',
  'mutations.deleteNamespace',
  'kubeconfig.useContext',
  'kubeconfig.useNamespace',
  'kubeconfig.deleteContext',
  'kubeconfig.merge',
  'kubeconfig.save',
  'helm.fetch',
  'helm.depUp',
  'helm.create',
  'helm.package',
  'helm.insertDependency',
  'helm.convertToTemplate',
  'helm.parameterise',
  'helm.release.install',
  'helm.release.rollback',
  'helm.release.uninstall',
  'minikube.start',
  'minikube.stop',
] as const);

export type WriteOperationName = (typeof WRITE_OPERATIONS)[number];

export const WRITE_OPERATION_SET: ReadonlySet<string> = new Set<string>(WRITE_OPERATIONS);

export function isWriteOperation(op: string): op is WriteOperationName {
  return WRITE_OPERATION_SET.has(op);
}

/* -------------------------------------------------------------------------- */
/* Chunked IPC Upload & Multi-Doc Staging                                     */
/* -------------------------------------------------------------------------- */

export interface UploadChunkRequest {
  uploadId: string;
  chunkIndex: number;
  totalChunks: number;
  chunk: string;
}

export interface UploadChunkResult {
  uploadId: string;
  receivedChunks: number;
  totalChunks: number;
  complete: boolean;
  totalBytes: number;
}

export interface MultiDocPreviewRequest {
  context: string;
  yaml?: string;
  uploadId?: string;
  filePath?: string;
}

export interface MultiDocItemPreview {
  index: number;
  apiVersion: string;
  kind: string;
  name: string;
  namespace?: string;
  namespaced: boolean;
  valid: boolean;
  error?: string;
  byteLength: number;
}

export interface MultiDocPreviewResponse {
  source: 'inline' | 'upload' | 'file';
  filePath?: string;
  totalDocuments: number;
  validCount: number;
  invalidCount: number;
  documents: MultiDocItemPreview[];
  warnings: string[];
}

export interface MultiDocExecuteRequest {
  context: string;
  yaml?: string;
  uploadId?: string;
  filePath?: string;
  deleteNow?: boolean;
  mode?: ApplyPatchMode;
  confirmed: true;
}

export interface MultiDocItemOutcome {
  index: number;
  kind: string;
  name: string;
  namespace?: string;
  ok: boolean;
  action: 'applied' | 'created' | 'deleted' | 'deleted-now' | 'skipped' | 'failed';
  uid?: string;
  resourceVersion?: string;
  errorCode?: ApiErrorCode;
  message: string;
}

export interface MultiDocOperationResult {
  operation: 'apply' | 'create' | 'delete';
  total: number;
  succeeded: number;
  failed: number;
  outcomes: MultiDocItemOutcome[];
}

/* -------------------------------------------------------------------------- */
/* Single Resource & Workload Mutations                                       */
/* -------------------------------------------------------------------------- */

export type ApplyPatchMode = 'merge' | 'strategic' | 'server-side';

export interface ApplyManifestRequest {
  context: string;
  resource?: ResourceRef;
  yaml?: string;
  uploadId?: string;
  expectedUid?: string;
  expectedResourceVersion?: string;
  mode?: ApplyPatchMode;
  confirmed?: boolean;
}

export interface CreateManifestRequest {
  context: string;
  namespace?: string;
  yaml?: string;
  uploadId?: string;
  confirmed?: boolean;
}

export interface DeleteResourceRequest {
  context: string;
  resource: ResourceRef;
  confirmName: string;
  deleteNow?: boolean;
  expectedUid?: string;
  expectedResourceVersion?: string;
}

export interface MutationResourceResult {
  action: 'applied' | 'created' | 'scaled' | 'exposed' | 'cronjob-triggered';
  kind: string;
  name: string;
  namespace?: string;
  uid?: string;
  resourceVersion?: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface DeleteResourceResult {
  action: 'deleted' | 'deleted-now';
  kind: string;
  name: string;
  namespace?: string;
  uid?: string;
  gracePeriodSeconds?: number;
  status?: string;
  message: string;
}

export type ScalableKind =
  | 'Deployment'
  | 'StatefulSet'
  | 'ReplicaSet'
  | 'Job'
  | 'ReplicationController';

export const SCALABLE_KINDS: ReadonlySet<string> = new Set<ScalableKind>([
  'Deployment',
  'StatefulSet',
  'ReplicaSet',
  'Job',
  'ReplicationController',
]);

export interface ScaleWorkloadRequest {
  context: string;
  resource: ResourceRef;
  replicas: number;
  expectedUid?: string;
  expectedResourceVersion?: string;
  confirmed: true;
}

export type ExposableKind = 'Deployment' | 'Pod' | 'Service';

export const EXPOSABLE_KINDS: ReadonlySet<string> = new Set<ExposableKind>([
  'Deployment',
  'Pod',
  'Service',
]);

export type ExposeProtocol = 'TCP' | 'UDP' | 'SCTP';
export type ExposeServiceType = 'ClusterIP' | 'NodePort' | 'LoadBalancer';

export interface ExposeResourceRequest {
  context: string;
  resource: ResourceRef;
  serviceName: string;
  port: number;
  targetPort?: number | string;
  protocol?: ExposeProtocol;
  serviceType?: ExposeServiceType;
  expectedUid?: string;
  confirmed: true;
}

export interface RunCronJobNowRequest {
  context: string;
  resource: ResourceRef;
  jobName?: string;
  expectedUid?: string;
  confirmed: true;
}

export type ConfigKeyTargetKind = 'ConfigMap' | 'Secret';

export interface AddConfigKeyRequest {
  context: string;
  kind: ConfigKeyTargetKind;
  name: string;
  namespace: string;
  key: string;
  value: string;
  allowOverwrite?: boolean;
  expectedUid?: string;
  expectedResourceVersion?: string;
  confirmed: true;
}

export interface DeleteConfigKeyRequest {
  context: string;
  kind: ConfigKeyTargetKind;
  name: string;
  namespace: string;
  key: string;
  confirmName: string;
  expectedUid?: string;
  expectedResourceVersion?: string;
}

export interface ConfigKeyMutateResult {
  action: 'added' | 'updated' | 'deleted';
  kind: ConfigKeyTargetKind;
  name: string;
  namespace: string;
  key: string;
  uid?: string;
  resourceVersion?: string;
  keyCount: number;
  overwritten?: boolean;
  message: string;
}

export interface DeleteNamespaceRequest {
  context: string;
  name: string;
  confirmName: string;
  expectedUid?: string;
}

export interface DeleteNamespaceStep {
  step: string;
  ok: boolean;
  detail: string;
}

export interface DeleteNamespaceResult {
  name: string;
  uid?: string;
  deleted: boolean;
  activeResourceSummary: Record<string, number>;
  steps: DeleteNamespaceStep[];
  message: string;
}

/* -------------------------------------------------------------------------- */
/* Kubeconfig, Context & Namespace Mutations                                  */
/* -------------------------------------------------------------------------- */

export interface SetKubeconfigPathsRequest {
  paths: string[];
}

export interface SetKubeconfigPathsResult {
  kubeconfigPath: string;
  paths: string[];
  identityEpoch: string;
}

export interface UseContextRequest {
  contextName: string;
}

export interface UseNamespaceRequest {
  context: string;
  namespace: string;
}

export interface PlanDeleteContextRequest {
  contextName: string;
}

export interface DeleteContextPlanDto {
  contextName: string;
  sourcePath: string;
  clusterName?: string;
  userName?: string;
  clusterSharedBy: string[];
  userSharedBy: string[];
  canDeleteCluster: boolean;
  canDeleteUser: boolean;
  isCurrentContext: boolean;
  warnings: string[];
}

export interface DeleteContextRequest {
  contextName: string;
  confirmName: string;
  deleteUnusedCluster?: boolean;
  deleteUnusedUser?: boolean;
}

export interface MergeKubeconfigRequest {
  yaml?: string;
  uploadId?: string;
  targetPath?: string;
  overwriteConflicts?: boolean;
  confirmed: true;
}

export interface SaveKubeconfigRequest {
  yaml?: string;
  uploadId?: string;
  targetPath: string;
  expectedMtimeMs?: number;
  allowOverwrite?: boolean;
  confirmed: true;
}

export interface KubeconfigMutationResult {
  action: 'use-context' | 'use-namespace' | 'delete-context' | 'merge' | 'save';
  changed: boolean;
  noOp?: boolean;
  targetPath: string;
  activeContext?: string;
  activeNamespace?: string;
  identityEpoch: string;
  mtimeMs?: number;
  sha256?: string;
  addedContexts?: string[];
  addedClusters?: string[];
  addedUsers?: string[];
  warnings?: string[];
  message: string;
}
