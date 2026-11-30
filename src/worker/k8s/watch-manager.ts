import { randomUUID } from 'node:crypto';
import {
  MAX_PUSH_BATCH_BYTES,
  MAX_RESPONSE_BYTES,
  PUSH_BATCH_INTERVAL_MS,
  type StreamEventPayload,
} from '../../protocol.ts';
import type {
  EventsFollowResponse,
  EventsQueryResponse,
  K8sEventDto,
  WatchDeltaItem,
  WatchItemDto,
  WatchStatus,
  WatchTargetKind,
} from '../../shared/inspect-types.ts';
import type { ExplorerNodeKind, ResourceRef } from '../../shared/tree-types.ts';
import type { KubeconfigSnapshot } from '../kubeconfig/loader.ts';
import { sanitizeKubernetesObject } from '../security/kubernetes.ts';
import { redactErrorMessage, redactText } from '../security/redact.ts';
import {
  buildListPathForTarget,
  normalizeK8sEvent,
  sortEventsDescending,
} from './resource-paths.ts';
import { K8sTransportError, type K8sStreamHandle, type K8sTransport } from './transport.ts';
import {
  deriveDeploymentStatus,
  derivePodStatus,
  encodeSeg,
  getMetadata,
  isRecord,
  type K8sListResponse,
} from './tree-projection.ts';

export const MAX_ACTIVE_WATCHES = 8;
const DEFAULT_BASE_BACKOFF_MS = 500;
const DEFAULT_MAX_BACKOFF_MS = 15_000;
const DEFAULT_MAX_RECONNECT_ATTEMPTS = 6;
const DEFAULT_NOTIFY_COOLDOWN_MS = 30_000;
const MAX_WATCH_LINE_BYTES = 256 * 1024;

export interface WorkloadFailureNotification {
  title: string;
  body: string;
  uid: string;
  kind: string;
  name: string;
  namespace?: string;
  status: string;
}

export interface WatchStreamManagerOptions {
  transport: K8sTransport;
  emitStream: (payload: StreamEventPayload) => void;
  notifyWorkloadFailure?: (alert: WorkloadFailureNotification) => void;
  isWatchEnabled?: () => boolean;
  isNotifyOnWorkloadFailure?: () => boolean;
  batchIntervalMs?: number;
  maxPushBatchBytes?: number;
  maxActiveWatches?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  maxReconnectAttempts?: number;
  notifyCooldownMs?: number;
  now?: () => number;
}

interface ActiveWatchRecord {
  watchId: string;
  targetKey: string;
  snapshot: KubeconfigSnapshot;
  context: string;
  targetKind: WatchTargetKind;
  label: string;
  namespace?: string;
  path: string;
  fieldSelector?: string;
  resource?: ResourceRef;
  resourceVersion?: string;
  status: WatchStatus;
  eventCount: number;
  lastEventAt?: number;
  lastError?: string;
  startedAt: number;
  seq: number;
  pending: WatchDeltaItem[];
  pendingExpired: boolean;
  partialLine: string;
  handle?: K8sStreamHandle;
  flushTimer?: ReturnType<typeof setTimeout>;
  reconnectTimer?: ReturnType<typeof setTimeout>;
  reconnectAttempts: number;
  stopped: boolean;
  lastToneByUid: Map<string, string>;
}

export class WatchStreamManager {
  private readonly transport: K8sTransport;
  private readonly emitStream: (payload: StreamEventPayload) => void;
  private readonly notifyWorkloadFailure?: (alert: WorkloadFailureNotification) => void;
  private readonly isWatchEnabled: () => boolean;
  private readonly isNotifyOnWorkloadFailure: () => boolean;
  private readonly batchIntervalMs: number;
  private readonly maxPushBatchBytes: number;
  private readonly maxActiveWatches: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;
  private readonly maxReconnectAttempts: number;
  private readonly notifyCooldownMs: number;
  private readonly now: () => number;

