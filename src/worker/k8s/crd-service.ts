import type {
  CrdCursor,
  ExplorerNodeDto,
  ResourceRef,
  TreeBranchResponse,
} from '../../shared/tree-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import type { QueryCoordinator } from './coordinator.ts';
import { K8sTransportError, type K8sTransport } from './transport.ts';
import {
  encodeSeg,
  getMetadata,
  sortByName,
  type K8sListResponse,
  type K8sMetadata,
} from './tree-projection.ts';

interface K8sApiResource {
  name?: string;
  namespaced?: boolean;
  kind?: string;
  verbs?: string[];
}

interface K8sApiResourceList {
  groupVersion?: string;
  resources?: K8sApiResource[];
}

interface K8sCrdVersion {
  name?: string;
  served?: boolean;
  storage?: boolean;
}

interface K8sCrdObject {
  metadata?: K8sMetadata;
  spec?: {
    group?: string;
    scope?: string;
    names?: {
      plural?: string;
      singular?: string;
      kind?: string;
      listKind?: string;
    };
    versions?: K8sCrdVersion[];
  };
}

export interface CrdServiceDeps {
  transport: K8sTransport;
  coordinator: QueryCoordinator;
  crdPageLimit: number;
  crdCursorTtlMs: number;
  now: () => number;
}

function parseCrdNameParts(crdName: string): { plural: string; group: string } {
  const dotIdx = crdName.indexOf('.');
  if (dotIdx <= 0) {
    return { plural: crdName, group: '' };
  }
  return {
    plural: crdName.slice(0, dotIdx),
    group: crdName.slice(dotIdx + 1),
  };
}

function selectServedCrdVersion(crd: K8sCrdObject): string | undefined {
  const versions = crd.spec?.versions;
  if (!Array.isArray(versions) || versions.length === 0) return undefined;
  const storageServed = versions.find((v) => v.served === true && v.storage === true && v.name);
  if (storageServed?.name) return storageServed.name;
  const firstServed = versions.find((v) => v.served === true && v.name);
  return firstServed?.name;
}

