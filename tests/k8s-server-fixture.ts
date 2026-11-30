import { generateKeyPairSync, randomBytes, sign as cryptoSign, type KeyObject } from 'node:crypto';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import https, { type Server } from 'node:https';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { TLSSocket } from 'node:tls';
import { gzipSync } from 'node:zlib';
import { MockMutationStore } from './k8s-server-mutations.ts';
import { MockK8sWsHandler } from './k8s-ws-fixture.ts';

// ---------------------------------------------------------------------------
// Minimal Pure-TS X.509 v3 Certificate Generator (ECDSA P-256 + SHA-256)
// Zero external dependencies, zero host certs, works in any Node 22 container.
// ---------------------------------------------------------------------------

function derLength(len: number): Buffer {
  if (len < 0x80) return Buffer.from([len]);
  const bytes: number[] = [];
  let rem = len;
  while (rem > 0) {
    bytes.unshift(rem & 0xff);
    rem >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derTag(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), derLength(content.length), content]);
}

function derSeq(items: Buffer[]): Buffer {
  return derTag(0x30, Buffer.concat(items));
}

function derSet(items: Buffer[]): Buffer {
  return derTag(0x31, Buffer.concat(items));
}

function derInt(value: Buffer | number): Buffer {
  let buf = typeof value === 'number' ? Buffer.from([value]) : Buffer.from(value);
  while (buf.length > 1 && buf[0] === 0 && (buf[1]! & 0x80) === 0) {
    buf = buf.subarray(1);
  }
  if ((buf[0]! & 0x80) !== 0) {
    buf = Buffer.concat([Buffer.from([0x00]), buf]);
  }
  return derTag(0x02, buf);
}

function derBitString(content: Buffer, unusedBits = 0): Buffer {
  return derTag(0x03, Buffer.concat([Buffer.from([unusedBits]), content]));
}

function derOctetString(content: Buffer): Buffer {
  return derTag(0x04, content);
}

function derBool(val: boolean): Buffer {
  return derTag(0x01, Buffer.from([val ? 0xff : 0x00]));
}

function derOid(oid: string): Buffer {
  const parts = oid.split('.').map(Number);
  const out: number[] = [parts[0]! * 40 + parts[1]!];
  for (let i = 2; i < parts.length; i += 1) {
    let val = parts[i]!;
    const enc: number[] = [val & 0x7f];
    val >>= 7;
    while (val > 0) {
      enc.unshift((val & 0x7f) | 0x80);
      val >>= 7;
    }
    out.push(...enc);
  }
  return derTag(0x06, Buffer.from(out));
}

function derUtf8(str: string): Buffer {
  return derTag(0x0c, Buffer.from(str, 'utf8'));
}

function derUtcTime(date: Date): Buffer {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yy = pad(date.getUTCFullYear() % 100);
  const mm = pad(date.getUTCMonth() + 1);
  const dd = pad(date.getUTCDate());
  const hh = pad(date.getUTCHours());
  const mi = pad(date.getUTCMinutes());
  const ss = pad(date.getUTCSeconds());
  return derTag(0x17, Buffer.from(`${yy}${mm}${dd}${hh}${mi}${ss}Z`, 'ascii'));
}

function derNameCn(cn: string): Buffer {
  return derSeq([derSet([derSeq([derOid('2.5.4.3'), derUtf8(cn)])])]);
}

function derExtension(oid: string, critical: boolean, value: Buffer): Buffer {
  const items: Buffer[] = [derOid(oid)];
  if (critical) items.push(derBool(true));
  items.push(derOctetString(value));
  return derSeq(items);
}

