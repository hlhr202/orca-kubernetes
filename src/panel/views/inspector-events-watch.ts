import type { StreamEventPayload } from '../../protocol.ts';
import { t } from '../../shared/i18n.ts';
import type {
  EventsFollowResponse,
  EventsQueryResponse,
  K8sEventDto,
  WatchDeltaItem,
  WatchItemDto,
  WatchListResponse,
} from '../../shared/inspect-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { clear, h } from '../ui/dom.ts';
import { createIcon } from '../ui/icons.ts';
import { createEmptyState, createErrorState, Table, type ToastManager } from '../ui/primitives.ts';

const MAX_RECENT_DELTAS = 150;

function formatEventTime(ev: K8sEventDto): string {
  const iso = ev.lastTimestamp ?? ev.eventTime ?? ev.firstTimestamp;
  if (!iso) return '-';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

export interface EventsViewOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  getLocale: () => string;
}

export class EventsView {
  public readonly element: HTMLDivElement;
  private readonly bridge: PanelBridge;
  private readonly toasts: ToastManager;
  private readonly getLocale: () => string;

  private context = '';
  private namespace?: string;
  private involvedObjectName?: string;
  private involvedObjectUid?: string;
  private listResourceVersion?: string;
  private events: K8sEventDto[] = [];
  private followWatchId: string | null = null;
  private expired = false;
  private errorMessage: string | null = null;
  private loading = false;

  constructor(options: EventsViewOptions) {
    this.bridge = options.bridge;
    this.toasts = options.toasts;
    this.getLocale = options.getLocale;
    this.element = h('div', { className: 'k8s-events-view' });
    this.render();
  }

  public getEvents(): readonly K8sEventDto[] {
    return this.events;
  }

  public isFollowing(): boolean {
    return this.followWatchId !== null;
  }

  public async loadEvents(params: {
    context: string;
    namespace?: string;
    involvedObjectName?: string;
    involvedObjectUid?: string;
    follow?: boolean;
  }): Promise<void> {
    if (this.followWatchId && (params.context !== this.context || params.namespace !== this.namespace)) {
      await this.stopFollow();
    }

    this.context = params.context;
    this.namespace = params.namespace;
    this.involvedObjectName = params.involvedObjectName;
    this.involvedObjectUid = params.involvedObjectUid;
    this.errorMessage = null;
    this.expired = false;
    this.loading = true;
    this.render();

    const res = await this.bridge.op<EventsQueryResponse>(
      {
        op: 'events.list',
        context: params.context,
        namespace: params.namespace,
        params: {
          context: params.context,
          namespace: params.namespace,
          involvedObjectName: params.involvedObjectName,
          involvedObjectUid: params.involvedObjectUid,
        },
      },
      { scope: 'events:list' }
    );

    if (res.stale) return;
    this.loading = false;

    if (!res.response.ok) {
      this.errorMessage = res.response.error.message;
      this.render();
      return;
    }

    this.events = [...res.response.data.events];
    this.listResourceVersion = res.response.data.listResourceVersion;
    this.expired = Boolean(res.response.data.expired);
    this.render();

    if (params.follow) {
      await this.startFollow();
    }
  }

  public async startFollow(): Promise<void> {
    if (!this.context) return;
    const res = await this.bridge.op<EventsFollowResponse>(
      {
        op: 'events.follow',
        context: this.context,
        namespace: this.namespace,
        params: {
          context: this.context,
          namespace: this.namespace,
          resourceVersion: this.listResourceVersion,
        },
      },
      { scope: 'events:follow' }
    );

    if (res.stale) return;
    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      return;
    }

