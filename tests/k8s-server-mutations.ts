import type { IncomingMessage, ServerResponse } from 'node:http';

export interface RecordedMutationRequest {
  method: string;
  pathname: string;
  searchParams: Record<string, string>;
  contentType?: string;
  bodyText: string;
  bodyJson?: unknown;
}

export interface MutationStoreFaults {
  failWriteStatus?: number;
  failWriteMessage?: string;
  failWritePaths?: Set<string>;
  forbiddenGetPaths?: Set<string>;
  delayWriteMs?: number;
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function deepMerge(target: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...target };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) {
      delete out[k];
    } else if (isRec(v) && isRec(out[k])) {
      out[k] = deepMerge(out[k] as Record<string, unknown>, v);
    } else {
      out[k] = structuredClone(v);
    }
  }
  return out;
}

/**
 * Stateful in-memory Kubernetes object store & HTTP mutation handler for
 * Phase 3 tests (`POST` / `PUT` / `PATCH` / `DELETE`, `/scale`, `gracePeriodSeconds`,
 * CronJobs, Jobs, Services, ConfigMaps, Secrets, Namespaces, UID/RV bumping, conflicts).
 */
export class MockMutationStore {
  public readonly objects = new Map<string, Record<string, unknown>>();
  public readonly mutationRequests: RecordedMutationRequest[] = [];
  public faults: MutationStoreFaults = {};
  private rvCounter = 2000;
  private uidCounter = 100;

  constructor() {
    this.seedDefaults();
  }

  public reset(): void {
    this.objects.clear();
    this.mutationRequests.length = 0;
    this.faults = {};
    this.rvCounter = 2000;
    this.uidCounter = 100;
    this.seedDefaults();
  }

  public nextRv(): string {
    this.rvCounter += 1;
    return String(this.rvCounter);
  }

  public nextUid(prefix = 'uid'): string {
    this.uidCounter += 1;
    return `${prefix}-${this.uidCounter}`;
  }