function derToPem(label: string, der: Buffer): string {
  const b64 = der.toString('base64');
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 64) {
    lines.push(b64.slice(i, i + 64));
  }
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`;
}

function issueCert(params: {
  subjectCn: string;
  issuerCn: string;
  subjectPublicKey: KeyObject;
  issuerPrivateKey: KeyObject;
  isCa?: boolean;
  sanDns?: string[];
  sanIps?: Buffer[];
  extKeyUsageOids?: string[];
}): string {
  const sigAlg = derSeq([derOid('1.2.840.10045.4.3.2')]); // ecdsa-with-SHA256
  const serial = randomBytes(12);
  serial[0] = serial[0]! & 0x7f;

  const now = Date.now();
  const notBefore = new Date(now - 60_000);
  const notAfter = new Date(now + 365 * 24 * 60 * 60 * 1000);

  const extensions: Buffer[] = [
    derExtension(
      '2.5.29.19',
      true,
      derSeq(params.isCa ? [derBool(true)] : [])
    ),
  ];

  if (params.isCa) {
    // keyCertSign (bit 5) + cRLSign (bit 6) => 0x06, 1 unused bit
    extensions.push(derExtension('2.5.29.15', true, derBitString(Buffer.from([0x06]), 1)));
  }

  if ((params.sanDns && params.sanDns.length > 0) || (params.sanIps && params.sanIps.length > 0)) {
    const sanItems: Buffer[] = [];
    for (const dns of params.sanDns ?? []) {
      sanItems.push(derTag(0x82, Buffer.from(dns, 'ascii')));
    }
    for (const ip of params.sanIps ?? []) {
      sanItems.push(derTag(0x87, ip));
    }
    extensions.push(derExtension('2.5.29.17', false, derSeq(sanItems)));
  }

  if (params.extKeyUsageOids && params.extKeyUsageOids.length > 0) {
    extensions.push(
      derExtension('2.5.29.37', false, derSeq(params.extKeyUsageOids.map((o) => derOid(o))))
    );
  }

  const spki = params.subjectPublicKey.export({ type: 'spki', format: 'der' });

  const tbs = derSeq([
    derTag(0xa0, derInt(2)), // v3
    derInt(serial),
    sigAlg,
    derNameCn(params.issuerCn),
    derSeq([derUtcTime(notBefore), derUtcTime(notAfter)]),
    derNameCn(params.subjectCn),
    spki,
    derTag(0xa3, derSeq(extensions)),
  ]);

  const signature = cryptoSign('sha256', tbs, params.issuerPrivateKey);
  const certDer = derSeq([tbs, sigAlg, derBitString(signature, 0)]);
  return derToPem('CERTIFICATE', certDer);
}

export interface EphemeralPki {
  caCertPem: string;
  serverCertPem: string;
  serverKeyPem: string;
  clientCertPem: string;
  clientKeyPem: string;
}

export function generateEphemeralPki(): EphemeralPki {
  const caKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const serverKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const clientKeys = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });

  const caCertPem = issueCert({
    subjectCn: 'orca-k8s-test-ca',
    issuerCn: 'orca-k8s-test-ca',
    subjectPublicKey: caKeys.publicKey,
    issuerPrivateKey: caKeys.privateKey,
    isCa: true,
  });

  const serverCertPem = issueCert({
    subjectCn: 'localhost',
    issuerCn: 'orca-k8s-test-ca',
    subjectPublicKey: serverKeys.publicKey,
    issuerPrivateKey: caKeys.privateKey,
    sanDns: ['localhost'],
    sanIps: [Buffer.from([127, 0, 0, 1])],
    extKeyUsageOids: ['1.3.6.1.5.5.7.3.1'], // serverAuth
  });

  const clientCertPem = issueCert({
    subjectCn: 'orca-test-client',
    issuerCn: 'orca-k8s-test-ca',
    subjectPublicKey: clientKeys.publicKey,
    issuerPrivateKey: caKeys.privateKey,
    extKeyUsageOids: ['1.3.6.1.5.5.7.3.2'], // clientAuth
  });

  return {
    caCertPem,
    serverCertPem,
    serverKeyPem: serverKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    clientCertPem,
    clientKeyPem: clientKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  };
}

// ---------------------------------------------------------------------------
// Synthetic Helm v3 Release Secret Builder
// ---------------------------------------------------------------------------

export function encodeHelmReleaseSecret(params: {
  name: string;
  namespace: string;
  version: number;
  status: string;
  lastDeployed: string;
  chartName: string;
  chartVersion: string;
  appVersion: string;
  secretValues?: Record<string, unknown>;
  manifest?: string;
}): Record<string, unknown> {
  const releaseObj = {
    name: params.name,
    namespace: params.namespace,
    version: params.version,
    info: {
      status: params.status,
      last_deployed: params.lastDeployed,
      description: `Release ${params.name} rev ${params.version}`,
    },
    chart: {
      metadata: {
        name: params.chartName,
        version: params.chartVersion,
        appVersion: params.appVersion,
      },
      values: params.secretValues ?? {},
    },
    config: params.secretValues ?? {},
    manifest: params.manifest ?? '',
  };

  const gz = gzipSync(Buffer.from(JSON.stringify(releaseObj), 'utf8'));
  // Standard Helm v3 double-base64 inside K8s Secret JSON
  const innerB64 = gz.toString('base64');
  const outerB64 = Buffer.from(innerB64, 'utf8').toString('base64');

  return {
    apiVersion: 'v1',
    kind: 'Secret',
    type: 'helm.sh/release.v1',
    metadata: {
      name: `sh.helm.release.v1.${params.name}.v${params.version}`,
      namespace: params.namespace,
      uid: `helm-uid-${params.name}-${params.version}`,
      resourceVersion: String(500 + params.version),
      labels: {
        owner: 'helm',
        name: params.name,
        version: String(params.version),
        status: params.status,
      },
    },
    data: {
      release: outerB64,
    },
  };
}

// ---------------------------------------------------------------------------
// Mock Kubernetes API Server (127.0.0.1:0, HTTPS/TLS/mTLS)
// ---------------------------------------------------------------------------

export interface RecordedRequest {
  method: string;
  pathname: string;
  searchParams: Record<string, string>;
  accept: string;
  authorization?: string;
  headers?: Record<string, string | undefined>;
  clientAuthorized: boolean;
}

export interface MockK8sFaultConfig {
  expectedBearerToken?: string;
  expectedBasicAuth?: string;
  requireMtls?: boolean;
  redirectPath?: string;
  oversizedPath?: string;
  gzipPath?: string;
  gzipOversizedPath?: string;
  fail401Count?: number;
  crdDriftOnSecondRead?: boolean;
  crdUnservedGroup?: string;
  crdBudgetFailStage?: 'crd-definition-list' | 'crd-definition-verify' | 'crd-instance-list';
  podWeb1UidOverride?: string;
  logBurstLines?: number;
  logBurstLinePadding?: number;
  logKeepOpen?: boolean;
  watch410OnRv?: string;
  watchEmitPodFailure?: boolean;
  watchEmitEvent?: boolean;
  watchKeepOpen?: boolean;
  enableStatefulMutations?: boolean;
  enableDashboardService?: boolean;
  dashboardNamespace?: 'kubernetes-dashboard' | 'kube-system';
  wsRedirectPath?: string;
  wsFail401Count?: number;
}

export class MockK8sServer {
  public readonly pki: EphemeralPki;
  public readonly requests: RecordedRequest[] = [];
  public readonly mutations = new MockMutationStore();
  public readonly ws = new MockK8sWsHandler();
  public faults: MockK8sFaultConfig;
  private server: Server | null = null;
  private port = 0;
  private crdReadCounts = new Map<string, number>();
  private openStreams = new Set<ServerResponse>();
  private listRvCounter = 800;

  constructor(faults: MockK8sFaultConfig = {}) {
    this.pki = generateEphemeralPki();
    this.faults = { ...faults };
  }

  public get url(): string {
    return `https://127.0.0.1:${this.port}`;
  }

  public reset(): void {
    this.requests.length = 0;
    this.crdReadCounts.clear();
    this.mutations.reset();
    this.ws.reset();
  }

  public async start(): Promise<string> {
    this.server = https.createServer(
      {
        cert: this.pki.serverCertPem,
        key: this.pki.serverKeyPem,
        ca: this.pki.caCertPem,
        requestCert: true,
        rejectUnauthorized: false,
      },
      (req, res) => this.handleRequest(req, res)
    );

    this.server.on('upgrade', (req, socket, head) => {
      this.ws.faults = {
        expectedBearerToken: this.faults.expectedBearerToken,
        expectedBasicAuth: this.faults.expectedBasicAuth,
        requireMtls: this.faults.requireMtls,
        wsRedirectPath: this.faults.wsRedirectPath,
        wsFail401Count: this.faults.wsFail401Count,
      };
      this.ws.handleUpgrade(req, socket, head);
      this.faults.wsFail401Count = this.ws.faults.wsFail401Count;
    });

    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(0, '127.0.0.1', () => {
        const addr = this.server!.address();
        if (addr && typeof addr === 'object') {
          this.port = addr.port;
        }
        resolve();
      });
    });

    return this.url;
  }

  public async stop(): Promise<void> {
    this.ws.closeAll();
    for (const streamRes of this.openStreams) {
      try {
        streamRes.end();
        streamRes.destroy();
      } catch {
        // ignore
      }
    }
    this.openStreams.clear();
    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }

  private sendJson(res: ServerResponse, status: number, body: unknown): void {
    const payload = JSON.stringify(body);
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Content-Length': String(Buffer.byteLength(payload, 'utf8')),
    });
    res.end(payload);
  }

  private sendOversized(res: ServerResponse): void {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    const chunk = Buffer.from('{"pad":"' + 'A'.repeat(250_000) + '"}\n', 'utf8');
    // Stream 10 chunks (~2.5 MB) to trigger streaming MAX_K8S_RESPONSE_BYTES abort
    for (let i = 0; i < 10; i += 1) {
      if (res.destroyed) break;
      res.write(chunk);
    }
    res.end();
  }

  private toPartialMetadataList(items: Array<Record<string, unknown>>, listRv = '1000', cont?: string): unknown {
    return {
      apiVersion: 'meta.k8s.io/v1',
      kind: 'PartialObjectMetadataList',
      metadata: {
        resourceVersion: listRv,
        ...(cont ? { continue: cont } : {}),
      },
      items: items.map((item) => ({
        apiVersion: 'meta.k8s.io/v1',
        kind: 'PartialObjectMetadata',
        metadata: item.metadata,
      })),
    };
  }

  private handleRequest(req: IncomingMessage, res: ServerResponse): void {
    const parsedUrl = new URL(req.url ?? '/', 'https://127.0.0.1');
    const pathname = parsedUrl.pathname;
    const searchParams: Record<string, string> = {};
    for (const [k, v] of parsedUrl.searchParams.entries()) {
      searchParams[k] = v;
    }

    const tlsSocket = req.socket as TLSSocket;
    const clientAuthorized = Boolean(tlsSocket.authorized);
    const accept = String(req.headers.accept ?? '');
    const authorization = typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined;

    this.requests.push({
      method: req.method ?? 'GET',
      pathname,
      searchParams,
      accept,
      authorization,
      headers: {
        cookie: typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined,
        origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
        referer: typeof req.headers.referer === 'string' ? req.headers.referer : undefined,
        'x-forwarded-for':
          typeof req.headers['x-forwarded-for'] === 'string' ? req.headers['x-forwarded-for'] : undefined,
      },
      clientAuthorized,
    });

    // Fault: 3xx redirect
    if (this.faults.redirectPath && pathname === this.faults.redirectPath) {
      res.writeHead(302, { Location: `${this.url}/api/v1/namespaces` });
      res.end();
      return;
    }

    // Fault: oversized streaming response
    if (this.faults.oversizedPath && pathname === this.faults.oversizedPath) {
      this.sendOversized(res);
      return;
    }

    // Gzip response (valid small JSON)
    if (this.faults.gzipPath && pathname === this.faults.gzipPath) {
      const gz = gzipSync(Buffer.from(JSON.stringify({ kind: 'NamespaceList', items: [{ metadata: { name: 'gzipped-ns' } }] }), 'utf8'));
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
        'Content-Length': String(gz.byteLength),
      });
      res.end(gz);
      return;
    }

    // Gzip bomb / inflated budget overflow (>2MB inflated, tiny compressed)
    if (this.faults.gzipOversizedPath && pathname === this.faults.gzipOversizedPath) {
      const huge = Buffer.from('{"pad":"' + 'Z'.repeat(2_200_000) + '"}', 'utf8');
      const gz = gzipSync(huge);
      res.writeHead(200, {
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
        'Content-Length': String(gz.byteLength),
      });
      res.end(gz);
      return;
    }

    // Fault: forced 401 responses
    if (this.faults.fail401Count && this.faults.fail401Count > 0) {
      this.faults.fail401Count -= 1;
      this.sendJson(res, 401, { kind: 'Status', status: 'Failure', reason: 'Unauthorized', message: 'Unauthorized token' });
      return;
    }

    // Auth checks
    if (this.faults.requireMtls && !clientAuthorized) {
      this.sendJson(res, 401, { kind: 'Status', status: 'Failure', message: 'mTLS client certificate required' });
      return;
    }
    if (this.faults.expectedBearerToken) {
      if (authorization !== `Bearer ${this.faults.expectedBearerToken}`) {
        this.sendJson(res, 401, { kind: 'Status', status: 'Failure', message: 'Invalid bearer token' });
        return;
      }
    }
    if (this.faults.expectedBasicAuth) {
      if (authorization !== `Basic ${this.faults.expectedBasicAuth}`) {
        this.sendJson(res, 401, { kind: 'Status', status: 'Failure', message: 'Invalid basic credentials' });
        return;
      }
    }

    const wantsPartial = accept.includes('PartialObjectMetadataList');

    // Stateful Phase 3 mutation routes (and stateful GETs when enabled)
    const upperMethod = (req.method ?? 'GET').toUpperCase();
    if (
      this.faults.enableStatefulMutations ||
      upperMethod === 'POST' ||
      upperMethod === 'PUT' ||
      upperMethod === 'PATCH' ||
      upperMethod === 'DELETE'
    ) {
      if (
        this.mutations.tryHandle(req, res, pathname, searchParams, (r, s, b) =>
          this.sendJson(r, s, b)
        )
      ) {
        return;
      }
    }

    // Built-in fixtures
    const podsFixture: Array<Record<string, unknown>> = [
      {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: {
          name: 'web-1',
          namespace: 'default',
          uid: this.faults.podWeb1UidOverride ?? 'pod-web-1',
          resourceVersion: '11',
          labels: { app: 'web' },
          creationTimestamp: '2026-11-01T00:00:00Z',
        },
        spec: {
          nodeName: 'node-a',
          serviceAccountName: 'web-sa',
          restartPolicy: 'Always',
          initContainers: [{ name: 'init-db', image: 'busybox:1.36' }],
          containers: [
            {
              name: 'nginx',
              image: 'nginx:1.27',
              ports: [
                { name: 'dns-udp', containerPort: 53, protocol: 'UDP' },
                { name: 'http', containerPort: 8080, protocol: 'TCP' },
                { name: 'metrics', containerPort: 9090, protocol: 'TCP' },
              ],
            },
          ],
          ephemeralContainers: [{ name: 'debugger', image: 'alpine:3.20' }],
        },
        status: {
          phase: 'Running',
          podIP: '10.244.0.11',
          hostIP: '192.168.1.10',
          initContainerStatuses: [
            { name: 'init-db', ready: true, restartCount: 0, state: { terminated: { reason: 'Completed', exitCode: 0 } } },
          ],
          containerStatuses: [
            { name: 'nginx', ready: true, restartCount: 1, state: { running: {} } },
          ],
          ephemeralContainerStatuses: [
            { name: 'debugger', ready: true, restartCount: 0, state: { running: {} } },
          ],
          conditions: [
            { type: 'Ready', status: 'True', reason: 'ContainersReady', message: 'All containers ready' },
          ],
        },
      },
      {
        metadata: {
          name: 'crash-1',
          namespace: 'default',
          uid: 'pod-crash-1',
          resourceVersion: '12',
          labels: { app: 'broken' },
        },
        spec: { nodeName: 'node-b', containers: [{ name: 'worker' }] },
        status: {
          phase: 'Running',
          podIP: '10.244.0.12',
          containerStatuses: [
            { name: 'worker', ready: false, state: { waiting: { reason: 'CrashLoopBackOff' } } },
          ],
        },
      },
      {
        metadata: {
          name: 'db-0',
          namespace: 'default',
          uid: 'pod-db-0',
          resourceVersion: '13',
          labels: { app: 'db', tier: 'data' },
        },
        spec: { nodeName: 'node-b', containers: [{ name: 'postgres' }] },
        status: {
          phase: 'Running',
          podIP: '10.244.0.20',
          containerStatuses: [{ name: 'postgres', ready: true, state: { running: {} } }],
        },
      },
      {
        metadata: {
          name: 'agent-a',
          namespace: 'default',
          uid: 'pod-agent-a',
          resourceVersion: '14',
          labels: { app: 'agent' },
        },
        spec: { nodeName: 'node-a', containers: [{ name: 'agent' }] },
        status: {
          phase: 'Running',
          podIP: '10.244.0.30',
          containerStatuses: [{ name: 'agent', ready: true, state: { running: {} } }],
        },
      },
      {
        metadata: {
          name: 'migrate-xyz',
          namespace: 'default',
          uid: 'pod-migrate-xyz',
          resourceVersion: '15',
          labels: { 'job-name': 'migrate' },
        },
        spec: { nodeName: 'node-a', containers: [{ name: 'migrate' }] },
        status: {
          phase: 'Succeeded',
          podIP: '10.244.0.40',
          containerStatuses: [{ name: 'migrate', ready: true, state: { terminated: { exitCode: 0 } } }],
        },
      },
      {
        metadata: {
          name: 'coredns-1',
          namespace: 'kube-system',
          uid: 'pod-coredns-1',
          resourceVersion: '16',
          labels: { k8s_app: 'kube-dns' },
        },
        spec: { nodeName: 'node-a', containers: [{ name: 'coredns' }] },
        status: {
          phase: 'Running',
          podIP: '10.244.0.2',
          containerStatuses: [{ name: 'coredns', ready: true, state: { running: {} } }],
        },
      },
    ];

    // 0. Cluster Info & OpenAPI v2
    if (pathname === '/version') {
      this.sendJson(res, 200, {
        major: '1',
        minor: '31',
        gitVersion: 'v1.31.2',
        goVersion: 'go1.23.2',
        platform: 'linux/amd64',
      });
      return;
    }

    if (pathname === '/api') {
      this.sendJson(res, 200, { kind: 'APIVersions', versions: ['v1'] });
      return;
    }

    if (pathname === '/apis') {
      this.sendJson(res, 200, {
        kind: 'APIGroupList',
        groups: [
          { name: 'apps', preferredVersion: { groupVersion: 'apps/v1' } },
          { name: 'batch', preferredVersion: { groupVersion: 'batch/v1' } },
          { name: 'networking.k8s.io', preferredVersion: { groupVersion: 'networking.k8s.io/v1' } },
        ],
      });
      return;
    }

    if (pathname === '/openapi/v2') {
      this.sendJson(res, 200, {
        swagger: '2.0',
        definitions: {
          'io.k8s.api.core.v1.Pod': {
            description: 'Pod is a collection of containers that can run on a host.',
            type: 'object',
            'x-kubernetes-group-version-kind': [{ group: '', version: 'v1', kind: 'Pod' }],
            properties: {
              apiVersion: { type: 'string', description: 'APIVersion defines the versioned schema.' },
              kind: { type: 'string', description: 'Kind is a string value representing the REST resource.' },
              spec: { $ref: '#/definitions/io.k8s.api.core.v1.PodSpec', description: 'Specification of the desired behavior of the pod.' },
            },
          },
          'io.k8s.api.core.v1.PodSpec': {
            description: 'PodSpec is a description of a pod.',
            type: 'object',
            required: ['containers'],
            properties: {
              containers: {
                type: 'array',
                description: 'List of containers belonging to the pod.',
                items: { $ref: '#/definitions/io.k8s.api.core.v1.Container' },
              },
              restartPolicy: { type: 'string', description: 'Restart policy for all containers within the pod.' },
              nodeName: { type: 'string', description: 'NodeName is a request to schedule this pod onto a specific node.' },
            },
          },
          'io.k8s.api.core.v1.Container': {
            description: 'A single application container that you want to run within a pod.',
            type: 'object',
            required: ['name'],
            properties: {
              name: { type: 'string', description: 'Name of the container specified as a DNS_LABEL.' },
              image: { type: 'string', description: 'Container image name.' },
            },
          },
        },
      });
      return;
    }

    // Watch streams (?watch=true)
    if (searchParams.watch === 'true') {
      this.handleWatchRequest(pathname, searchParams, res);
      return;
    }

    // Events endpoints
    if (pathname === '/api/v1/namespaces/default/events' || pathname === '/api/v1/events') {
      const allEvents = [
        {
          apiVersion: 'v1',
          kind: 'Event',
          metadata: { name: 'web-1.ev2', namespace: 'default', uid: 'ev-uid-2', resourceVersion: '802' },
          type: 'Warning',
          reason: 'BackOff',
          message: 'Back-off restarting failed container',
          count: 4,
          firstTimestamp: '2026-11-29T01:00:00Z',
          lastTimestamp: '2026-11-29T01:05:00Z',
          involvedObject: { kind: 'Pod', name: 'web-1', uid: this.faults.podWeb1UidOverride ?? 'pod-web-1' },
          source: { component: 'kubelet', host: 'node-a' },
        },
        {
          apiVersion: 'v1',
          kind: 'Event',
          metadata: { name: 'web-1.ev1', namespace: 'default', uid: 'ev-uid-1', resourceVersion: '801' },
          type: 'Normal',
          reason: 'Scheduled',
          message: 'Successfully assigned default/web-1 to node-a',
          count: 1,
          firstTimestamp: '2026-11-29T00:59:00Z',
          lastTimestamp: '2026-11-29T00:59:00Z',
          involvedObject: { kind: 'Pod', name: 'web-1', uid: this.faults.podWeb1UidOverride ?? 'pod-web-1' },
          source: { component: 'default-scheduler' },
        },
      ];
      const fs = searchParams.fieldSelector ?? '';
      let filtered = allEvents;
      if (fs.startsWith('involvedObject.name=')) {
        const targetName = fs.slice('involvedObject.name='.length);
        filtered = allEvents.filter((e) => e.involvedObject.name === targetName);
      }
      this.listRvCounter += 1;
      this.sendJson(res, 200, {
        kind: 'EventList',
        metadata: { resourceVersion: String(this.listRvCounter) },
        items: filtered,
      });
      return;
    }

    // Pod Logs endpoint (/api/v1/namespaces/default/pods/<name>/log)
    const logMatch = /^\/api\/v1\/namespaces\/([^/]+)\/pods\/([^/]+)\/log$/.exec(pathname);
    if (logMatch) {
      this.handleLogRequest(logMatch[2]!, searchParams, res);
      return;
    }

    // 1. Namespaces
    if (pathname === '/api/v1/namespaces') {
      const items = ['default', 'kube-system', 'staging'].map((name, i) => ({
        metadata: { name, uid: `ns-${i}`, resourceVersion: String(100 + i) },
      }));
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'NamespaceList', items });
      return;
    }

    // 2. Nodes
    if (pathname === '/api/v1/nodes') {
      const items = ['node-a', 'node-b'].map((name, i) => ({
        metadata: { name, uid: `node-${i}`, resourceVersion: String(200 + i) },
      }));
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'NodeList', items });
      return;
    }

    // 3. Cross-namespace Pods (fieldSelector=spec.nodeName=...)
    if (pathname === '/api/v1/pods') {
      const fs = searchParams.fieldSelector ?? '';
      let filtered = podsFixture;
      if (fs.startsWith('spec.nodeName=')) {
        const targetNode = fs.slice('spec.nodeName='.length);
        filtered = podsFixture.filter((p) => (p.spec as { nodeName?: string }).nodeName === targetNode);
      }
      this.sendJson(res, 200, { kind: 'PodList', metadata: { resourceVersion: '300' }, items: filtered });
      return;
    }

    // 4. Namespaced Pods (with labelSelector filtering)
    if (pathname === '/api/v1/namespaces/default/pods') {
      let filtered = podsFixture.filter((p) => (p.metadata as { namespace?: string }).namespace === 'default');
      const ls = searchParams.labelSelector;
      if (ls) {
        filtered = filtered.filter((p) => matchesSimpleLabelSelector((p.metadata as { labels?: Record<string, string> }).labels ?? {}, ls));
      }
      this.sendJson(res, 200, { kind: 'PodList', metadata: { resourceVersion: '301' }, items: filtered });
      return;
    }

    // Single Pod GET
    if (pathname === '/api/v1/namespaces/default/pods/annotated-pod') {
      this.sendJson(res, 200, {
        apiVersion: 'v1',
        kind: 'Pod',
        metadata: {
          name: 'annotated-pod',
          namespace: 'default',
          uid: 'pod-ann-1',
          resourceVersion: '22',
          annotations: {
            'kubectl.kubernetes.io/last-applied-configuration': 'A'.repeat(20_000),
          },
        },
        spec: { containers: [{ name: 'app', image: 'nginx:1.27' }] },
        status: { phase: 'Running' },
      });
      return;
    }

    if (pathname.startsWith('/api/v1/namespaces/default/pods/')) {
      const name = pathname.split('/').pop();
      const found = podsFixture.find((p) => (p.metadata as { name?: string }).name === name);
      if (found) {
        this.sendJson(res, 200, found);
        return;
      }
    }

    // 5. Deployments (full list + single Deployment GET)
    if (pathname === '/apis/apps/v1/namespaces/default/deployments/web') {
      this.sendJson(res, 200, {
        metadata: { name: 'web', namespace: 'default', uid: 'dep-web', resourceVersion: '401' },
        spec: {
          replicas: 2,
          selector: { matchLabels: { app: 'web' } },
          template: {
            spec: {
              containers: [
                {
                  name: 'nginx',
                  ports: [
                    { name: 'http', containerPort: 8080, protocol: 'TCP' },
                    { name: 'metrics', containerPort: 9090, protocol: 'TCP' },
                  ],
                },
              ],
            },
          },
        },
        status: { readyReplicas: 2, availableReplicas: 2 },
      });
      return;
    }
    if (pathname === '/apis/apps/v1/namespaces/default/deployments') {
      const items = [
        {
          metadata: { name: 'web', namespace: 'default', uid: 'dep-web', resourceVersion: '401' },
          spec: { replicas: 2, selector: { matchLabels: { app: 'web' } } },
          status: { readyReplicas: 2, availableReplicas: 2 },
        },
        {
          metadata: { name: 'broken-dep', namespace: 'default', uid: 'dep-broken', resourceVersion: '402' },
          spec: { replicas: 1, selector: {} },
          status: {
            readyReplicas: 0,
            availableReplicas: 0,
            conditions: [{ type: 'ReplicaFailure', status: 'True' }],
          },
        },
      ];
      this.sendJson(res, 200, { kind: 'DeploymentList', metadata: { resourceVersion: '400' }, items });
      return;
    }

    // 6. StatefulSets / DaemonSets / Jobs / CronJobs
    if (pathname === '/apis/apps/v1/namespaces/default/statefulsets') {
      const items = [{ metadata: { name: 'db', namespace: 'default', uid: 'sts-db', resourceVersion: '410' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'StatefulSetList', items });
      return;
    }
    if (pathname === '/apis/apps/v1/namespaces/default/statefulsets/db') {
      this.sendJson(res, 200, {
        metadata: { name: 'db', namespace: 'default', uid: 'sts-db', resourceVersion: '410' },
        spec: {
          selector: {
            matchLabels: { app: 'db' },
            matchExpressions: [{ key: 'tier', operator: 'In', values: ['data'] }],
          },
        },
      });
      return;
    }

    if (pathname === '/apis/apps/v1/namespaces/default/daemonsets') {
      const items = [{ metadata: { name: 'agent', namespace: 'default', uid: 'ds-agent', resourceVersion: '420' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'DaemonSetList', items });
      return;
    }
    if (pathname === '/apis/apps/v1/namespaces/default/daemonsets/agent') {
      this.sendJson(res, 200, {
        metadata: { name: 'agent', namespace: 'default', uid: 'ds-agent', resourceVersion: '420' },
        spec: { selector: { matchLabels: { app: 'agent' } } },
      });
      return;
    }

    if (pathname === '/apis/batch/v1/namespaces/default/jobs') {
      const items = [{ metadata: { name: 'migrate', namespace: 'default', uid: 'job-mig', resourceVersion: '430' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'JobList', items });
      return;
    }
    if (pathname === '/apis/batch/v1/namespaces/default/jobs/migrate') {
      this.sendJson(res, 200, {
        metadata: { name: 'migrate', namespace: 'default', uid: 'job-mig', resourceVersion: '430' },
        spec: { selector: { matchLabels: { 'job-name': 'migrate' } } },
      });
      return;
    }

    if (pathname === '/apis/batch/v1/namespaces/default/cronjobs') {
      const items = [{ metadata: { name: 'nightly', namespace: 'default', uid: 'cj-1', resourceVersion: '440' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'CronJobList', items });
      return;
    }

    // 7. Network: Services, Endpoints, Ingress
    if (pathname === '/api/v1/namespaces/default/services/web-svc') {
      this.sendJson(res, 200, {
        apiVersion: 'v1',
        kind: 'Service',
        metadata: { name: 'web-svc', namespace: 'default', uid: 'svc-web', resourceVersion: '501' },
        spec: {
          type: 'ClusterIP',
          clusterIP: '10.96.0.10',
          ports: [
            { name: 'udp-skip', port: 53, targetPort: 53, protocol: 'UDP' },
            { name: 'http', port: 80, targetPort: 'http', protocol: 'TCP' },
            { name: 'alt', port: 8443, targetPort: 9090, protocol: 'TCP' },
          ],
          selector: { app: 'web' },
        },
      });
      return;
    }

    if (
      pathname === '/api/v1/namespaces/kubernetes-dashboard/services' ||
      pathname === '/api/v1/namespaces/kube-system/services'
    ) {
      const targetNs = this.faults.dashboardNamespace ?? 'kubernetes-dashboard';
      const ns = pathname.includes('kubernetes-dashboard') ? 'kubernetes-dashboard' : 'kube-system';
      const items: Array<Record<string, unknown>> = [];
      if (ns === 'kube-system') {
        items.push({
          metadata: { name: 'kube-dns', namespace: 'kube-system', uid: 'svc-dns', labels: { 'k8s-app': 'kube-dns' } },
          spec: { type: 'ClusterIP', ports: [{ name: 'dns', port: 53, protocol: 'UDP' }] },
        });
      }
      if (this.faults.enableDashboardService && ns === targetNs) {
        items.push({
          metadata: {
            name: 'kubernetes-dashboard',
            namespace: ns,
            uid: 'svc-dashboard-1',
            labels: { 'k8s-app': 'kubernetes-dashboard' },
          },
          spec: {
            type: 'ClusterIP',
            ports: [{ name: 'https', port: 443, targetPort: 8443, protocol: 'TCP' }],
          },
        });
      }
      this.sendJson(res, 200, { kind: 'ServiceList', metadata: { resourceVersion: '505' }, items });
      return;
    }

    const dashProxyMatch = /^\/api\/v1\/namespaces\/([^/]+)\/services\/(https?):kubernetes-dashboard:(\d+)\/proxy(.*)$/.exec(
      pathname
    );
    if (dashProxyMatch && this.faults.enableDashboardService) {
      const ns = dashProxyMatch[1]!;
      const scheme = dashProxyMatch[2]!;
      const port = dashProxyMatch[3]!;
      const proxyPrefix = `/api/v1/namespaces/${ns}/services/${scheme}:kubernetes-dashboard:${port}/proxy`;
      const subPath = dashProxyMatch[4] || '/';
      if (subPath === '/redirect-external') {
        res.writeHead(302, { Location: 'https://evil.example/steal-token' });
        res.end();
        return;
      }
      if (subPath === '/redirect-prefix-smuggle') {
        res.writeHead(302, { Location: `${proxyPrefix}//evil.example` });
        res.end();
        return;
      }
      if (subPath === '/redirect-backslash') {
        res.writeHead(302, { Location: '/\\evil.example' });
        res.end();
        return;
      }
      if (subPath === '/redirect-safe-relative') {
        res.writeHead(302, { Location: `${proxyPrefix}/workloads` });
        res.end();
        return;
      }
      const html = `<!doctype html><html><body><h1>Kubernetes Dashboard Mock</h1><p>path=${subPath}</p></body></html>`;
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': String(Buffer.byteLength(html, 'utf8')),
      });
      res.end(html);
      return;
    }

    if (pathname === '/api/v1/namespaces/default/services') {
      const items = [
        {
          metadata: { name: 'web-svc', namespace: 'default', uid: 'svc-web', resourceVersion: '501' },
          spec: {
            type: 'ClusterIP',
            clusterIP: '10.96.0.10',
            ports: [{ port: 80, protocol: 'TCP' }],
            selector: { app: 'web' },
          },
        },
        {
          metadata: { name: 'external-svc', namespace: 'default', uid: 'svc-ext', resourceVersion: '502' },
          spec: {
            type: 'ExternalName',
            externalName: 'api.example.com',
          },
        },
      ];
      this.sendJson(res, 200, { kind: 'ServiceList', metadata: { resourceVersion: '500' }, items });
      return;
    }

    if (pathname === '/api/v1/namespaces/default/endpoints') {
      const items = [{ metadata: { name: 'web-svc', namespace: 'default', uid: 'ep-1', resourceVersion: '510' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'EndpointsList', items });
      return;
    }

    if (pathname === '/apis/networking.k8s.io/v1/namespaces/default/ingresses') {
      const items = [{ metadata: { name: 'web-ing', namespace: 'default', uid: 'ing-1', resourceVersion: '520' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'IngressList', items });
      return;
    }

    // 8. Storage: PVs, PVCs, StorageClasses
    if (pathname === '/api/v1/persistentvolumes') {
      const items = [{ metadata: { name: 'pv-01', uid: 'pv-1', resourceVersion: '600' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'PersistentVolumeList', items });
      return;
    }
    if (pathname === '/api/v1/namespaces/default/persistentvolumeclaims') {
      const items = [{ metadata: { name: 'data-pvc', namespace: 'default', uid: 'pvc-1', resourceVersion: '610' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'PersistentVolumeClaimList', items });
      return;
    }
    if (pathname === '/apis/storage.k8s.io/v1/storageclasses') {
      const items = [{ metadata: { name: 'standard', uid: 'sc-1', resourceVersion: '620' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'StorageClassList', items });
      return;
    }

    // 9. Configuration: ConfigMaps & Secrets (+ Helm release secrets when labelSelector=owner=helm)
    if (pathname === '/api/v1/namespaces/default/configmaps') {
      const items = [{ metadata: { name: 'app-config', namespace: 'default', uid: 'cm-1', resourceVersion: '700' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'ConfigMapList', items });
      return;
    }
    if (pathname === '/api/v1/namespaces/default/configmaps/app-config') {
      this.sendJson(res, 200, {
        kind: 'ConfigMap',
        metadata: { name: 'app-config', namespace: 'default', uid: 'cm-1', resourceVersion: '700' },
        data: { 'log.level': 'info', 'app.yaml': 'port: 8080\nCONFIG_VALUE_SHOULD_NOT_BE_IN_TREE' },
      });
      return;
    }

    if (pathname === '/api/v1/namespaces/default/configmaps/edge-config') {
      this.sendJson(res, 200, {
        kind: 'ConfigMap',
        metadata: { name: 'edge-config', namespace: 'default', uid: 'cm-edge-1', resourceVersion: '705' },
        data: { 'normal.txt': 'hello world', 'empty.txt': '' },
        binaryData: {
          'blob.bin': Buffer.from([0x00, 0x01, 0x89, 0x50, 0x4e, 0x47]).toString('base64'),
          'bad.b64': 'not-valid-base64!!!',
        },
      });
      return;
    }

    if (pathname === '/api/v1/namespaces/default/secrets/edge-secret') {
      this.sendJson(res, 200, {
        kind: 'Secret',
        type: 'Opaque',
        metadata: { name: 'edge-secret', namespace: 'default', uid: 'sec-edge-1', resourceVersion: '715' },
        data: {
          text: Buffer.from('SECRET_PLAIN_VALUE_42', 'utf8').toString('base64'),
          empty: '',
          bin: Buffer.from([0x00, 0xff, 0xfe, 0x01]).toString('base64'),
          corrupt: '%%%invalid-base64%%%',
        },
      });
      return;
    }

    if (pathname === '/api/v1/namespaces/default/secrets') {
      if (searchParams.labelSelector === 'owner=helm') {
        const helmItems = [
          encodeHelmReleaseSecret({
            name: 'ingress-nginx',
            namespace: 'default',
            version: 1,
            status: 'superseded',
            lastDeployed: '2026-11-28T00:00:00Z',
            chartName: 'ingress-nginx',
            chartVersion: '4.10.0',
            appVersion: '1.10.0',
            secretValues: { token: 'HELM_SECRET_777' },
            manifest: 'kind: Secret\ndata:\n  k: HELM_MANIFEST_SECRET',
          }),
          encodeHelmReleaseSecret({
            name: 'ingress-nginx',
            namespace: 'default',
            version: 2,
            status: 'deployed',
            lastDeployed: '2026-11-29T00:00:00Z',
            chartName: 'ingress-nginx',
            chartVersion: '4.11.0',
            appVersion: '1.11.0',
            secretValues: { token: 'HELM_SECRET_777' },
            manifest: 'kind: Secret\ndata:\n  k: HELM_MANIFEST_SECRET',
          }),
          encodeHelmReleaseSecret({
            name: 'redis',
            namespace: 'default',
            version: 1,
            status: 'failed',
            lastDeployed: '2026-11-29T01:00:00Z',
            chartName: 'redis',
            chartVersion: '19.0.0',
            appVersion: '7.2.4',
            secretValues: { authPassword: 'REDIS_HELM_SECRET_666' },
          }),
        ];
        this.sendJson(res, 200, { kind: 'SecretList', metadata: { resourceVersion: '750' }, items: helmItems });
        return;
      }

      const items = [{ metadata: { name: 'db-creds', namespace: 'default', uid: 'sec-1', resourceVersion: '710' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'SecretList', items });
      return;
    }

    if (pathname === '/api/v1/namespaces/default/secrets/sh.helm.release.v1.ingress-nginx.v2') {
      this.sendJson(
        res,
        200,
        encodeHelmReleaseSecret({
          name: 'ingress-nginx',
          namespace: 'default',
          version: 2,
          status: 'deployed',
          lastDeployed: '2026-11-29T00:00:00Z',
          chartName: 'ingress-nginx',
          chartVersion: '4.11.0',
          appVersion: '1.11.0',
          secretValues: { token: 'HELM_SECRET_777', nested: { secret: 'NEVER_EXPOSE_IN_TREE_ROW' } },
          manifest: 'apiVersion: v1\nkind: Service\nmetadata:\n  name: ingress-nginx\n',
        })
      );
      return;
    }

    if (pathname === '/api/v1/namespaces/default/secrets/sh.helm.release.v1.huge-rel.v1') {
      this.sendJson(
        res,
        200,
        encodeHelmReleaseSecret({
          name: 'huge-rel',
          namespace: 'default',
          version: 1,
          status: 'deployed',
          lastDeployed: '2026-11-29T00:00:00Z',
          chartName: 'huge',
          chartVersion: '1.0.0',
          appVersion: '1.0.0',
          manifest: 'm'.repeat(900 * 1024),
        })
      );
      return;
    }

    if (pathname === '/api/v1/namespaces/default/secrets/db-creds') {
      this.sendJson(res, 200, {
        kind: 'Secret',
        metadata: { name: 'db-creds', namespace: 'default', uid: 'sec-1', resourceVersion: '710' },
        data: {
          password: Buffer.from('SUPER_SECRET_PW_999', 'utf8').toString('base64'),
          username: Buffer.from('admin', 'utf8').toString('base64'),
        },
        stringData: {
          apiKey: 'TOP_SECRET_API_KEY_888',
        },
      });
      return;
    }

    // 10. Custom Resource Definitions + Discovery + Paginated Instances
    if (pathname === '/apis/apiextensions.k8s.io/v1/customresourcedefinitions') {
      if (this.faults.crdBudgetFailStage === 'crd-definition-list') {
        this.sendOversized(res);
        return;
      }
      const items = [
        { metadata: { name: 'widgets.alpha.example.io', uid: 'crd-uid-alpha', resourceVersion: '100' } },
        { metadata: { name: 'widgets.beta.example.io', uid: 'crd-uid-beta', resourceVersion: '200' } },
      ];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items) : { kind: 'CustomResourceDefinitionList', items });
      return;
    }

    if (pathname === '/apis/apiextensions.k8s.io/v1/customresourcedefinitions/widgets.alpha.example.io') {
      if (this.faults.crdBudgetFailStage === 'crd-definition-verify') {
        this.sendOversized(res);
        return;
      }
      const count = (this.crdReadCounts.get('alpha') ?? 0) + 1;
      this.crdReadCounts.set('alpha', count);
      const rv = this.faults.crdDriftOnSecondRead && count >= 2 ? '101' : '100';
      this.sendJson(res, 200, {
        metadata: { name: 'widgets.alpha.example.io', uid: 'crd-uid-alpha', resourceVersion: rv },
        spec: {
          group: 'alpha.example.io',
          scope: 'Namespaced',
          names: { plural: 'widgets', singular: 'widget', kind: 'Widget', listKind: 'WidgetList' },
          versions: [{ name: 'v1', served: true, storage: true }],
        },
      });
      return;
    }

    if (pathname === '/apis/apiextensions.k8s.io/v1/customresourcedefinitions/widgets.beta.example.io') {
      this.sendJson(res, 200, {
        metadata: { name: 'widgets.beta.example.io', uid: 'crd-uid-beta', resourceVersion: '200' },
        spec: {
          group: 'beta.example.io',
          scope: 'Cluster',
          names: { plural: 'widgets', singular: 'widget', kind: 'Widget', listKind: 'WidgetList' },
          versions: [{ name: 'v1alpha1', served: true, storage: true }],
        },
      });
      return;
    }

    if (pathname === '/apis/alpha.example.io/v1') {
      const resources =
        this.faults.crdUnservedGroup === 'alpha.example.io'
          ? []
          : [{ name: 'widgets', namespaced: true, kind: 'Widget' }];
      this.sendJson(res, 200, { groupVersion: 'alpha.example.io/v1', resources });
      return;
    }

    if (pathname === '/apis/beta.example.io/v1alpha1') {
      this.sendJson(res, 200, {
        groupVersion: 'beta.example.io/v1alpha1',
        resources: [{ name: 'widgets', namespaced: false, kind: 'Widget' }],
      });
      return;
    }

    if (pathname === '/apis/alpha.example.io/v1/namespaces/default/widgets') {
      if (this.faults.crdBudgetFailStage === 'crd-instance-list') {
        this.sendOversized(res);
        return;
      }
      const all = [
        { metadata: { name: 'w-1', namespace: 'default', uid: 'w-uid-1', resourceVersion: '901' } },
        { metadata: { name: 'w-2', namespace: 'default', uid: 'w-uid-2', resourceVersion: '902' } },
        { metadata: { name: 'w-3', namespace: 'default', uid: 'w-uid-3', resourceVersion: '903' } },
      ];
      const limit = Math.max(1, Number(searchParams.limit ?? '100'));
      const offset = searchParams.continue === 'page-2' ? limit : 0;
      const pageItems = all.slice(offset, offset + limit);
      const nextCont = offset + limit < all.length ? 'page-2' : undefined;
      this.sendJson(
        res,
        200,
        wantsPartial
          ? this.toPartialMetadataList(pageItems, '900', nextCont)
          : { kind: 'WidgetList', metadata: { resourceVersion: '900', ...(nextCont ? { continue: nextCont } : {}) }, items: pageItems }
      );
      return;
    }

    if (pathname === '/apis/beta.example.io/v1alpha1/widgets') {
      const items = [{ metadata: { name: 'global-w-1', uid: 'gw-uid-1', resourceVersion: '950' } }];
      this.sendJson(res, 200, wantsPartial ? this.toPartialMetadataList(items, '950') : { kind: 'WidgetList', items });
      return;
    }

    this.sendJson(res, 404, { kind: 'Status', status: 'Failure', reason: 'NotFound', message: `Not found: ${pathname}` });
  }

  private handleLogRequest(
    podName: string,
    searchParams: Record<string, string>,
    res: ServerResponse
  ): void {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    this.openStreams.add(res);
    res.once('close', () => this.openStreams.delete(res));

    const container = searchParams.container ?? 'nginx';
    const prefix = searchParams.timestamps === 'true' ? '2026-11-29T01:00:00Z ' : '';
    const prevTag = searchParams.previous === 'true' ? '[previous] ' : '';

    const burstCount = this.faults.logBurstLines ?? 0;
    if (burstCount > 0) {
      const pad = 'X'.repeat(this.faults.logBurstLinePadding ?? 0);
      for (let i = 1; i <= burstCount; i += 1) {
        if (res.destroyed) break;
        res.write(`${prefix}${prevTag}line-${i} ${pad}\n`);
      }
      if (!this.faults.logKeepOpen) {
        res.end();
      }
      return;
    }

    res.write(`${prefix}${prevTag}starting ${podName}/${container}\n`);
    res.write(`${prefix}${prevTag}Authorization: Bearer SUPER_LEAKED_LOG_TOKEN_12345\n`);
    if (searchParams.follow === 'true') {
      const timer = setTimeout(() => {
        if (!res.destroyed) {
          res.write(`${prefix}${prevTag}ready to serve traffic\n`);
          if (!this.faults.logKeepOpen) {
            res.end();
          }
        }
      }, 25);
      res.once('close', () => clearTimeout(timer));
    } else {
      res.write(`${prefix}${prevTag}ready to serve traffic\n`);
      res.end();
    }
  }

  private handleWatchRequest(
    pathname: string,
    searchParams: Record<string, string>,
    res: ServerResponse
  ): void {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    this.openStreams.add(res);
    res.once('close', () => this.openStreams.delete(res));

    const rv = searchParams.resourceVersion ?? '';
    if (this.faults.watch410OnRv && rv === this.faults.watch410OnRv) {
      const expiredFrame = {
        type: 'ERROR',
        object: {
          apiVersion: 'v1',
          kind: 'Status',
          status: 'Failure',
          reason: 'Expired',
          code: 410,
          message: 'too old resource version',
        },
      };
      res.write(`${JSON.stringify(expiredFrame)}\n`);
      res.end();
      return;
    }

    if (pathname.endsWith('/events')) {
      if (this.faults.watchEmitEvent !== false) {
        const evFrame = {
          type: 'ADDED',
          object: {
            apiVersion: 'v1',
            kind: 'Event',
            metadata: { name: 'web-1.ev3', namespace: 'default', uid: 'ev-uid-3', resourceVersion: '905' },
            type: 'Warning',
            reason: 'Unhealthy',
            message: 'Liveness probe failed',
            count: 2,
            eventTime: '2026-11-29T02:00:00Z',
            involvedObject: { kind: 'Pod', name: 'web-1', uid: 'pod-web-1' },
            source: { component: 'kubelet' },
          },
        };
        res.write(`${JSON.stringify(evFrame)}\n`);
      }
      if (!this.faults.watchKeepOpen) {
        const timer = setTimeout(() => {
          if (!res.destroyed) res.end();
        }, 40);
        res.once('close', () => clearTimeout(timer));
      }
      return;
    }

    if (this.faults.watchEmitPodFailure && pathname.includes('/pods')) {
      const failFrame = {
        type: 'MODIFIED',
        object: {
          apiVersion: 'v1',
          kind: 'Pod',
          metadata: { name: 'web-1', namespace: 'default', uid: 'pod-web-1', resourceVersion: '999' },
          spec: { containers: [{ name: 'nginx' }] },
          status: {
            phase: 'Running',
            podIP: '10.244.0.11',
            containerStatuses: [
              { name: 'nginx', ready: false, state: { waiting: { reason: 'CrashLoopBackOff' } } },
            ],
          },
        },
      };
      res.write(`${JSON.stringify(failFrame)}\n`);
    } else {
      const frame = {
        type: 'MODIFIED',
        object: {
          apiVersion: 'v1',
          kind: 'Pod',
          metadata: { name: 'web-1', namespace: 'default', uid: 'pod-web-1', resourceVersion: '910' },
          spec: { containers: [{ name: 'nginx' }] },
          status: {
            phase: 'Running',
            podIP: '10.244.0.11',
            containerStatuses: [{ name: 'nginx', ready: true, state: { running: {} } }],
          },
        },
      };
      res.write(`${JSON.stringify(frame)}\n`);
    }

    if (!this.faults.watchKeepOpen) {
      const timer = setTimeout(() => {
        if (!res.destroyed) res.end();
      }, 40);
      res.once('close', () => clearTimeout(timer));
    }
  }
}

function matchesSimpleLabelSelector(labels: Record<string, string>, selector: string): boolean {
  const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    const inMatch = /^([^\s]+)\s+in\s+\(([^)]+)\)$/.exec(part);
    if (inMatch) {
      const key = inMatch[1]!;
      const allowed = inMatch[2]!.split(',').map((v) => v.trim());
      if (!allowed.includes(labels[key] ?? '')) return false;
      continue;
    }
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const k = part.slice(0, eqIdx).trim();
      const v = part.slice(eqIdx + 1).trim();
      if (labels[k] !== v) return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Ephemeral Container Fixture Directory & ExecCredential Helper
// ---------------------------------------------------------------------------

export interface TempFixtureDir {
  dir: string;
  writeFile: (relPath: string, content: string | Buffer, mode?: number) => Promise<string>;
  createExecCredScript: (
    relPath: string,
    opts: {
      counterFile: string;
      token: string;
      expirationIso?: string;
      delayMs?: number;
      mutateFile?: { path: string; appendText: string };
    }
  ) => Promise<string>;
  createKubectlShim: (
    relPath: string,
    opts?: {
      describeOutput?: string;
      explainOutput?: string;
      exitCode?: number;
      stderr?: string;
    }
  ) => Promise<string>;
  cleanup: () => Promise<void>;
}

export async function createTempFixtureDir(prefix = 'orca-k8s-test-'): Promise<TempFixtureDir> {
  const dir = await mkdtemp(path.join(tmpdir(), prefix));

  const writeRel = async (relPath: string, content: string | Buffer, mode?: number): Promise<string> => {
    const full = path.join(dir, relPath);
    const parent = path.dirname(full);
    if (parent !== dir) {
      const { mkdir } = await import('node:fs/promises');
      await mkdir(parent, { recursive: true });
    }
    await writeFile(full, content);
    if (mode !== undefined) {
      await chmod(full, mode);
    }
    return full;
  };

  const createExecCredScript = async (
    relPath: string,
    opts: {
      counterFile: string;
      token: string;
      expirationIso?: string;
      delayMs?: number;
      mutateFile?: { path: string; appendText: string };
    }
  ): Promise<string> => {
    const scriptBody = `#!/usr/bin/env node
const fs = require('node:fs');
const counterPath = ${JSON.stringify(opts.counterFile)};
let count = 0;
try { count = Number(fs.readFileSync(counterPath, 'utf8').trim()) || 0; } catch {}
fs.writeFileSync(counterPath, String(count + 1), 'utf8');
const finish = () => {
  ${
    opts.mutateFile
      ? `fs.appendFileSync(${JSON.stringify(opts.mutateFile.path)}, ${JSON.stringify(opts.mutateFile.appendText)}, 'utf8');`
      : ''
  }
  const resp = {
    apiVersion: 'client.authentication.k8s.io/v1',
    kind: 'ExecCredential',
    status: {
      token: ${JSON.stringify(opts.token)},
      ${opts.expirationIso ? `expirationTimestamp: ${JSON.stringify(opts.expirationIso)},` : ''}
    }
  };
  process.stdout.write(JSON.stringify(resp));
};
const delay = ${Number(opts.delayMs ?? 0)};
if (delay > 0) setTimeout(finish, delay);
else finish();
`;
    return writeRel(relPath, scriptBody, 0o755);
  };

  const createKubectlShim = async (
    relPath: string,
    opts: {
      describeOutput?: string;
      explainOutput?: string;
      exitCode?: number;
      stderr?: string;
    } = {}
  ): Promise<string> => {
    const scriptBody = `#!/usr/bin/env node
const args = process.argv.slice(2);
if (${Number(opts.exitCode ?? 0)} !== 0) {
  process.stderr.write(${JSON.stringify(opts.stderr ?? 'kubectl failed')});
  process.exit(${Number(opts.exitCode ?? 0)});
}
if (args.includes('describe')) {
  process.stdout.write(${JSON.stringify(opts.describeOutput ?? 'Name: web-1\\nNamespace: default\\nToken: Bearer SHIM_SECRET_TOKEN_999\\n')} + 'ARGS=' + JSON.stringify(args) + '\\nKUBECONFIG=' + (process.env.KUBECONFIG || '') + '\\n');
} else if (args.includes('explain')) {
  process.stdout.write(${JSON.stringify(opts.explainOutput ?? 'KIND: Pod\\nVERSION: v1\\nFIELD: spec <PodSpec>\\n')});
} else {
  process.stdout.write('OK ' + args.join(' '));
}
`;
    return writeRel(relPath, scriptBody, 0o755);
  };

  return {
    dir,
    writeFile: writeRel,
    createExecCredScript,
    createKubectlShim,
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}