    this.followWatchId = res.response.data.watchId;
    if (res.response.data.resourceVersion) {
      this.listResourceVersion = res.response.data.resourceVersion;
    }
    this.render();
  }

  public async stopFollow(): Promise<void> {
    const id = this.followWatchId;
    this.followWatchId = null;
    if (id) {
      await this.bridge.op(
        { op: 'watch.delete', params: { watchId: id } },
        { scope: `watch:delete:${id}`, bindEpoch: false }
      );
    }
    this.render();
  }

  public handleStreamEvent(payload: StreamEventPayload): void {
    if (payload.kind !== 'events' || !this.followWatchId || payload.streamId !== this.followWatchId) {
      return;
    }

    if (payload.expired) {
      this.expired = true;
    } else if (payload.status === 'active') {
      this.expired = false;
    }

    if (payload.resourceVersion) {
      this.listResourceVersion = payload.resourceVersion;
    }

    const deltas = (payload.items ?? []) as WatchDeltaItem[];
    if (deltas.length > 0) {
      const byUid = new Map(this.events.map((ev) => [ev.uid, ev]));
      for (const delta of deltas) {
        if (!delta.event) continue;
        if (this.involvedObjectName && delta.event.involvedName && delta.event.involvedName !== this.involvedObjectName) {
          continue;
        }
        if (this.involvedObjectUid && delta.event.involvedUid && delta.event.involvedUid !== this.involvedObjectUid) {
          continue;
        }
        if (delta.type === 'DELETED') {
          byUid.delete(delta.event.uid);
        } else {
          byUid.set(delta.event.uid, delta.event);
        }
      }
      this.events = [...byUid.values()].sort((a, b) => b.sortTimestamp - a.sortTimestamp).slice(0, 500);
    }

    if (payload.done) {
      this.followWatchId = null;
    }
    this.render();
  }

  public reset(): void {
    this.followWatchId = null;
    this.events = [];
    this.expired = false;
    this.errorMessage = null;
    this.render();
  }

  public dispose(): void {
    if (this.followWatchId) {
      void this.stopFollow();
    }
  }

  private render(): void {
    const locale = this.getLocale();
    clear(this.element);

    const toolbar = h(
      'div',
      { className: 'k8s-inspector-toolbar' },
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          disabled: !this.context || this.loading,
          onClick: () => {
            void this.loadEvents({
              context: this.context,
              namespace: this.namespace,
              involvedObjectName: this.involvedObjectName,
              involvedObjectUid: this.involvedObjectUid,
            });
          },
        },
        createIcon('refresh', '', 12),
        t(locale, 'inspector.refresh')
      ),
      this.followWatchId
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs k8s-btn-danger',
              onClick: () => {
                void this.stopFollow();
              },
            },
            createIcon('stop', '', 12),
            t(locale, 'events.stopFollow')
          )
        : h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs k8s-btn-primary',
              disabled: !this.context,
              onClick: () => {
                void this.startFollow();
              },
            },
            createIcon('events', '', 12),
            t(locale, 'events.follow')
          ),
      this.namespace
        ? h('span', { className: 'k8s-badge k8s-mono' }, this.namespace)
        : null,
      this.followWatchId
        ? h('span', { className: 'k8s-badge k8s-badge-ready' }, t(locale, 'watch.statusActive'))
        : null
    );
    this.element.appendChild(toolbar);

    if (this.expired) {
      this.element.appendChild(
        h('div', { className: 'k8s-notice k8s-notice-warning', role: 'status' }, t(locale, 'events.expired'))
      );
    }

    if (this.errorMessage) {
      this.element.appendChild(
        createErrorState({
          title: t(locale, 'inspector.tabEvents'),
          description: this.errorMessage,
          actionLabel: t(locale, 'app.retry'),
          onAction: () => {
            void this.loadEvents({
              context: this.context,
              namespace: this.namespace,
              involvedObjectName: this.involvedObjectName,
              involvedObjectUid: this.involvedObjectUid,
            });
          },
        })
      );
      return;
    }

    const table = new Table<K8sEventDto>({
      ariaLabel: t(locale, 'inspector.tabEvents'),
      emptyLabel: t(locale, 'events.empty'),
      getRowId: (ev) => ev.uid,
      columns: [
        {
          key: 'type',
          label: t(locale, 'events.colType'),
          sortable: true,
          getValue: (ev) => ev.type,
          renderCell: (ev) =>
            h(
              'span',
              {
                className:
                  ev.type === 'Warning'
                    ? 'k8s-badge k8s-badge-warning'
                    : 'k8s-badge',
              },
              ev.type
            ),
        },
        { key: 'reason', label: t(locale, 'events.colReason'), sortable: true, getValue: (ev) => ev.reason },
        {
          key: 'object',
          label: t(locale, 'events.colObject'),
          mono: true,
          sortable: true,
          getValue: (ev) => (ev.involvedKind ? `${ev.involvedKind}/${ev.involvedName ?? ''}` : ev.involvedName ?? '-'),
        },
        {
          key: 'count',
          label: t(locale, 'events.colCount'),
          align: 'end',
          mono: true,
          sortable: true,
          getValue: (ev) => ev.count,
        },
        {
          key: 'age',
          label: t(locale, 'events.colAge'),
          sortable: true,
          getValue: (ev) => formatEventTime(ev),
        },
        { key: 'message', label: t(locale, 'events.colMessage'), getValue: (ev) => ev.message },
      ],
    });
    table.setRows(this.events);
    this.element.appendChild(table.element);
  }
}

