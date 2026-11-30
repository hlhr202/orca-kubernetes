import type {
  MinikubeActionResult,
  MinikubeStatusDto,
} from '../../shared/helm-types.ts';
import { K8sTransportError } from '../k8s/transport.ts';
import { isRecord } from '../k8s/tree-projection.ts';
import {
  isMinikubeContext as loaderIsMinikubeContext,
  type KubeconfigSnapshot,
} from '../kubeconfig/loader.ts';
import type { WriteGate } from '../mutations/write-gate.ts';
import {
  assertSafeCliArg,
  assertSafeProfileName,
  type HelmCliAdapter,
} from './cli-adapter.ts';

/**
 * Conservative Minikube context detection (zero network calls or host config reads).
 */
export function isMinikubeContext(
  contextName: string,
  clusterName?: string,
  server?: string
): boolean {
  return loaderIsMinikubeContext(contextName, clusterName, server);
}

export interface MinikubeServiceOptions {
  cliAdapter: HelmCliAdapter;
  writeGate: WriteGate;
  getMinikubePath?: () => string | undefined;
}

function parseMinikubeStatusOutput(
  context: string,
  profile: string,
  raw: string,
  exitCode: number
): MinikubeStatusDto {
  const trimmed = raw.trim();
  let host: string | undefined;
  let kubelet: string | undefined;
  let apiserver: string | undefined;
  let kubeconfig: string | undefined;

  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isRecord(parsed)) {
        if (typeof parsed.Host === 'string') host = parsed.Host;
        if (typeof parsed.Kubelet === 'string') kubelet = parsed.Kubelet;
        if (typeof parsed.APIServer === 'string') apiserver = parsed.APIServer;
        if (typeof parsed.Kubeconfig === 'string') kubeconfig = parsed.Kubeconfig;
      }
    } catch {
      // fall back to line parsing
    }
  }

  if (!host && !kubelet && !apiserver) {
    for (const line of trimmed.split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim().toLowerCase();
      const val = line.slice(idx + 1).trim();
      if (key === 'host') host = val;
      else if (key === 'kubelet') kubelet = val;
      else if (key === 'apiserver') apiserver = val;
      else if (key === 'kubeconfig') kubeconfig = val;
    }
  }

  const running =
    exitCode === 0 &&
    (host?.toLowerCase() === 'running' ||
      apiserver?.toLowerCase() === 'running' ||
      (!host && !apiserver));

  return {
    context,
    profile,
    running,
    host,
    kubelet,
    apiserver,
    kubeconfig,
    raw: trimmed,
  };
}

/**
 * Minikube context lifecycle controller (`minikube.status`, `minikube.start`, `minikube.stop`).
 * - Applicable ONLY to Minikube contexts detected conservatively via `isMinikubeContext`.
 * - Fixed-argument `minikube` CLI execution (`shell: false`), reporting missing binary cleanly
 *   as `UNAVAILABLE` without auto-installing.
 * - `start` and `stop` pass through `WriteGate` (`readOnlyMode` + `identityEpoch` + `confirmed: true`).
 */
export class MinikubeService {
  private readonly cliAdapter: HelmCliAdapter;
  private readonly writeGate: WriteGate;
  private readonly getMinikubePath?: () => string | undefined;

  constructor(options: MinikubeServiceOptions) {
    this.cliAdapter = options.cliAdapter;
    this.writeGate = options.writeGate;
    this.getMinikubePath = options.getMinikubePath;
  }

  private resolveAndVerifyProfile(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    profileOverride?: string
  ): { context: string; profile: string } {
    const context = assertSafeCliArg(contextName, 'context');
    const ctx = snapshot.contexts.get(context);
    if (!ctx) {
      throw new K8sTransportError('NOT_FOUND', `Kubernetes context "${context}" not found.`, 404);
    }
    const cluster = snapshot.clusters.get(ctx.cluster);
    if (!isMinikubeContext(ctx.name, ctx.cluster, cluster?.server)) {
      throw new K8sTransportError(
        'FORBIDDEN',
        `Context "${context}" is not a Minikube context. Minikube controls are only available for Minikube contexts.`,
        403
      );
    }

    const rawProfile = profileOverride?.trim() || ctx.name || 'minikube';
    const profile = assertSafeProfileName(rawProfile);
    return { context, profile };
  }

  public async status(
    snapshot: KubeconfigSnapshot,
    params: { context: string; profile?: string },
    signal?: AbortSignal
  ): Promise<MinikubeStatusDto> {
    const { context, profile } = this.resolveAndVerifyProfile(
      snapshot,
      params.context,
      params.profile
    );

    const res = await this.cliAdapter.runMinikube(['status', '-p', profile, '-o', 'json'], {
      binaryPath: this.getMinikubePath?.(),
      allowNonZeroExit: true,
      signal,
    });

    const combined = res.stdout.trim() || res.stderr.trim();
    return parseMinikubeStatusOutput(context, profile, combined, res.exitCode);
  }

  public async start(
    snapshot: KubeconfigSnapshot,
    params: { clientEpoch?: string; context: string; profile?: string; confirmed?: boolean },
    signal?: AbortSignal
  ): Promise<MinikubeActionResult> {
    const { context, profile } = this.resolveAndVerifyProfile(
      snapshot,
      params.context,
      params.profile
    );

    return this.writeGate.execute({
      op: 'minikube.start',
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `minikube:start:${profile}`,
      targetLabel: `Minikube Start (${profile})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: 'ALL',
      run: async () => {
        const res = await this.cliAdapter.runMinikube(['start', '-p', profile], {
          binaryPath: this.getMinikubePath?.(),
          signal,
        });
        return {
          action: 'start',
          context,
          profile,
          ok: true,
          output: res.stdout || res.stderr,
          message: `Started Minikube profile "${profile}".`,
        };
      },
    });
  }

  public async stop(
    snapshot: KubeconfigSnapshot,
    params: { clientEpoch?: string; context: string; profile?: string; confirmed?: boolean },
    signal?: AbortSignal
  ): Promise<MinikubeActionResult> {
    const { context, profile } = this.resolveAndVerifyProfile(
      snapshot,
      params.context,
      params.profile
    );

    return this.writeGate.execute({
      op: 'minikube.stop',
      clientEpoch: params.clientEpoch,
      requireEpoch: true,
      dedupeKey: `minikube:stop:${profile}`,
      targetLabel: `Minikube Stop (${profile})`,
      requireConfirmedFlag: true,
      confirmed: params.confirmed,
      invalidateScopes: 'ALL',
      run: async () => {
        const res = await this.cliAdapter.runMinikube(['stop', '-p', profile], {
          binaryPath: this.getMinikubePath?.(),
          signal,
        });
        return {
          action: 'stop',
          context,
          profile,
          ok: true,
          output: res.stdout || res.stderr,
          message: `Stopped Minikube profile "${profile}".`,
        };
      },
    });
  }
}