  public seedDefaults(): void {
    this.put('/api/v1/namespaces/default', {
      apiVersion: 'v1',
      kind: 'Namespace',
      metadata: { name: 'default', uid: 'ns-default', resourceVersion: '100' },
      status: { phase: 'Active' },
    });
    this.put('/api/v1/namespaces/staging', {
      apiVersion: 'v1',
      kind: 'Namespace',
      metadata: { name: 'staging', uid: 'ns-staging', resourceVersion: '102' },
      status: { phase: 'Active' },
    });
    this.put('/api/v1/namespaces/ephemeral-ns', {
      apiVersion: 'v1',
      kind: 'Namespace',
      metadata: { name: 'ephemeral-ns', uid: 'ns-ephemeral', resourceVersion: '105' },
      status: { phase: 'Active' },
    });
    this.put('/api/v1/namespaces/ephemeral-ns/pods/temp-pod', {
      apiVersion: 'v1',
      kind: 'Pod',
      metadata: { name: 'temp-pod', namespace: 'ephemeral-ns', uid: 'pod-temp-1', resourceVersion: '106' },
      spec: { containers: [{ name: 'c1', image: 'busybox' }] },
      status: { phase: 'Running' },
    });
    this.put('/apis/apps/v1/namespaces/default/deployments/web', {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: { name: 'web', namespace: 'default', uid: 'dep-web', resourceVersion: '401', labels: { app: 'web' } },
      spec: {
        replicas: 2,
        selector: { matchLabels: { app: 'web' } },
        template: { metadata: { labels: { app: 'web' } }, spec: { containers: [{ name: 'nginx', image: 'nginx:1.27' }] } },
      },
      status: { readyReplicas: 2, availableReplicas: 2 },
    });
    this.put('/apis/apps/v1/namespaces/default/deployments/no-selector-dep', {
      apiVersion: 'apps/v1',
      kind: 'Deployment',
      metadata: { name: 'no-selector-dep', namespace: 'default', uid: 'dep-nosel', resourceVersion: '405' },
      spec: { replicas: 1, selector: {} },
    });
    this.put('/apis/apps/v1/namespaces/default/statefulsets/db', {
      apiVersion: 'apps/v1',
      kind: 'StatefulSet',
      metadata: { name: 'db', namespace: 'default', uid: 'sts-db', resourceVersion: '410' },
      spec: { replicas: 1, selector: { matchLabels: { app: 'db' } } },
    });
    this.put('/apis/apps/v1/namespaces/default/replicasets/web-rs', {
      apiVersion: 'apps/v1',
      kind: 'ReplicaSet',
      metadata: { name: 'web-rs', namespace: 'default', uid: 'rs-web', resourceVersion: '415' },
      spec: { replicas: 2, selector: { matchLabels: { app: 'web' } } },
    });
    this.put('/api/v1/namespaces/default/replicationcontrollers/legacy-rc', {
      apiVersion: 'v1',
      kind: 'ReplicationController',
      metadata: { name: 'legacy-rc', namespace: 'default', uid: 'rc-legacy', resourceVersion: '418' },
      spec: { replicas: 1, selector: { app: 'legacy' } },
    });
    this.put('/apis/batch/v1/namespaces/default/jobs/migrate', {
      apiVersion: 'batch/v1',
      kind: 'Job',
      metadata: { name: 'migrate', namespace: 'default', uid: 'job-mig', resourceVersion: '430' },
      spec: { parallelism: 1, selector: { matchLabels: { 'job-name': 'migrate' } } },
    });
    this.put('/apis/batch/v1/namespaces/default/cronjobs/nightly', {
      apiVersion: 'batch/v1',
      kind: 'CronJob',
      metadata: { name: 'nightly', namespace: 'default', uid: 'cj-1', resourceVersion: '440' },
      spec: {
        schedule: '0 2 * * *',
        jobTemplate: {
          metadata: { labels: { cron: 'nightly' }, annotations: { 'team.example/owner': 'platform' } },
          spec: {
            template: {
              spec: {
                restartPolicy: 'OnFailure',
                containers: [{ name: 'backup', image: 'busybox:1.36', command: ['echo', 'ok'] }],
              },
            },
          },
        },
      },
    });
    this.put('/api/v1/namespaces/default/pods/web-1', {
      apiVersion: 'v1',
      kind: 'Pod',
      metadata: { name: 'web-1', namespace: 'default', uid: 'pod-web-1', resourceVersion: '11', labels: { app: 'web', tier: 'frontend' } },
      spec: { containers: [{ name: 'nginx', image: 'nginx:1.27' }] },
      status: { phase: 'Running', podIP: '10.244.0.11' },
    });
    this.put('/api/v1/namespaces/default/services/web-svc', {
      apiVersion: 'v1',
      kind: 'Service',
      metadata: { name: 'web-svc', namespace: 'default', uid: 'svc-web', resourceVersion: '501' },
      spec: { type: 'ClusterIP', selector: { app: 'web' }, ports: [{ port: 80, targetPort: 8080, protocol: 'TCP' }] },
    });
    this.put('/api/v1/namespaces/default/configmaps/app-config', {
      apiVersion: 'v1',
      kind: 'ConfigMap',
      metadata: { name: 'app-config', namespace: 'default', uid: 'cm-1', resourceVersion: '700' },
      data: { 'log.level': 'info', 'sibling.key': 'keep-me' },
    });
    this.put('/api/v1/namespaces/default/secrets/app-secret', {
      apiVersion: 'v1',
      kind: 'Secret',
      type: 'Opaque',
      metadata: { name: 'app-secret', namespace: 'default', uid: 'sec-1', resourceVersion: '710' },
      data: {
        existing: Buffer.from('SIBLING_SECRET_VALUE', 'utf8').toString('base64'),
      },
    });
  }

  public put(itemPath: string, obj: Record<string, unknown>): void {
    this.objects.set(itemPath, structuredClone(obj));
  }

  public get(itemPath: string): Record<string, unknown> | undefined {
    const obj = this.objects.get(itemPath);
    return obj ? structuredClone(obj) : undefined;
  }

  public bumpResource(itemPath: string, opts: { newUid?: string; newRv?: string } = {}): void {
    const obj = this.objects.get(itemPath);
    if (!obj || !isRec(obj.metadata)) return;
    if (opts.newUid) obj.metadata.uid = opts.newUid;
    obj.metadata.resourceVersion = opts.newRv ?? this.nextRv();
  }

  public listCollection(collectionPath: string): Record<string, unknown>[] {
    const prefix = `${collectionPath}/`;
    const items: Record<string, unknown>[] = [];
    for (const [key, obj] of this.objects.entries()) {
      if (key.startsWith(prefix) && !key.slice(prefix.length).includes('/')) {
        items.push(structuredClone(obj));
      }
    }
    return items;
  }