export interface WatchesViewOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  getLocale: () => string;
  onWatchCountChange?: (count: number) => void;
}

export class WatchesView {
  public readonly element: HTMLDivElement;
  private readonly bridge: PanelBridge;
  private readonly toasts: ToastManager;
  private readonly getLocale: () => string;
  private readonly onWatchCountChange?: (count: number) => void;

  private watches: WatchItemDto[] = [];
  private recentDeltas: Array<WatchDeltaItem & { watchLabel: string }> = [];

  constructor(options: WatchesViewOptions) {
    this.bridge = options.bridge;
    this.toasts = options.toasts;
    this.getLocale = options.getLocale;
    this.onWatchCountChange = options.onWatchCountChange;
    this.element = h('div', { className: 'k8s-watches-view' });
    this.render();
  }

  public getWatches(): readonly WatchItemDto[] {
    return this.watches;
  }

  public async refreshList(context?: string): Promise<void> {
    const res = await this.bridge.op<WatchListResponse>(
      { op: 'watch.list', params: context ? { context } : {} },
      { scope: 'watch:list', bindEpoch: false }
    );
    if (res.stale || !res.response.ok) return;
    this.watches = res.response.data.watches;
    this.onWatchCountChange?.(this.watches.length);
    this.render();
  }

  public async addWatchForNode(node: ExplorerNodeDto): Promise<WatchItemDto | null> {
    const locale = this.getLocale();
    const isBranch =
      node.kind === 'group' || node.kind === 'subgroup' || node.kind === 'crd';

    const res = await this.bridge.op<WatchItemDto>(
      {
        op: 'watch.add',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          targetKind: isBranch ? 'branch' : 'object',
          label: node.namespace ? `${node.label} (${node.namespace})` : node.label,
          namespace: node.namespace,
          nodeKind: node.kind,
          resource: node.resource,
        },
      },
      { scope: `watch:add:${node.id}` }
    );

