import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { gzipSync } from 'node:zlib';
import type { Disposable } from 'orca/host';
import type { OrcaWorkerApi, PanelHandleContext } from 'orca/worker';
import {
  COMMAND_IDS,
  MAX_RESPONSE_BYTES,
  type ApiResponse,
  type BootstrapPayload,
} from '../src/protocol.ts';
import type { ListContextsResponse, NodeInfoSummary, TreeBranchResponse } from '../src/shared/tree-types.ts';
import activateWorker, { deactivate as deactivateWorker } from '../src/worker/main.ts';
import { QueryCoordinator } from '../src/worker/k8s/coordinator.ts';
import { decodeHelmReleaseSecret } from '../src/worker/k8s/helm-secrets.ts';
import { buildControllerLabelSelector, buildServiceLabelSelector } from '../src/worker/k8s/selectors.ts';
import { K8sTransport, K8sTransportError, PARTIAL_OBJECT_METADATA_ACCEPT } from '../src/worker/k8s/transport.ts';
import { ClustersTreeService, fitTreeResponseToIpcBudget } from '../src/worker/k8s/tree-service.ts';
import { AuthResolver } from '../src/worker/kubeconfig/auth.ts';
import { KubeconfigLoader, type KubeconfigSnapshot } from '../src/worker/kubeconfig/loader.ts';
import { createTempFixtureDir, MockK8sServer, type TempFixtureDir } from './k8s-server-fixture.ts';

