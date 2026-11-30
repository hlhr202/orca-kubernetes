import { Window } from 'happy-dom';
import type { OrcaFrameApi } from 'orca/frame';
import type { Disposable, EditorTypography, ThemeChangeEvent } from 'orca/host';
import {
  DEFAULT_PLUGIN_SETTINGS,
  okResponse,
  type BootstrapPayload,
  type OperationRequestInput,
  type StreamEventPayload,
} from '../src/protocol.ts';
import type { TreeNodeData } from '../src/panel/ui/tree.ts';

let domWindow: Window;

export function getDomWindow(): Window {
  return domWindow;
}

export function installDom(): void {
  domWindow = new Window({ url: 'https://orca-plugin-frame.local/panel.html', width: 1024, height: 768 });
  const g = globalThis as Record<string, unknown>;
  g.window = domWindow;
  g.document = domWindow.document;
  g.HTMLElement = domWindow.HTMLElement;
  g.HTMLInputElement = domWindow.HTMLInputElement;
  g.HTMLTextAreaElement = domWindow.HTMLTextAreaElement;
  g.HTMLButtonElement = domWindow.HTMLButtonElement;
  g.Element = domWindow.Element;
  g.Node = domWindow.Node;
  g.Event = domWindow.Event;
  g.MouseEvent = domWindow.MouseEvent;
  g.KeyboardEvent = domWindow.KeyboardEvent;
  g.PointerEvent = domWindow.PointerEvent;
  g.CSS = { escape: (val: string) => val };
}

export function teardownDom(): void {
  domWindow.close();
}

export function dispatchKey(target: EventTarget, key: string, opts?: { shiftKey?: boolean }): void {
  const ev = new domWindow.KeyboardEvent('keydown', { key, bubbles: true, shiftKey: opts?.shiftKey });
  target.dispatchEvent(ev as unknown as Event);
}

export function dispatchInput(target: EventTarget): void {
  const ev = new domWindow.Event('input', { bubbles: true });
  target.dispatchEvent(ev as unknown as Event);
}

export function dispatchChange(target: EventTarget): void {
  const ev = new domWindow.Event('change', { bubbles: true });
  target.dispatchEvent(ev as unknown as Event);
}

export function createSampleTreeNodes(): TreeNodeData[] {
  return [
    {
      id: 'ctx-dev',
      label: 'dev-cluster',
      description: 'active',
      tooltip: 'Context dev-cluster (https://127.0.0.1:6443)',
      icon: 'cluster',
      tone: 'ready',
      expandable: true,
      expanded: true,
      children: [
        {
          id: 'grp-workloads',
          label: 'Workloads',
          icon: 'workload',
          expandable: true,
          expanded: false,
          children: [
            { id: 'pod-web-1', label: 'web-1', description: 'Running', icon: 'pod', tone: 'ready' },
            { id: 'pod-api-2', label: 'api-2', description: 'CrashLoop', icon: 'pod', tone: 'error', state: 'failed' },
          ],
        },
        {
          id: 'grp-empty',
          label: 'Storage',
          icon: 'storage',
          expandable: true,
          expanded: false,
          state: 'empty',
        },
        {
          id: 'grp-loading',
          label: 'Custom Resources',
          icon: 'crd',
          expandable: true,
          expanded: false,
          state: 'loading',
        },
        {
          id: 'grp-stale',
          label: 'Helm Releases',
          icon: 'helm',
          state: 'stale',
        },
      ],
    },
  ];
}

export function createMockBootstrap(overrides: Partial<BootstrapPayload> = {}): BootstrapPayload {
  return {
    pluginVersion: '1.0.0',
    apiVersion: { major: 1, minor: 10 },
    identityEpoch: 'k8s-mock-epoch',
    settings: { ...DEFAULT_PLUGIN_SETTINGS },
    contexts: [{ name: 'dev-ctx', namespace: 'default', isCurrent: true }],
    activeContext: 'dev-ctx',
    activeNamespace: 'default',
    warnings: [],
    capabilities: { statusBar: true, notifications: false },
    ...overrides,
  };
}

export interface Phase4MockHarness {
  calledOps: Array<{ op: string; params?: Record<string, unknown> }>;
  openedUrls: string[];
  streamHandlers: Set<(payload: StreamEventPayload) => void>;
  commandHandlers: Set<(payload: { commandId: string; timestamp: number }) => void>;
  setShellAvailable: (available: boolean) => void;
  makeOrca: () => OrcaFrameApi;
}

