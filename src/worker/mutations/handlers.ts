import {
  errorResponse,
  okResponse,
  type ApiResponse,
  type OperationRequestInput,
} from '../../protocol.ts';
import type {
  ApplyPatchMode,
  ConfigKeyTargetKind,
  ExposeProtocol,
  ExposeServiceType,
} from '../../shared/mutation-types.ts';
import type { ResourceRef } from '../../shared/tree-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import type { KubeconfigMutationService } from './kubeconfig-mutations.ts';
import type { ResourceMutationService } from './resource-mutations.ts';
import type { PayloadStagingStore } from './staging.ts';
import type { WriteGate } from './write-gate.ts';

export interface Phase3HandlerDeps {
  writeGate: WriteGate;
  staging: PayloadStagingStore;
  resourceMutations: ResourceMutationService;
  kubeconfigMutations: KubeconfigMutationService;
  getSnapshot: () => KubeconfigSnapshot;
}

function resolveContext(
  params: Record<string, unknown>,
  input: OperationRequestInput,
  snapshot: KubeconfigSnapshot
): string {
  return (
    (typeof params.context === 'string' && params.context.trim()) ||
    (typeof input.context === 'string' && input.context.trim()) ||
    snapshot.activeContext ||
    ''
  );
}

function asResourceRef(value: unknown): ResourceRef | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as ResourceRef)
    : undefined;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/**
 * Dispatches all 21 Phase 3 `k8s:op` operations (`mutations.*` and `kubeconfig.*`).
 * Returns `null` when `input.op` is not a Phase 3 operation.
 */