  private readonly watches = new Map<string, ActiveWatchRecord>();
  private readonly notifiedAtByUid = new Map<string, number>();

  constructor(options: WatchStreamManagerOptions) {
    this.transport = options.transport;
    this.emitStream = options.emitStream;
    this.notifyWorkloadFailure = options.notifyWorkloadFailure;
    this.isWatchEnabled = options.isWatchEnabled ?? (() => true);
    this.isNotifyOnWorkloadFailure = options.isNotifyOnWorkloadFailure ?? (() => false);
    this.batchIntervalMs = options.batchIntervalMs ?? PUSH_BATCH_INTERVAL_MS;
    this.maxPushBatchBytes = options.maxPushBatchBytes ?? MAX_PUSH_BATCH_BYTES;
    this.maxActiveWatches = options.maxActiveWatches ?? MAX_ACTIVE_WATCHES;
    this.baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;
    this.maxBackoffMs = options.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS;
    this.maxReconnectAttempts = options.maxReconnectAttempts ?? DEFAULT_MAX_RECONNECT_ATTEMPTS;
    this.notifyCooldownMs = options.notifyCooldownMs ?? DEFAULT_NOTIFY_COOLDOWN_MS;
    this.now = options.now ?? (() => Date.now());
  }

  public activeCount(): number {
    let count = 0;
    for (const w of this.watches.values()) {
      if (!w.stopped) count += 1;
    }
    return count;
  }

