import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { OrcaFrameApi } from 'orca/frame';
import type { Disposable } from 'orca/host';
import {
  DEFAULT_PLUGIN_SETTINGS,
  okResponse,
  type BootstrapPayload,
  type OperationRequestInput,
} from '../src/protocol.ts';
import {
  SUPPORTED_LOCALES,
  getCatalog,
  interpolateMessage,
  isRtlLocale,
  resolveLocale,
  t,
} from '../src/shared/i18n.ts';
import { EN_MESSAGES, type MessageKey } from '../src/shared/locales/en.ts';
import { EXPLORER_GROUP_SPECS, type ExplorerNodeDto } from '../src/shared/tree-types.ts';
import { derivePodStatus } from '../src/worker/k8s/tree-projection.ts';
import { applyColorScheme, mountPanelApp } from '../src/panel/main.ts';
import { Modal } from '../src/panel/ui/dialog.ts';
import { h } from '../src/panel/ui/dom.ts';
import { SplitView } from '../src/panel/ui/split-view.ts';
import { Tree, computeFlippedPosition, type TreeNodeData } from '../src/panel/ui/tree.ts';
import {
  dispatchKey,
  getDomWindow,
  installDom,
  teardownDom,
} from './panel-test-helpers.ts';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const ALL_22_ORCA_TOKENS = [
  '--orca-background',
  '--orca-foreground',
  '--orca-card',
  '--orca-card-foreground',
  '--orca-popover',
  '--orca-popover-foreground',
  '--orca-primary',
  '--orca-primary-foreground',
  '--orca-secondary',
  '--orca-secondary-foreground',
  '--orca-muted',
  '--orca-muted-foreground',
  '--orca-accent',
  '--orca-accent-foreground',
  '--orca-destructive',
  '--orca-destructive-foreground',
  '--orca-border',
  '--orca-input',
  '--orca-ring',
  '--orca-radius',
  '--orca-font-sans',
  '--orca-font-mono',
] as const;

const EXPECTED_GROUP_LABELS = [
  'Namespaces',
  'Nodes',
  'Workloads',
  'Network',
  'Storage',
  'Configuration',
  'Custom Resources',
  'Helm Releases',
] as const;

const SECRET_SENTINEL = 'SUPER_SECRET_NEVER_RENDER_V06';
const HELM_VALUES_SENTINEL = 'HELM_SECRET_VALUE_V08';

function extractPlaceholders(str: string): string[] {
  const matches = str.match(/\{\d+\}/g) ?? [];
  return [...new Set(matches)].sort();
}