export async function listCrdDefinitions(
  deps: CrdServiceDeps,
  snapshot: KubeconfigSnapshot,
  contextName: string,
  activeNs: string,
  forceRefresh: boolean,
  signal?: AbortSignal
): Promise<TreeBranchResponse> {
  const scopeKey = `${snapshot.identityEpoch}:${contextName}:crds`;
  const { value: list } = await deps.coordinator.execute(
    { cacheKey: scopeKey, scopeKey, forceRefresh, signal },
    async () =>
      (
        await deps.transport.requestJson<K8sListResponse<K8sCrdObject>>(snapshot, contextName, {
          path: '/apis/apiextensions.k8s.io/v1/customresourcedefinitions',
          preferPartialMetadata: true,
          budgetStage: 'crd-definition-list',
          signal,
        })
      ).data
  );

  const parsedEntries = (list.items ?? [])
    .map((item) => {
      const meta = getMetadata(item);
      const crdName = meta.name;
      if (!crdName) return null;
      const fromName = parseCrdNameParts(crdName);
      const plural = item.spec?.names?.plural || fromName.plural;
      const group = item.spec?.group || fromName.group;
      const servedVersion = selectServedCrdVersion(item);
      return {
        crdName,
        plural,
        group,
        version: servedVersion,
        uid: meta.uid,
        resourceVersion: meta.resourceVersion,
        creationTimestamp: meta.creationTimestamp,
        scope: item.spec?.scope,
        kind: item.spec?.names?.kind,
        listKind: item.spec?.names?.listKind,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const pluralCounts = new Map<string, number>();
  for (const entry of parsedEntries) {
    pluralCounts.set(entry.plural, (pluralCounts.get(entry.plural) ?? 0) + 1);
  }

  parsedEntries.sort((a, b) => {
    const byPlural = a.plural.localeCompare(b.plural);
    return byPlural !== 0 ? byPlural : a.group.localeCompare(b.group);
  });

  const nodes: ExplorerNodeDto[] = parsedEntries.map((entry) => {
    const groupVersion = entry.version ? `${entry.group}/${entry.version}` : entry.group;
    const isDuplicatePlural = (pluralCounts.get(entry.plural) ?? 0) > 1;
    return {
      id: `${contextName}:crd:${entry.crdName}`,
      kind: 'crd',
      label: entry.plural,
      copyValue: entry.crdName,
      description: isDuplicatePlural ? entry.group : undefined,
      tooltip: `${entry.plural} (${groupVersion || entry.crdName})\nCRD: ${entry.crdName}`,
      icon: 'crd',
      tone: 'neutral',
      expandable: true,
      context: contextName,
      namespace: activeNs,
      resource: {
        crdName: entry.crdName,
        name: entry.crdName,
        plural: entry.plural,
        group: entry.group,
        version: entry.version,
        kind: entry.kind ?? 'CustomResourceDefinition',
        listKind: entry.listKind,
        namespaced: entry.scope ? entry.scope === 'Namespaced' : undefined,
        uid: entry.uid,
        resourceVersion: entry.resourceVersion,
        creationTimestamp: entry.creationTimestamp,
      },
      actions: ['refresh-branch', 'load', 'get', 'describe', 'add-watch', 'explain', 'copy-name', 'show-info'],
    };
  });

  return {
    nodes,
    listResourceVersion: list.metadata?.resourceVersion,
    fetchedAt: deps.now(),
  };
}

export async function listCrdInstances(
  deps: CrdServiceDeps,
  snapshot: KubeconfigSnapshot,
  contextName: string,
  activeNs: string,
  resource: ResourceRef | undefined,
  cursor: CrdCursor | undefined,
  forceRefresh: boolean,
  signal?: AbortSignal
): Promise<TreeBranchResponse> {
  const crdName = cursor?.crdName ?? resource?.crdName ?? resource?.name ?? '';
  if (!crdName) {
    throw new K8sTransportError('INVALID_PARAMS', 'CRD name is required to list custom resource instances.');
  }

  if (cursor && deps.now() > cursor.expiresAt) {
    throw new K8sTransportError(
      'EXPIRED',
      'Continuation cursor expired. Refresh the CRD branch to reload instances.'
    );
  }

  // Step 1: Single-object CRD definition verification (budgetStage: 'crd-definition-verify')
  const crdRes = await deps.transport.requestJson<K8sCrdObject>(snapshot, contextName, {
    path: `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${encodeSeg(crdName)}`,
    preferPartialMetadata: false,
    budgetStage: 'crd-definition-verify',
    signal,
  });
  const crdObj = crdRes.data;
  const liveMeta = getMetadata(crdObj);
  const liveUid = liveMeta.uid ?? '';
  const liveRv = liveMeta.resourceVersion ?? '';

  const expectedUid = cursor?.crdUid ?? resource?.uid;
  const expectedRv = cursor?.crdResourceVersion ?? resource?.resourceVersion;
  if (expectedUid && expectedUid !== liveUid) {
    throw new K8sTransportError(
      'RESOURCE_CHANGED',
      `CRD "${crdName}" UID changed (${expectedUid} -> ${liveUid || '<missing>'}). Refresh Custom Resources and retry.`
    );
  }
  if (expectedRv && expectedRv !== liveRv) {
    throw new K8sTransportError(
      'RESOURCE_CHANGED',
      `CRD "${crdName}" resourceVersion changed (${expectedRv} -> ${liveRv || '<missing>'}). Refresh Custom Resources and retry.`
    );
  }

  const group = crdObj.spec?.group;
  const plural = crdObj.spec?.names?.plural;
  const expectedKind = crdObj.spec?.names?.kind;
  const expectedListKind = crdObj.spec?.names?.listKind ?? (expectedKind ? `${expectedKind}List` : undefined);
  const scope = crdObj.spec?.scope;
  const version = selectServedCrdVersion(crdObj);

  if (!group || !plural || !version || (scope !== 'Namespaced' && scope !== 'Cluster')) {
    throw new K8sTransportError(
      'CONFLICT',
      `CRD "${crdName}" does not declare a valid served group/version/plural/scope.`
    );
  }
  const isNamespaced = scope === 'Namespaced';

  // Step 2: Live served GVR discovery via /apis/<group>/<version>
  const discoveryRes = await deps.transport.requestJson<K8sApiResourceList>(snapshot, contextName, {
    path: `/apis/${encodeSeg(group)}/${encodeSeg(version)}`,
    preferPartialMetadata: false,
    signal,
  });
  const liveResource = (discoveryRes.data.resources ?? []).find((r) => r.name === plural);
  if (!liveResource) {
    throw new K8sTransportError(
      'CONFLICT',
      `CRD "${crdName}" (${group}/${version}/${plural}) is not served in live API discovery.`
    );
  }
  if (liveResource.namespaced !== isNamespaced) {
    throw new K8sTransportError(
      'CONFLICT',
      `CRD "${crdName}" scope mismatch between CRD (${scope}) and live API discovery.`
    );
  }
  if (expectedKind && liveResource.kind && liveResource.kind !== expectedKind) {
    throw new K8sTransportError(
      'CONFLICT',
      `CRD "${crdName}" kind mismatch (${expectedKind} vs ${liveResource.kind}).`
    );
  }

  const effectiveNs = isNamespaced ? activeNs : undefined;
  const queryKey = `${snapshot.identityEpoch}:${contextName}:crd-instances:${group}/${version}/${plural}:${effectiveNs ?? '_cluster'}`;

  if (cursor) {
    if (cursor.queryKey !== queryKey) {
      throw new K8sTransportError(
        'EXPIRED',
        'Continuation cursor does not match the current query context or namespace.'
      );
    }
    if (
      cursor.group !== group ||
      cursor.version !== version ||
      cursor.plural !== plural ||
      cursor.namespaced !== isNamespaced
    ) {
      throw new K8sTransportError(
        'RESOURCE_CHANGED',
        'Continuation cursor no longer matches the served CRD GVR.'
      );
    }
  }

  // Step 3: List instances via PartialObjectMetadataList (budgetStage: 'crd-instance-list')
  const listPath = isNamespaced
    ? `/apis/${encodeSeg(group)}/${encodeSeg(version)}/namespaces/${encodeSeg(activeNs)}/${encodeSeg(plural)}`
    : `/apis/${encodeSeg(group)}/${encodeSeg(version)}/${encodeSeg(plural)}`;

  const fetchInstances = async (): Promise<K8sListResponse> => {
    const res = await deps.transport.requestJson<K8sListResponse>(snapshot, contextName, {
      path: listPath,
      query: {
        limit: deps.crdPageLimit,
        ...(cursor ? { continue: cursor.token } : {}),
      },
      preferPartialMetadata: true,
      budgetStage: 'crd-instance-list',
      signal,
    });
    return res.data;
  };

  const list = cursor
    ? await fetchInstances()
    : (
        await deps.coordinator.execute(
          {
            cacheKey: queryKey,
            scopeKey: `${snapshot.identityEpoch}:${contextName}:crds:${crdName}`,
            forceRefresh,
            signal,
          },
          fetchInstances
        )
      ).value;

  const listRv = list.metadata?.resourceVersion ?? '';
  if (
    expectedListKind &&
    list.kind &&
    list.kind !== 'PartialObjectMetadataList' &&
    list.kind !== expectedListKind
  ) {
    throw new K8sTransportError(
      'CONFLICT',
      `CRD "${crdName}" listKind mismatch (expected ${expectedListKind}, received ${list.kind}).`
    );
  }
  if (cursor && cursor.listResourceVersion && listRv && cursor.listResourceVersion !== listRv) {
    throw new K8sTransportError(
      'EXPIRED',
      `CRD instance list resourceVersion changed during pagination (${cursor.listResourceVersion} -> ${listRv}). Refresh to reload.`
    );
  }

  // Step 4: Post-list CRD definition recheck
  const recheckRes = await deps.transport.requestJson<K8sCrdObject>(snapshot, contextName, {
    path: `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${encodeSeg(crdName)}`,
    preferPartialMetadata: false,
    budgetStage: 'crd-definition-verify',
    signal,
  });
  const recheckMeta = getMetadata(recheckRes.data);
  const recheckUid = recheckMeta.uid ?? '';
  const recheckRv = recheckMeta.resourceVersion ?? '';
  if ((liveUid && recheckUid !== liveUid) || (liveRv && recheckRv !== liveRv)) {
    throw new K8sTransportError(
      'RESOURCE_CHANGED',
      `CRD "${crdName}" definition changed while listing instances. Refresh Custom Resources and retry.`
    );
  }

  const items = sortByName(list.items ?? [], (item) => getMetadata(item).name ?? '');
  const nodes: ExplorerNodeDto[] = items
    .map((item): ExplorerNodeDto | null => {
      const meta = getMetadata(item);
      const name = meta.name;
      if (!name) return null;
      const itemNs = isNamespaced ? (meta.namespace ?? activeNs) : undefined;
      return {
        id: `${contextName}:crd-inst:${crdName}:${itemNs ?? '_cluster'}:${name}`,
        kind: 'crd-instance',
        label: name,
        copyValue: name,
        tooltip: `${expectedKind ?? plural} (${group}/${version})\n${itemNs ? `${itemNs}/${name}` : name}`,
        icon: 'crd',
        tone: 'neutral',
        expandable: false,
        context: contextName,
        namespace: itemNs,
        resource: {
          group,
          version,
          kind: expectedKind ?? plural,
          listKind: expectedListKind,
          plural,
          crdName,
          name,
          namespace: itemNs,
          uid: meta.uid,
          resourceVersion: meta.resourceVersion,
          creationTimestamp: meta.creationTimestamp,
          namespaced: isNamespaced,
        },
        actions: ['load', 'diff', 'apply', 'get', 'describe', 'show-events', 'add-watch', 'explain', 'delete', 'deleteNow', 'copy-name', 'show-info'],
      };
    })
    .filter((n): n is ExplorerNodeDto => n !== null);

  // Step 5: Explicit Load more continuation node bound to query + CRD UID/RV + list RV + expiry
  const nextContinue = list.metadata?.continue;
  if (typeof nextContinue === 'string' && nextContinue.length > 0) {
    const nextCursor: CrdCursor = {
      token: nextContinue,
      group,
      version,
      plural,
      crdName,
      namespaced: isNamespaced,
      namespace: effectiveNs,
      crdUid: liveUid,
      crdResourceVersion: liveRv,
      listResourceVersion: listRv || cursor?.listResourceVersion || '',
      queryKey,
      expiresAt: deps.now() + deps.crdCursorTtlMs,
    };
    nodes.push({
      id: `${contextName}:load-more:${crdName}:${nextContinue.slice(0, 16)}`,
      kind: 'load-more',
      label: 'Load more...',
      copyValue: '',
      description: `${group}/${version}`,
      tooltip: `Load next page of ${plural} (${group}/${version})`,
      icon: 'more',
      tone: 'progressing',
      expandable: false,
      context: contextName,
      namespace: effectiveNs,
      resource: {
        crdName,
        group,
        version,
        plural,
        namespaced: isNamespaced,
      },
      cursor: nextCursor,
      actions: ['load-more'],
    });
  }

  return {
    nodes,
    listResourceVersion: listRv || undefined,
    fetchedAt: deps.now(),
  };
}
