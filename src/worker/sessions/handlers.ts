import {
  errorResponse,
  okResponse,
  type ApiResponse,
  type OperationRequestInput,
} from '../../protocol.ts';
import type { ResourceRef } from '../../shared/tree-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import type { DashboardService } from './dashboard-service.ts';
import type { ExecService } from './exec-service.ts';
import type { PortForwardManager } from './portforward-manager.ts';
import type { TerminalSessionManager } from './terminal-manager.ts';

export interface Phase4HandlerDeps {
  terminalManager: TerminalSessionManager;
  execService: ExecService;
  portForwardManager: PortForwardManager;
  dashboardService: DashboardService;
  getSnapshot: () => KubeconfigSnapshot;
}

function strParam(params: Record<string, unknown>, key: string, fallback = ''): string {
  const value = params[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function numParam(params: Record<string, unknown>, key: string): number | undefined {
  const value = params[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function resourceParam(params: Record<string, unknown>): ResourceRef | undefined {
  return params.resource && typeof params.resource === 'object' && !Array.isArray(params.resource)
    ? (params.resource as ResourceRef)
    : undefined;
}

/**
 * Dispatches all Phase 4 `k8s:op` requests (Terminal, Exec, Port Forwarding, Dashboard).
 * Returns `null` when `input.op` is not a Phase 4 operation.
 */
export async function handlePhase4Operation(
  deps: Phase4HandlerDeps,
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
    case 'terminal.start': {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext();
      const namespace = resolveNamespace();
      const podName = strParam(params, 'podName');
      const podUid = strParam(params, 'podUid');
      const container = strParam(params, 'container');
      const command = Array.isArray(params.command) ? (params.command as string[]) : undefined;
      const session = await deps.terminalManager.startSession(
        snapshot,
        {
          context,
          namespace,
          podName,
          podUid,
          container,
          command,
          cols: numParam(params, 'cols'),
          rows: numParam(params, 'rows'),
        },
        signal
      );
      return okResponse(session, epoch);
    }

    case 'terminal.input': {
      const sessionId = strParam(params, 'sessionId');
      if (!sessionId || typeof params.data !== 'string') {
        return errorResponse('INVALID_PARAMS', 'terminal.input requires sessionId and string data.', undefined, epoch);
      }
      const accepted = deps.terminalManager.sendInput(sessionId, params.data);
      return okResponse({ accepted }, epoch);
    }

    case 'terminal.resize': {
      const sessionId = strParam(params, 'sessionId');
      const cols = numParam(params, 'cols');
      const rows = numParam(params, 'rows');
      if (!sessionId || cols === undefined || rows === undefined) {
        return errorResponse('INVALID_PARAMS', 'terminal.resize requires sessionId, cols, and rows.', undefined, epoch);
      }
      const resized = deps.terminalManager.resize(sessionId, cols, rows);
      return okResponse({ resized }, epoch);
    }

    case 'terminal.reattach': {
      const sessionId = strParam(params, 'sessionId');
      if (!sessionId) {
        return errorResponse('INVALID_PARAMS', 'terminal.reattach requires sessionId.', undefined, epoch);
      }
      const reattached = deps.terminalManager.reattach(sessionId);
      return okResponse(reattached, epoch);
    }

    case 'terminal.list': {
      const context = strParam(params, 'context') || undefined;
      const sessions = deps.terminalManager.listSessions(context);
      return okResponse({ sessions }, epoch);
    }

    case 'terminal.close': {
      const sessionId = strParam(params, 'sessionId');
      if (!sessionId) {
        return errorResponse('INVALID_PARAMS', 'terminal.close requires sessionId.', undefined, epoch);
      }
      const closed = deps.terminalManager.closeSession(sessionId);
      return okResponse({ closed }, epoch);
    }

    case 'exec.run': {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext();
      const namespace = resolveNamespace();
      const podName = strParam(params, 'podName');
      const podUid = strParam(params, 'podUid');
      const container = strParam(params, 'container');
      const command = params.command as string[];
      const result = await deps.execService.runExec(
        snapshot,
        {
          context,
          namespace,
          podName,
          podUid,
          container,
          command,
          timeoutMs: numParam(params, 'timeoutMs'),
        },
        signal
      );
      return okResponse(result, epoch);
    }

    case 'portforward.inspectTarget': {
      const context = resolveContext();
      const resource = resourceParam(params);
      if (!context || !resource) {
        return errorResponse('INVALID_PARAMS', 'portforward.inspectTarget requires context and resource.', undefined, epoch);
      }
      const info = await deps.portForwardManager.inspectTarget(snapshot, { context, resource }, signal);
      return okResponse(info, epoch);
    }

    case 'portforward.start': {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext();
      const resource = resourceParam(params);
      const remotePort = numParam(params, 'remotePort');
      if (!context || !resource || remotePort === undefined) {
        return errorResponse('INVALID_PARAMS', 'portforward.start requires context, resource, and remotePort.', undefined, epoch);
      }
      const session = await deps.portForwardManager.startForward(
        snapshot,
        {
          context,
          resource,
          remotePort,
          localPort: numParam(params, 'localPort'),
          backendPodName: strParam(params, 'backendPodName') || undefined,
          backendPodUid: strParam(params, 'backendPodUid') || undefined,
        },
        signal
      );
      return okResponse(session, epoch);
    }

    case 'portforward.list': {
      const context = strParam(params, 'context') || undefined;
      const sessions = deps.portForwardManager.listSessions(context);
      return okResponse({ sessions }, epoch);
    }

    case 'portforward.stop': {
      const sessionId = strParam(params, 'sessionId');
      if (!sessionId) {
        return errorResponse('INVALID_PARAMS', 'portforward.stop requires sessionId.', undefined, epoch);
      }
      const stopped = await deps.portForwardManager.stopForward(sessionId);
      return okResponse({ stopped }, epoch);
    }

    case 'dashboard.start': {
      const epochErr = requireValidEpoch();
      if (epochErr) return epochErr;
      const context = resolveContext();
      if (!context) {
        return errorResponse('INVALID_PARAMS', 'dashboard.start requires context.', undefined, epoch);
      }
      const result = await deps.dashboardService.startDashboard(snapshot, context, signal);
      return okResponse(result, epoch);
    }

    case 'dashboard.status': {
      const context = strParam(params, 'context') || undefined;
      const session = deps.dashboardService.getStatus(context);
      return okResponse({ session }, epoch);
    }

    case 'dashboard.stop': {
      const sessionId = strParam(params, 'sessionId') || undefined;
      const stopped = await deps.dashboardService.stop(sessionId);
      return okResponse({ stopped }, epoch);
    }

    default:
      return null;
  }
}