describe('VS Code Kubernetes 1.4.1 Clusters Explorer Tree, CRDs, Helm & QueryCoordinator', () => {
  let server: MockK8sServer;
  let fixture: TempFixtureDir;
  let loader: KubeconfigLoader;
  let authResolver: AuthResolver;
  let transport: K8sTransport;
  let coordinator: QueryCoordinator;
  let treeService: ClustersTreeService;
  let snapshot: KubeconfigSnapshot;

  before(async () => {
    server = new MockK8sServer();
    await server.start();
    fixture = await createTempFixtureDir('orca-k8s-tree-');

    const kcPath = await fixture.writeFile(
      'kubeconfig.yaml',
      `
apiVersion: v1
kind: Config
current-context: dev-cluster
clusters:
  - name: dev
    cluster:
      server: ${server.url}
      certificate-authority-data: ${Buffer.from(server.pki.caCertPem, 'utf8').toString('base64')}
  - name: prod
    cluster:
      server: ${server.url}
      certificate-authority-data: ${Buffer.from(server.pki.caCertPem, 'utf8').toString('base64')}
contexts:
  - name: dev-cluster
    context:
      cluster: dev
      user: dev-user
      namespace: default
  - name: prod-cluster
    context:
      cluster: prod
      user: dev-user
      namespace: production
users:
  - name: dev-user
    user:
      token: dev-token
`
    );

    loader = new KubeconfigLoader();
    snapshot = await loader.discover({ settingsKubeconfigPath: kcPath });
    authResolver = new AuthResolver({ loader });
    transport = new K8sTransport({ authResolver });
    coordinator = new QueryCoordinator();
    treeService = new ClustersTreeService({
      transport,
      coordinator,
      crdPageLimit: 2,
      crdCursorTtlMs: 60_000,
    });
  });

  after(async () => {
    transport.close();
    await server.stop();
    await fixture.cleanup();
  });

  it('builds root contexts (active expanded with exact 8 groups in order, inactive non-expandable)', async () => {
    const roots = treeService.buildRootContextNodes(snapshot);
    assert.deepEqual(
      roots.map((n) => ({ label: n.label, expandable: n.expandable, expanded: n.expanded })),
      [
        { label: 'dev-cluster', expandable: true, expanded: true },
        { label: 'prod-cluster', expandable: false, expanded: false },
      ]
    );

    const activeGroups = roots[0]!.children ?? [];
    assert.deepEqual(
      activeGroups.map((g) => g.label),
      [
        'Namespaces',
        'Nodes',
        'Workloads',
        'Network',
        'Storage',
        'Configuration',
        'Custom Resources',
        'Helm Releases',
      ]
    );

    // Expanding an inactive context is rejected
    await assert.rejects(
      () =>
        treeService.getChildren(snapshot, {
          nodeId: 'context:prod-cluster',
          nodeKind: 'context',
          context: 'prod-cluster',
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'FORBIDDEN'
    );
  });

  it('projects Namespaces (* marker), Nodes -> cross-namespace Pods, Workloads, Network, Storage, and Configuration (keys-only zero secret values)', async () => {
    server.reset();
    coordinator.clearAll();

    // 1. Namespaces (PartialObjectMetadataList, '* ' prefix on active namespace, raw copyValue)
    const nsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:group:namespaces',
      nodeKind: 'group',
      context: 'dev-cluster',
      resource: { groupKey: 'namespaces' },
    });
    assert.deepEqual(
      nsRes.nodes.map((n) => ({ label: n.label, copyValue: n.copyValue })),
      [
        { label: '* default', copyValue: 'default' },
        { label: 'kube-system', copyValue: 'kube-system' },
        { label: 'staging', copyValue: 'staging' },
      ]
    );
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);

    // 2. Nodes -> Pods scheduled on node-a across all namespaces
    const nodesRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:group:nodes',
      nodeKind: 'group',
      context: 'dev-cluster',
      resource: { groupKey: 'nodes' },
    });
    assert.deepEqual(nodesRes.nodes.map((n) => n.label), ['node-a', 'node-b']);
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);

    const nodeAPods = await treeService.getChildren(snapshot, {
      nodeId: nodesRes.nodes[0]!.id,
      nodeKind: 'node',
      context: 'dev-cluster',
      resource: nodesRes.nodes[0]!.resource,
    });
    assert.equal(server.requests.at(-1)?.pathname, '/api/v1/pods');
    assert.equal(server.requests.at(-1)?.searchParams.fieldSelector, 'spec.nodeName=node-a');
    assert.ok(nodeAPods.nodes.some((p) => p.label === 'coredns-1' && p.namespace === 'kube-system'));
    assert.ok(nodeAPods.nodes.some((p) => p.label === 'web-1' && p.namespace === 'default'));

    // 3. Workloads subgroups order
    const workloadsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:group:workloads',
      nodeKind: 'group',
      context: 'dev-cluster',
      resource: { groupKey: 'workloads' },
    });
    assert.deepEqual(
      workloadsRes.nodes.map((n) => n.label),
      ['Deployments', 'StatefulSets', 'DaemonSets', 'Jobs', 'CronJobs', 'Pods']
    );

    // Deployments: full list -> semantic status + valid selector -> Pods; invalid/empty selector NEVER lists all Pods!
    const depsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:deployments',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'deployments' },
    });
    assert.equal(server.requests.at(-1)?.accept, 'application/json');
    const webDep = depsRes.nodes.find((d) => d.label === 'web')!;
    const brokenDep = depsRes.nodes.find((d) => d.label === 'broken-dep')!;
    assert.equal(webDep.tone, 'ready');
    assert.equal(webDep.description, '2/2');
    assert.equal(brokenDep.tone, 'error');

    const webDepPods = await treeService.getChildren(snapshot, {
      nodeId: webDep.id,
      nodeKind: 'deployment',
      context: 'dev-cluster',
      namespace: 'default',
      resource: webDep.resource,
    });
    assert.deepEqual(webDepPods.nodes.map((p) => p.label), ['web-1']);

    // forceRefresh re-fetches owner spec.selector rather than trusting stale client DTO selector
    const reqBeforeForceOwner = server.requests.length;
    const forcedOwnerPods = await treeService.getChildren(snapshot, {
      nodeId: webDep.id,
      nodeKind: 'deployment',
      context: 'dev-cluster',
      namespace: 'default',
      resource: { ...webDep.resource, selector: 'app=stale-selector' },
      forceRefresh: true,
    });
    assert.deepEqual(forcedOwnerPods.nodes.map((p) => p.label), ['web-1']);
    assert.ok(
      server.requests
        .slice(reqBeforeForceOwner)
        .some((r) => r.pathname === '/apis/apps/v1/namespaces/default/deployments/web'),
      'forceRefresh must re-fetch owner Deployment selector from API server'
    );

    const reqCountBeforeBroken = server.requests.length;
    const brokenDepPods = await treeService.getChildren(snapshot, {
      nodeId: brokenDep.id,
      nodeKind: 'deployment',
      context: 'dev-cluster',
      namespace: 'default',
      resource: brokenDep.resource,
    });
    assert.equal(brokenDepPods.nodes.length, 0);
    assert.ok(brokenDepPods.warning);
    assert.equal(server.requests.length, reqCountBeforeBroken, 'Invalid Deployment selector must NOT query /pods');

    // StatefulSets, DaemonSets, Jobs (PartialObjectMetadataList -> single GET selector -> Pods)
    const stsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:statefulsets',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'statefulsets' },
    });
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);
    const stsPods = await treeService.getChildren(snapshot, {
      nodeId: stsRes.nodes[0]!.id,
      nodeKind: 'statefulset',
      context: 'dev-cluster',
      namespace: 'default',
      resource: stsRes.nodes[0]!.resource,
    });
    assert.deepEqual(stsPods.nodes.map((p) => p.label), ['db-0']);

    const dsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:daemonsets',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'daemonsets' },
    });
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);
    const dsPods = await treeService.getChildren(snapshot, {
      nodeId: dsRes.nodes[0]!.id,
      nodeKind: 'daemonset',
      context: 'dev-cluster',
      namespace: 'default',
      resource: dsRes.nodes[0]!.resource,
    });
    assert.deepEqual(dsPods.nodes.map((p) => p.label), ['agent-a']);

    const jobsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:jobs',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'jobs' },
    });
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);
    const jobPods = await treeService.getChildren(snapshot, {
      nodeId: jobsRes.nodes[0]!.id,
      nodeKind: 'job',
      context: 'dev-cluster',
      namespace: 'default',
      resource: jobsRes.nodes[0]!.resource,
    });
    assert.deepEqual(jobPods.nodes.map((p) => p.label), ['migrate-xyz']);

    // CronJobs: leaf (non-expandable, PartialObjectMetadataList)
    const cjRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:cronjobs',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'cronjobs' },
    });
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);
    assert.equal(cjRes.nodes[0]?.expandable, false);

    // Pods: full list + semantic status + exact 2 informational leaves (Status/Readiness + Pod IP)
    const podsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:pods',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'pods' },
    });
    assert.equal(server.requests.at(-1)?.accept, 'application/json');
    const crashPod = podsRes.nodes.find((p) => p.label === 'crash-1')!;
    const webPod = podsRes.nodes.find((p) => p.label === 'web-1')!;
    assert.equal(crashPod.tone, 'error');
    assert.equal(webPod.tone, 'ready');

    const reqCountBeforePodInfo = server.requests.length;
    const podLeaves = await treeService.getChildren(snapshot, {
      nodeId: webPod.id,
      nodeKind: 'pod',
      context: 'dev-cluster',
      namespace: 'default',
      resource: webPod.resource,
    });
    assert.equal(server.requests.length, reqCountBeforePodInfo, 'Pod info leaves reuse fetched fields without extra API call');
    assert.deepEqual(
      podLeaves.nodes.map((n) => n.label),
      ['Running (1/1)', 'IP: 10.244.0.11']
    );

    // 4. Network: Services (valid selector -> Pods; selectorless ExternalName -> empty + warning), Endpoints, Ingress
    const networkRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:group:network',
      nodeKind: 'group',
      context: 'dev-cluster',
      resource: { groupKey: 'network' },
    });
    assert.deepEqual(networkRes.nodes.map((n) => n.label), ['Services', 'Endpoints', 'Ingress']);

    const svcsRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:services',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'services' },
    });
    assert.equal(server.requests.at(-1)?.accept, 'application/json');
    const webSvc = svcsRes.nodes.find((s) => s.label === 'web-svc')!;
    const extSvc = svcsRes.nodes.find((s) => s.label === 'external-svc')!;
    const webSvcPods = await treeService.getChildren(snapshot, {
      nodeId: webSvc.id,
      nodeKind: 'service',
      context: 'dev-cluster',
      namespace: 'default',
      resource: webSvc.resource,
    });
    assert.deepEqual(webSvcPods.nodes.map((p) => p.label), ['web-1']);

    const reqBeforeExtSvc = server.requests.length;
    const extSvcPods = await treeService.getChildren(snapshot, {
      nodeId: extSvc.id,
      nodeKind: 'service',
      context: 'dev-cluster',
      namespace: 'default',
      resource: extSvc.resource,
    });
    assert.equal(extSvcPods.nodes.length, 0);
    assert.ok(extSvcPods.warning);
    assert.equal(server.requests.length, reqBeforeExtSvc, 'Selectorless Service must NOT query /pods');

    for (const sub of ['endpoints', 'ingresses', 'persistentvolumes', 'persistentvolumeclaims', 'storageclasses'] as const) {
      const subRes = await treeService.getChildren(snapshot, {
        nodeId: `dev-cluster:subgroup:${sub}`,
        nodeKind: 'subgroup',
        context: 'dev-cluster',
        resource: { subgroupKey: sub },
      });
      assert.ok(subRes.nodes.length >= 1, `Expected at least 1 item in ${sub}`);
      assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);
    }

    // 5. Configuration: ConfigMaps & Secrets -> keys-only, ZERO secret/config values in tree DTOs!
    const cmList = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:configmaps',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'configmaps' },
    });
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);
    const cmKeys = await treeService.getChildren(snapshot, {
      nodeId: cmList.nodes[0]!.id,
      nodeKind: 'configmap',
      context: 'dev-cluster',
      namespace: 'default',
      resource: cmList.nodes[0]!.resource,
    });
    assert.deepEqual(cmKeys.nodes.map((k) => k.label), ['app.yaml', 'log.level']);
    assert.equal(JSON.stringify(cmKeys).includes('CONFIG_VALUE_SHOULD_NOT_BE_IN_TREE'), false);

    const secList = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:subgroup:secrets',
      nodeKind: 'subgroup',
      context: 'dev-cluster',
      resource: { subgroupKey: 'secrets' },
    });
    assert.equal(server.requests.at(-1)?.accept, PARTIAL_OBJECT_METADATA_ACCEPT);
    const secKeys = await treeService.getChildren(snapshot, {
      nodeId: secList.nodes[0]!.id,
      nodeKind: 'secret',
      context: 'dev-cluster',
      namespace: 'default',
      resource: secList.nodes[0]!.resource,
    });
    assert.deepEqual(secKeys.nodes.map((k) => k.label), ['apiKey', 'password', 'username']);
    assert.equal(secKeys.nodes[0]?.resource?.uid, 'sec-1', 'data-key nodes must carry parent UID for UID-pinned key loading');
    const secJson = JSON.stringify(secKeys);
    assert.equal(secJson.includes('SUPER_SECRET_PW_999'), false);
    assert.equal(secJson.includes('TOP_SECRET_API_KEY_888'), false);
    assert.equal(secJson.includes(Buffer.from('SUPER_SECRET_PW_999').toString('base64')), false);
  });

  it('verifies CRD UID/RV + live GVR discovery + post-list recheck + Load more pagination + 3 budget failure stages', async () => {
    server.reset();
    server.faults = {};
    coordinator.clearAll();

    // 1. Duplicate plural CRD types disambiguated in tooltip without API-group level
    const crdDefs = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:group:custom-resources',
      nodeKind: 'group',
      context: 'dev-cluster',
      resource: { groupKey: 'custom-resources' },
    });
    assert.deepEqual(crdDefs.nodes.map((n) => n.label), ['widgets', 'widgets']);
    assert.ok(crdDefs.nodes[0]!.tooltip?.includes('alpha.example.io'));
    assert.ok(crdDefs.nodes[1]!.tooltip?.includes('beta.example.io'));

    // 2. Paginated CRD instances (limit=2 -> w-1, w-2 + Load more -> w-3)
    const alphaCrd = crdDefs.nodes[0]!;
    const page1 = await treeService.getChildren(snapshot, {
      nodeId: alphaCrd.id,
      nodeKind: 'crd',
      context: 'dev-cluster',
      namespace: 'default',
      resource: alphaCrd.resource,
    });
    assert.deepEqual(page1.nodes.map((n) => n.label), ['w-1', 'w-2', 'Load more...']);
    const loadMoreNode = page1.nodes[2]!;
    assert.equal(loadMoreNode.kind, 'load-more');
    assert.ok(loadMoreNode.cursor);
    assert.equal(loadMoreNode.cursor.crdUid, 'crd-uid-alpha');
    assert.equal(loadMoreNode.cursor.listResourceVersion, '900');

    const page2 = await treeService.getChildren(snapshot, {
      nodeId: loadMoreNode.id,
      nodeKind: 'load-more',
      context: 'dev-cluster',
      namespace: 'default',
      resource: loadMoreNode.resource,
      cursor: loadMoreNode.cursor,
    });
    assert.deepEqual(page2.nodes.map((n) => n.label), ['w-3']);

    // Expired cursor rejected
    await assert.rejects(
      () =>
        treeService.getChildren(snapshot, {
          nodeId: loadMoreNode.id,
          nodeKind: 'load-more',
          context: 'dev-cluster',
          namespace: 'default',
          resource: loadMoreNode.resource,
          cursor: { ...loadMoreNode.cursor!, expiresAt: Date.now() - 1000 },
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'EXPIRED'
    );

    // Cross-namespace cursor replay within the same identityEpoch strictly rejected with EXPIRED
    await assert.rejects(
      () =>
        treeService.getChildren(snapshot, {
          nodeId: loadMoreNode.id,
          nodeKind: 'load-more',
          context: 'dev-cluster',
          namespace: 'staging',
          resource: loadMoreNode.resource,
          cursor: loadMoreNode.cursor,
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'EXPIRED'
    );

    // Cluster-scoped CRD lists cluster-wide path
    const betaCrd = crdDefs.nodes[1]!;
    const betaPage = await treeService.getChildren(snapshot, {
      nodeId: betaCrd.id,
      nodeKind: 'crd',
      context: 'dev-cluster',
      namespace: 'default',
      resource: betaCrd.resource,
    });
    assert.deepEqual(betaPage.nodes.map((n) => n.label), ['global-w-1']);

    // 3. Post-list CRD drift detected and rejected with RESOURCE_CHANGED
    server.reset();
    server.faults = { crdDriftOnSecondRead: true };
    await assert.rejects(
      () =>
        treeService.getChildren(snapshot, {
          nodeId: alphaCrd.id,
          nodeKind: 'crd',
          context: 'dev-cluster',
          namespace: 'default',
          resource: alphaCrd.resource,
          forceRefresh: true,
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'RESOURCE_CHANGED'
    );

    // 4. Unserved GVR in live discovery rejected with CONFLICT
    server.reset();
    server.faults = { crdUnservedGroup: 'alpha.example.io' };
    await assert.rejects(
      () =>
        treeService.getChildren(snapshot, {
          nodeId: alphaCrd.id,
          nodeKind: 'crd',
          context: 'dev-cluster',
          namespace: 'default',
          resource: alphaCrd.resource,
          forceRefresh: true,
        }),
      (err: unknown) => err instanceof K8sTransportError && err.code === 'CONFLICT'
    );

    // 5. Distinguish all 3 CRD budget failure stages
    for (const stage of ['crd-definition-list', 'crd-definition-verify', 'crd-instance-list'] as const) {
      server.reset();
      server.faults = { crdBudgetFailStage: stage };
      coordinator.clearAll();
      await assert.rejects(
        () =>
          stage === 'crd-definition-list'
            ? treeService.getChildren(snapshot, {
                nodeId: 'dev-cluster:group:custom-resources',
                nodeKind: 'group',
                context: 'dev-cluster',
                resource: { groupKey: 'custom-resources' },
                forceRefresh: true,
              })
            : treeService.getChildren(snapshot, {
                nodeId: alphaCrd.id,
                nodeKind: 'crd',
                context: 'dev-cluster',
                namespace: 'default',
                resource: alphaCrd.resource,
                forceRefresh: true,
              }),
        (err: unknown) =>
          err instanceof K8sTransportError &&
          err.code === 'TOO_LARGE' &&
          err.details?.budgetStage === stage
      );
    }

    server.faults = {};
  });

  it('decodes Helm v3 release Secrets into Release -> Revision leaves with zero values/manifests and gunzip byte cap', async () => {
    server.reset();
    coordinator.clearAll();

    const releasesRes = await treeService.getChildren(snapshot, {
      nodeId: 'dev-cluster:group:helm-releases',
      nodeKind: 'group',
      context: 'dev-cluster',
      resource: { groupKey: 'helm-releases' },
    });
    assert.deepEqual(
      releasesRes.nodes.map((n) => ({ label: n.label, tone: n.tone })),
      [
        { label: 'ingress-nginx', tone: 'ready' },
        { label: 'redis', tone: 'error' },
      ]
    );

    const nginxRelease = releasesRes.nodes[0]!;
    const reqBeforeRevs = server.requests.length;
    const revsRes = await treeService.getChildren(snapshot, {
      nodeId: nginxRelease.id,
      nodeKind: 'helm-release',
      context: 'dev-cluster',
      namespace: 'default',
      resource: nginxRelease.resource,
    });
    assert.equal(server.requests.length, reqBeforeRevs, 'Revisions reuse cached decoded Helm metadata');
    assert.deepEqual(
      revsRes.nodes.map((r) => ({ label: r.label, tone: r.tone, expandable: r.expandable })),
      [
        { label: 'Revision 2', tone: 'ready', expandable: false },
        { label: 'Revision 1', tone: 'muted', expandable: false },
      ]
    );
    assert.ok(revsRes.nodes[0]!.description?.includes('deployed'));

    // Zero Helm values or manifests in serialized tree DTOs
    const serialized = JSON.stringify({ releasesRes, revsRes });
    assert.equal(serialized.includes('HELM_SECRET_777'), false);
    assert.equal(serialized.includes('HELM_MANIFEST_SECRET'), false);
    assert.equal(serialized.includes('REDIS_HELM_SECRET_666'), false);

    // Bounded gunzip rejects inflated bomb payload cleanly
    const hugeJson = JSON.stringify({ name: 'bomb', version: 1, pad: 'X'.repeat(64_000) });
    const gzBomb = gzipSync(Buffer.from(hugeJson, 'utf8'));
    const bombSecret = {
      type: 'helm.sh/release.v1',
      metadata: { name: 'sh.helm.release.v1.bomb.v1', namespace: 'default', labels: { owner: 'helm' } },
      data: { release: Buffer.from(gzBomb.toString('base64'), 'utf8').toString('base64') },
    };
    assert.equal(decodeHelmReleaseSecret(bombSecret, 4096), null);
  });

  it('validates selectors, QueryCoordinator priority/LRU/cooldown, and worker 820 KiB IPC DTO cap', async () => {
    // Selector validator unit checks
    assert.equal(buildControllerLabelSelector({}).valid, false);
    assert.equal(buildControllerLabelSelector({ matchLabels: { 'bad key': 'val' } }).valid, false);
    assert.equal(
      buildControllerLabelSelector({ matchExpressions: [{ key: 'app', operator: 'In', values: [] }] }).valid,
      false
    );
    const validCtrl = buildControllerLabelSelector({
      matchLabels: { app: 'web' },
      matchExpressions: [{ key: 'env', operator: 'NotIn', values: ['dev'] }],
    });
    assert.equal(validCtrl.valid, true);
    if (validCtrl.valid) assert.equal(validCtrl.selector, 'app=web,env notin (dev)');

    assert.equal(buildServiceLabelSelector(undefined).valid, false);
    assert.equal(buildServiceLabelSelector({}).valid, false);

    // QueryCoordinator: manual priority ahead of queued background reads + LRU + cooldown
    const qc = new QueryCoordinator({ maxEntries: 2, maxInFlight: 1, maxQueued: 4, failureCooldownMs: 10_000 });
    const order: string[] = [];
    let releaseFirst!: () => void;

    const first = qc.execute({ cacheKey: 'k1', scopeKey: 's1', priority: 'background' }, async () => {
      order.push('k1');
      await new Promise<void>((r) => {
        releaseFirst = r;
      });
      return 'v1';
    });

    const bgQueued = qc.execute({ cacheKey: 'k-bg', scopeKey: 's-bg', priority: 'background' }, async () => {
      order.push('k-bg');
      return 'v-bg';
    });

    const manualQueued = qc.execute({ cacheKey: 'k-manual', scopeKey: 's-m', priority: 'manual' }, async () => {
      order.push('k-manual');
      return 'v-m';
    });

    releaseFirst();
    await Promise.all([first, bgQueued, manualQueued]);
    assert.deepEqual(order, ['k1', 'k-manual', 'k-bg'], 'Manual read must preempt queued background read');
    assert.equal(qc.size(), 2, 'LRU maxEntries=2 must cap cache size');

    // Failure cooldown blocks background read but manual forceRefresh bypasses it
    await assert.rejects(() =>
      qc.execute({ cacheKey: 'fail-1', scopeKey: 's-fail', priority: 'background' }, async () => {
        throw new Error('boom');
      })
    );
    await assert.rejects(
      () =>
        qc.execute({ cacheKey: 'fail-2', scopeKey: 's-fail', priority: 'background' }, async () => 'ok'),
      /cooling down/
    );
    const recovered = await qc.execute(
      { cacheKey: 'fail-2', scopeKey: 's-fail', priority: 'manual', forceRefresh: true },
      async () => 'recovered'
    );
    assert.equal(recovered.value, 'recovered');

    // Worker 820 KiB IPC DTO cap
    const hugeNodes = Array.from({ length: 4000 }, (_, i) => ({
      id: `dev-cluster:pod:default:pod-${i}`,
      kind: 'pod' as const,
      label: `pod-${i}-${'x'.repeat(220)}`,
      copyValue: `pod-${i}`,
      expandable: true,
      context: 'dev-cluster',
      namespace: 'default',
      actions: ['copy-name' as const, 'show-info' as const],
    }));

    const fitted = fitTreeResponseToIpcBudget({ nodes: hugeNodes, fetchedAt: Date.now() }, MAX_RESPONSE_BYTES);
    assert.equal(fitted.truncated, true);
    assert.ok(fitted.nodes.length > 0 && fitted.nodes.length < hugeNodes.length);
    assert.ok(Buffer.byteLength(JSON.stringify(fitted), 'utf8') <= MAX_RESPONSE_BYTES);
  });

  it('wires worker IPC operations (listContexts, getChildren, getNodeInfo, refresh, clearCache, selectContext) and live statusBar updates end-to-end', async () => {
    const kcPath = snapshot.existingSources[0]!;
    const panelHandlers = new Map<string, (input: unknown, ctx: PanelHandleContext) => Promise<unknown>>();
    const commandHandlers = new Map<string, (args: unknown) => Promise<unknown> | unknown>();
    const statusBarUpdates: Array<Record<string, unknown>> = [];
    const settingsStore = new Map<string, unknown>([['kubeconfigPath', kcPath]]);

    const mockOrca = {
      api: { major: 1, minor: 10 },
      host: {
        has: (method: string) => method === 'statusBar.update',
        call: async (method: string, params?: unknown) => {
          if (method === 'statusBar.update' && params && typeof params === 'object') {
            statusBarUpdates.push(params as Record<string, unknown>);
          }
          return undefined as never;
        },
      },
      panels: {
        handle: (name: string, handler: (input: unknown, ctx: PanelHandleContext) => Promise<unknown>): Disposable => {
          panelHandlers.set(name, handler);
          return { dispose: () => panelHandlers.delete(name) };
        },
        post: () => {},
      },
      commands: {
        register: (id: string, handler: (args: unknown) => Promise<unknown> | unknown): Disposable => {
          commandHandlers.set(id, handler);
          return { dispose: () => commandHandlers.delete(id) };
        },
      },
      settings: {
        get: async <T>(key: string) => settingsStore.get(key) as T | undefined,
        set: async (key: string, value: unknown) => {
          settingsStore.set(key, value);
        },
        onDidChange: (): Disposable => ({ dispose: () => {} }),
      },
      storage: {
        get: async () => undefined,
        set: async () => {},
        delete: async () => {},
        keys: async () => [],
        onDidChange: (): Disposable => ({ dispose: () => {} }),
      },
      log: () => {},
    } as unknown as OrcaWorkerApi;

    await activateWorker(mockOrca);

    const ctx: PanelHandleContext = {
      panel: { id: 'p-e2e', panelId: 'kubernetes' },
      signal: new AbortController().signal,
    };

    try {
      // Status bar updated with active context & namespace on activation
      const initialBar = statusBarUpdates.at(-1);
      assert.equal(initialBar?.text, 'dev-cluster (default)');
      assert.equal(initialBar?.tone, 'success');

      const bootRes = (await panelHandlers.get('k8s:bootstrap')!({}, ctx)) as ApiResponse<BootstrapPayload>;
      assert.equal(bootRes.ok, true);
      if (!bootRes.ok) throw new Error('bootstrap failed');
      const epoch = bootRes.data.identityEpoch;
      assert.equal(bootRes.data.activeContext, 'dev-cluster');
      assert.equal(bootRes.data.rootNodes?.length, 2);

      const opFn = panelHandlers.get('k8s:op')!;

      // clusters.listContexts
      const listCtxRes = (await opFn({ op: 'clusters.listContexts', identityEpoch: epoch }, ctx)) as ApiResponse<ListContextsResponse>;
      assert.equal(listCtxRes.ok, true);
      if (listCtxRes.ok) {
        assert.equal(listCtxRes.data.contexts.length, 2);
      }

      // clusters.getChildren (Namespaces) populates cache
      server.reset();
      const nsRes = (await opFn(
        {
          op: 'clusters.getChildren',
          identityEpoch: epoch,
          params: {
            nodeId: 'dev-cluster:group:namespaces',
            nodeKind: 'group',
            context: 'dev-cluster',
            resource: { groupKey: 'namespaces' },
          },
        },
        ctx
      )) as ApiResponse<TreeBranchResponse>;
      assert.equal(nsRes.ok, true);
      if (nsRes.ok) {
        assert.equal(nsRes.data.nodes[0]?.label, '* default');
      }
      assert.equal(server.requests.length, 1);

      // Cached read hits QueryCoordinator (no additional server request)
      await opFn(
        {
          op: 'clusters.getChildren',
          identityEpoch: epoch,
          params: {
            nodeId: 'dev-cluster:group:namespaces',
            nodeKind: 'group',
            context: 'dev-cluster',
            resource: { groupKey: 'namespaces' },
          },
        },
        ctx
      );
      assert.equal(server.requests.length, 1);

      // k8s:bootstrap { forceReload: true } invalidates QueryCoordinator cache even when identityEpoch is unchanged
      const forceBootRes = (await panelHandlers.get('k8s:bootstrap')!({ forceReload: true }, ctx)) as ApiResponse<BootstrapPayload>;
      assert.equal(forceBootRes.ok, true);
      if (forceBootRes.ok) {
        assert.equal(forceBootRes.data.identityEpoch, epoch);
      }
      await opFn(
        {
          op: 'clusters.getChildren',
          identityEpoch: epoch,
          params: {
            nodeId: 'dev-cluster:group:namespaces',
            nodeKind: 'group',
            context: 'dev-cluster',
            resource: { groupKey: 'namespaces' },
          },
        },
        ctx
      );
      assert.equal(server.requests.length, 2, 'bootstrap forceReload: true must invalidate worker query cache');

      // clusters.getNodeInfo
      const infoRes = (await opFn(
        {
          op: 'clusters.getNodeInfo',
          identityEpoch: epoch,
          params: {
            nodeId: 'dev-cluster:secret:default:db-creds',
            nodeKind: 'secret',
            context: 'dev-cluster',
            namespace: 'default',
            resource: { kind: 'Secret', name: 'db-creds', namespace: 'default' },
          },
        },
        ctx
      )) as ApiResponse<NodeInfoSummary>;
      assert.equal(infoRes.ok, true);
      if (infoRes.ok) {
        assert.equal(infoRes.data.title, 'db-creds');
        assert.ok(infoRes.data.warnings?.some((w) => w.includes('Secret values')));
      }

      // clusters.clearCache + clusters.refresh
      const clearRes = (await opFn({ op: 'clusters.clearCache', identityEpoch: epoch }, ctx)) as ApiResponse<{ invalidated: number }>;
      assert.equal(clearRes.ok, true);
      if (clearRes.ok) assert.ok(clearRes.data.invalidated >= 1);

      const refreshRes = (await opFn({ op: 'clusters.refresh', identityEpoch: epoch }, ctx)) as ApiResponse<{ identityEpoch: string }>;
      assert.equal(refreshRes.ok, true);

      // clusters.selectContext switches active context & updates status bar
      const switchRes = (await opFn(
        { op: 'clusters.selectContext', params: { context: 'prod-cluster' } },
        ctx
      )) as ApiResponse<{ activeContext?: string }>;
      assert.equal(switchRes.ok, true);
      if (switchRes.ok) assert.equal(switchRes.data.activeContext, 'prod-cluster');
      assert.equal(statusBarUpdates.at(-1)?.text, 'prod-cluster (production)');

      // Command Palette toggleReadOnly switches statusBar tone to warning + RO suffix
      await commandHandlers.get(COMMAND_IDS.toggleReadOnly)!({});
      assert.equal(statusBarUpdates.at(-1)?.text, 'prod-cluster (production) RO');
      assert.equal(statusBarUpdates.at(-1)?.tone, 'warning');
    } finally {
      await deactivateWorker();
    }
  });
});