export async function handlePhase3Operation(
  deps: Phase3HandlerDeps,
  input: OperationRequestInput,
  signal?: AbortSignal
): Promise<ApiResponse<unknown> | null> {
  const snapshot = deps.getSnapshot();
  const epoch = snapshot.identityEpoch;
  const params = input.params ?? {};

  switch (input.op) {
    case 'mutations.uploadChunk': {
      const uploadId = asOptionalString(params.uploadId) ?? '';
      const chunkIndex = typeof params.chunkIndex === 'number' ? params.chunkIndex : -1;
      const totalChunks = typeof params.totalChunks === 'number' ? params.totalChunks : -1;
      const chunk = typeof params.chunk === 'string' ? params.chunk : '';

      const res = await deps.writeGate.execute({
        op: 'mutations.uploadChunk',
        clientEpoch: input.identityEpoch,
        dedupeKey: `chunk:${uploadId}:${chunkIndex}`,
        targetLabel: `Upload chunk ${chunkIndex + 1}/${totalChunks} (${uploadId})`,
        run: async () =>
          deps.staging.uploadChunk({
            uploadId,
            chunkIndex,
            totalChunks,
            chunk,
          }),
      });
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.previewMultiDoc': {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse('INVALID_PARAMS', 'mutations.previewMultiDoc requires context.', undefined, epoch);
      }
      const preview = await deps.resourceMutations.previewMultiDoc(snapshot, {
        context,
        yaml: asOptionalString(params.yaml),
        uploadId: asOptionalString(params.uploadId),
        filePath: asOptionalString(params.filePath),
      });
      return okResponse(preview, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.apply': {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse('INVALID_PARAMS', 'mutations.apply requires context.', undefined, epoch);
      }
      const modeRaw = params.mode;
      const mode: ApplyPatchMode | undefined =
        modeRaw === 'merge' || modeRaw === 'strategic' || modeRaw === 'server-side'
          ? modeRaw
          : undefined;
      const res = await deps.resourceMutations.applyManifest(
        snapshot,
        {
          context,
          resource: asResourceRef(params.resource),
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
          mode,
          confirmed: params.confirmed === true,
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.create': {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse('INVALID_PARAMS', 'mutations.create requires context.', undefined, epoch);
      }
      const res = await deps.resourceMutations.createManifest(
        snapshot,
        {
          context,
          namespace: asOptionalString(params.namespace) ?? input.namespace,
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          confirmed: params.confirmed === true,
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.delete': {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse('INVALID_PARAMS', 'mutations.delete requires context and resource.', undefined, epoch);
      }
      const res = await deps.resourceMutations.deleteResource(
        snapshot,
        {
          context,
          resource,
          confirmName: typeof params.confirmName === 'string' ? params.confirmName : '',
          deleteNow: params.deleteNow === true,
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.applyMultiDoc':
    case 'mutations.createMultiDoc':
    case 'mutations.deleteMultiDoc': {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse('INVALID_PARAMS', `${input.op} requires context.`, undefined, epoch);
      }
      const opKind =
        input.op === 'mutations.applyMultiDoc'
          ? 'apply'
          : input.op === 'mutations.createMultiDoc'
            ? 'create'
            : 'delete';
      const modeRaw = params.mode;
      const mode: ApplyPatchMode | undefined =
        modeRaw === 'merge' || modeRaw === 'strategic' || modeRaw === 'server-side'
          ? modeRaw
          : undefined;
      const res = await deps.resourceMutations.executeMultiDoc(
        snapshot,
        opKind,
        {
          context,
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          filePath: asOptionalString(params.filePath),
          deleteNow: params.deleteNow === true,
          mode,
          confirmed: params.confirmed as true,
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.scale': {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse('INVALID_PARAMS', 'mutations.scale requires context and resource.', undefined, epoch);
      }
      const res = await deps.resourceMutations.scaleWorkload(
        snapshot,
        {
          context,
          resource,
          replicas: typeof params.replicas === 'number' ? params.replicas : Number.NaN,
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
          confirmed: params.confirmed as true,
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.expose': {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse('INVALID_PARAMS', 'mutations.expose requires context and resource.', undefined, epoch);
      }
      const res = await deps.resourceMutations.exposeResource(
        snapshot,
        {
          context,
          resource,
          serviceName: typeof params.serviceName === 'string' ? params.serviceName : '',
          port: typeof params.port === 'number' ? params.port : Number.NaN,
          targetPort:
            typeof params.targetPort === 'number' || typeof params.targetPort === 'string'
              ? params.targetPort
              : undefined,
          protocol: asOptionalString(params.protocol) as ExposeProtocol | undefined,
          serviceType: asOptionalString(params.serviceType) as ExposeServiceType | undefined,
          expectedUid: asOptionalString(params.expectedUid),
          confirmed: params.confirmed as true,
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.runCronJobNow': {
      const context = resolveContext(params, input, snapshot);
      const resource = asResourceRef(params.resource);
      if (!context || !resource) {
        return errorResponse('INVALID_PARAMS', 'mutations.runCronJobNow requires context and resource.', undefined, epoch);
      }
      const res = await deps.resourceMutations.runCronJobNow(
        snapshot,
        {
          context,
          resource,
          jobName: asOptionalString(params.jobName),
          expectedUid: asOptionalString(params.expectedUid),
          confirmed: params.confirmed as true,
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.addConfigKey': {
      const context = resolveContext(params, input, snapshot);
      const kind = params.kind === 'Secret' ? 'Secret' : params.kind === 'ConfigMap' ? 'ConfigMap' : undefined;
      if (!context || !kind) {
        return errorResponse(
          'INVALID_PARAMS',
          'mutations.addConfigKey requires context and kind (ConfigMap|Secret).',
          undefined,
          epoch
        );
      }
      const res = await deps.resourceMutations.addConfigKey(
        snapshot,
        {
          context,
          kind: kind as ConfigKeyTargetKind,
          name: typeof params.name === 'string' ? params.name : '',
          namespace:
            asOptionalString(params.namespace) ?? input.namespace ?? snapshot.activeNamespace ?? 'default',
          key: typeof params.key === 'string' ? params.key : '',
          value: typeof params.value === 'string' ? params.value : '',
          allowOverwrite: params.allowOverwrite === true,
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
          confirmed: params.confirmed as true,
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.deleteConfigKey': {
      const context = resolveContext(params, input, snapshot);
      const kind = params.kind === 'Secret' ? 'Secret' : params.kind === 'ConfigMap' ? 'ConfigMap' : undefined;
      if (!context || !kind) {
        return errorResponse(
          'INVALID_PARAMS',
          'mutations.deleteConfigKey requires context and kind (ConfigMap|Secret).',
          undefined,
          epoch
        );
      }
      const res = await deps.resourceMutations.deleteConfigKey(
        snapshot,
        {
          context,
          kind: kind as ConfigKeyTargetKind,
          name: typeof params.name === 'string' ? params.name : '',
          namespace:
            asOptionalString(params.namespace) ?? input.namespace ?? snapshot.activeNamespace ?? 'default',
          key: typeof params.key === 'string' ? params.key : '',
          confirmName: typeof params.confirmName === 'string' ? params.confirmName : '',
          expectedUid: asOptionalString(params.expectedUid),
          expectedResourceVersion: asOptionalString(params.expectedResourceVersion),
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'mutations.deleteNamespace': {
      const context = resolveContext(params, input, snapshot);
      if (!context) {
        return errorResponse('INVALID_PARAMS', 'mutations.deleteNamespace requires context.', undefined, epoch);
      }
      const res = await deps.resourceMutations.deleteNamespace(
        snapshot,
        {
          context,
          name: typeof params.name === 'string' ? params.name : '',
          confirmName: typeof params.confirmName === 'string' ? params.confirmName : '',
          expectedUid: asOptionalString(params.expectedUid),
        },
        input.identityEpoch,
        signal
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'kubeconfig.setPaths': {
      const paths = Array.isArray(params.paths) ? (params.paths as string[]) : undefined;
      if (!paths) {
        return errorResponse('INVALID_PARAMS', 'kubeconfig.setPaths requires paths: string[].', undefined, epoch);
      }
      const res = await deps.kubeconfigMutations.setKubeconfigPaths({ paths });
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'kubeconfig.useContext': {
      const contextName = typeof params.contextName === 'string' ? params.contextName : '';
      const res = await deps.kubeconfigMutations.useContext(
        snapshot,
        { contextName },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'kubeconfig.useNamespace': {
      const context = resolveContext(params, input, snapshot);
      const namespace = typeof params.namespace === 'string' ? params.namespace : '';
      const res = await deps.kubeconfigMutations.useNamespace(
        snapshot,
        { context, namespace },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'kubeconfig.planDeleteContext': {
      const contextName = typeof params.contextName === 'string' ? params.contextName : '';
      if (!contextName.trim()) {
        return errorResponse(
          'INVALID_PARAMS',
          'kubeconfig.planDeleteContext requires contextName.',
          undefined,
          epoch
        );
      }
      const plan = deps.kubeconfigMutations.planDeleteContext(snapshot, contextName);
      return okResponse(plan, deps.getSnapshot().identityEpoch);
    }

    case 'kubeconfig.deleteContext': {
      const res = await deps.kubeconfigMutations.deleteContext(
        snapshot,
        {
          contextName: typeof params.contextName === 'string' ? params.contextName : '',
          confirmName: typeof params.confirmName === 'string' ? params.confirmName : '',
          deleteUnusedCluster: params.deleteUnusedCluster === true,
          deleteUnusedUser: params.deleteUnusedUser === true,
        },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'kubeconfig.merge': {
      const res = await deps.kubeconfigMutations.mergeIntoKubeconfig(
        snapshot,
        {
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          targetPath: asOptionalString(params.targetPath),
          overwriteConflicts: params.overwriteConflicts === true,
          confirmed: params.confirmed as true,
        },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    case 'kubeconfig.save': {
      const res = await deps.kubeconfigMutations.saveKubeconfig(
        snapshot,
        {
          yaml: asOptionalString(params.yaml),
          uploadId: asOptionalString(params.uploadId),
          targetPath: typeof params.targetPath === 'string' ? params.targetPath : '',
          expectedMtimeMs:
            typeof params.expectedMtimeMs === 'number' ? params.expectedMtimeMs : undefined,
          allowOverwrite: params.allowOverwrite === true,
          confirmed: params.confirmed as true,
        },
        input.identityEpoch
      );
      return okResponse(res, deps.getSnapshot().identityEpoch);
    }

    default:
      return null;
  }
}