export function createPhase4MockHarness(): Phase4MockHarness {
  const calledOps: Array<{ op: string; params?: Record<string, unknown> }> = [];
  const openedUrls: string[] = [];
  const streamHandlers = new Set<(payload: StreamEventPayload) => void>();
  const commandHandlers = new Set<(payload: { commandId: string; timestamp: number }) => void>();
  let enableShellOpenExternal = true;
  let activePfList: Array<Record<string, unknown>> = [];

  const termSession = {
    sessionId: 'term-reattach-1',
    context: 'dev-ctx',
    namespace: 'default',
    podName: 'web-1',
    podUid: 'pod-web-1',
    container: 'nginx',
    command: ['/bin/sh'],
    cols: 80,
    rows: 24,
    status: 'connected',
    seq: 2,
    startedAt: Date.now(),
  };

  const makeOrca = (): OrcaFrameApi =>
    ({
      api: { major: 1, minor: 10 },
      locale: 'en-US',
      host: { has: () => false, call: async () => undefined },
      ...(enableShellOpenExternal
        ? {
            shell: {
              openExternal: async (url: string) => {
                openedUrls.push(url);
              },
            },
          }
        : {}),
      plugin: {
        request: async (name: string, input: unknown) => {
          if (name === 'k8s:bootstrap') {
            return okResponse(createMockBootstrap({ identityEpoch: 'k8s-p4-ui' }), 'k8s-p4-ui');
          }
          const req = input as OperationRequestInput;
          calledOps.push({ op: req.op, params: req.params });

          if (req.op === 'logs.targets') {
            return okResponse(
              {
                pods: [
                  {
                    name: 'web-1',
                    namespace: 'default',
                    uid: 'pod-web-1',
                    status: 'Running',
                    containers: [{ name: 'nginx', category: 'app' }],
                  },
                ],
              },
              'k8s-p4-ui'
            );
          }
          if (req.op === 'terminal.list') {
            return okResponse({ sessions: [termSession] }, 'k8s-p4-ui');
          }
          if (req.op === 'terminal.reattach') {
            return okResponse(
              { session: termSession, snapshot: 'REATTACHED_PROMPT$ ', seq: 2, truncated: false },
              'k8s-p4-ui'
            );
          }
          if (req.op === 'terminal.close') {
            return okResponse({ closed: true }, 'k8s-p4-ui');
          }
          if (req.op === 'exec.run') {
            return okResponse(
              {
                context: 'dev-ctx',
                namespace: 'default',
                podName: 'web-1',
                podUid: 'pod-web-1',
                container: 'nginx',
                command: req.params?.command ?? [],
                stdout: 'hello-stdout\n',
                stderr: 'warn-stderr\n',
                exitCode: 7,
                status: 'Failure',
                durationMs: 18,
              },
              'k8s-p4-ui'
            );
          }
          if (req.op === 'portforward.inspectTarget') {
            const resObj = req.params?.resource as { kind?: string; name?: string } | undefined;
            if (resObj?.kind === 'Deployment') {
              return okResponse(
                {
                  context: 'dev-ctx',
                  targetKind: 'Deployment',
                  name: 'web',
                  namespace: 'default',
                  uid: 'dep-web',
                  declaredTcpPorts: [{ port: 8080, protocol: 'TCP', name: 'http' }],
                  defaultRemotePort: 8080,
                  requiresPodSelection: true,
                  backendPods: [
                    { name: 'web-1', namespace: 'default', uid: 'pod-web-1', status: 'Running', ready: true, ports: [] },
                    { name: 'web-2', namespace: 'default', uid: 'pod-web-2', status: 'Running', ready: true, ports: [] },
                  ],
                },
                'k8s-p4-ui'
              );
            }
            return okResponse(
              {
                context: 'dev-ctx',
                targetKind: 'Pod',
                name: 'web-1',
                namespace: 'default',
                uid: 'pod-web-1',
                declaredTcpPorts: [
                  { port: 8080, protocol: 'TCP', name: 'http' },
                  { port: 9090, protocol: 'TCP', name: 'metrics' },
                ],
                defaultRemotePort: 8080,
                requiresPodSelection: false,
              },
              'k8s-p4-ui'
            );
          }
          if (req.op === 'portforward.start') {
            const session = {
              sessionId: 'pf-ui-1',
              context: 'dev-ctx',
              targetKind: (req.params?.resource as { kind?: string })?.kind ?? 'Pod',
              targetName: (req.params?.resource as { name?: string })?.name ?? 'web-1',
              namespace: 'default',
              podName: String(req.params?.backendPodName ?? 'web-1'),
              podUid: String(req.params?.backendPodUid ?? 'pod-web-1'),
              localHost: '127.0.0.1',
              localPort: 54321,
              remotePort: Number(req.params?.remotePort ?? 8080),
              podRemotePort: Number(req.params?.remotePort ?? 8080),
              url: 'http://127.0.0.1:54321',
              status: 'active',
              activeConnections: 0,
              totalConnections: 1,
              bytesIn: 128,
              bytesOut: 64,
              startedAt: Date.now(),
            };
            activePfList = [session];
            return okResponse(session, 'k8s-p4-ui');
          }
          if (req.op === 'portforward.list') {
            return okResponse({ sessions: activePfList }, 'k8s-p4-ui');
          }
          if (req.op === 'portforward.stop') {
            activePfList = [];
            return okResponse({ stopped: true }, 'k8s-p4-ui');
          }
          if (req.op === 'dashboard.start') {
            return okResponse(
              {
                reused: false,
                session: {
                  sessionId: 'dash-ui-1',
                  context: 'dev-ctx',
                  serviceName: 'kubernetes-dashboard',
                  serviceNamespace: 'kubernetes-dashboard',
                  servicePort: 443,
                  serviceScheme: 'https',
                  localHost: '127.0.0.1',
                  localPort: 55123,
                  url: 'http://127.0.0.1:55123/',
                  status: 'running',
                  startedAt: Date.now(),
                },
              },
              'k8s-p4-ui'
            );
          }
          if (req.op === 'dashboard.stop') {
            return okResponse({ stopped: true }, 'k8s-p4-ui');
          }
          return okResponse({}, 'k8s-p4-ui');
        },
        on: (event: string, handler: (payload: unknown) => void): Disposable => {
          if (event === 'k8s:stream') streamHandlers.add(handler as (p: StreamEventPayload) => void);
          if (event === 'k8s:command') {
            commandHandlers.add(handler as (p: { commandId: string; timestamp: number }) => void);
          }
          return {
            dispose: () => {
              if (event === 'k8s:stream') streamHandlers.delete(handler as (p: StreamEventPayload) => void);
              if (event === 'k8s:command') {
                commandHandlers.delete(handler as (p: { commandId: string; timestamp: number }) => void);
              }
            },
          };
        },
      },
      storage: {} as OrcaFrameApi['storage'],
      settings: {} as OrcaFrameApi['settings'],
      on: (): Disposable => ({ dispose: () => {} }),
    }) as unknown as OrcaFrameApi;

  return {
    calledOps,
    openedUrls,
    streamHandlers,
    commandHandlers,
    setShellAvailable: (available) => {
      enableShellOpenExternal = available;
    },
    makeOrca,
  };
}