  /**
   * `Show Events` (`extension.vsKubernetesShowEvents`): lists namespace or object-scoped Events
   * preserving counts, timestamps, ordering, and `listResourceVersion`.
   */
  public async listEvents(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      namespace?: string;
      involvedObjectName?: string;
      involvedObjectUid?: string;
    },
    signal?: AbortSignal
  ): Promise<EventsQueryResponse> {
    const ns = params.namespace?.trim() || undefined;
    const path = ns ? `/api/v1/namespaces/${encodeSeg(ns)}/events` : '/api/v1/events';
    const query: Record<string, string | undefined> = {};
    if (params.involvedObjectName) {
      query.fieldSelector = `involvedObject.name=${params.involvedObjectName}`;
    }

    const resp = await this.transport.requestJson<K8sListResponse>(snapshot, params.context, {
      path,
      query,
      preferPartialMetadata: false,
      signal,
    });

    let events = (resp.data.items ?? [])
      .filter(isRecord)
      .map((item) => normalizeK8sEvent(item));

    if (params.involvedObjectUid) {
      events = events.filter(
        (ev) => !ev.involvedUid || ev.involvedUid === params.involvedObjectUid
      );
    }

    events = sortEventsDescending(events);

    const result: EventsQueryResponse = {
      context: params.context,
      namespace: ns,
      events,
      listResourceVersion: resp.data.metadata?.resourceVersion,
      expired: false,
      fetchedAt: this.now(),
    };

    return this.fitEventsToBudget(result);
  }

  private buildTargetKey(
    identityEpoch: string,
    context: string,
    targetKind: WatchTargetKind,
    watchPath: string,
    fieldSelector?: string
  ): string {
    return `${identityEpoch}:${context}:${targetKind}:${watchPath}:${fieldSelector ?? ''}`;
  }

  /**
   * `Follow Events` (`extension.vsKubernetesFollowEvents`): starts a live Watch stream on Events
   * from a valid list `resourceVersion`.
   */
  public async followEvents(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      namespace?: string;
      resourceVersion?: string;
    },
    signal?: AbortSignal
  ): Promise<EventsFollowResponse> {
    const ns = params.namespace?.trim() || undefined;
    const path = ns ? `/api/v1/namespaces/${encodeSeg(ns)}/events` : '/api/v1/events';
    const targetKey = this.buildTargetKey(snapshot.identityEpoch, params.context, 'events', path);

    // If an active events watch already exists for this scope, reuse it cleanly
    for (const existing of this.watches.values()) {
      if (!existing.stopped && existing.targetKey === targetKey) {
        return { watchId: existing.watchId, resourceVersion: existing.resourceVersion };
      }
    }

    const watch = await this.addWatch(
      snapshot,
      {
        context: params.context,
        targetKind: 'events',
        label: ns ? `Events (${ns})` : 'Events (Cluster)',
        namespace: ns,
        resource: { group: '', version: 'v1', plural: 'events', kind: 'Event', namespaced: Boolean(ns), namespace: ns },
        resourceVersion: params.resourceVersion,
      },
      signal
    );

    return {
      watchId: watch.watchId,
      resourceVersion: watch.resourceVersion,
    };
  }

  /**
   * `Add Watch` (`extension.vsKubernetesAddWatch`): starts a scoped branch, single-object,
   * or events watch from a valid list `resourceVersion`.
   */
  public async addWatch(
    snapshot: KubeconfigSnapshot,
    params: {
      context: string;
      targetKind: WatchTargetKind;
      label: string;
      namespace?: string;
      nodeKind?: ExplorerNodeKind;
      resource?: ResourceRef;
      resourceVersion?: string;
    },
    signal?: AbortSignal
  ): Promise<WatchItemDto> {
    if (!this.isWatchEnabled()) {
      throw new K8sTransportError(
        'FORBIDDEN',
        'Live Watch streams are disabled in plugin settings (enableWatchStream = false).'
      );
    }

    if (this.activeCount() >= this.maxActiveWatches) {
      throw new K8sTransportError(
        'CONFLICT',
        `Maximum of ${this.maxActiveWatches} active watches reached. Delete an existing watch first.`
      );
    }

    let watchPath: string;
    let fieldSelector: string | undefined;
    let resolvedNs = params.namespace;

    if (params.targetKind === 'events') {
      watchPath = params.namespace
        ? `/api/v1/namespaces/${encodeSeg(params.namespace)}/events`
        : '/api/v1/events';
    } else {
      const activeNs =
        params.namespace ??
        params.resource?.namespace ??
        snapshot.activeNamespace ??
        snapshot.contexts.get(params.context)?.namespace ??
        'default';
      const target = buildListPathForTarget({
        resource: params.resource,
        nodeKind: params.nodeKind,
        namespace: activeNs,
      });
      watchPath = target.path;
      fieldSelector = params.targetKind === 'object' ? target.fieldSelector : undefined;
      resolvedNs = target.namespace;
    }

    const targetKey = this.buildTargetKey(
      snapshot.identityEpoch,
      params.context,
      params.targetKind,
      watchPath,
      fieldSelector
    );
    for (const existing of this.watches.values()) {
      if (!existing.stopped && existing.targetKey === targetKey) {
        throw new K8sTransportError(
          'CONFLICT',
          `A watch for "${params.label}" is already active.`
        );
      }
    }

    // Ensure watch starts from a valid list resourceVersion (fetch initial list proof if absent)
    let startRv = params.resourceVersion?.trim() || undefined;
    if (!startRv) {
      startRv = await this.fetchInitialResourceVersion(
        snapshot,
        params.context,
        watchPath,
        fieldSelector,
        signal
      );
    }

    const watchId = `watch-${randomUUID()}`;
    const record: ActiveWatchRecord = {
      watchId,
      targetKey,
      snapshot,
      context: params.context,
      targetKind: params.targetKind,
      label: params.label,
      namespace: resolvedNs,
      path: watchPath,
      fieldSelector,
      resource: params.resource,
      resourceVersion: startRv,
      status: 'active',
      eventCount: 0,
      startedAt: this.now(),
      seq: 0,
      pending: [],
      pendingExpired: false,
      partialLine: '',
      reconnectAttempts: 0,
      stopped: false,
      lastToneByUid: new Map(),
    };

    this.watches.set(watchId, record);

    try {
      await this.connectWatchStream(record, signal);
    } catch (err) {
      this.watches.delete(watchId);
      throw err;
    }

    return this.toDto(record);
  }

  public deleteWatch(watchId: string): boolean {
    const record = this.watches.get(watchId);
    if (!record) return false;
    this.teardownWatch(record, true);
    this.watches.delete(watchId);
    return true;
  }

  public listWatches(context?: string): WatchItemDto[] {
    const out: WatchItemDto[] = [];
    for (const record of this.watches.values()) {
      if (context && record.context !== context) continue;
      out.push(this.toDto(record));
    }
    return out.sort((a, b) => a.startedAt - b.startedAt);
  }

  public stopAll(emitStopped = false): void {
    for (const record of this.watches.values()) {
      this.teardownWatch(record, emitStopped);
    }
    this.watches.clear();
    this.notifiedAtByUid.clear();
  }

  private toDto(record: ActiveWatchRecord): WatchItemDto {
    return {
      watchId: record.watchId,
      context: record.context,
      targetKind: record.targetKind,
      label: record.label,
      namespace: record.namespace,
      path: record.path,
      resource: record.resource,
      resourceVersion: record.resourceVersion,
      status: record.status,
      eventCount: record.eventCount,
      lastEventAt: record.lastEventAt,
      lastError: record.lastError,
      startedAt: record.startedAt,
    };
  }

  private async fetchInitialResourceVersion(
    snapshot: KubeconfigSnapshot,
    contextName: string,
    path: string,
    fieldSelector: string | undefined,
    signal?: AbortSignal
  ): Promise<string | undefined> {
    const resp = await this.transport.requestJson<K8sListResponse>(snapshot, contextName, {
      path,
      query: {
        ...(fieldSelector ? { fieldSelector } : {}),
        limit: 1,
      },
      preferPartialMetadata: false,
      signal,
    });
    return resp.data.metadata?.resourceVersion;
  }

  private async connectWatchStream(record: ActiveWatchRecord, signal?: AbortSignal): Promise<void> {
    if (record.stopped) return;

    const query: Record<string, string | number | boolean | undefined> = {
      watch: true,
      allowWatchBookmarks: true,
      ...(record.resourceVersion ? { resourceVersion: record.resourceVersion } : {}),
      ...(record.fieldSelector ? { fieldSelector: record.fieldSelector } : {}),
    };

    const handle = await this.transport.openStream(record.snapshot, record.context, {
      path: record.path,
      query,
      accept: 'application/json',
      signal,
      detachSignalOnResolve: true,
    });

    if (record.stopped) {
      handle.close();
      return;
    }

    record.handle = handle;
    record.status = 'active';
    record.lastError = undefined;
    record.reconnectAttempts = 0;
    record.partialLine = '';

    const handleDisconnect = (err?: Error): void => {
      if (record.stopped || record.handle !== handle) return;
      if (err) {
        record.lastError = redactErrorMessage(err, handle.secretValues);
      } else if (record.partialLine.trim().length > 0) {
        this.processWatchLine(record, record.partialLine);
        record.partialLine = '';
      }
      handle.close();
      record.handle = undefined;
      if (!record.stopped && !record.reconnectTimer) {
        this.scheduleReconnect(record, false);
      }
    };

    handle.stream.on('data', (chunk: Buffer | string) => {
      if (record.stopped || record.handle !== handle) return;
      this.ingestWatchChunk(record, chunk);
    });

    handle.stream.once('end', () => handleDisconnect());
    handle.stream.once('close', () => handleDisconnect());
    handle.stream.once('error', (err: Error) => handleDisconnect(err));
  }

  private ingestWatchChunk(record: ActiveWatchRecord, chunk: Buffer | string): void {
    const text = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : chunk;
    const combined = record.partialLine + text;
    const lines = combined.split(/\r?\n/);
    record.partialLine = lines.pop() ?? '';

    if (Buffer.byteLength(record.partialLine, 'utf8') > MAX_WATCH_LINE_BYTES) {
      record.partialLine = '';
    }

    for (const line of lines) {
      if (!line.trim()) continue;
      this.processWatchLine(record, line);
    }
  }

  private processWatchLine(record: ActiveWatchRecord, line: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      return;
    }
    if (!isRecord(parsed)) return;

    const frameType = typeof parsed.type === 'string' ? parsed.type : '';
    const rawObj = isRecord(parsed.object) ? parsed.object : undefined;

    // Kubernetes sends { type: 'ERROR', object: { kind: 'Status', code: 410, reason: 'Expired' } }
    if (frameType === 'ERROR') {
      const code = rawObj && typeof rawObj.code === 'number' ? rawObj.code : 0;
      const reason = rawObj && typeof rawObj.reason === 'string' ? rawObj.reason : '';
      const message =
        rawObj && typeof rawObj.message === 'string'
          ? redactText(rawObj.message)
          : 'Watch stream error';

      if (code === 410 || reason === 'Expired') {
        record.status = 'expired';
        record.lastError = message;
        record.pendingExpired = true;
        this.queueDelta(record, {
          type: 'RESYNC',
          summary: 'Watch resourceVersion expired (410 Gone); resyncing...',
          timestamp: this.now(),
        });
        record.handle?.close();
        record.handle = undefined;
        this.scheduleReconnect(record, true);
        return;
      }

      record.lastError = message;
      this.queueDelta(record, {
        type: 'ERROR',
        summary: message,
        timestamp: this.now(),
      });
      return;
    }

    if (!rawObj) return;
    const safeObj = sanitizeKubernetesObject(rawObj);
    const meta = getMetadata(safeObj);
    if (meta.resourceVersion) {
      record.resourceVersion = meta.resourceVersion;
    }

    if (frameType === 'BOOKMARK') {
      return;
    }

    if (frameType !== 'ADDED' && frameType !== 'MODIFIED' && frameType !== 'DELETED') {
      return;
    }

    const nowMs = this.now();
    record.eventCount += 1;
    record.lastEventAt = nowMs;

    if (record.targetKind === 'events') {
      const ev = normalizeK8sEvent(safeObj);
      this.queueDelta(record, {
        type: frameType,
        name: ev.name,
        namespace: ev.namespace,
        kind: 'Event',
        uid: ev.uid,
        resourceVersion: ev.resourceVersion,
        status: ev.type,
        summary: `${ev.reason}: ${ev.message}`,
        timestamp: nowMs,
        event: ev,
      });
      return;
    }

    const kind =
      typeof safeObj.kind === 'string' && safeObj.kind
        ? safeObj.kind
        : record.resource?.kind ?? 'Resource';
    let derivedStatus: string | undefined;
    let derivedTone: string | undefined;

    if (kind === 'Pod') {
      const podInfo = derivePodStatus(safeObj);
      derivedStatus = `${podInfo.status} (${podInfo.readyCount}/${podInfo.totalCount})`;
      derivedTone = podInfo.tone;
      this.maybeNotifyFailure(record, {
        uid: meta.uid ?? `${meta.namespace ?? ''}/${meta.name ?? ''}`,
        kind,
        name: meta.name ?? '',
        namespace: meta.namespace,
        tone: podInfo.tone,
        status: podInfo.status,
      });
    } else if (kind === 'Deployment') {
      const depInfo = deriveDeploymentStatus(safeObj);
      derivedStatus = depInfo.description;
      derivedTone = depInfo.tone;
      this.maybeNotifyFailure(record, {
        uid: meta.uid ?? `${meta.namespace ?? ''}/${meta.name ?? ''}`,
        kind,
        name: meta.name ?? '',
        namespace: meta.namespace,
        tone: depInfo.tone,
        status: depInfo.tone === 'error' ? 'ReplicaFailure' : depInfo.description,
      });
    }

    this.queueDelta(record, {
      type: frameType,
      name: meta.name,
      namespace: meta.namespace ?? record.namespace,
      kind,
      uid: meta.uid,
      resourceVersion: meta.resourceVersion,
      status: derivedStatus ?? derivedTone,
      summary: derivedStatus ? `${frameType} ${kind}/${meta.name ?? ''} (${derivedStatus})` : `${frameType} ${kind}/${meta.name ?? ''}`,
      timestamp: nowMs,
    });
  }

  private maybeNotifyFailure(
    record: ActiveWatchRecord,
    info: {
      uid: string;
      kind: string;
      name: string;
      namespace?: string;
      tone: string;
      status: string;
    }
  ): void {
    const prevTone = record.lastToneByUid.get(info.uid);
    record.lastToneByUid.set(info.uid, info.tone);

    if (!this.notifyWorkloadFailure || !this.isNotifyOnWorkloadFailure()) {
      return;
    }
    if (info.tone !== 'error') {
      return;
    }
    // Emit only on transition into error (or initial observation of error if never notified in cooldown)
    if (prevTone === 'error') {
      return;
    }

    const nowMs = this.now();
    const lastNotified = this.notifiedAtByUid.get(info.uid);
    if (lastNotified !== undefined && nowMs - lastNotified < this.notifyCooldownMs) {
      return;
    }
    this.notifiedAtByUid.set(info.uid, nowMs);

    const targetLabel = info.namespace ? `${info.namespace}/${info.name}` : info.name;
    this.notifyWorkloadFailure({
      title: `Kubernetes ${info.kind} Failure`,
      body: `${targetLabel} entered ${info.status}`,
      uid: info.uid,
      kind: info.kind,
      name: info.name,
      namespace: info.namespace,
      status: info.status,
    });
  }

  private scheduleReconnect(record: ActiveWatchRecord, forceResync: boolean): void {
    if (record.stopped || record.reconnectTimer) return;

    record.reconnectAttempts += 1;
    if (record.reconnectAttempts > this.maxReconnectAttempts) {
      record.status = 'error';
      record.lastError =
        record.lastError ?? `Watch stopped after ${this.maxReconnectAttempts} reconnect attempts.`;
      this.flushNow(record, true);
      return;
    }

    record.status = forceResync ? 'resyncing' : 'reconnecting';
    const delayMs = forceResync
      ? Math.min(this.baseBackoffMs, this.maxBackoffMs)
      : Math.min(
          this.maxBackoffMs,
          this.baseBackoffMs * Math.pow(2, Math.max(0, record.reconnectAttempts - 1))
        );

    record.reconnectTimer = setTimeout(() => {
      record.reconnectTimer = undefined;
      void this.performReconnect(record, forceResync);
    }, delayMs);
  }

  private async performReconnect(record: ActiveWatchRecord, forceResync: boolean): Promise<void> {
    if (record.stopped) return;
    try {
      if (forceResync || !record.resourceVersion) {
        const freshRv = await this.fetchInitialResourceVersion(
          record.snapshot,
          record.context,
          record.path,
          record.fieldSelector
        );
        if (record.stopped) return;
        record.resourceVersion = freshRv;
      }
      await this.connectWatchStream(record);
      if (!record.stopped) {
        this.emitStatusOnly(record);
      }
    } catch (err) {
      if (record.stopped) return;
      const isGone = err instanceof K8sTransportError && err.statusCode === 410;
      record.lastError = redactErrorMessage(err);
      if (isGone) {
        record.resourceVersion = undefined;
        record.pendingExpired = true;
      }
      this.scheduleReconnect(record, isGone);
    }
  }

  private queueDelta(record: ActiveWatchRecord, delta: WatchDeltaItem): void {
    record.pending.push(delta);
    if (!record.flushTimer) {
      record.flushTimer = setTimeout(() => {
        record.flushTimer = undefined;
        this.flushNow(record, false);
      }, this.batchIntervalMs);
    }
  }

  private emitStatusOnly(record: ActiveWatchRecord): void {
    record.seq += 1;
    this.emitStream({
      streamId: record.watchId,
      kind: record.targetKind === 'events' ? 'events' : 'watch',
      seq: record.seq,
      items: [],
      status: record.status,
      resourceVersion: record.resourceVersion,
      expired: record.pendingExpired || undefined,
      done: record.stopped || record.status === 'error',
      ...(record.lastError ? { error: record.lastError } : {}),
      identityEpoch: record.snapshot.identityEpoch,
    });
    record.pendingExpired = false;
  }

  private flushNow(record: ActiveWatchRecord, forceEmit: boolean): void {
    if (record.flushTimer) {
      clearTimeout(record.flushTimer);
      record.flushTimer = undefined;
    }

    if (record.pending.length === 0) {
      if (forceEmit) {
        this.emitStatusOnly(record);
      }
      return;
    }

    const batch: WatchDeltaItem[] = [];
    const maxBytes = Math.max(4096, this.maxPushBatchBytes - 1024);
    let accumulated = 0;

    while (record.pending.length > 0 && batch.length < 200) {
      const next = record.pending[0]!;
      const cost = Buffer.byteLength(JSON.stringify(next), 'utf8') + 2;
      if (batch.length > 0 && accumulated + cost > maxBytes) {
        break;
      }
      record.pending.shift();
      batch.push(next);
      accumulated += cost;
    }

    record.seq += 1;
    const hasMore = record.pending.length > 0;
    const expired = record.pendingExpired;
    record.pendingExpired = false;

    this.emitStream({
      streamId: record.watchId,
      kind: record.targetKind === 'events' ? 'events' : 'watch',
      seq: record.seq,
      items: batch,
      status: record.status,
      resourceVersion: record.resourceVersion,
      ...(expired ? { expired: true } : {}),
      done: (record.stopped || record.status === 'error') && !hasMore,
      ...(record.lastError && record.status === 'error' ? { error: record.lastError } : {}),
      identityEpoch: record.snapshot.identityEpoch,
    });

    if (hasMore && !record.stopped) {
      record.flushTimer = setTimeout(() => {
        record.flushTimer = undefined;
        this.flushNow(record, false);
      }, this.batchIntervalMs);
    }
  }

  private teardownWatch(record: ActiveWatchRecord, emitStopped: boolean): void {
    record.stopped = true;
    record.status = 'stopped';
    if (record.flushTimer) {
      clearTimeout(record.flushTimer);
      record.flushTimer = undefined;
    }
    if (record.reconnectTimer) {
      clearTimeout(record.reconnectTimer);
      record.reconnectTimer = undefined;
    }
    record.pending.length = 0;
    if (record.handle) {
      try {
        record.handle.close();
      } catch {
        // ignore close error
      }
      record.handle = undefined;
    }
    if (emitStopped) {
      this.emitStatusOnly(record);
    }
  }

  private fitEventsToBudget(response: EventsQueryResponse): EventsQueryResponse {
    const measure = (candidate: EventsQueryResponse): number =>
      Buffer.byteLength(JSON.stringify(candidate), 'utf8');

    if (measure(response) <= MAX_RESPONSE_BYTES) {
      return response;
    }

    const warning = `Events truncated to stay within the ${Math.floor(MAX_RESPONSE_BYTES / 1024)} KiB Orca IPC response budget.`;
    let low = 0;
    let high = response.events.length;
    let best = 0;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate: EventsQueryResponse = {
        ...response,
        events: response.events.slice(0, mid),
        truncated: true,
        warning,
      };
      if (measure(candidate) <= MAX_RESPONSE_BYTES) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return {
      ...response,
      events: response.events.slice(0, best),
      truncated: true,
      warning,
    };
  }
}