    if (res.stale) return null;
    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      return null;
    }

    const item = res.response.data;
    this.watches = [...this.watches.filter((w) => w.watchId !== item.watchId), item];
    this.onWatchCountChange?.(this.watches.length);
    this.toasts.show({ message: t(locale, 'watch.added', item.label), tone: 'success' });
    this.render();
    return item;
  }

  public async deleteWatch(watchId: string): Promise<void> {
    const locale = this.getLocale();
    const res = await this.bridge.op<{ deleted: boolean }>(
      { op: 'watch.delete', params: { watchId } },
      { scope: `watch:delete:${watchId}`, bindEpoch: false }
    );
    if (res.stale) return;
    this.watches = this.watches.filter((w) => w.watchId !== watchId);
    this.onWatchCountChange?.(this.watches.length);
    if (res.response.ok) {
      this.toasts.show({ message: t(locale, 'watch.deleted'), tone: 'info' });
    }
    this.render();
  }

  public handleStreamEvent(payload: StreamEventPayload): void {
    if (payload.kind !== 'watch') return;
    const match = this.watches.find((w) => w.watchId === payload.streamId);
    if (match) {
      if (payload.done && payload.status === 'stopped') {
        this.watches = this.watches.filter((w) => w.watchId !== payload.streamId);
        this.onWatchCountChange?.(this.watches.length);
        this.render();
        return;
      }
      if (payload.status) {
        match.status = payload.status as WatchItemDto['status'];
      }
      if (payload.resourceVersion) {
        match.resourceVersion = payload.resourceVersion;
      }
      if (payload.error) {
        match.lastError = payload.error;
      }
      const items = (payload.items ?? []) as WatchDeltaItem[];
      if (items.length > 0) {
        match.eventCount += items.length;
        match.lastEventAt = Date.now();
        for (const item of items) {
          this.recentDeltas.unshift({ ...item, watchLabel: match.label });
        }
        if (this.recentDeltas.length > MAX_RECENT_DELTAS) {
          this.recentDeltas.length = MAX_RECENT_DELTAS;
        }
      }
      this.render();
    }
  }

  public reset(): void {
    this.watches = [];
    this.recentDeltas = [];
    this.onWatchCountChange?.(0);
    this.render();
  }

  private renderStatusBadge(status: WatchItemDto['status']): HTMLSpanElement {
    const locale = this.getLocale();
    const map: Record<WatchItemDto['status'], { cls: string; text: string }> = {
      active: { cls: 'k8s-badge k8s-badge-ready', text: t(locale, 'watch.statusActive') },
      reconnecting: { cls: 'k8s-badge k8s-badge-warning', text: t(locale, 'watch.statusReconnecting') },
      resyncing: { cls: 'k8s-badge k8s-badge-warning', text: t(locale, 'watch.statusResyncing') },
      expired: { cls: 'k8s-badge k8s-badge-warning', text: t(locale, 'watch.statusExpired') },
      error: { cls: 'k8s-badge k8s-badge-error', text: t(locale, 'watch.statusError') },
      stopped: { cls: 'k8s-badge', text: t(locale, 'watch.statusStopped') },
    };
    const cfg = map[status] ?? map.stopped;
    return h('span', { className: cfg.cls }, cfg.text);
  }

  private render(): void {
    const locale = this.getLocale();
    clear(this.element);

    if (this.watches.length === 0) {
      this.element.appendChild(
        createEmptyState({
          icon: 'watch',
          title: t(locale, 'inspector.tabWatches'),
          description: t(locale, 'watch.empty'),
        })
      );
      return;
    }

    const listEl = h(
      'div',
      { className: 'k8s-watch-list' },
      ...this.watches.map((w) =>
        h(
          'div',
          { className: 'k8s-watch-card', dataset: { watchId: w.watchId } },
          h(
            'div',
            { className: 'k8s-watch-card-main' },
            h('span', { className: 'k8s-watch-label' }, w.label),
            this.renderStatusBadge(w.status),
            h('span', { className: 'k8s-muted-text k8s-mono' }, `rv:${w.resourceVersion ?? '-'}`),
            h('span', { className: 'k8s-muted-text' }, `${w.eventCount} events`)
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs k8s-btn-danger',
              title: t(locale, 'action.deleteWatch'),
              attrs: { 'aria-label': t(locale, 'action.deleteWatch') },
              onClick: () => {
                void this.deleteWatch(w.watchId);
              },
            },
            createIcon('trash', '', 12),
            t(locale, 'action.deleteWatch')
          )
        )
      )
    );
    this.element.appendChild(listEl);

    if (this.recentDeltas.length > 0) {
      this.element.appendChild(
        h('div', { className: 'k8s-section-title' }, t(locale, 'watch.recentChanges'))
      );
      const feed = h(
        'div',
        { className: 'k8s-watch-feed k8s-code-pane', dir: 'ltr' },
        ...this.recentDeltas.slice(0, 60).map((d) =>
          h(
            'div',
            { className: 'k8s-watch-feed-row' },
            h('span', { className: 'k8s-badge' }, d.type),
            h('span', { className: 'k8s-muted-text' }, d.watchLabel),
            h('span', null, d.summary ?? d.name ?? '')
          )
        )
      );
      this.element.appendChild(feed);
    }
  }
}
