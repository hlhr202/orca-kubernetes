import { gunzipSync } from 'node:zlib';
import { stringify as stringifyYaml } from 'yaml';
import type { NodeStatusTone } from '../../shared/tree-types.ts';

export const MAX_HELM_INFLATED_BYTES = 2 * 1024 * 1024;
const MAX_HELM_ENCODED_BYTES = 2 * 1024 * 1024;

export interface HelmReleaseDecodedDetail {
  release: string;
  namespace: string;
  revision: number;
  status: string;
  updated?: string;
  description?: string;
  chart?: string;
  appVersion?: string;
  manifest: string;
  notes: string;
  valuesYaml: string;
  secretName: string;
}

export interface HelmRevisionSummary {
  release: string;
  namespace: string;
  revision: number;
  status: string;
  updated?: string;
  chart?: string;
  appVersion?: string;
  description?: string;
  secretName: string;
}

export interface HelmReleaseGroup {
  release: string;
  namespace: string;
  latestRevision: number;
  status: string;
  tone: NodeStatusTone;
  updated?: string;
  chart?: string;
  appVersion?: string;
  revisions: HelmRevisionSummary[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isGzipMagic(buf: Buffer): boolean {
  return buf.byteLength >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;
}

export function mapHelmStatusToTone(status: string): NodeStatusTone {
  const lower = status.toLowerCase();
  if (lower === 'deployed') return 'ready';
  if (lower.startsWith('pending')) return 'progressing';
  if (lower === 'failed') return 'error';
  if (lower === 'superseded' || lower === 'uninstalled' || lower === 'uninstalling') return 'muted';
  return 'warning';
}

export function formatRelativeTime(isoTimestamp?: string, nowMs: number = Date.now()): string {
  if (!isoTimestamp) return '';
  const ts = Date.parse(isoTimestamp);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  return `${diffMo}mo ago`;
}

/**
 * Decodes a single Helm v3 release Secret (`owner=helm`) with a strict gunzip byte limit.
 * Extracts ONLY revision metadata — NEVER retains values, config, manifests, hooks, or templates.
 */
export function decodeHelmReleaseSecret(
  secretObj: unknown,
  maxInflatedBytes: number = MAX_HELM_INFLATED_BYTES
): HelmRevisionSummary | null {
  if (!isRecord(secretObj)) return null;
  const meta = isRecord(secretObj.metadata) ? secretObj.metadata : undefined;
  const labels = meta && isRecord(meta.labels) ? meta.labels : undefined;
  const secretName = typeof meta?.name === 'string' ? meta.name : '';
  const namespace = typeof meta?.namespace === 'string' ? meta.namespace : 'default';

  const owner = typeof labels?.owner === 'string' ? labels.owner : '';
  const secretType = typeof secretObj.type === 'string' ? secretObj.type : '';
  if (owner !== 'helm' && secretType !== 'helm.sh/release.v1') {
    return null;
  }

  const data = isRecord(secretObj.data) ? secretObj.data : undefined;
  const encodedRelease = typeof data?.release === 'string' ? data.release.trim() : '';
  if (!encodedRelease || Buffer.byteLength(encodedRelease, 'utf8') > MAX_HELM_ENCODED_BYTES) {
    return null;
  }

  // Helm v3 stores base64(gzip(json)) inside Secret.data.release, which Kubernetes API
  // base64-encodes again when serving Secret JSON.
  let payloadBuf: Buffer = Buffer.from(encodedRelease, 'base64');
  if (!isGzipMagic(payloadBuf)) {
    // Try second base64 decode (standard Helm v3 K8s Secret double-base64)
    const innerText = payloadBuf.toString('utf8').trim();
    if (innerText.length > 0 && innerText.length <= MAX_HELM_ENCODED_BYTES) {
      const decodedSecond = Buffer.from(innerText, 'base64');
      if (isGzipMagic(decodedSecond) || decodedSecond.toString('utf8').trimStart().startsWith('{')) {
        payloadBuf = decodedSecond;
      }
    }
  }

  let jsonText: string;
  if (isGzipMagic(payloadBuf)) {
    try {
      const inflated = gunzipSync(payloadBuf, { maxOutputLength: maxInflatedBytes });
      jsonText = inflated.toString('utf8');
    } catch {
      return null;
    }
  } else {
    if (payloadBuf.byteLength > maxInflatedBytes) {
      return null;
    }
    jsonText = payloadBuf.toString('utf8');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }

  if (!isRecord(parsed)) return null;

  const releaseName =
    (typeof parsed.name === 'string' && parsed.name.trim()) ||
    (typeof labels?.name === 'string' && labels.name.trim()) ||
    '';
  if (!releaseName) return null;

  const rawRevision =
    typeof parsed.version === 'number'
      ? parsed.version
      : typeof labels?.version === 'string'
        ? Number(labels.version)
        : NaN;
  if (!Number.isInteger(rawRevision) || rawRevision < 1) {
    return null;
  }

  const info = isRecord(parsed.info) ? parsed.info : undefined;
  const chartObj = isRecord(parsed.chart) ? parsed.chart : undefined;
  const chartMeta = chartObj && isRecord(chartObj.metadata) ? chartObj.metadata : undefined;

  const status =
    (typeof info?.status === 'string' && info.status.trim()) ||
    (typeof labels?.status === 'string' && labels.status.trim()) ||
    'unknown';

  const chartName = typeof chartMeta?.name === 'string' ? chartMeta.name : undefined;
  const chartVersion = typeof chartMeta?.version === 'string' ? chartMeta.version : undefined;
  const chart = chartName && chartVersion ? `${chartName}-${chartVersion}` : chartName;

  // Explicitly construct metadata-only object; drop parsed.config, parsed.manifest, parsed.chart.values, etc.
  return {
    release: releaseName,
    namespace:
      (typeof parsed.namespace === 'string' && parsed.namespace.trim()) || namespace,
    revision: rawRevision,
    status,
    updated: typeof info?.last_deployed === 'string' ? info.last_deployed : undefined,
    chart,
    appVersion: typeof chartMeta?.appVersion === 'string' ? chartMeta.appVersion : undefined,
    description: typeof info?.description === 'string' ? info.description.slice(0, 160) : undefined,
    secretName,
  };
}

export function groupHelmReleaseSecrets(
  secretItems: ReadonlyArray<unknown>,
  maxInflatedBytes: number = MAX_HELM_INFLATED_BYTES
): HelmReleaseGroup[] {
  const byRelease = new Map<string, HelmRevisionSummary[]>();

  for (const item of secretItems) {
    const summary = decodeHelmReleaseSecret(item, maxInflatedBytes);
    if (!summary) continue;
    const key = `${summary.namespace}/${summary.release}`;
    const list = byRelease.get(key) ?? [];
    list.push(summary);
    byRelease.set(key, list);
  }

  const groups: HelmReleaseGroup[] = [];
  for (const revisions of byRelease.values()) {
    revisions.sort((a, b) => b.revision - a.revision);
    const latest = revisions[0];
    if (!latest) continue;
    groups.push({
      release: latest.release,
      namespace: latest.namespace,
      latestRevision: latest.revision,
      status: latest.status,
      tone: mapHelmStatusToTone(latest.status),
      updated: latest.updated,
      chart: latest.chart,
      appVersion: latest.appVersion,
      revisions,
    });
  }

  groups.sort((a, b) => a.release.localeCompare(b.release));
  return groups;
}

/**
 * On-demand full decoder for `Helm Get` (`helm.release.get`).
 * Reuses the strict double-base64 + bounded `gunzipSync` cap; NEVER called during tree listing.
 */
export function decodeHelmReleaseDetail(
  secretObj: unknown,
  maxInflatedBytes: number = MAX_HELM_INFLATED_BYTES
): HelmReleaseDecodedDetail | null {
  if (!isRecord(secretObj)) return null;
  const meta = isRecord(secretObj.metadata) ? secretObj.metadata : undefined;
  const labels = meta && isRecord(meta.labels) ? meta.labels : undefined;
  const secretName = typeof meta?.name === 'string' ? meta.name : '';
  const namespace = typeof meta?.namespace === 'string' ? meta.namespace : 'default';

  const owner = typeof labels?.owner === 'string' ? labels.owner : '';
  const secretType = typeof secretObj.type === 'string' ? secretObj.type : '';
  if (owner !== 'helm' && secretType !== 'helm.sh/release.v1') {
    return null;
  }

  const data = isRecord(secretObj.data) ? secretObj.data : undefined;
  const encodedRelease = typeof data?.release === 'string' ? data.release.trim() : '';
  if (!encodedRelease || Buffer.byteLength(encodedRelease, 'utf8') > MAX_HELM_ENCODED_BYTES) {
    return null;
  }

  let payloadBuf: Buffer = Buffer.from(encodedRelease, 'base64');
  if (!isGzipMagic(payloadBuf)) {
    const innerText = payloadBuf.toString('utf8').trim();
    if (innerText.length > 0 && innerText.length <= MAX_HELM_ENCODED_BYTES) {
      const decodedSecond = Buffer.from(innerText, 'base64');
      if (isGzipMagic(decodedSecond) || decodedSecond.toString('utf8').trimStart().startsWith('{')) {
        payloadBuf = decodedSecond;
      }
    }
  }

  let jsonText: string;
  if (isGzipMagic(payloadBuf)) {
    try {
      const inflated = gunzipSync(payloadBuf, { maxOutputLength: maxInflatedBytes });
      jsonText = inflated.toString('utf8');
    } catch {
      return null;
    }
  } else {
    if (payloadBuf.byteLength > maxInflatedBytes) {
      return null;
    }
    jsonText = payloadBuf.toString('utf8');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return null;
  }

  if (!isRecord(parsed)) return null;

  const releaseName =
    (typeof parsed.name === 'string' && parsed.name.trim()) ||
    (typeof labels?.name === 'string' && labels.name.trim()) ||
    '';
  if (!releaseName) return null;

  const rawRevision =
    typeof parsed.version === 'number'
      ? parsed.version
      : typeof labels?.version === 'string'
        ? Number(labels.version)
        : NaN;
  if (!Number.isInteger(rawRevision) || rawRevision < 1) {
    return null;
  }

  const info = isRecord(parsed.info) ? parsed.info : undefined;
  const chartObj = isRecord(parsed.chart) ? parsed.chart : undefined;
  const chartMeta = chartObj && isRecord(chartObj.metadata) ? chartObj.metadata : undefined;

  const status =
    (typeof info?.status === 'string' && info.status.trim()) ||
    (typeof labels?.status === 'string' && labels.status.trim()) ||
    'unknown';

  const chartName = typeof chartMeta?.name === 'string' ? chartMeta.name : undefined;
  const chartVersion = typeof chartMeta?.version === 'string' ? chartMeta.version : undefined;
  const chart = chartName && chartVersion ? `${chartName}-${chartVersion}` : chartName;

  const manifest = typeof parsed.manifest === 'string' ? parsed.manifest : '';
  const notes = typeof info?.notes === 'string' ? info.notes : '';

  const userConfig = isRecord(parsed.config) ? parsed.config : {};
  const chartValues = chartObj && isRecord(chartObj.values) ? chartObj.values : {};
  const valuesSource = Object.keys(userConfig).length > 0 ? userConfig : chartValues;
  const valuesYaml =
    Object.keys(valuesSource).length > 0 ? stringifyYaml(valuesSource, { lineWidth: 0 }) : '{}\n';

  return {
    release: releaseName,
    namespace: (typeof parsed.namespace === 'string' && parsed.namespace.trim()) || namespace,
    revision: rawRevision,
    status,
    updated: typeof info?.last_deployed === 'string' ? info.last_deployed : undefined,
    description: typeof info?.description === 'string' ? info.description.slice(0, 240) : undefined,
    chart,
    appVersion: typeof chartMeta?.appVersion === 'string' ? chartMeta.appVersion : undefined,
    manifest,
    notes,
    valuesYaml,
    secretName,
  };
}
