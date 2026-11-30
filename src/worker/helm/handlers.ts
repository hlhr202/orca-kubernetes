import {
  errorResponse,
  okResponse,
  type ApiResponse,
  type OperationRequestInput,
} from '../../protocol.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import type { HelmChartService } from './chart-service.ts';
import type { MinikubeService } from './minikube-service.ts';
import type { HelmReleaseService } from './release-service.ts';
import type { HelmRepoService } from './repo-service.ts';

export interface Phase5HandlerDeps {
  repoService: HelmRepoService;
  chartService: HelmChartService;
  releaseService: HelmReleaseService;
  minikubeService: MinikubeService;
  getSnapshot: () => KubeconfigSnapshot;
}

function strParam(params: Record<string, unknown>, key: string, fallback = ''): string {
  const value = params[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function rawStrParam(params: Record<string, unknown>, key: string): string | undefined {
  const value = params[key];
  return typeof value === 'string' ? value : undefined;
}

function numParam(params: Record<string, unknown>, key: string): number | undefined {
  const value = params[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * Dispatches all Phase 5 `k8s:op` requests (Helm Repos, Chart Inspection/Authoring,
 * Helm Releases, and Minikube Context Controls).
 * Returns `null` when `input.op` is not a Phase 5 operation.
 */
export async function handlePhase5Operation(
  deps: Phase5HandlerDeps,
  input: OperationRequestInput,
  signal?: AbortSignal
): Promise<ApiResponse<unknown> | null> {
  const snapshot = deps.getSnapshot();
  const epoch = snapshot.identityEpoch;
  const params = input.params ?? {};

  const resolveContext = (): string =>
    strParam(params, 'context') || input.context || snapshot.activeContext || '';
  const resolveNamespace = (): string =>
    strParam(params, 'namespace') || input.namespace || snapshot.activeNamespace || 'default';

  const requireValidEpoch = (): ApiResponse<unknown> | null => {
    if (!input.identityEpoch || input.identityEpoch !== epoch) {
      return errorResponse(
        'EXPIRED',
        'Client identityEpoch is missing or stale. Refresh explorer state before retrying.',
        { expectedEpoch: epoch },
        epoch
      );
    }
    return null;
  };

  switch (input.op) {
    /* ---------------------------------------------------------------------- */
    /* Helm Repos Explorer                                                    */
    /* ---------------------------------------------------------------------- */
    case 'helm.repos.list': {
      const data = await deps.repoService.listRepos();
      return okResponse(data, epoch);
    }

    case 'helm.repos.getChildren': {
      const nodeId = strParam(params, 'nodeId');
      const nodeKind = strParam(params, 'nodeKind') as 'root' | 'helm-repo' | 'helm-chart';
      if (!nodeKind || (nodeKind !== 'root' && nodeKind !== 'helm-repo' && nodeKind !== 'helm-chart')) {
        return errorResponse(
          'INVALID_PARAMS',
          'helm.repos.getChildren requires nodeKind ("root" | "helm-repo" | "helm-chart").',
          undefined,
          epoch
        );
      }
      const data = await deps.repoService.getChildren({
        nodeId,
        nodeKind,
        repoName: strParam(params, 'repoName') || undefined,
        chartName: strParam(params, 'chartName') || undefined,
      });
      return okResponse(data, epoch);
    }

    case 'helm.repos.refresh': {
      const data = await deps.repoService.refreshRepos(signal);
      return okResponse(data, epoch);
    }

    /* ---------------------------------------------------------------------- */
    /* 8 Helm Chart Inspection & Preview Commands                             */
    /* ---------------------------------------------------------------------- */
    case 'helm.version': {
      const data = await deps.chartService.version(signal);
      return okResponse(data, epoch);
    }

    case 'helm.inspectChart': {
      const data = await deps.chartService.inspectChart(
        {
          chartRef: strParam(params, 'chartRef'),
          version: strParam(params, 'version') || undefined,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.fetchValues': {
      const data = await deps.chartService.fetchValues(
        {
          chartRef: strParam(params, 'chartRef'),
          version: strParam(params, 'version') || undefined,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.dependencies': {
      const data = await deps.chartService.dependencies(
        { chartDir: strParam(params, 'chartDir') },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.template': {
      const data = await deps.chartService.template(
        {
          releaseName: strParam(params, 'releaseName'),
          chartRef: strParam(params, 'chartRef'),
          version: strParam(params, 'version') || undefined,
          namespace: strParam(params, 'namespace') || undefined,
          valuesYaml: rawStrParam(params, 'valuesYaml'),
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.templatePreview': {
      const data = await deps.chartService.templatePreview(
        {
          releaseName: strParam(params, 'releaseName'),
          chartRef: strParam(params, 'chartRef'),
          version: strParam(params, 'version') || undefined,
          namespace: strParam(params, 'namespace') || undefined,
          valuesYaml: rawStrParam(params, 'valuesYaml'),
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.lint': {
      const data = await deps.chartService.lint(
        {
          chartDir: strParam(params, 'chartDir'),
          valuesYaml: rawStrParam(params, 'valuesYaml'),
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.dryRun': {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const data = await deps.chartService.dryRun(
        snapshot,
        {
          context: resolveContext(),
          namespace: resolveNamespace(),
          releaseName: strParam(params, 'releaseName'),
          chartRef: strParam(params, 'chartRef'),
          version: strParam(params, 'version') || undefined,
          valuesYaml: rawStrParam(params, 'valuesYaml'),
        },
        signal
      );
      return okResponse(data, epoch);
    }

    /* ---------------------------------------------------------------------- */
    /* 7 Helm Chart Authoring & Packaging Commands                            */
    /* ---------------------------------------------------------------------- */
    case 'helm.fetch': {
      const data = await deps.chartService.fetch(
        {
          chartRef: strParam(params, 'chartRef'),
          version: strParam(params, 'version') || undefined,
          destinationDir: strParam(params, 'destinationDir'),
          untar: params.untar === true,
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.depUp': {
      const data = await deps.chartService.depUp(
        {
          chartDir: strParam(params, 'chartDir'),
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.create': {
      const data = await deps.chartService.create(
        {
          parentDir: strParam(params, 'parentDir'),
          chartName: strParam(params, 'chartName'),
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.package': {
      const data = await deps.chartService.packageChart(
        {
          chartDir: strParam(params, 'chartDir'),
          destinationDir: strParam(params, 'destinationDir') || undefined,
          confirmed: params.confirmed === true,
          clientEpoch: input.identityEpoch,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.insertDependency': {
      const data = await deps.chartService.insertDependency({
        chartDir: strParam(params, 'chartDir'),
        name: strParam(params, 'name'),
        version: strParam(params, 'version'),
        repository: strParam(params, 'repository'),
        confirmed: params.confirmed === true,
        clientEpoch: input.identityEpoch,
      });
      return okResponse(data, epoch);
    }

    case 'helm.convertToTemplate': {
      const writeFileFlag = params.writeFile === true;
      if (!writeFileFlag && input.identityEpoch && input.identityEpoch !== epoch) {
        return errorResponse(
          'EXPIRED',
          'Client identityEpoch is stale. Refresh explorer state before retrying.',
          { expectedEpoch: epoch },
          epoch
        );
      }
      const data = await deps.chartService.convertToTemplate({
        yaml: rawStrParam(params, 'yaml'),
        filePath: strParam(params, 'filePath') || undefined,
        chartDir: strParam(params, 'chartDir') || undefined,
        templateName: strParam(params, 'templateName') || undefined,
        writeFile: writeFileFlag,
        confirmed: params.confirmed === true,
        clientEpoch: input.identityEpoch,
      });
      return okResponse(data, epoch);
    }

    case 'helm.parameterise': {
      const writeFileFlag = params.writeFile === true;
      if (!writeFileFlag && input.identityEpoch && input.identityEpoch !== epoch) {
        return errorResponse(
          'EXPIRED',
          'Client identityEpoch is stale. Refresh explorer state before retrying.',
          { expectedEpoch: epoch },
          epoch
        );
      }
      const data = await deps.chartService.parameterise({
        templateYaml: rawStrParam(params, 'templateYaml') ?? '',
        valuesYaml: rawStrParam(params, 'valuesYaml'),
        chartDir: strParam(params, 'chartDir') || undefined,
        templateRelPath: strParam(params, 'templateRelPath') || undefined,
        propertyPath: strParam(params, 'propertyPath'),
        parameterName: strParam(params, 'parameterName'),
        writeFile: writeFileFlag,
        confirmed: params.confirmed === true,
        clientEpoch: input.identityEpoch,
      });
      return okResponse(data, epoch);
    }

    /* ---------------------------------------------------------------------- */
    /* 4 Helm Release Lifecycle Commands                                      */
    /* ---------------------------------------------------------------------- */
    case 'helm.release.get': {
      const revision = numParam(params, 'revision');
      const data = await deps.releaseService.getRelease(
        snapshot,
        {
          context: resolveContext(),
          namespace: resolveNamespace(),
          releaseName: strParam(params, 'releaseName'),
          revision: revision ?? 0,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.release.install': {
      const data = await deps.releaseService.installRelease(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext(),
          namespace: resolveNamespace(),
          releaseName: strParam(params, 'releaseName'),
          chartRef: strParam(params, 'chartRef'),
          version: strParam(params, 'version') || undefined,
          valuesYaml: rawStrParam(params, 'valuesYaml'),
          createNamespace: params.createNamespace === true,
          confirmed: params.confirmed === true,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.release.rollback': {
      const revision = numParam(params, 'revision');
      const data = await deps.releaseService.rollbackRelease(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext(),
          namespace: resolveNamespace(),
          releaseName: strParam(params, 'releaseName'),
          revision: revision ?? 0,
          confirmed: params.confirmed === true,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'helm.release.uninstall': {
      const data = await deps.releaseService.uninstallRelease(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext(),
          namespace: resolveNamespace(),
          releaseName: strParam(params, 'releaseName'),
          confirmName: typeof params.confirmName === 'string' ? params.confirmName : undefined,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    /* ---------------------------------------------------------------------- */
    /* 3 Minikube Context Controls                                            */
    /* ---------------------------------------------------------------------- */
    case 'minikube.status': {
      const data = await deps.minikubeService.status(
        snapshot,
        {
          context: resolveContext(),
          profile: strParam(params, 'profile') || undefined,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'minikube.start': {
      const data = await deps.minikubeService.start(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext(),
          profile: strParam(params, 'profile') || undefined,
          confirmed: params.confirmed === true,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    case 'minikube.stop': {
      const data = await deps.minikubeService.stop(
        snapshot,
        {
          clientEpoch: input.identityEpoch,
          context: resolveContext(),
          profile: strParam(params, 'profile') || undefined,
          confirmed: params.confirmed === true,
        },
        signal
      );
      return okResponse(data, epoch);
    }

    default:
      return null;
  }
}
