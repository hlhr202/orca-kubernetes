import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IMAGES_DIR = path.join(ROOT_DIR, 'images');

const DARK_TOKENS = `
  --orca-background: #0d0e11;
  --orca-foreground: #e6e7ec;
  --orca-card: #131419;
  --orca-card-foreground: #e6e7ec;
  --orca-popover: #181a20;
  --orca-popover-foreground: #e6e7ec;
  --orca-primary: #7c8aff;
  --orca-primary-foreground: #0b0c10;
  --orca-secondary: #1c1e26;
  --orca-secondary-foreground: #dcdee6;
  --orca-muted: #1b1d24;
  --orca-muted-foreground: #8b8f9e;
  --orca-accent: #232631;
  --orca-accent-foreground: #f4f5f8;
  --orca-destructive: #ef5b5b;
  --orca-destructive-foreground: #ffffff;
  --orca-border: rgba(255, 255, 255, 0.09);
  --orca-input: rgba(255, 255, 255, 0.12);
  --orca-ring: #7c8aff;
  --orca-radius: 6px;
  --orca-font-sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --orca-font-mono: "JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace;
`;

const LIGHT_TOKENS = `
  --orca-background: #f8f9fb;
  --orca-foreground: #14161c;
  --orca-card: #ffffff;
  --orca-card-foreground: #14161c;
  --orca-popover: #ffffff;
  --orca-popover-foreground: #14161c;
  --orca-primary: #4f5de8;
  --orca-primary-foreground: #ffffff;
  --orca-secondary: #eef0f5;
  --orca-secondary-foreground: #1c1f28;
  --orca-muted: #f0f2f6;
  --orca-muted-foreground: #616675;
  --orca-accent: #e6e9f2;
  --orca-accent-foreground: #14161c;
  --orca-destructive: #d93838;
  --orca-destructive-foreground: #ffffff;
  --orca-border: rgba(20, 22, 28, 0.11);
  --orca-input: rgba(20, 22, 28, 0.14);
  --orca-ring: #4f5de8;
  --orca-radius: 6px;
  --orca-font-sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --orca-font-mono: "JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace;
`;

const DEPLOYMENT_LIVE_YAML = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout-api
  namespace: commerce
  uid: uid-dep-checkout-api
  resourceVersion: "482910"
  labels:
    app.kubernetes.io/name: checkout-api
    app.kubernetes.io/part-of: acme-shop
    tier: core
spec:
  replicas: 3
  revisionHistoryLimit: 5
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 0
  selector:
    matchLabels:
      app: checkout-api
  template:
    metadata:
      labels:
        app: checkout-api
        tier: core
    spec:
      serviceAccountName: checkout-api
      containers:
        - name: checkout
          image: ghcr.io/acme-shop/checkout-api:v3.14.2
          ports:
            - name: http
              containerPort: 8080
              protocol: TCP
            - name: metrics
              containerPort: 9090
              protocol: TCP
          env:
            - name: LOG_LEVEL
              value: info
            - name: CURRENCY_CACHE_TTL
              value: "300s"
          resources:
            requests:
              cpu: 250m
              memory: 512Mi
            limits:
              cpu: "1"
              memory: 1Gi
          readinessProbe:
            httpGet:
              path: /healthz
              port: http
            periodSeconds: 10
        - name: otel-sidecar
          image: ghcr.io/open-telemetry/collector:0.114.0
          resources:
            requests:
              cpu: 50m
              memory: 128Mi