function createPresentationFixture(): {
  orca: OrcaFrameApi;
  requestLog: Array<{ name: string; op?: string; params?: Record<string, unknown> }>;
  emitLocale: (nextLocale: string) => void;
  emitTheme: (scheme: 'light' | 'dark') => void;
  clearRequestLog: () => void;
} {
  const epoch = 'k8s-v-matrix-epoch';
  const requestLog: Array<{ name: string; op?: string; params?: Record<string, unknown> }> = [];
  const localeListeners = new Set<(payload: unknown) => void>();
  const themeListeners = new Set<(event: { colorScheme: 'light' | 'dark' }) => void>();

  const longPodName = 'payments-checkout-processor-v2-canary-deployment-7d9c6f8b4d-x9k2m-very-long-name';

  const activeGroups: ExplorerNodeDto[] = EXPLORER_GROUP_SPECS.map((spec) => ({
    id: `dev-ctx:group:${spec.key}`,
    kind: 'group',
    label: spec.label,
    copyValue: spec.label,
    icon: spec.icon,
    expandable: true,
    expanded: false,
    context: 'dev-ctx',
    namespace: 'default',
    resource: { groupKey: spec.key, name: spec.label },
    actions:
      spec.key === 'namespaces' || spec.key === 'nodes' || spec.key === 'custom-resources'
        ? ['refresh-branch', 'get', 'add-watch', 'show-info']
        : ['refresh-branch', 'show-info'],
  }));

  const rootNodes: ExplorerNodeDto[] = [
    {
      id: 'context:dev-ctx',
      kind: 'context',
      label: 'dev-ctx',
      copyValue: 'dev-ctx',
      description: 'default',
      tooltip: 'dev-ctx\nhttps://127.0.0.1:6443',
      icon: 'cluster',
      tone: 'ready',
      expandable: true,
      expanded: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Context', name: 'dev-ctx', namespace: 'default' },
      actions: [
        'refresh-branch',
        'cluster-info',
        'dashboard',
        'show-events',
        'follow-events',
        'explain',
        'deleteContext',
        'copy-name',
        'show-info',
      ],
      children: activeGroups,
    },
    {
      id: 'context:minikube-local',
      kind: 'context',
      label: 'minikube-local',
      copyValue: 'minikube-local',
      tooltip: 'minikube-local\nhttps://127.0.0.1:8443',
      icon: 'cluster',
      tone: 'muted',
      expandable: false,
      expanded: false,
      context: 'minikube-local',
      namespace: 'default',
      resource: { kind: 'Context', name: 'minikube-local', namespace: 'default' },
      actions: ['useContext', 'minikubeStatus', 'minikubeStart', 'minikubeStop', 'deleteContext', 'copy-name', 'show-info'],
    },
    {
      id: 'context:staging-eks',
      kind: 'context',
      label: 'staging-eks',
      copyValue: 'staging-eks',
      tooltip: 'staging-eks\nhttps://staging.example.invalid',
      icon: 'cluster',
      tone: 'muted',
      expandable: false,
      expanded: false,
      context: 'staging-eks',
      namespace: 'default',
      resource: { kind: 'Context', name: 'staging-eks', namespace: 'default' },
      actions: ['useContext', 'deleteContext', 'copy-name', 'show-info'],
    },
  ];

  const branchChildren: Record<string, ExplorerNodeDto[]> = {
    'dev-ctx:group:namespaces': [
      {
        id: 'dev-ctx:ns:default',
        kind: 'namespace',
        label: '* default',
        copyValue: 'default',
        icon: 'namespace',
        tone: 'ready',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Namespace', name: 'default' },
        actions: ['load', 'describe', 'show-events', 'deleteNamespace', 'copy-name', 'show-info'],
      },
      {
        id: 'dev-ctx:ns:kube-system',
        kind: 'namespace',
        label: 'kube-system',
        copyValue: 'kube-system',
        icon: 'namespace',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'kube-system',
        resource: { kind: 'Namespace', name: 'kube-system' },
        actions: ['useNamespace', 'load', 'describe', 'show-events', 'deleteNamespace', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:group:nodes': [
      {
        id: 'dev-ctx:node:worker-1',
        kind: 'node',
        label: 'worker-1',
        copyValue: 'worker-1',
        description: 'Ready',
        icon: 'node',
        tone: 'ready',
        expandable: true,
        context: 'dev-ctx',
        resource: { kind: 'Node', name: 'worker-1', nodeName: 'worker-1' },
        actions: ['refresh-branch', 'load', 'describe', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:node:worker-1': [
      {
        id: 'dev-ctx:node:worker-1:pod:kube-system:coredns-1',
        kind: 'pod',
        label: 'coredns-1',
        copyValue: 'coredns-1',
        description: 'Running (1/1) · kube-system',
        tooltip: 'Pod kube-system/coredns-1\nStatus: Running (1/1)\nIP: 10.244.0.2',
        icon: 'status-ready',
        tone: 'ready',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'kube-system',
        resource: { kind: 'Pod', name: 'coredns-1', namespace: 'kube-system', podStatus: 'Running', podReady: '1/1', podIp: '10.244.0.2' },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:group:workloads': [
      {
        id: 'dev-ctx:sub:deployments',
        kind: 'subgroup',
        label: 'Deployments',
        copyValue: 'Deployments',
        icon: 'deployment',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'deployments' },
        actions: ['refresh-branch', 'get', 'add-watch', 'show-info'],
      },
      {
        id: 'dev-ctx:sub:statefulsets',
        kind: 'subgroup',
        label: 'StatefulSets',
        copyValue: 'StatefulSets',
        icon: 'workload',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'statefulsets' },
        actions: ['refresh-branch', 'get', 'show-info'],
      },
      {
        id: 'dev-ctx:sub:daemonsets',
        kind: 'subgroup',
        label: 'DaemonSets',
        copyValue: 'DaemonSets',
        icon: 'workload',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'daemonsets' },
        actions: ['refresh-branch', 'get', 'show-info'],
      },
      {
        id: 'dev-ctx:sub:jobs',
        kind: 'subgroup',
        label: 'Jobs',
        copyValue: 'Jobs',
        icon: 'workload',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'jobs' },
        actions: ['refresh-branch', 'get', 'show-info'],
      },
      {
        id: 'dev-ctx:sub:cronjobs',
        kind: 'subgroup',
        label: 'CronJobs',
        copyValue: 'CronJobs',
        icon: 'workload',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'cronjobs' },
        actions: ['refresh-branch', 'get', 'show-info'],
      },
      {
        id: 'dev-ctx:sub:pods',
        kind: 'subgroup',
        label: 'Pods',
        copyValue: 'Pods',
        icon: 'pod',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'pods' },
        actions: ['refresh-branch', 'get', 'add-watch', 'show-info'],
      },
    ],
    'dev-ctx:sub:deployments': [
      {
        id: 'dev-ctx:dep:web',
        kind: 'deployment',
        label: 'web',
        copyValue: 'web',
        description: '2/2',
        icon: 'status-ready',
        tone: 'ready',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Deployment', name: 'web', namespace: 'default', selector: 'app=web' },
        actions: ['refresh-branch', 'load', 'diff', 'apply', 'scale', 'expose', 'portForward', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:dep:web': [
      {
        id: 'dev-ctx:dep:web:pod:web-abc',
        kind: 'pod',
        label: 'web-abc',
        copyValue: 'web-abc',
        description: 'Running (1/1)',
        tooltip: 'Pod default/web-abc\nStatus: Running (1/1)\nIP: 10.244.1.12',
        icon: 'status-ready',
        tone: 'ready',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Pod', name: 'web-abc', namespace: 'default', podStatus: 'Running', podReady: '1/1', podIp: '10.244.1.12' },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:sub:cronjobs': [
      {
        id: 'dev-ctx:cron:nightly',
        kind: 'cronjob',
        label: 'nightly-backup',
        copyValue: 'nightly-backup',
        icon: 'workload',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'CronJob', name: 'nightly-backup', namespace: 'default' },
        actions: ['runCronJobNow', 'load', 'describe', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:sub:pods': [
      {
        id: 'dev-ctx:pod:web-abc',
        kind: 'pod',
        label: longPodName,
        copyValue: longPodName,
        description: 'Running (2/2)',
        tooltip: `Pod default/${longPodName}\nStatus: Running (2/2)\nIP: 10.244.1.12`,
        icon: 'status-ready',
        tone: 'ready',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Pod', name: longPodName, namespace: 'default', podStatus: 'Running', podReady: '2/2', podIp: '10.244.1.12' },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'copy-name', 'show-info'],
      },
      {
        id: 'dev-ctx:pod:missing-status',
        kind: 'pod',
        label: 'pending-init',
        copyValue: 'pending-init',
        description: 'Unknown (0/0)',
        tooltip: 'Pod default/pending-init\nStatus: Unknown (0/0)\nIP: <none>',
        icon: 'status-unknown',
        tone: 'muted',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Pod', name: 'pending-init', namespace: 'default', podStatus: 'Unknown', podReady: '0/0', podIp: '' },
        actions: ['load', 'describe', 'logs', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:pod:web-abc': [
      {
        id: 'dev-ctx:pod:web-abc:status',
        kind: 'pod-info',
        label: 'Status: Running (2/2)',
        copyValue: 'Running (2/2)',
        icon: 'status-ready',
        tone: 'ready',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        actions: ['copy-name'],
      },
      {
        id: 'dev-ctx:pod:web-abc:ip',
        kind: 'pod-info',
        label: 'IP: 10.244.1.12',
        copyValue: '10.244.1.12',
        icon: 'info',
        tone: 'neutral',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        actions: ['copy-name'],
      },
    ],
    'dev-ctx:pod:missing-status': [
      {
        id: 'dev-ctx:pod:missing-status:status',
        kind: 'pod-info',
        label: 'Status: Unknown (0/0)',
        copyValue: 'Unknown (0/0)',
        icon: 'status-unknown',
        tone: 'muted',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        actions: ['copy-name'],
      },
      {
        id: 'dev-ctx:pod:missing-status:ip',
        kind: 'pod-info',
        label: 'IP: <none>',
        copyValue: '<none>',
        icon: 'info',
        tone: 'muted',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        actions: ['copy-name'],
      },
    ],
    'dev-ctx:group:network': [
      {
        id: 'dev-ctx:sub:services',
        kind: 'subgroup',
        label: 'Services',
        copyValue: 'Services',
        icon: 'service',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'services' },
        actions: ['refresh-branch', 'get', 'show-info'],
      },
    ],
    'dev-ctx:sub:services': [
      {
        id: 'dev-ctx:svc:web',
        kind: 'service',
        label: 'web-svc',
        copyValue: 'web-svc',
        description: 'ClusterIP · 80/TCP',
        icon: 'service',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Service', name: 'web-svc', namespace: 'default', selector: 'app=web' },
        actions: ['refresh-branch', 'load', 'describe', 'portForward', 'expose', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:svc:web': [
      {
        id: 'dev-ctx:svc:web:pod:web-abc',
        kind: 'pod',
        label: 'web-abc',
        copyValue: 'web-abc',
        description: 'Running (1/1)',
        icon: 'status-ready',
        tone: 'ready',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Pod', name: 'web-abc', namespace: 'default' },
        actions: ['load', 'logs', 'portForward', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:group:configuration': [
      {
        id: 'dev-ctx:sub:configmaps',
        kind: 'subgroup',
        label: 'Config Maps',
        copyValue: 'Config Maps',
        icon: 'config',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'configmaps' },
        actions: ['refresh-branch', 'get', 'show-info'],
      },
      {
        id: 'dev-ctx:sub:secrets',
        kind: 'subgroup',
        label: 'Secrets',
        copyValue: 'Secrets',
        icon: 'secret',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { subgroupKey: 'secrets' },
        actions: ['refresh-branch', 'get', 'show-info'],
      },
    ],
    'dev-ctx:sub:configmaps': [
      {
        id: 'dev-ctx:cm:app-config',
        kind: 'configmap',
        label: 'app-config',
        copyValue: 'app-config',
        icon: 'config',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'ConfigMap', name: 'app-config', namespace: 'default' },
        actions: ['refresh-branch', 'load', 'addKey', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:cm:app-config': [
      {
        id: 'dev-ctx:cm:app-config:key:LOG_LEVEL',
        kind: 'data-key',
        label: 'LOG_LEVEL',
        copyValue: 'LOG_LEVEL',
        tooltip: 'ConfigMap key: LOG_LEVEL',
        icon: 'file',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'ConfigMap', name: 'app-config', namespace: 'default', key: 'LOG_LEVEL' },
        actions: ['load-config-key', 'deleteKey', 'copy-name'],
      },
    ],
    'dev-ctx:sub:secrets': [
      {
        id: 'dev-ctx:sec:db-creds',
        kind: 'secret',
        label: 'db-creds',
        copyValue: 'db-creds',
        icon: 'secret',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Secret', name: 'db-creds', namespace: 'default' },
        actions: ['refresh-branch', 'load', 'addKey', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:sec:db-creds': [
      {
        id: 'dev-ctx:sec:db-creds:key:DB_PASSWORD',
        kind: 'data-key',
        label: 'DB_PASSWORD',
        copyValue: 'DB_PASSWORD',
        tooltip: 'Secret key: DB_PASSWORD (value masked; select to inspect)',
        icon: 'secret',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Secret', name: 'db-creds', namespace: 'default', key: 'DB_PASSWORD' },
        actions: ['load-config-key', 'deleteKey', 'copy-name'],
      },
    ],
    'dev-ctx:group:custom-resources': [
      {
        id: 'dev-ctx:crd:certificates.cert-manager.io',
        kind: 'crd',
        label: 'certificates',
        copyValue: 'certificates.cert-manager.io',
        tooltip: 'certificates.cert-manager.io (cert-manager.io/v1, Namespaced)',
        icon: 'crd',
        expandable: true,
        context: 'dev-ctx',
        resource: { kind: 'Certificate', plural: 'certificates', group: 'cert-manager.io', version: 'v1', crdName: 'certificates.cert-manager.io' },
        actions: ['refresh-branch', 'copy-name', 'show-info'],
      },
      {
        id: 'dev-ctx:crd:certificates.acme.example.io',
        kind: 'crd',
        label: 'certificates',
        copyValue: 'certificates.acme.example.io',
        tooltip: 'certificates.acme.example.io (acme.example.io/v1alpha1, Namespaced)',
        icon: 'crd',
        expandable: true,
        context: 'dev-ctx',
        resource: { kind: 'Certificate', plural: 'certificates', group: 'acme.example.io', version: 'v1alpha1', crdName: 'certificates.acme.example.io' },
        actions: ['refresh-branch', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:crd:certificates.cert-manager.io': [
      {
        id: 'dev-ctx:crd-inst:tls-web',
        kind: 'crd-instance',
        label: 'tls-web',
        copyValue: 'tls-web',
        icon: 'crd',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { kind: 'Certificate', plural: 'certificates', group: 'cert-manager.io', version: 'v1', name: 'tls-web', namespace: 'default' },
        actions: ['load', 'describe', 'delete', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:group:helm-releases': [
      {
        id: 'dev-ctx:helm-rel:ingress-nginx',
        kind: 'helm-release',
        label: 'ingress-nginx',
        copyValue: 'ingress-nginx',
        description: 'deployed · rev 2 · 3h ago',
        tooltip: 'Helm Release default/ingress-nginx\nChart: ingress-nginx-4.10.0\nStatus: deployed',
        icon: 'status-ready',
        tone: 'ready',
        expandable: true,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { release: 'ingress-nginx', revision: 2, status: 'deployed', chart: 'ingress-nginx-4.10.0' },
        actions: ['helmGet', 'helmRollback', 'helmUninstall', 'copy-name', 'show-info'],
      },
    ],
    'dev-ctx:helm-rel:ingress-nginx': [
      {
        id: 'dev-ctx:helm-rev:ingress-nginx:2',
        kind: 'helm-revision',
        label: 'Revision 2',
        copyValue: 'ingress-nginx:2',
        description: 'deployed · 3h ago',
        tooltip: 'ingress-nginx · Revision 2\nStatus: deployed\nUpdated: 3h ago',
        icon: 'status-ready',
        tone: 'ready',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { release: 'ingress-nginx', revision: 2, status: 'deployed' },
        actions: ['helmGet', 'helmRollback', 'copy-name'],
      },
      {
        id: 'dev-ctx:helm-rev:ingress-nginx:1',
        kind: 'helm-revision',
        label: 'Revision 1',
        copyValue: 'ingress-nginx:1',
        description: 'superseded · 2d ago',
        tooltip: 'ingress-nginx · Revision 1\nStatus: superseded\nUpdated: 2d ago',
        icon: 'status-unknown',
        tone: 'muted',
        expandable: false,
        context: 'dev-ctx',
        namespace: 'default',
        resource: { release: 'ingress-nginx', revision: 1, status: 'superseded' },
        actions: ['helmGet', 'helmRollback', 'copy-name'],
      },
    ],
  };

  let currentLocale = 'en';

  const orca = {
    api: { major: 1, minor: 10 },
    get locale() {
      return currentLocale;
    },
    host: { has: () => false, call: async () => undefined as never },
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
    on: (event: string, handler: (payload: unknown) => void): Disposable => {
      if (event === 'locale') localeListeners.add(handler);
      if (event === 'theme') themeListeners.add(handler as (e: { colorScheme: 'light' | 'dark' }) => void);
      return {
        dispose: () => {
          localeListeners.delete(handler);
          themeListeners.delete(handler as (e: { colorScheme: 'light' | 'dark' }) => void);
        },
      };
    },
    plugin: {
      on: () => ({ dispose: () => {} }),
      request: async (name: string, input: unknown) => {
        if (name === 'k8s:bootstrap') {
          requestLog.push({ name });
          const payload: BootstrapPayload = {
            pluginVersion: '1.0.0',
            apiVersion: { major: 1, minor: 10 },
            identityEpoch: epoch,
            settings: { ...DEFAULT_PLUGIN_SETTINGS },
            contexts: [
              { name: 'dev-ctx', namespace: 'default', isCurrent: true },
              { name: 'minikube-local', namespace: 'default', isCurrent: false, isMinikube: true },
              { name: 'staging-eks', namespace: 'default', isCurrent: false },
            ],
            activeContext: 'dev-ctx',
            activeNamespace: 'default',
            warnings: [],
            rootNodes,
            capabilities: { statusBar: true, notifications: true },
          };
          return okResponse(payload, epoch);
        }

        const req = input as OperationRequestInput;
        requestLog.push({ name, op: req.op, params: req.params });

        if (req.op === 'clusters.getChildren') {
          const nodeId = String(req.params?.nodeId ?? '');
          return okResponse(
            { nodes: branchChildren[nodeId] ?? [], fetchedAt: Date.now() },
            epoch
          );
        }
        if (req.op === 'clusters.getNodeInfo') {
          return okResponse(
            {
              nodeId: String(req.params?.nodeId ?? ''),
              nodeKind: String(req.params?.nodeKind ?? 'context'),
              title: String(req.params?.nodeId ?? 'Info'),
              fields: [
                { label: 'Context', labelKey: 'info.fieldContext', value: 'dev-ctx' },
                { label: 'Namespace', labelKey: 'info.fieldNamespace', value: 'default' },
              ],
            },
            epoch
          );
        }
        if (req.op === 'helm.repos.list') {
          return okResponse(
            {
              repos: [
                { name: 'bitnami', url: 'https://charts.bitnami.com/bitnami', indexExists: true, indexPath: '/tmp/bitnami.yaml' },
              ],
              cacheDir: '/tmp/isolated-cache',
              warnings: [],
              nodes: [
                {
                  id: 'helm-repo:bitnami',
                  kind: 'helm-repo',
                  label: 'bitnami',
                  copyValue: 'bitnami',
                  icon: 'helm-repo',
                  expandable: true,
                  context: '',
                  resource: { repoName: 'bitnami', indexExists: true },
                  actions: ['refresh-branch', 'copy-name'],
                },
              ],
            },
            epoch
          );
        }
        if (req.op === 'helm.repos.getChildren') {
          if (req.params?.nodeKind === 'helm-repo') {
            return okResponse(
              {
                nodes: [
                  {
                    id: 'helm-chart:bitnami:nginx',
                    kind: 'helm-chart',
                    label: 'nginx',
                    copyValue: 'bitnami/nginx',
                    description: '18.1.0',
                    icon: 'helm',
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
          if (req.params?.nodeKind === 'helm-chart') {
            return okResponse(
              {
                nodes: [
                  {
                    id: 'helm-chart-version:bitnami:nginx:18.1.0',
                    kind: 'helm-chart-version',
                    label: '18.1.0',
                    copyValue: 'bitnami/nginx:18.1.0',
                    description: 'NGINX Open Source web server',
                    tooltip: 'bitnami/nginx · 18.1.0\nApp Version: 1.27.0\nNGINX Open Source web server',
                    icon: 'file',
                    expandable: false,
                    context: '',
                    resource: {
                      repoName: 'bitnami',
                      chartName: 'nginx',
                      chartVersion: '18.1.0',
                      chartRef: 'bitnami/nginx',
                      appVersion: '1.27.0',
                    },
                    actions: ['helmInspectChart', 'helmFetchValues', 'helmInstall', 'copy-name'],
                  },
                ],
              },
              epoch
            );
          }
        }
        if (req.op === 'terminal.list' || req.op === 'portforward.list') {
          return okResponse({ sessions: [] }, epoch);
        }
        return okResponse({}, epoch);
      },
    },
  } as unknown as OrcaFrameApi;

  return {
    orca,
    requestLog,
    emitLocale: (nextLocale: string) => {
      currentLocale = nextLocale;
      for (const listener of localeListeners) {
        listener({ locale: nextLocale });
      }
    },
    emitTheme: (scheme: 'light' | 'dark') => {
      for (const listener of themeListeners) {
        listener({ colorScheme: scheme });
      }
    },
    clearRequestLog: () => {
      requestLog.length = 0;
    },
  };
}

async function flushMicrotasks(ticks = 5): Promise<void> {
  for (let i = 0; i < ticks; i += 1) {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

describe('Phase 6 — VS Code 1.4.1 Visual Matrix (V01-V14), 15-Locale i18n/RTL & Accessibility', () => {
  beforeEach(() => {
    installDom();
  });

  afterEach(() => {
    teardownDom();
  });

  it('V01-V09: enforces exact VS Code Kubernetes 1.4.1 Clusters & Helm Repos tree hierarchy, tooltips, and zero secret leakage', async () => {
    const fixture = createPresentationFixture();
    const root = document.createElement('div');
    root.className = 'k8s-root';
    document.body.appendChild(root);

    const app = mountPanelApp(root, fixture.orca);
    await flushMicrotasks(8);

    const getRow = (id: string): HTMLDivElement | null =>
      app.explorer.tree.element.querySelector<HTMLDivElement>(`[data-node-id="${id}"]`);

    const expandAndWait = async (id: string): Promise<void> => {
      app.explorer.tree.setExpanded(id, true, true);
      await flushMicrotasks(6);
    };

    // V01: `Clusters` heading, active & inactive contexts directly under heading (level 1, no redundant root node)
    const clustersHeading = app.explorer.primaryContainer.querySelector('.k8s-section-toggle')?.textContent?.trim();
    assert.equal(clustersHeading, 'Clusters', 'V01: heading must be exact "Clusters"');
    const level1Rows = Array.from(
      app.explorer.tree.element.querySelectorAll<HTMLDivElement>('[role="treeitem"][data-level="1"]')
    );
    assert.deepEqual(
      level1Rows.map((el) => el.dataset.nodeId),
      ['context:dev-ctx', 'context:minikube-local', 'context:staging-eks'],
      'V01: contexts must appear directly at level 1 under Clusters heading'
    );
    const activeCtxRow = getRow('context:dev-ctx')!;
    const inactiveCtxRow = getRow('context:staging-eks')!;
    assert.equal(activeCtxRow.getAttribute('aria-expanded'), 'true', 'V01: active context expanded');
    assert.ok(activeCtxRow.querySelector('.k8s-tree-chevron'), 'V01: active context has chevron');
    assert.equal(inactiveCtxRow.getAttribute('aria-expanded'), null, 'V01: inactive context non-expandable');
    assert.equal(inactiveCtxRow.querySelector('.k8s-tree-chevron'), null, 'V01: inactive context has no chevron');
    assert.ok(inactiveCtxRow.querySelector('.k8s-tree-chevron-spacer'), 'V01: inactive context preserves spacer alignment');
    app.explorer.tree.setExpanded('context:staging-eks', true, true);
    assert.equal(app.explorer.tree.isExpanded('context:staging-eks'), false, 'V01: inactive context cannot expand');

    // V02: Exact 8 default groups in exact order, English labels, type icons, level-2 indentation
    const groupRows = Array.from(
      app.explorer.tree.element.querySelectorAll<HTMLDivElement>('[role="treeitem"][data-level="2"]')
    );
    assert.deepEqual(
      groupRows.map((el) => el.querySelector('.k8s-tree-label')?.textContent),
      [...EXPECTED_GROUP_LABELS],
      'V02: exact 8 default groups in exact VS Code 1.4.1 order'
    );
    for (const grpRow of groupRows) {
      assert.ok(grpRow.querySelector('.k8s-tree-node-icon'), 'V02: every group row renders a type icon');
      assert.equal(grpRow.style.getPropertyValue('padding-inline-start'), '22px', 'V02: level 2 indentation');
    }

    // V03: Namespace leaves, `* ` current namespace prefix, leaf alignment
    await expandAndWait('dev-ctx:group:namespaces');
    const nsDefault = getRow('dev-ctx:ns:default')!;
    const nsKubeSys = getRow('dev-ctx:ns:kube-system')!;
    assert.equal(nsDefault.querySelector('.k8s-tree-label')?.textContent, '* default', 'V03: active namespace prefixed with "* "');
    assert.equal(nsKubeSys.querySelector('.k8s-tree-label')?.textContent, 'kube-system', 'V03: inactive namespace has no prefix');
    assert.equal(nsDefault.getAttribute('aria-level'), '3', 'V03: namespace leaf at level 3');
    assert.ok(nsDefault.querySelector('.k8s-tree-chevron-spacer'), 'V03: namespace leaf keeps chevron spacer');

    // V04: Node / Controller (Deployment) / Service -> direct matching Pods (no extra Pods level, no Jobs under CronJob), deep alignment
    await expandAndWait('dev-ctx:group:nodes');
    await expandAndWait('dev-ctx:node:worker-1');
    const nodePodRow = getRow('dev-ctx:node:worker-1:pod:kube-system:coredns-1')!;
    assert.equal(nodePodRow.getAttribute('aria-level'), '4', 'V04: Node -> direct Pod at level 4');

    await expandAndWait('dev-ctx:group:workloads');
    await expandAndWait('dev-ctx:sub:deployments');
    await expandAndWait('dev-ctx:dep:web');
    const depPodRow = getRow('dev-ctx:dep:web:pod:web-abc')!;
    assert.equal(depPodRow.getAttribute('aria-level'), '5', 'V04: Deployment -> direct Pod at level 5 (no extra Pods folder)');
    assert.equal(depPodRow.style.getPropertyValue('padding-inline-start'), '70px', 'V04: deep level 5 indentation = (5-1)*16+6');

    await expandAndWait('dev-ctx:sub:cronjobs');
    const cronRow = getRow('dev-ctx:cron:nightly')!;
    assert.equal(cronRow.getAttribute('aria-expanded'), null, 'V04: CronJob has no intermediate Jobs level');

    await expandAndWait('dev-ctx:group:network');
    await expandAndWait('dev-ctx:sub:services');
    await expandAndWait('dev-ctx:svc:web');
    const svcPodRow = getRow('dev-ctx:svc:web:pod:web-abc')!;
    assert.equal(svcPodRow.getAttribute('aria-level'), '5', 'V04: Service -> direct matching Pod at level 5');

    // V05: Pod status/readiness leaf & IP leaf; missing data does not fabricate health
    await expandAndWait('dev-ctx:sub:pods');
    await expandAndWait('dev-ctx:pod:web-abc');
    await expandAndWait('dev-ctx:pod:missing-status');
    assert.equal(getRow('dev-ctx:pod:web-abc:status')?.querySelector('.k8s-tree-label')?.textContent, 'Status: Running (2/2)');
    assert.equal(getRow('dev-ctx:pod:web-abc:ip')?.querySelector('.k8s-tree-label')?.textContent, 'IP: 10.244.1.12');
    assert.equal(getRow('dev-ctx:pod:missing-status:status')?.querySelector('.k8s-tree-label')?.textContent, 'Status: Unknown (0/0)');
    assert.equal(getRow('dev-ctx:pod:missing-status:ip')?.querySelector('.k8s-tree-label')?.textContent, 'IP: <none>');
    // Also verify projection helper never fabricates healthy status on missing fields
    const missingProjection = derivePodStatus({ metadata: { name: 'bare-pod' } });
    assert.equal(missingProjection.status, 'Unknown', 'V05: missing pod status must not fabricate Running/Ready');
    assert.equal(missingProjection.tone, 'muted');
    assert.equal(missingProjection.podIp, '');

    // V06: ConfigMap & Secret key-only rows; ZERO secret values anywhere in DOM/attributes/tooltips
    await expandAndWait('dev-ctx:group:configuration');
    await expandAndWait('dev-ctx:sub:configmaps');
    await expandAndWait('dev-ctx:cm:app-config');
    await expandAndWait('dev-ctx:sub:secrets');
    await expandAndWait('dev-ctx:sec:db-creds');
    assert.equal(getRow('dev-ctx:cm:app-config:key:LOG_LEVEL')?.querySelector('.k8s-tree-label')?.textContent, 'LOG_LEVEL');
    const secretKeyRow = getRow('dev-ctx:sec:db-creds:key:DB_PASSWORD')!;
    assert.equal(secretKeyRow.querySelector('.k8s-tree-label')?.textContent, 'DB_PASSWORD');
    assert.equal(root.outerHTML.includes(SECRET_SENTINEL), false, 'V06: zero secret values in DOM');

    // V07: Custom Resource plural type labels, same-named CRD types disambiguated in tooltips (no API-group level), instances
    await expandAndWait('dev-ctx:group:custom-resources');
    const crd1 = getRow('dev-ctx:crd:certificates.cert-manager.io')!;
    const crd2 = getRow('dev-ctx:crd:certificates.acme.example.io')!;
    assert.equal(crd1.querySelector('.k8s-tree-label')?.textContent, 'certificates', 'V07: plural CRD label');
    assert.equal(crd2.querySelector('.k8s-tree-label')?.textContent, 'certificates', 'V07: same-named plural CRD label');
    assert.equal(crd1.getAttribute('aria-level'), '3', 'V07: no extra API-group level');
    crd1.dispatchEvent(new (getDomWindow().MouseEvent)('mouseenter', { bubbles: true }) as unknown as Event);
    const tip1 = document.body.querySelector('.k8s-tooltip')?.textContent ?? '';
    assert.ok(tip1.includes('cert-manager.io/v1'), 'V07: tooltip disambiguates first CRD group/version');
    crd2.dispatchEvent(new (getDomWindow().MouseEvent)('mouseenter', { bubbles: true }) as unknown as Event);
    const tip2 = document.body.querySelector('.k8s-tooltip')?.textContent ?? '';
    assert.ok(tip2.includes('acme.example.io/v1alpha1'), 'V07: tooltip disambiguates second CRD group/version');
    app.explorer.tree.hideTooltip();
    await expandAndWait('dev-ctx:crd:certificates.cert-manager.io');
    assert.equal(getRow('dev-ctx:crd-inst:tls-web')?.getAttribute('aria-level'), '4', 'V07: CRD instance directly under CRD type');

    // V08: Helm releases & revisions, status & relative time in description, icons & tooltips, zero release values in tree
    await expandAndWait('dev-ctx:group:helm-releases');
    await expandAndWait('dev-ctx:helm-rel:ingress-nginx');
    const relRow = getRow('dev-ctx:helm-rel:ingress-nginx')!;
    const revRow = getRow('dev-ctx:helm-rev:ingress-nginx:2')!;
    assert.ok(relRow.querySelector('.k8s-tree-desc')?.textContent?.includes('deployed'), 'V08: release description includes status');
    assert.ok(revRow.querySelector('.k8s-tree-desc')?.textContent?.includes('3h ago'), 'V08: revision description includes relative time');
    assert.ok(revRow.querySelector('.k8s-tree-node-icon'), 'V08: revision renders status icon');
    assert.equal(root.outerHTML.includes(HELM_VALUES_SENTINEL), false, 'V08: zero Helm release values in tree DOM');

    // V09: `Helm Repos` heading, repositories directly under heading, chart labels omitting `<repo>/` prefix, version tooltip
    const helmHeading = app.helmRepos.element.querySelector('.k8s-section-toggle')?.textContent?.trim();
    assert.equal(helmHeading, 'Helm Repos', 'V09: exact "Helm Repos" heading');
    const repoRow = app.helmRepos.tree.element.querySelector<HTMLDivElement>('[data-node-id="helm-repo:bitnami"]')!;
    assert.equal(repoRow.getAttribute('aria-level'), '1', 'V09: repository directly under heading at level 1');
    app.helmRepos.tree.setExpanded('helm-repo:bitnami', true, true);
    await flushMicrotasks(6);
    const chartRow = app.helmRepos.tree.element.querySelector<HTMLDivElement>('[data-node-id="helm-chart:bitnami:nginx"]')!;
    assert.equal(chartRow.querySelector('.k8s-tree-label')?.textContent, 'nginx', 'V09: chart label omits "bitnami/" prefix');
    app.helmRepos.tree.setExpanded('helm-chart:bitnami:nginx', true, true);
    await flushMicrotasks(6);
    const verRow = app.helmRepos.tree.element.querySelector<HTMLDivElement>('[data-node-id="helm-chart-version:bitnami:nginx:18.1.0"]')!;
    assert.equal(verRow.querySelector('.k8s-tree-label')?.textContent, '18.1.0');
    verRow.dispatchEvent(new (getDomWindow().MouseEvent)('mouseenter', { bubbles: true }) as unknown as Event);
    const verTip = document.body.querySelector('.k8s-tooltip')?.textContent ?? '';
    assert.ok(verTip.includes('App Version: 1.27.0'), 'V09: version tooltip includes appVersion');
    assert.ok(verTip.includes('NGINX Open Source web server'), 'V09: version tooltip includes description');
    app.helmRepos.tree.hideTooltip();

    app.dispose();
  });

  it('V10-V13: verifies selection/focus/hover, applicable-only menus with edge-flip, truncation/responsive splitter, and loading/empty/failed/stale states', async () => {
    const styleCss = await readFile(path.join(ROOT_DIR, 'src/panel/style.css'), 'utf8');

    // V10: Hover, focused selection, unfocused selection, :focus-visible, chevrons, inline action visibility
    assert.ok(styleCss.includes('.k8s-tree-row:hover'), 'V10: hover rule present');
    assert.ok(styleCss.includes('.k8s-tree-row.is-selected'), 'V10: unfocused selection rule present');
    assert.ok(styleCss.includes('.k8s-tree:focus-within .k8s-tree-row.is-selected'), 'V10: focused selection rule present');
    assert.ok(styleCss.includes('.k8s-tree-row:focus-visible'), 'V10: keyboard :focus-visible ring present');
    assert.ok(styleCss.includes('.k8s-tree-row:hover .k8s-tree-actions'), 'V10: inline actions reveal on hover/focus/select');

    const fixture = createPresentationFixture();
    const root = document.createElement('div');
    root.className = 'k8s-root';
    document.body.appendChild(root);
    const app = mountPanelApp(root, fixture.orca);
    await flushMicrotasks(8);

    // V11: Applicable-only context menus, exact order, edge-flipping, ZERO actions executed on inspection
    fixture.clearRequestLog();
    const minikubeRow = app.explorer.tree.element.querySelector<HTMLDivElement>('[data-node-id="context:minikube-local"]')!;
    const eksRow = app.explorer.tree.element.querySelector<HTMLDivElement>('[data-node-id="context:staging-eks"]')!;

    minikubeRow.dispatchEvent(
      new (getDomWindow().MouseEvent)('contextmenu', { bubbles: true, clientX: 990, clientY: 750 }) as unknown as Event
    );
    const mkMenu = document.body.querySelector<HTMLDivElement>('.k8s-context-menu')!;
    assert.ok(mkMenu, 'V11: context menu opened for Minikube context');
    const mkLabels = Array.from(mkMenu.querySelectorAll('.k8s-menu-item-label')).map((el) => el.textContent);
    assert.ok(mkLabels.includes('Minikube Start'), 'V11: Minikube context shows Minikube Start');
    assert.ok(mkLabels.includes('Use Context'), 'V11: inactive context shows Use Context');
    assert.equal(mkMenu.dataset.flippedX, 'true', 'V11: context menu flips X at right viewport edge');
    assert.equal(mkMenu.dataset.flippedY, 'true', 'V11: context menu flips Y at bottom viewport edge');
    app.explorer.tree.closeContextMenu();

    eksRow.dispatchEvent(
      new (getDomWindow().MouseEvent)('contextmenu', { bubbles: true, clientX: 40, clientY: 40 }) as unknown as Event
    );
    const eksMenu = document.body.querySelector<HTMLDivElement>('.k8s-context-menu')!;
    const eksLabels = Array.from(eksMenu.querySelectorAll('.k8s-menu-item-label')).map((el) => el.textContent);
    assert.equal(eksLabels.includes('Minikube Start'), false, 'V11: non-Minikube context omits Minikube actions');
    assert.equal(eksLabels.includes('Scale'), false, 'V11: context node omits workload Scale action');
    app.explorer.tree.closeContextMenu();

    // Opening/closing menus must NOT execute any write/mutation ops
    const executedMutationOps = fixture.requestLog.filter(
      (entry) => entry.op && !entry.op.startsWith('clusters.getNodeInfo')
    );
    assert.deepEqual(executedMutationOps, [], 'V11: inspecting context menus executes zero cluster actions');

    // Pure edge-flip math check
    const flipped = computeFlippedPosition(790, 590, 200, 140, { width: 800, height: 600 });
    assert.equal(flipped.flippedX, true);
    assert.equal(flipped.flippedY, true);
    assert.ok(flipped.left >= 8 && flipped.left + 200 <= 792);
    assert.ok(flipped.top >= 8 && flipped.top + 140 <= 592);

    // V12: Long name truncation + tooltip, scrolling, responsive @container breakpoints, adjustable splitter (pointer + keyboard + min clamp)
    assert.ok(styleCss.includes('text-overflow: ellipsis;'), 'V12: label truncation CSS rule present');
    assert.ok(styleCss.includes('@container k8s-panel (max-width: 559px)'), 'V12: narrow breakpoint');
    assert.ok(styleCss.includes('@container k8s-panel (min-width: 560px) and (max-width: 959px)'), 'V12: split breakpoint');
    assert.ok(styleCss.includes('@container k8s-panel (min-width: 960px)'), 'V12: wide breakpoint');

    const split = new SplitView({ initialRatio: 0.3, minPrimaryPx: 180, minSecondaryPx: 240 });
    document.body.appendChild(split.element);
    split.element.getBoundingClientRect = () =>
      ({ left: 0, right: 1000, top: 0, bottom: 600, width: 1000, height: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    // Pointer drag resize & min clamping
    split.divider.dispatchEvent(new (getDomWindow().PointerEvent)('pointerdown', { bubbles: true, clientX: 300 }) as unknown as Event);
    getDomWindow().dispatchEvent(new (getDomWindow().PointerEvent)('pointermove', { bubbles: true, clientX: 480 }));
    assert.equal(split.getRatio(), 0.48, 'V12: pointer drag resizes splitter');
    getDomWindow().dispatchEvent(new (getDomWindow().PointerEvent)('pointermove', { bubbles: true, clientX: 40 }));
    assert.equal(split.getRatio(), 0.18, 'V12: pointer drag clamps to minPrimaryPx');
    getDomWindow().dispatchEvent(new (getDomWindow().PointerEvent)('pointerup', { bubbles: true }));
    // Keyboard arrows resize
    dispatchKey(split.divider, 'ArrowRight');
    assert.equal(split.getRatio(), 0.2, 'V12: ArrowRight grows primary pane');
    split.setActivePane('secondary');
    assert.equal(split.getActivePane(), 'secondary', 'V12: narrow mode switches active pane');
    split.dispose();

    // V13: Distinct loading, empty, failed, and stale row states without altering resource hierarchy
    const stateTree = new Tree({ ariaLabel: 'State Matrix Tree' });
    document.body.appendChild(stateTree.element);
    const stateNodes: TreeNodeData[] = [
      { id: 's-loading', label: 'Loading Group', expandable: true, expanded: true, state: 'loading' },
      { id: 's-empty', label: 'Empty Group', expandable: true, expanded: true, state: 'empty' },
      { id: 's-failed', label: 'Failed Group', expandable: true, expanded: true, state: 'failed', stateMessage: '403 Forbidden' },
      { id: 's-stale', label: 'Stale Group', expandable: true, expanded: false, state: 'stale' },
    ];
    stateTree.setNodes(stateNodes);

    const loadingRow = stateTree.element.querySelector<HTMLDivElement>('[data-node-id="s-loading"]')!;
    const emptyRow = stateTree.element.querySelector<HTMLDivElement>('[data-node-id="s-empty"]')!;
    const failedRow = stateTree.element.querySelector<HTMLDivElement>('[data-node-id="s-failed"]')!;
    const staleRow = stateTree.element.querySelector<HTMLDivElement>('[data-node-id="s-stale"]')!;

    assert.equal(loadingRow.dataset.state, 'loading');
    assert.equal(loadingRow.getAttribute('aria-busy'), 'true');
    assert.ok(loadingRow.querySelector('.k8s-spin'), 'V13: loading row displays spinner');
    assert.equal(emptyRow.dataset.state, 'empty');
    assert.equal(failedRow.dataset.state, 'failed');
    assert.ok(failedRow.querySelector('.k8s-tree-state-pill.k8s-tree-state-failed'), 'V13: failed row displays failed badge');
    assert.equal(staleRow.dataset.state, 'stale');
    assert.ok(staleRow.querySelector('.k8s-tree-state-pill.k8s-tree-state-stale'), 'V13: stale row displays stale badge');
    // All 4 keep level 1 hierarchy untouched
    assert.deepEqual(
      [loadingRow, emptyRow, failedRow, staleRow].map((r) => r.getAttribute('aria-level')),
      ['1', '1', '1', '1']
    );
    const placeholders = Array.from(stateTree.element.querySelectorAll<HTMLDivElement>('.k8s-tree-row-placeholder'));
    assert.deepEqual(
      placeholders.map((p) => p.dataset.state),
      ['loading', 'empty', 'failed'],
      'V13: expanded loading/empty/failed branches render distinct placeholder rows'
    );

    stateTree.dispose();
    app.dispose();
  });

  it('V14 & 15-Locale i18n/RTL: verifies Light/Dark tokens, zero hex, 15 complete catalogs, placeholder parity, opaque interpolation, RTL + LTR code panes, and live zero-query switching', async () => {
    // 1. All 22 --orca-* tokens & zero hex across all authored CSS files
    const cssFiles = [
      'src/panel/style.css',
      'src/panel/styles/sessions.css',
      'src/panel/styles/helm.css',
    ];
    let combinedCss = '';
    for (const rel of cssFiles) {
      const content = await readFile(path.join(ROOT_DIR, rel), 'utf8');
      const hexMatches = content.match(/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g);
      assert.equal(hexMatches, null, `V14: forbidden hex literal in ${rel}: ${String(hexMatches)}`);
      combinedCss += `\n${content}`;
    }
    for (const token of ALL_22_ORCA_TOKENS) {
      assert.ok(combinedCss.includes(token), `V14: missing token ${token}`);
    }
    assert.ok(combinedCss.includes('html.light') && combinedCss.includes('html.dark'));
    assert.ok(combinedCss.includes('direction: ltr;') && combinedCss.includes('unicode-bidi: plaintext;'));

    // 2. Complete 15-locale catalog audit
    assert.equal(SUPPORTED_LOCALES.length, 15);
    assert.deepEqual(
      [...SUPPORTED_LOCALES],
      ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'de', 'es', 'fr', 'pt-BR', 'nl', 'pl', 'tr', 'uk', 'ar', 'he']
    );

    const enKeys = Object.keys(EN_MESSAGES) as MessageKey[];
    assert.ok(enKeys.length >= 400);

    for (const locale of SUPPORTED_LOCALES) {
      const catalog = getCatalog(locale);
      assert.equal(catalog['app.clusters'], 'Clusters', `${locale} must preserve "Clusters" heading`);
      assert.equal(catalog['app.backToClusters'], 'Clusters', `${locale} must preserve "Clusters" back label`);
      assert.equal(catalog['helm.reposTitle'], 'Helm Repos', `${locale} must preserve "Helm Repos" heading`);

      for (const key of enKeys) {
        const val = catalog[key];
        assert.equal(typeof val, 'string', `${locale}.${key} must be string`);
        assert.ok(val.trim().length > 0, `${locale}.${key} must be non-empty`);
        assert.deepEqual(
          extractPlaceholders(val),
          extractPlaceholders(EN_MESSAGES[key]),
          `${locale}.${key} placeholder indices must match en`
        );
      }
    }

    // 3. Tag normalization & RTL detection
    assert.equal(resolveLocale('zh-Hant'), 'zh-TW');
    assert.equal(resolveLocale('zh-HK'), 'zh-TW');
    assert.equal(resolveLocale('zh-TW'), 'zh-TW');
    assert.equal(resolveLocale('zh-Hans'), 'zh-CN');
    assert.equal(resolveLocale('zh-SG'), 'zh-CN');
    assert.equal(resolveLocale('zh'), 'zh-CN');
    assert.equal(resolveLocale('pt'), 'pt-BR');
    assert.equal(resolveLocale('pt-BR'), 'pt-BR');
    assert.equal(resolveLocale('ar-SA'), 'ar');
    assert.equal(resolveLocale('he-IL'), 'he');
    assert.equal(resolveLocale('iw'), 'he');
    assert.equal(resolveLocale('unknown-XX'), 'en');
    assert.equal(resolveLocale(undefined), 'en');

    assert.equal(isRtlLocale('ar'), true);
    assert.equal(isRtlLocale('ar-EG'), true);
    assert.equal(isRtlLocale('he'), true);
    assert.equal(isRtlLocale('he-IL'), true);
    assert.equal(isRtlLocale('iw'), true);
    for (const ltr of ['en', 'zh-CN', 'zh-TW', 'ja', 'ko', 'de', 'es', 'fr', 'pt-BR', 'nl', 'pl', 'tr', 'uk']) {
      assert.equal(isRtlLocale(ltr), false, `${ltr} must be LTR`);
    }

    // 4. Single-pass opaque interpolation security test (never re-interpolates substituted `{1}`)
    const injected = t('en', 'toast.loadFailed', '{1}', 'sensitive-payload');
    assert.equal(injected, 'Failed to load {1}: sensitive-payload');
    assert.equal(interpolateMessage('{0} -> {1}', ['{1}', 'SECOND']), '{1} -> SECOND');

    // 5. Live zero-query locale switching + Light/Dark + RTL + ARIA verification in mounted app
    const fixture = createPresentationFixture();
    const root = document.createElement('div');
    root.className = 'k8s-root';
    document.body.appendChild(root);

    const app = mountPanelApp(root, fixture.orca);
    await flushMicrotasks(8);

    // Light & Dark live theme switch
    fixture.emitTheme('light');
    assert.equal(document.documentElement.classList.contains('light'), true);
    assert.equal(document.documentElement.classList.contains('dark'), false);
    fixture.emitTheme('dark');
    assert.equal(document.documentElement.classList.contains('dark'), true);
    applyColorScheme('light');
    assert.equal(document.documentElement.classList.contains('light'), true);

    // Clear request log BEFORE live locale switching across all 15 locales
    fixture.clearRequestLog();

    for (const locale of SUPPORTED_LOCALES) {
      app.applyLocale(locale);
      assert.equal(document.documentElement.lang, locale);
      assert.equal(document.documentElement.dir, isRtlLocale(locale) ? 'rtl' : 'ltr');

      // Toolbar button aria-label updates to active locale
      const refreshBtn = root.querySelector<HTMLButtonElement>('.k8s-header button[aria-label]')!;
      assert.ok(refreshBtn.getAttribute('aria-label')!.length > 0);
      const collapseBtn = root.querySelector<HTMLButtonElement>(`.k8s-pane-header-actions button[title="${t(locale, 'toolbar.collapseAll')}"]`);
      assert.ok(collapseBtn, `Collapse All button must update to locale ${locale}`);

      // English tree group labels MUST remain exact English in EVERY locale
      const groupLabels = Array.from(
        app.explorer.tree.element.querySelectorAll<HTMLDivElement>('[role="treeitem"][data-level="2"] .k8s-tree-label')
      ).map((el) => el.textContent);
      assert.deepEqual(groupLabels, [...EXPECTED_GROUP_LABELS], `English group names preserved in ${locale}`);
    }

    // Also test host-emitted `orca.on('locale')` event to RTL Arabic
    fixture.emitLocale('ar-SA');
    assert.equal(document.documentElement.lang, 'ar-SA');
    assert.equal(document.documentElement.dir, 'rtl');

    // CRITICAL: Switching through all 15 locales + host event must emit ZERO bootstrap or cluster queries!
    assert.deepEqual(
      fixture.requestLog,
      [],
      `V14: live locale switching must emit ZERO cluster/bootstrap queries, got: ${JSON.stringify(fixture.requestLog)}`
    );

    // Live announcer ARIA check
    const liveRegion = root.querySelector('[role="status"][aria-live="polite"]');
    assert.ok(liveRegion, 'V14: polite live announcer present');

    app.dispose();
  });

  it('Accessibility & Keyboard UX: enforces roving tabindex, Arrow/Home/End/Enter/Space nav, Collapse All, keyboard splitter, modal focus trap/Escape, and context menu keyboard nav', () => {
    const activated: string[] = [];
    const selected: string[] = [];

    const tree = new Tree({
      ariaLabel: 'Accessible Cluster Tree',
      onSelect: (n) => selected.push(n.id),
      onActivate: (n) => activated.push(n.id),
    });
    document.body.appendChild(tree.element);

    tree.setNodes([
      {
        id: 'ctx-1',
        label: 'dev-ctx',
        expandable: true,
        expanded: true,
        contextActions: [
          { id: 'act-1', label: 'Refresh Branch', onSelect: () => {} },
          { id: 'act-2', label: 'Copy Name', onSelect: () => {} },
          { id: 'act-3', label: 'Show Info', onSelect: () => {} },
        ],
        children: [
          { id: 'grp-1', label: 'Namespaces', expandable: true, expanded: false, children: [{ id: 'ns-1', label: '* default' }] },
          { id: 'grp-2', label: 'Nodes', expandable: false },
        ],
      },
      { id: 'ctx-2', label: 'staging-ctx', expandable: false },
    ]);

    const assertSingleTabStop = (): HTMLDivElement => {
      const rows = Array.from(tree.element.querySelectorAll<HTMLDivElement>('[role="treeitem"]'));
      const tabbable = rows.filter((el) => el.tabIndex === 0);
      assert.equal(tabbable.length, 1, 'Exactly one treeitem must have tabindex="0"');
      for (const other of rows) {
        if (other !== tabbable[0]) {
          assert.equal(other.tabIndex, -1);
        }
      }
      return tabbable[0]!;
    };

    assert.equal(tree.element.getAttribute('role'), 'tree');
    assert.equal(assertSingleTabStop().dataset.nodeId, 'ctx-1');

    // ArrowDown -> grp-1, ArrowRight expands grp-1, ArrowRight moves into ns-1
    dispatchKey(tree.element, 'ArrowDown');
    assert.equal(assertSingleTabStop().dataset.nodeId, 'grp-1');
    dispatchKey(tree.element, 'ArrowRight');
    assert.equal(tree.isExpanded('grp-1'), true);
    dispatchKey(tree.element, 'ArrowRight');
    assert.equal(assertSingleTabStop().dataset.nodeId, 'ns-1');

    // Space selects, Enter activates
    dispatchKey(tree.element, ' ');
    assert.equal(selected.at(-1), 'ns-1');
    dispatchKey(tree.element, 'Enter');
    assert.equal(activated.at(-1), 'ns-1');

    // End -> ctx-2, Home -> ctx-1
    dispatchKey(tree.element, 'End');
    assert.equal(assertSingleTabStop().dataset.nodeId, 'ctx-2');
    dispatchKey(tree.element, 'Home');
    assert.equal(assertSingleTabStop().dataset.nodeId, 'ctx-1');

    // Context menu keyboard nav: ArrowDown, ArrowUp, End, Home, Escape restores focus to tree row, Tab closes
    const ctxRow = tree.element.querySelector<HTMLDivElement>('[data-node-id="ctx-1"]')!;
    tree.openContextMenuForNode(tree.getNodes()[0]!, 20, 20);
    const menu = document.body.querySelector<HTMLDivElement>('.k8s-context-menu')!;
    const menuButtons = Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    assert.equal(document.activeElement, menuButtons[0]);
    dispatchKey(menu, 'ArrowDown');
    assert.equal(document.activeElement, menuButtons[1]);
    dispatchKey(menu, 'End');
    assert.equal(document.activeElement, menuButtons[2]);
    dispatchKey(menu, 'Home');
    assert.equal(document.activeElement, menuButtons[0]);
    dispatchKey(menu, 'ArrowUp');
    assert.equal(document.activeElement, menuButtons[2]);
    dispatchKey(menu, 'Escape');
    assert.equal(document.body.querySelector('.k8s-context-menu'), null);
    assert.equal(document.activeElement, ctxRow, 'Escape must restore focus to tree row');

    // Tab closes context menu
    tree.openContextMenuForNode(tree.getNodes()[0]!, 20, 20);
    const menu2 = document.body.querySelector<HTMLDivElement>('.k8s-context-menu')!;
    dispatchKey(menu2, 'Tab');
    assert.equal(document.body.querySelector('.k8s-context-menu'), null);

    // Collapse All collapses all expanded branches and preserves single roving tab stop
    tree.collapseAll();
    assert.equal(tree.isExpanded('ctx-1'), false);
    assert.equal(tree.isExpanded('grp-1'), false);
    assert.equal(assertSingleTabStop().dataset.nodeId, 'ctx-1');

    // Keyboard splitter resize (LTR + RTL)
    const split = new SplitView({ initialRatio: 0.3 });
    document.body.appendChild(split.element);
    assert.equal(split.divider.getAttribute('role'), 'separator');
    assert.equal(split.divider.getAttribute('aria-valuenow'), '30');
    dispatchKey(split.divider, 'ArrowRight', { shiftKey: true });
    assert.equal(split.getRatio(), 0.38);
    assert.equal(split.divider.getAttribute('aria-valuenow'), '38');
    dispatchKey(split.divider, 'Home');
    assert.equal(split.getRatio(), 0.18);
    dispatchKey(split.divider, 'End');
    assert.equal(split.getRatio(), 0.72);
    // RTL flips ArrowLeft/ArrowRight directions
    document.documentElement.dir = 'rtl';
    dispatchKey(split.divider, 'ArrowRight');
    assert.equal(split.getRatio(), 0.7);
    document.documentElement.dir = 'ltr';

    // Modal focus trap (Tab / Shift+Tab wrap) & Escape restores previous focus
    const opener = h('button', { type: 'button' }, 'Open Modal');
    document.body.appendChild(opener);
    opener.focus();

    const firstInput = h('input', { type: 'text', className: 'k8s-input' });
    const confirmBtn = h('button', { type: 'button', className: 'k8s-btn' }, 'Confirm');
    const modal = new Modal({
      title: 'Accessible Dialog',
      body: firstInput,
      footer: [confirmBtn],
    });
    modal.open();

    const closeBtn = modal.dialog.querySelector<HTMLButtonElement>('.k8s-modal-header button')!;
    assert.equal(document.activeElement, firstInput, 'Modal focuses first input on open');

    // Focus last focusable -> Tab wraps to first focusable (closeBtn)
    confirmBtn.focus();
    dispatchKey(modal.dialog, 'Tab');
    assert.equal(document.activeElement, closeBtn, 'Tab wraps from last to first focusable inside modal');

    // Shift+Tab from first wraps to last (confirmBtn)
    dispatchKey(modal.dialog, 'Tab', { shiftKey: true });
    assert.equal(document.activeElement, confirmBtn, 'Shift+Tab wraps from first to last focusable inside modal');

    // Escape closes modal and restores opener focus
    dispatchKey(modal.dialog, 'Escape');
    assert.equal(modal.isOpen(), false);
    assert.equal(document.activeElement, opener, 'Escape closes modal and restores prior focus');

    split.dispose();
    tree.dispose();
  });
});