  /**
   * Attempts to handle a stateful read or mutation request. Returns `true` if handled.
   */
  public tryHandle(
    req: IncomingMessage,
    res: ServerResponse,
    pathname: string,
    searchParams: Record<string, string>,
    sendJson: (res: ServerResponse, status: number, body: unknown) => void
  ): boolean {
    const method = (req.method ?? 'GET').toUpperCase();

    if (method === 'GET') {
      if (this.faults.forbiddenGetPaths?.has(pathname)) {
        sendJson(res, 403, { kind: 'Status', status: 'Failure', reason: 'Forbidden', message: `RBAC denied for ${pathname}` });
        return true;
      }
      if (this.objects.has(pathname)) {
        sendJson(res, 200, this.objects.get(pathname));
        return true;
      }
      // List collection for dynamic namespaces like ephemeral-ns
      if (pathname.startsWith('/api/v1/namespaces/ephemeral-ns/') || pathname.startsWith('/apis/apps/v1/namespaces/ephemeral-ns/')) {
        const items = this.listCollection(pathname);
        sendJson(res, 200, { apiVersion: 'meta.k8s.io/v1', kind: 'PartialObjectMetadataList', items });
        return true;
      }
      return false;
    }

    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return false;
    }

    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer | string) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on('end', () => {
      const execute = (): void => {
        const bodyText = Buffer.concat(chunks).toString('utf8');
        let bodyJson: unknown;
        if (bodyText.trim()) {
          try {
            bodyJson = JSON.parse(bodyText);
          } catch {
            bodyJson = undefined;
          }
        }
        const contentType = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : undefined;
        this.mutationRequests.push({
          method,
          pathname,
          searchParams,
          contentType,
          bodyText,
          bodyJson,
        });

        if (this.faults.failWriteStatus && (!this.faults.failWritePaths || this.faults.failWritePaths.has(pathname))) {
          sendJson(res, this.faults.failWriteStatus, {
            kind: 'Status',
            status: 'Failure',
            message: this.faults.failWriteMessage ?? `Injected HTTP ${this.faults.failWriteStatus}`,
          });
          return;
        }

        if (method === 'POST') {
          this.handlePost(pathname, bodyJson, res, sendJson);
        } else if (method === 'PUT') {
          this.handlePut(pathname, bodyJson, res, sendJson);
        } else if (method === 'PATCH') {
          this.handlePatch(pathname, bodyJson, res, sendJson);
        } else if (method === 'DELETE') {
          this.handleDelete(pathname, res, sendJson);
        }
      };

      if (this.faults.delayWriteMs && this.faults.delayWriteMs > 0) {
        setTimeout(execute, this.faults.delayWriteMs);
      } else {
        execute();
      }
    });

    return true;
  }

  private handlePost(
    collectionPath: string,
    bodyJson: unknown,
    res: ServerResponse,
    sendJson: (res: ServerResponse, status: number, body: unknown) => void
  ): void {
    if (!isRec(bodyJson)) {
      sendJson(res, 400, { kind: 'Status', status: 'Failure', message: 'Invalid JSON body' });
      return;
    }
    const obj = structuredClone(bodyJson);
    const meta = isRec(obj.metadata) ? obj.metadata : {};
    let name = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : '';
    if (!name && typeof meta.generateName === 'string' && meta.generateName.trim()) {
      name = `${meta.generateName.trim()}${this.nextRv()}`;
    }
    if (!name) {
      sendJson(res, 422, { kind: 'Status', status: 'Failure', message: 'metadata.name is required' });
      return;
    }

    const itemPath = `${collectionPath}/${encodeURIComponent(name)}`;
    if (this.objects.has(itemPath)) {
      sendJson(res, 409, { kind: 'Status', status: 'Failure', reason: 'AlreadyExists', message: `"${name}" already exists` });
      return;
    }

    meta.name = name;
    meta.uid = typeof meta.uid === 'string' && meta.uid ? meta.uid : this.nextUid('created');
    meta.resourceVersion = this.nextRv();
    obj.metadata = meta;
    this.objects.set(itemPath, obj);
    sendJson(res, 201, obj);
  }

  private handlePut(
    itemPath: string,
    bodyJson: unknown,
    res: ServerResponse,
    sendJson: (res: ServerResponse, status: number, body: unknown) => void
  ): void {
    if (!isRec(bodyJson)) {
      sendJson(res, 400, { kind: 'Status', status: 'Failure', message: 'Invalid JSON body' });
      return;
    }
    const existing = this.objects.get(itemPath);
    if (!existing) {
      sendJson(res, 404, { kind: 'Status', status: 'Failure', message: `Not found: ${itemPath}` });
      return;
    }
    const existingMeta = isRec(existing.metadata) ? existing.metadata : {};
    const nextObj = structuredClone(bodyJson);
    const nextMeta = isRec(nextObj.metadata) ? nextObj.metadata : {};

    if (
      typeof nextMeta.resourceVersion === 'string' &&
      typeof existingMeta.resourceVersion === 'string' &&
      nextMeta.resourceVersion !== existingMeta.resourceVersion
    ) {
      sendJson(res, 409, {
        kind: 'Status',
        status: 'Failure',
        reason: 'Conflict',
        message: 'Operation cannot be fulfilled: the object has been modified',
      });
      return;
    }

    nextMeta.uid = existingMeta.uid ?? this.nextUid('put');
    nextMeta.resourceVersion = this.nextRv();
    nextObj.metadata = nextMeta;
    this.objects.set(itemPath, nextObj);
    sendJson(res, 200, nextObj);
  }

  private handlePatch(
    pathname: string,
    bodyJson: unknown,
    res: ServerResponse,
    sendJson: (res: ServerResponse, status: number, body: unknown) => void
  ): void {
    if (!isRec(bodyJson)) {
      sendJson(res, 400, { kind: 'Status', status: 'Failure', message: 'Invalid JSON patch body' });
      return;
    }

    // Subresource `/scale`
    if (pathname.endsWith('/scale')) {
      const parentPath = pathname.slice(0, -'/scale'.length);
      const existing = this.objects.get(parentPath);
      if (!existing) {
        sendJson(res, 404, { kind: 'Status', status: 'Failure', message: `Not found: ${parentPath}` });
        return;
      }
      const patchSpec = isRec(bodyJson.spec) ? bodyJson.spec : {};
      const replicas = typeof patchSpec.replicas === 'number' ? patchSpec.replicas : 0;
      const spec = isRec(existing.spec) ? existing.spec : {};
      spec.replicas = replicas;
      existing.spec = spec;
      const meta = isRec(existing.metadata) ? existing.metadata : {};
      meta.resourceVersion = this.nextRv();
      existing.metadata = meta;
      this.objects.set(parentPath, existing);

      sendJson(res, 200, {
        apiVersion: 'autoscaling/v1',
        kind: 'Scale',
        metadata: { ...meta },
        spec: { replicas },
        status: { replicas },
      });
      return;
    }

    const existing = this.objects.get(pathname);
    if (!existing) {
      // Server-side apply can create a new object on PATCH
      const obj = structuredClone(bodyJson);
      const meta = isRec(obj.metadata) ? obj.metadata : {};
      meta.uid = this.nextUid('ssa');
      meta.resourceVersion = this.nextRv();
      obj.metadata = meta;
      this.objects.set(pathname, obj);
      sendJson(res, 200, obj);
      return;
    }

    const merged = deepMerge(existing, bodyJson);
    const existingMeta = isRec(existing.metadata) ? existing.metadata : {};
    const mergedMeta = isRec(merged.metadata) ? merged.metadata : {};
    mergedMeta.uid = existingMeta.uid;
    mergedMeta.resourceVersion = this.nextRv();
    merged.metadata = mergedMeta;
    this.objects.set(pathname, merged);
    sendJson(res, 200, merged);
  }

  private handleDelete(
    pathname: string,
    res: ServerResponse,
    sendJson: (res: ServerResponse, status: number, body: unknown) => void
  ): void {
    const existing = this.objects.get(pathname);
    if (!existing) {
      sendJson(res, 404, { kind: 'Status', status: 'Failure', message: `Not found: ${pathname}` });
      return;
    }
    this.objects.delete(pathname);
    sendJson(res, 200, {
      apiVersion: 'v1',
      kind: 'Status',
      status: 'Success',
      details: { name: isRec(existing.metadata) ? existing.metadata.name : '' },
    });
  }
}