status:
  observedGeneration: 14
  replicas: 3
  updatedReplicas: 3
  readyReplicas: 3
  availableReplicas: 3`;

const DEPLOYMENT_DRAFT_YAML = DEPLOYMENT_LIVE_YAML
  .replace('replicas: 3', 'replicas: 4')
  .replace('ghcr.io/acme-shop/checkout-api:v3.14.2', 'ghcr.io/acme-shop/checkout-api:v3.15.0')
  .replace('value: "300s"', 'value: "600s"\n            - name: ENABLE_EXPRESS_CHECKOUT\n              value: "true"')
  .replace('cpu: "1"', 'cpu: "1500m"')
  .replace('memory: 1Gi', 'memory: 2Gi');

const DEMO_DATA = {
  identityEpoch: 'k8s-demo-epoch-01',
  settings: {
    kubeconfigPath: '',
    kubectlPath: '',
    helmPath: '',
    readOnlyMode: false,
    suppressKubeconfigWarnings: false,
    autoRefreshSeconds: 0,
    enableWatchStream: true,
    statusBarEnabled: true,
    notifyOnWorkloadFailure: false,
  },
  contexts: [
    {
      name: 'prod-us-east',
      cluster: 'eks-prod-us-east-1',
      user: 'platform-sre',
      namespace: 'commerce',
      isCurrent: true,
      server: 'https://api.prod-us-east.acme-shop.internal:6443',
      isMinikube: false,
    },
    {
      name: 'staging-eu-west',
      cluster: 'gke-staging-eu-west1',
      user: 'platform-sre',
      namespace: 'commerce',
      isCurrent: false,
      server: 'https://api.staging-eu.acme-shop.internal:6443',
      isMinikube: false,
    },
    {
      name: 'minikube',
      cluster: 'minikube',
      user: 'minikube',
      namespace: 'default',
      isCurrent: false,
      server: 'https://127.0.0.1:54433',
      isMinikube: true,
    },
  ],
  rootNodes: [
    {
      id: 'context:prod-us-east',
      kind: 'context',
      label: 'prod-us-east',
      description: 'commerce',
      tooltip: 'Active context: prod-us-east (namespace: commerce)',
      icon: 'cluster',
      tone: 'ready',
      expandable: true,
      expanded: true,
      context: 'prod-us-east',
      namespace: 'commerce',
      copyValue: 'prod-us-east',
      actions: ['refreshBranch', 'clusterInfo', 'showEvents', 'dashboard', 'copyName', 'showInfo'],
      children: [
        {
          id: 'group:prod-us-east:namespaces',
          kind: 'group',
          label: 'Namespaces',
          icon: 'namespace',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Namespaces',
          actions: ['refreshBranch'],
        },
        {
          id: 'group:prod-us-east:nodes',
          kind: 'group',
          label: 'Nodes',
          icon: 'node',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Nodes',
          actions: ['refreshBranch'],
        },
        {
          id: 'group:prod-us-east:workloads',
          kind: 'group',
          label: 'Workloads',
          icon: 'workload',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Workloads',
          actions: ['refreshBranch'],
        },
        {
          id: 'group:prod-us-east:network',
          kind: 'group',
          label: 'Network',
          icon: 'network',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Network',
          actions: ['refreshBranch'],
        },
        {
          id: 'group:prod-us-east:storage',
          kind: 'group',
          label: 'Storage',
          icon: 'storage',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Storage',
          actions: ['refreshBranch'],
        },
        {
          id: 'group:prod-us-east:configuration',
          kind: 'group',
          label: 'Configuration',
          icon: 'config',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Configuration',
          actions: ['refreshBranch'],
        },
        {
          id: 'group:prod-us-east:custom-resources',
          kind: 'group',
          label: 'Custom Resources',
          icon: 'crd',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Custom Resources',
          actions: ['refreshBranch'],
        },
        {
          id: 'group:prod-us-east:helm-releases',
          kind: 'group',
          label: 'Helm Releases',
          icon: 'helm',
          expandable: true,
          context: 'prod-us-east',
          namespace: 'commerce',
          copyValue: 'Helm Releases',
          actions: ['refreshBranch'],
        },
      ],
    },
    {
      id: 'context:staging-eu-west',
      kind: 'context',
      label: 'staging-eu-west',
      description: 'commerce',
      tooltip: 'Inactive context: staging-eu-west (Use Context to switch)',
      icon: 'cluster',
      expandable: false,
      context: 'staging-eu-west',
      namespace: 'commerce',
      copyValue: 'staging-eu-west',
      actions: ['useContext', 'deleteContext', 'copyName', 'showInfo'],
    },
    {
      id: 'context:minikube',
      kind: 'context',
      label: 'minikube',
      description: 'default',
      tooltip: 'Inactive Minikube context: minikube',
      icon: 'cluster',
      expandable: false,
      context: 'minikube',
      namespace: 'default',
      copyValue: 'minikube',
      actions: ['useContext', 'minikubeStatus', 'minikubeStart', 'minikubeStop', 'copyName', 'showInfo'],
    },
  ],
  branches: {
    'group:prod-us-east:namespaces': [
      {
        id: 'ns:prod-us-east:commerce',
        kind: 'namespace',
        label: '* commerce',
        tooltip: 'Active namespace: commerce',
        icon: 'namespace',
        tone: 'ready',
        expandable: false,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'commerce',
        resource: { group: '', version: 'v1', plural: 'namespaces', kind: 'Namespace', name: 'commerce', uid: 'uid-ns-commerce' },
        actions: ['load', 'describe', 'showEvents', 'copyName', 'showInfo'],
      },
      {
        id: 'ns:prod-us-east:kube-system',
        kind: 'namespace',
        label: 'kube-system',
        tooltip: 'Namespace: kube-system',
        icon: 'namespace',
        expandable: false,
        context: 'prod-us-east',
        namespace: 'kube-system',
        copyValue: 'kube-system',
        resource: { group: '', version: 'v1', plural: 'namespaces', kind: 'Namespace', name: 'kube-system', uid: 'uid-ns-ks' },
        actions: ['useNamespace', 'load', 'describe', 'copyName', 'showInfo'],
      },
      {
        id: 'ns:prod-us-east:monitoring',
        kind: 'namespace',
        label: 'monitoring',
        tooltip: 'Namespace: monitoring',
        icon: 'namespace',
        expandable: false,
        context: 'prod-us-east',
        namespace: 'monitoring',
        copyValue: 'monitoring',
        resource: { group: '', version: 'v1', plural: 'namespaces', kind: 'Namespace', name: 'monitoring', uid: 'uid-ns-mon' },
        actions: ['useNamespace', 'load', 'describe', 'copyName', 'showInfo'],
      },
    ],
    'group:prod-us-east:workloads': [
      {
        id: 'cat:prod-us-east:deployments',
        kind: 'category',
        label: 'Deployments',
        icon: 'deployment',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'Deployments',
        actions: ['refreshBranch', 'get', 'addWatch'],
      },
      {
        id: 'cat:prod-us-east:statefulsets',
        kind: 'category',
        label: 'StatefulSets',
        icon: 'workload',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'StatefulSets',
        actions: ['refreshBranch', 'get'],
      },
      {
        id: 'cat:prod-us-east:daemonsets',
        kind: 'category',
        label: 'DaemonSets',
        icon: 'workload',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'DaemonSets',
        actions: ['refreshBranch', 'get'],
      },
      {
        id: 'cat:prod-us-east:jobs',
        kind: 'category',
        label: 'Jobs',
        icon: 'workload',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'Jobs',
        actions: ['refreshBranch', 'get'],
      },
      {
        id: 'cat:prod-us-east:cronjobs',
        kind: 'category',
        label: 'CronJobs',
        icon: 'workload',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'CronJobs',
        actions: ['refreshBranch', 'get'],
      },
      {
        id: 'cat:prod-us-east:pods',
        kind: 'category',
        label: 'Pods',
        icon: 'pod',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'Pods',
        actions: ['refreshBranch', 'get', 'addWatch'],
      },
    ],
    'cat:prod-us-east:deployments': [
      {
        id: 'res:prod-us-east:commerce:deployments:checkout-api',
        kind: 'resource',
        label: 'checkout-api',
        description: '3/3',
        tooltip: 'Deployment checkout-api (3/3 ready)',
        icon: 'deployment',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'checkout-api',
        resource: {
          group: 'apps',
          version: 'v1',
          plural: 'deployments',
          kind: 'Deployment',
          name: 'checkout-api',
          namespace: 'commerce',
          uid: 'uid-dep-checkout-api',
          resourceVersion: '482910',
        },
        actions: ['load', 'describe', 'logs', 'scale', 'expose', 'portForward', 'diff', 'delete', 'copyName', 'showInfo'],
      },
      {
        id: 'res:prod-us-east:commerce:deployments:payments-worker',
        kind: 'resource',
        label: 'payments-worker',
        description: '2/2',
        tooltip: 'Deployment payments-worker (2/2 ready)',
        icon: 'deployment',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'payments-worker',
        resource: {
          group: 'apps',
          version: 'v1',
          plural: 'deployments',
          kind: 'Deployment',
          name: 'payments-worker',
          namespace: 'commerce',
          uid: 'uid-dep-payments-worker',
          resourceVersion: '482805',
        },
        actions: ['load', 'describe', 'logs', 'scale', 'expose', 'portForward', 'diff', 'delete', 'copyName', 'showInfo'],
      },
      {
        id: 'res:prod-us-east:commerce:deployments:search-indexer',
        kind: 'resource',
        label: 'search-indexer',
        description: '1/2',
        tooltip: 'Deployment search-indexer (1/2 ready — Progressing)',
        icon: 'deployment',
        tone: 'progressing',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'search-indexer',
        resource: {
          group: 'apps',
          version: 'v1',
          plural: 'deployments',
          kind: 'Deployment',
          name: 'search-indexer',
          namespace: 'commerce',
          uid: 'uid-dep-search-indexer',
          resourceVersion: '482990',
        },
        actions: ['load', 'describe', 'logs', 'scale', 'expose', 'portForward', 'diff', 'delete', 'copyName', 'showInfo'],
      },
    ],
    'res:prod-us-east:commerce:deployments:checkout-api': [
      {
        id: 'pod:dep:checkout-api-6c9d8f7b4-8x2kp',
        kind: 'resource',
        label: 'checkout-api-6c9d8f7b4-8x2kp',
        description: 'Running 2/2',
        tooltip: 'Pod checkout-api-6c9d8f7b4-8x2kp (Running 2/2, 10.244.2.41)',
        icon: 'pod',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'checkout-api-6c9d8f7b4-8x2kp',
        resource: {
          group: '',
          version: 'v1',
          plural: 'pods',
          kind: 'Pod',
          name: 'checkout-api-6c9d8f7b4-8x2kp',
          namespace: 'commerce',
          uid: 'uid-pod-8x2kp',
          resourceVersion: '482915',
        },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'deleteNow', 'copyName', 'showInfo'],
      },
      {
        id: 'pod:dep:checkout-api-6c9d8f7b4-m9v4t',
        kind: 'resource',
        label: 'checkout-api-6c9d8f7b4-m9v4t',
        description: 'Running 2/2',
        tooltip: 'Pod checkout-api-6c9d8f7b4-m9v4t (Running 2/2, 10.244.3.18)',
        icon: 'pod',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'checkout-api-6c9d8f7b4-m9v4t',
        resource: {
          group: '',
          version: 'v1',
          plural: 'pods',
          kind: 'Pod',
          name: 'checkout-api-6c9d8f7b4-m9v4t',
          namespace: 'commerce',
          uid: 'uid-pod-m9v4t',
          resourceVersion: '482916',
        },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'deleteNow', 'copyName', 'showInfo'],
      },
      {
        id: 'pod:dep:checkout-api-6c9d8f7b4-q7r1w',
        kind: 'resource',
        label: 'checkout-api-6c9d8f7b4-q7r1w',
        description: 'Running 2/2',
        tooltip: 'Pod checkout-api-6c9d8f7b4-q7r1w (Running 2/2, 10.244.1.77)',
        icon: 'pod',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'checkout-api-6c9d8f7b4-q7r1w',
        resource: {
          group: '',
          version: 'v1',
          plural: 'pods',
          kind: 'Pod',
          name: 'checkout-api-6c9d8f7b4-q7r1w',
          namespace: 'commerce',
          uid: 'uid-pod-q7r1w',
          resourceVersion: '482917',
        },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'deleteNow', 'copyName', 'showInfo'],
      },
    ],
    'cat:prod-us-east:pods': [
      {
        id: 'res:prod-us-east:commerce:pods:checkout-api-6c9d8f7b4-8x2kp',
        kind: 'resource',
        label: 'checkout-api-6c9d8f7b4-8x2kp',
        description: 'Running 2/2',
        tooltip: 'Pod checkout-api-6c9d8f7b4-8x2kp (Running 2/2)',
        icon: 'pod',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'checkout-api-6c9d8f7b4-8x2kp',
        resource: {
          group: '',
          version: 'v1',
          plural: 'pods',
          kind: 'Pod',
          name: 'checkout-api-6c9d8f7b4-8x2kp',
          namespace: 'commerce',
          uid: 'uid-pod-8x2kp',
          resourceVersion: '482915',
        },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'deleteNow', 'copyName', 'showInfo'],
      },
      {
        id: 'res:prod-us-east:commerce:pods:payments-worker-7b1f-p4k9x',
        kind: 'resource',
        label: 'payments-worker-7b1f-p4k9x',
        description: 'Running 1/1',
        tooltip: 'Pod payments-worker-7b1f-p4k9x (Running 1/1)',
        icon: 'pod',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'payments-worker-7b1f-p4k9x',
        resource: {
          group: '',
          version: 'v1',
          plural: 'pods',
          kind: 'Pod',
          name: 'payments-worker-7b1f-p4k9x',
          namespace: 'commerce',
          uid: 'uid-pod-p4k9x',
          resourceVersion: '482809',
        },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'deleteNow', 'copyName', 'showInfo'],
      },
      {
        id: 'res:prod-us-east:commerce:pods:search-indexer-5d9a-z1w2c',
        kind: 'resource',
        label: 'search-indexer-5d9a-z1w2c',
        description: 'CrashLoopBackOff 0/1',
        tooltip: 'Pod search-indexer-5d9a-z1w2c (CrashLoopBackOff 0/1)',
        icon: 'pod',
        tone: 'error',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'search-indexer-5d9a-z1w2c',
        resource: {
          group: '',
          version: 'v1',
          plural: 'pods',
          kind: 'Pod',
          name: 'search-indexer-5d9a-z1w2c',
          namespace: 'commerce',
          uid: 'uid-pod-z1w2c',
          resourceVersion: '482994',
        },
        actions: ['load', 'describe', 'logs', 'terminal', 'exec', 'portForward', 'delete', 'deleteNow', 'copyName', 'showInfo'],
      },
    ],
    'res:prod-us-east:commerce:pods:checkout-api-6c9d8f7b4-8x2kp': [
      {
        id: 'pod-info:status:8x2kp',
        kind: 'pod-info',
        label: 'Status: Running (2/2 ready)',
        icon: 'info',
        tone: 'ready',
        expandable: false,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'Running (2/2 ready)',
        actions: ['copyName'],
      },
      {
        id: 'pod-info:ip:8x2kp',
        kind: 'pod-info',
        label: 'IP: 10.244.2.41',
        icon: 'network',
        expandable: false,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: '10.244.2.41',
        actions: ['copyName'],
      },
    ],
    'group:prod-us-east:helm-releases': [
      {
        id: 'helm-rel:prod-us-east:commerce:acme-checkout',
        kind: 'helm-release',
        label: 'acme-checkout',
        description: 'deployed · rev 14',
        tooltip: 'Helm Release acme-checkout (deployed, rev 14)',
        icon: 'helm',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'acme-checkout',
        actions: ['helmGet', 'helmRollback', 'helmUninstall', 'copyName', 'showInfo'],
      },
      {
        id: 'helm-rel:prod-us-east:commerce:ingress-nginx',
        kind: 'helm-release',
        label: 'ingress-nginx',
        description: 'deployed · rev 6',
        tooltip: 'Helm Release ingress-nginx (deployed, rev 6)',
        icon: 'helm',
        tone: 'ready',
        expandable: true,
        context: 'prod-us-east',
        namespace: 'commerce',
        copyValue: 'ingress-nginx',
        actions: ['helmGet', 'helmRollback', 'helmUninstall', 'copyName', 'showInfo'],
      },
    ],
  },
  helmRepos: [
    {
      name: 'bitnami',
      url: 'https://charts.bitnami.com/bitnami',
      indexExists: true,
      indexPath: '/tmp/helm-cache/bitnami-index.yaml',
      chartCount: 4,
    },
    {
      name: 'prometheus-community',
      url: 'https://prometheus-community.github.io/helm-charts',
      indexExists: true,
      indexPath: '/tmp/helm-cache/prometheus-community-index.yaml',
      chartCount: 2,
    },
  ],
  helmRepoNodes: {
    'helm-repo:bitnami': [
      {
        id: 'helm-chart:bitnami:nginx',
        kind: 'helm-chart',
        label: 'nginx',
        description: '18.1.0',
        tooltip: 'NGINX Open Source packaged by Bitnami',
        icon: 'helm',
        expandable: true,
        context: 'helm',
        copyValue: 'bitnami/nginx',
        resource: { group: 'helm', version: 'v1', plural: 'charts', kind: 'HelmChart', name: 'nginx', repoName: 'bitnami', chartName: 'nginx' },
        actions: ['helmInspectChart', 'helmFetchValues', 'helmInstall', 'helmTemplatePreview', 'copyName'],
      },
      {
        id: 'helm-chart:bitnami:postgresql',
        kind: 'helm-chart',
        label: 'postgresql',
        description: '16.2.4',
        tooltip: 'PostgreSQL object-relational database',
        icon: 'helm',
        expandable: true,
        context: 'helm',
        copyValue: 'bitnami/postgresql',
        resource: { group: 'helm', version: 'v1', plural: 'charts', kind: 'HelmChart', name: 'postgresql', repoName: 'bitnami', chartName: 'postgresql' },
        actions: ['helmInspectChart', 'helmFetchValues', 'helmInstall', 'helmTemplatePreview', 'copyName'],
      },
    ],
    'helm-chart:bitnami:nginx': [
      {
        id: 'helm-chart-version:bitnami:nginx:18.1.0',
        kind: 'helm-chart-version',
        label: '18.1.0',
        description: 'app 1.27.2',
        tooltip: 'bitnami/nginx@18.1.0 — appVersion: 1.27.2 — NGINX Open Source server',
        icon: 'helm',
        expandable: false,
        context: 'helm',
        copyValue: '18.1.0',
        resource: { group: 'helm', version: 'v1', plural: 'chartversions', kind: 'HelmChartVersion', name: '18.1.0', repoName: 'bitnami', chartName: 'nginx', chartVersion: '18.1.0' },
        actions: ['helmInspectChart', 'helmFetchValues', 'helmInstall', 'helmTemplatePreview', 'copyName'],
      },
      {
        id: 'helm-chart-version:bitnami:nginx:18.0.5',
        kind: 'helm-chart-version',
        label: '18.0.5',
        description: 'app 1.27.1',
        tooltip: 'bitnami/nginx@18.0.5 — appVersion: 1.27.1 — NGINX Open Source server',
        icon: 'helm',
        expandable: false,
        context: 'helm',
        copyValue: '18.0.5',
        resource: { group: 'helm', version: 'v1', plural: 'chartversions', kind: 'HelmChartVersion', name: '18.0.5', repoName: 'bitnami', chartName: 'nginx', chartVersion: '18.0.5' },
        actions: ['helmInspectChart', 'helmFetchValues', 'helmInstall', 'helmTemplatePreview', 'copyName'],
      },
    ],
  },
  deploymentYaml: DEPLOYMENT_LIVE_YAML,
  deploymentDraftYaml: DEPLOYMENT_DRAFT_YAML,
  deploymentDescribe: {
    context: 'prod-us-east',
    kind: 'Deployment',
    apiVersion: 'apps/v1',
    name: 'checkout-api',
    namespace: 'commerce',
    uid: 'uid-dep-checkout-api',
    resourceVersion: '482910',
    source: 'api',
    fetchedAt: Date.now(),
    sections: [
      {
        title: 'Metadata',
        fields: [
          { label: 'Name', value: 'checkout-api' },
          { label: 'Namespace', value: 'commerce' },
          { label: 'UID', value: 'uid-dep-checkout-api' },
          { label: 'ResourceVersion', value: '482910' },
          { label: 'Labels', value: 'app.kubernetes.io/name=checkout-api, app.kubernetes.io/part-of=acme-shop, tier=core' },
          { label: 'Created', value: '2026-11-12T08:14:22Z (18d ago)' },
        ],
      },
      {
        title: 'Spec Highlights',
        fields: [
          { label: 'Replicas', value: '3 desired | 3 updated | 3 total | 3 available | 0 unavailable' },
          { label: 'Strategy', value: 'RollingUpdate (25% max surge, 0 max unavailable)' },
          { label: 'Selector', value: 'app=checkout-api' },
          { label: 'Service Account', value: 'checkout-api' },
        ],
      },
      {
        title: 'Containers',
        fields: [
          { label: 'checkout', value: 'ghcr.io/acme-shop/checkout-api:v3.14.2 | ports: 8080/TCP, 9090/TCP | req 250m/512Mi | lim 1/1Gi' },
          { label: 'otel-sidecar', value: 'ghcr.io/open-telemetry/collector:0.114.0 | req 50m/128Mi' },
        ],
      },
      {
        title: 'Conditions',
        fields: [
          { label: 'Available', value: 'True — MinimumReplicasAvailable (Deployment has minimum availability.)' },
          { label: 'Progressing', value: 'True — NewReplicaSetAvailable (ReplicaSet "checkout-api-6c9d8f7b4" has successfully progressed.)' },
        ],
      },
    ],
    events: [
      {
        type: 'Normal',
        reason: 'ScalingReplicaSet',
        message: 'Scaled up replica set checkout-api-6c9d8f7b4 to 3 from 2',
        count: 1,
        lastTimestamp: '2026-11-30T16:42:10Z',
        source: 'deployment-controller',
        involvedObject: { kind: 'Deployment', name: 'checkout-api', namespace: 'commerce' },
      },
      {
        type: 'Normal',
        reason: 'SuccessfulCreate',
        message: 'Created pod: checkout-api-6c9d8f7b4-8x2kp',
        count: 1,
        lastTimestamp: '2026-11-30T16:42:11Z',
        source: 'replicaset-controller',
        involvedObject: { kind: 'ReplicaSet', name: 'checkout-api-6c9d8f7b4', namespace: 'commerce' },
      },
    ],
  },
  podLogs: [
    '2026-11-30T17:04:01.112Z INFO  checkout-api  Starting server version=v3.14.2 env=prod-us-east listen=:8080',
    '2026-11-30T17:04:01.248Z INFO  db.pool       Connected to primary PostgreSQL pool maxConns=32 latency=4.2ms',
    '2026-11-30T17:04:01.309Z INFO  redis.cache   Loaded currency exchange rates entries=48 ttl=300s',
    '2026-11-30T17:04:01.415Z INFO  telemetry     OpenTelemetry gRPC exporter ready endpoint=127.0.0.1:4317',
    '2026-11-30T17:04:02.004Z INFO  healthz       Readiness probe passed status=200 duration=0.8ms',
    '2026-11-30T17:04:12.619Z INFO  http.access   POST /v2/cart/price status=200 duration=14.3ms reqId=req_8f21a90c items=4',
    '2026-11-30T17:04:13.094Z INFO  http.access   POST /v2/checkout/authorize status=200 duration=38.7ms reqId=req_8f21a94e currency=USD',
    '2026-11-30T17:04:14.205Z WARN  fraud.scorer  Elevated scoring latency provider=risk-v2 duration=118.4ms threshold=100ms',
    '2026-11-30T17:04:15.882Z INFO  http.access   GET  /v2/orders/ord_99412 status=200 duration=6.1ms reqId=req_8f21ab01',
    '2026-11-30T17:04:18.441Z INFO  http.access   POST /v2/checkout/capture status=200 duration=22.9ms reqId=req_8f21ac77 amount=129.00',
    '2026-11-30T17:04:21.113Z INFO  http.access   POST /v2/cart/price status=200 duration=11.8ms reqId=req_8f21ad92 items=2',
    '2026-11-30T17:04:24.902Z INFO  metrics       Scraped /metrics activeRequests=7 goroutines=42 heapAlloc=68.4MiB',
    '2026-11-30T17:04:29.556Z INFO  http.access   POST /v2/checkout/authorize status=200 duration=31.2ms reqId=req_8f21af10 currency=EUR',
    '2026-11-30T17:04:33.770Z INFO  healthz       Readiness probe passed status=200 duration=0.7ms',
    '2026-11-30T17:04:36.218Z INFO  http.access   POST /v2/checkout/capture status=200 duration=19.4ms reqId=req_8f21b044 amount=84.50',
    '2026-11-30T17:04:40.009Z INFO  redis.cache   Refreshed currency exchange rates entries=48 duration=2.9ms',
  ],
};

function buildHarnessHtml(css: string, theme: 'dark' | 'light'): string {
  const tokens = theme === 'dark' ? DARK_TOKENS : LIGHT_TOKENS;
  const dataJson = JSON.stringify(DEMO_DATA).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en" class="${theme}">
  <head>
    <meta charset="utf-8" />
    <style>:root { ${tokens} }</style>
    <style>${css}</style>
  </head>
  <body>
    <div id="app" class="k8s-root" data-density="comfortable"></div>
    <script>
      const DEMO = ${dataJson};
      window.orca = {
        api: { major: 1, minor: 10 },
        locale: 'en-US',
        host: {
          has: (m) => m === 'editor.readTypography' || m === 'statusBar.update' || m === 'notifications.show',
          call: async () => ({
            fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 12,
            lineHeight: 1.5,
            fontLigatures: true,
          }),
        },
        shell: { openExternal: async () => {} },
        files: { saveAs: async () => true },
        storage: {
          get: async () => undefined,
          set: async () => {},
          delete: async () => {},
          keys: async () => [],
          onDidChange: () => ({ dispose() {} }),
        },
        settings: {
          get: async () => undefined,
          set: async () => {},
          onDidChange: () => ({ dispose() {} }),
        },
        on: () => ({ dispose() {} }),
        plugin: {
          on: () => ({ dispose() {} }),
          request: async (name, input) => {
            if (name === 'k8s:bootstrap') {
              return {
                ok: true,
                identityEpoch: DEMO.identityEpoch,
                data: {
                  pluginVersion: '1.0.0',
                  apiVersion: { major: 1, minor: 10 },
                  identityEpoch: DEMO.identityEpoch,
                  settings: DEMO.settings,
                  contexts: DEMO.contexts,
                  activeContext: 'prod-us-east',
                  activeNamespace: 'commerce',
                  warnings: [],
                  kubeconfigSources: ['~/.kube/config'],
                  kubeconfigWarnings: [],
                  rootNodes: DEMO.rootNodes,
                  capabilities: { statusBar: true, notifications: true },
                },
              };
            }
            if (name === 'k8s:op') {
              const op = input?.op;
              const params = input?.params || {};
              if (op === 'clusters.getChildren') {
                const nodes = DEMO.branches[params.nodeId] || [];
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: { nodes, fetchedAt: Date.now() },
                };
              }
              if (op === 'clusters.getNodeInfo') {
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: {
                    title: params.resource?.name || params.nodeId,
                    subtitle: params.resource?.kind || 'Resource',
                    fields: [
                      { label: 'Context', value: 'prod-us-east' },
                      { label: 'Namespace', value: 'commerce' },
                      { label: 'Status', value: 'Ready' },
                    ],
                    warnings: [],
                  },
                };
              }
              if (op === 'inspect.load') {
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: {
                    context: 'prod-us-east',
                    kind: 'Deployment',
                    apiVersion: 'apps/v1',
                    name: 'checkout-api',
                    namespace: 'commerce',
                    uid: 'uid-dep-checkout-api',
                    resourceVersion: '482910',
                    format: params.format || 'yaml',
                    content: DEMO.deploymentYaml,
                    yaml: DEMO.deploymentYaml,
                    json: '{}',
                    redacted: false,
                    maskedSecret: false,
                    truncated: false,
                    fetchedAt: Date.now(),
                  },
                };
              }
              if (op === 'inspect.describe') {
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: DEMO.deploymentDescribe,
                };
              }
              if (op === 'logs.targets') {
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: {
                    pods: [
                      {
                        name: 'checkout-api-6c9d8f7b4-8x2kp',
                        namespace: 'commerce',
                        uid: 'uid-pod-8x2kp',
                        phase: 'Running',
                        containers: [
                          { name: 'checkout', kind: 'app', state: 'running', ready: true },
                          { name: 'otel-sidecar', kind: 'app', state: 'running', ready: true },
                        ],
                      },
                    ],
                  },
                };
              }
              if (op === 'logs.start') {
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: {
                    sessionId: 'log-demo-1',
                    seq: DEMO.podLogs.length,
                    lines: DEMO.podLogs,
                    follow: true,
                    done: false,
                    truncated: false,
                  },
                };
              }
              if (op === 'logs.stop') {
                return { ok: true, identityEpoch: DEMO.identityEpoch, data: { stopped: true } };
              }
              if (op === 'helm.repos.list') {
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: {
                    repos: DEMO.helmRepos,
                    nodes: DEMO.helmRepos.map((r) => ({
                      id: 'helm-repo:' + r.name,
                      kind: 'helm-repo',
                      label: r.name,
                      description: r.url,
                      tooltip: r.name + ' (' + r.url + ')',
                      icon: 'helm',
                      expandable: true,
                      context: 'helm',
                      copyValue: r.name,
                      actions: ['copyName'],
                    })),
                    cacheDir: '/tmp/helm-cache',
                    warnings: [],
                  },
                };
              }
              if (op === 'helm.repos.getChildren') {
                return {
                  ok: true,
                  identityEpoch: DEMO.identityEpoch,
                  data: { nodes: DEMO.helmRepoNodes[params.nodeId] || [] },
                };
              }
              if (op === 'watch.list') {
                return { ok: true, identityEpoch: DEMO.identityEpoch, data: { watches: [] } };
              }
              if (op === 'portforward.list' || op === 'terminal.list') {
                return { ok: true, identityEpoch: DEMO.identityEpoch, data: { sessions: [] } };
              }
              return { ok: true, identityEpoch: DEMO.identityEpoch, data: {} };
            }
            return { ok: true, data: {} };
          },
        },
      };
    </script>
  </body>
</html>`;
}