export interface Phase5MockHarness {
  calledOps: Array<{ op: string; params?: Record<string, unknown> }>;
  savedFiles: Array<{ suggestedName?: string; data: string | ArrayBuffer }>;
  orca: OrcaFrameApi;
}

export function createPhase5MockHarness(): Phase5MockHarness {
  const savedFiles: Array<{ suggestedName?: string; data: string | ArrayBuffer }> = [];
  const calledOps: Array<{ op: string; params?: Record<string, unknown> }> = [];
  const epoch = 'k8s-phase5-ui';

  const orca = {
    api: { major: 1, minor: 10 },
    locale: 'en-US',
    host: { has: () => false, call: async () => undefined as never },
    files: {
      saveAs: async (opts: { suggestedName?: string; data: string | ArrayBuffer }) => {
        savedFiles.push(opts);
        return true;
      },
    },
    storage: {
      get: async () => undefined,
      set: async () => {},
      delete: async () => {},
      keys: async () => [],
      onDidChange: () => ({ dispose: () => {} }),
    },
    settings: {
      get: async () => undefined,
      set: async () => {},
      onDidChange: () => ({ dispose: () => {} }),
    },
    on: () => ({ dispose: () => {} }),
    plugin: {
      on: () => ({ dispose: () => {} }),
      request: async (name: string, input: unknown) => {
        if (name === 'k8s:bootstrap') {
          const payload: BootstrapPayload = {
            pluginVersion: '1.0.0',
            apiVersion: { major: 1, minor: 10 },
            identityEpoch: epoch,
            settings: { ...DEFAULT_PLUGIN_SETTINGS },
            contexts: [
              { name: 'minikube', cluster: 'minikube', isCurrent: true, isMinikube: true, namespace: 'default' },
              { name: 'prod-eks', cluster: 'prod-eks', isCurrent: false, isMinikube: false, namespace: 'default' },
            ],
            activeContext: 'minikube',
            activeNamespace: 'default',
            warnings: [],
            rootNodes: [
              {
                id: 'context:minikube',
                kind: 'context',
                label: 'minikube',
                copyValue: 'minikube',
                expandable: true,
                expanded: true,
                context: 'minikube',
                namespace: 'default',
                actions: ['refresh-branch', 'minikubeStatus', 'minikubeStart', 'minikubeStop', 'copy-name'],
                children: [],
              },
              {
                id: 'context:prod-eks',
                kind: 'context',
                label: 'prod-eks',
                copyValue: 'prod-eks',
                expandable: false,
                context: 'prod-eks',
                namespace: 'default',
                actions: ['useContext', 'copy-name'],
              },
            ],
            capabilities: { statusBar: true, notifications: true },
          };
          return okResponse(payload, epoch);
        }
        const opReq = input as OperationRequestInput;
        calledOps.push({ op: opReq.op, params: opReq.params });
        if (opReq.op === 'helm.repos.list') {
          return okResponse(
            {
              repos: [
                { name: 'bitnami', url: 'https://charts.bitnami.com/bitnami', indexExists: true, indexPath: '/tmp/b.yaml' },
                { name: 'missing', url: 'https://charts.example/missing', indexExists: false, indexPath: '/tmp/m.yaml', warning: 'missing-index.yaml missing' },
              ],
              cacheDir: '/tmp/iso',
              warnings: [],
              nodes: [
                {
                  id: 'helm-repo:bitnami',
                  kind: 'helm-repo',
                  label: 'bitnami',
                  copyValue: 'bitnami',
                  expandable: true,
                  context: '',
                  resource: { repoName: 'bitnami', indexExists: true },
                  actions: ['refresh-branch', 'copy-name'],
                },
                {
                  id: 'helm-repo:missing',
                  kind: 'helm-repo',
                  label: 'missing',
                  copyValue: 'missing',
                  description: 'Index missing',
                  expandable: true,
                  state: 'stale',
                  context: '',
                  resource: { repoName: 'missing', indexExists: false },
                  actions: ['refresh-branch', 'copy-name'],
                },
              ],
            },
            epoch
          );
        }
        if (opReq.op === 'helm.repos.getChildren' && opReq.params?.nodeKind === 'helm-repo') {
          if (opReq.params?.repoName === 'missing') {
            return okResponse({ nodes: [], warning: 'Repository index "missing-index.yaml" is missing locally.' }, epoch);
          }
          return okResponse(
            {
              nodes: [
                {
                  id: 'helm-chart:bitnami:nginx',
                  kind: 'helm-chart',
                  label: 'nginx',
                  copyValue: 'bitnami/nginx',
                  description: '18.1.0',
                  expandable: true,
                  context: '',
                  resource: { repoName: 'bitnami', chartName: 'nginx', chartRef: 'bitnami/nginx' },
                  actions: ['helmInspectChart', 'helmFetchValues', 'helmInstall', 'copy-name'],
                },
              ],
            },
            epoch
          );
        }
        if (opReq.op === 'helm.repos.getChildren' && opReq.params?.nodeKind === 'helm-chart') {
          return okResponse(
            {
              nodes: [
                {
                  id: 'helm-chart-version:bitnami:nginx:18.1.0',
                  kind: 'helm-chart-version',
                  label: '18.1.0',
                  copyValue: 'bitnami/nginx:18.1.0',
                  tooltip: 'bitnami/nginx · 18.1.0\nApp Version: 1.27.0\nNGINX server',
                  expandable: false,
                  context: '',
                  resource: { repoName: 'bitnami', chartName: 'nginx', chartVersion: '18.1.0', chartRef: 'bitnami/nginx' },
                  actions: ['helmInspectChart', 'helmFetchValues', 'helmInstall', 'copy-name'],
                },
              ],
            },
            epoch
          );
        }
        if (opReq.op === 'helm.release.get') {
          return okResponse(
            {
              context: 'minikube',
              namespace: 'default',
              releaseName: 'ingress-nginx',
              revision: 2,
              status: 'deployed',
              chart: 'ingress-nginx-4.10.0',
              appVersion: '1.10.0',
              manifest: 'kind: Service\nmetadata:\n  name: ingress-nginx\n',
              notes: 'Ingress controller ready.',
              valuesYaml: 'adminSecret: TOP_SECRET_HELM_VAL\n',
              truncated: false,
            },
            epoch
          );
        }
        if (opReq.op === 'helm.release.uninstall') {
          return okResponse({ action: 'uninstall', ok: true, target: 'default/ingress-nginx', output: '', message: 'Uninstalled.' }, epoch);
        }
        if (opReq.op === 'clusters.getNodeInfo') {
          return okResponse(
            { nodeId: String(opReq.params?.nodeId ?? ''), nodeKind: 'context', title: 'Context', fields: [] },
            epoch
          );
        }
        if (opReq.op === 'terminal.list' || opReq.op === 'portforward.list') {
          return okResponse({ sessions: [] }, epoch);
        }
        return okResponse({}, epoch);
      },
    },
  } as unknown as OrcaFrameApi;

  return { calledOps, savedFiles, orca };
}

export type { EditorTypography, ThemeChangeEvent };