interface PwPage {
  setDefaultTimeout: (ms: number) => void;
  on: (event: string, cb: (arg: unknown) => void) => void;
  setContent: (html: string, opts?: { waitUntil?: string }) => Promise<void>;
  addScriptTag: (opts: { content: string }) => Promise<unknown>;
  waitForTimeout: (ms: number) => Promise<void>;
  click: (selector: string) => Promise<void>;
  fill: (selector: string, value: string) => Promise<void>;
  screenshot: (opts: { path: string }) => Promise<void>;
  close: () => Promise<void>;
}

interface PwChromium {
  launch: (opts: { headless: boolean; args?: string[] }) => Promise<{
    newPage: (opts: { viewport: { width: number; height: number }; deviceScaleFactor: number }) => Promise<PwPage>;
    close: () => Promise<void>;
  }>;
}

async function main(): Promise<void> {
  const pwPath = process.env.PLAYWRIGHT_MODULE || 'playwright';
  const pwMod = (await import(pwPath)) as {
    chromium?: PwChromium;
    default?: { chromium?: PwChromium };
  };
  const chromium = pwMod.chromium ?? pwMod.default?.chromium;
  if (!chromium) {
    throw new Error(`Could not resolve chromium from ${pwPath}`);
  }

  await mkdir(IMAGES_DIR, { recursive: true });
  const css = await readFile(path.join(ROOT_DIR, 'dist/panel.css'), 'utf8');
  const js = await readFile(path.join(ROOT_DIR, 'dist/panel.js'), 'utf8');

  console.log('Launching Chromium...');
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  // --- DARK SHOTS ---
  {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1.5,
    });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (err) => console.error('[dark pageerror]', err));
    await page.setContent(buildHarnessHtml(css, 'dark'), { waitUntil: 'domcontentloaded' });
    await page.addScriptTag({ content: js });
    await page.waitForTimeout(400);

    console.log('Dark: expanding tree branches...');
    await page.click('[data-node-id="group:prod-us-east:namespaces"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="group:prod-us-east:workloads"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="cat:prod-us-east:deployments"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="res:prod-us-east:commerce:deployments:checkout-api"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="group:prod-us-east:helm-releases"] .k8s-tree-chevron');
    await page.waitForTimeout(120);

    console.log('Dark: capturing dark-explorer-yaml.png...');
    await page.click('[data-node-id="res:prod-us-east:commerce:deployments:checkout-api"]');
    await page.waitForTimeout(180);
    await page.click('[data-tab-id="yaml"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(IMAGES_DIR, 'dark-explorer-yaml.png') });

    console.log('Dark: capturing dark-logs.png...');
    await page.click('[data-node-id="cat:prod-us-east:pods"] .k8s-tree-chevron');
    await page.waitForTimeout(150);
    await page.click('[data-node-id="res:prod-us-east:commerce:pods:checkout-api-6c9d8f7b4-8x2kp"] .k8s-tree-chevron');
    await page.waitForTimeout(150);
    await page.click('[data-node-id="res:prod-us-east:commerce:pods:checkout-api-6c9d8f7b4-8x2kp"]');
    await page.waitForTimeout(180);
    await page.click('[data-tab-id="logs"]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(IMAGES_DIR, 'dark-logs.png') });

    await page.close();
  }

  // --- LIGHT SHOTS ---
  {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1.5,
    });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (err) => console.error('[light pageerror]', err));
    await page.setContent(buildHarnessHtml(css, 'light'), { waitUntil: 'domcontentloaded' });
    await page.addScriptTag({ content: js });
    await page.waitForTimeout(400);

    console.log('Light: expanding tree branches...');
    await page.click('[data-node-id="group:prod-us-east:workloads"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="cat:prod-us-east:deployments"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="res:prod-us-east:commerce:deployments:checkout-api"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="helm-repo:bitnami"] .k8s-tree-chevron');
    await page.waitForTimeout(120);
    await page.click('[data-node-id="helm-chart:bitnami:nginx"] .k8s-tree-chevron');
    await page.waitForTimeout(120);

    console.log('Light: capturing light-describe.png...');
    await page.click('[data-node-id="res:prod-us-east:commerce:deployments:checkout-api"]');
    await page.waitForTimeout(180);
    await page.click('[data-tab-id="describe"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(IMAGES_DIR, 'light-describe.png') });

    console.log('Light: capturing light-diff.png...');
    await page.click('[data-tab-id="yaml"]');
    await page.waitForTimeout(200);
    await page.click('[data-manifest-mode="draft"]');
    await page.waitForTimeout(150);
    await page.fill('.k8s-editor-textarea', DEPLOYMENT_DRAFT_YAML);
    await page.waitForTimeout(150);
    await page.click('[data-manifest-mode="diff"]');
    await page.waitForTimeout(200);
    await page.click('button:has-text("Side-by-side")');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(IMAGES_DIR, 'light-diff.png') });

    await page.close();
  }

  await browser.close();
  console.log('Captured 4 crisp 1920x1080 synthetic demo screenshots in images/.');
}

main().catch((err: unknown) => {
  console.error('Screenshot capture failed:', err);
  process.exitCode = 1;
});
