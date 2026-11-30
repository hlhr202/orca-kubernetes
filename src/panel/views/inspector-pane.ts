import type { Disposable } from 'orca/host';
import { t } from '../../shared/i18n.ts';
import type {
  ClusterInfoDto,
  ConfigKeyDataDto,
  ExplainResultDto,
  ResourceDescribeDto,
  ResourceDocumentDto,
  ResourceDocumentFormat,
  ResourceGetSummaryDto,
} from '../../shared/inspect-types.ts';
import type { ExplorerNodeDto, NodeInfoSummary } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { openConfirmDialog } from '../ui/dialog.ts';
import { clear, copyTextSync, h } from '../ui/dom.ts';
import { renderHighlightedCode } from '../ui/highlight.ts';
import { createIcon } from '../ui/icons.ts';
import {
  createEmptyState,
  createErrorState,
  Tabs,
  type TabDefinition,
  type ToastManager,
} from '../ui/primitives.ts';
import { EventsView, WatchesView } from './inspector-events-watch.ts';
import { LogsView } from './inspector-logs.ts';
import {
  renderClusterInfoTabView,
  renderDescribeTabView,
  renderExplainTabView,
  renderGetTabView,
  renderKeyTabView,
} from './inspector-renderers.ts';

export type InspectorTabId =
  | 'info'
  | 'yaml'
  | 'get'
  | 'describe'
  | 'key'
  | 'logs'
  | 'events'
  | 'explain'
  | 'cluster-info'
  | 'watches';

export interface InspectorPaneOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  getLocale: () => string;
  onRefreshBranch: (nodeId: string) => void;
  onCopyNodeName: (node: ExplorerNodeDto) => void;
}

export class InspectorPane {
  public readonly element: HTMLDivElement;

  private readonly bridge: PanelBridge;
  private readonly toasts: ToastManager;
  private readonly getLocale: () => string;
  private readonly onRefreshBranch: (nodeId: string) => void;
  private readonly onCopyNodeName: (node: ExplorerNodeDto) => void;

  private readonly logsView: LogsView;
  private readonly eventsView: EventsView;
  private readonly watchesView: WatchesView;
  private readonly disposables: Disposable[] = [];

  private activeTab: InspectorTabId = 'info';
  private currentNode: ExplorerNodeDto | null = null;
  private currentInfo: NodeInfoSummary | null = null;

  // Load (YAML / JSON) state
  private loadDoc: ResourceDocumentDto | null = null;
  private loadFormat: ResourceDocumentFormat = 'yaml';
  private loadWrap = false;
  private loadError: { code: string; message: string } | null = null;
  private loadLoading = false;
  private draftDirty = false;

  // Get state
  private getSummary: ResourceGetSummaryDto | null = null;
  private getError: string | null = null;
  private getLoading = false;

  // Describe state
  private describeDoc: ResourceDescribeDto | null = null;
  private describeUseKubectl = false;
  private describeError: string | null = null;
  private describeLoading = false;

  // ConfigMap / Secret Key state
  private keyData: ConfigKeyDataDto | null = null;
  private keyRevealed = false;
  private keyError: string | null = null;
  private keyLoading = false;

  // Explain state
  private explainContext = '';
  private explainPath = 'pod.spec';
  private explainUseKubectl = false;
  private explainResult: ExplainResultDto | null = null;
  private explainError: string | null = null;
  private explainLoading = false;

  // Cluster Info state
  private clusterInfo: ClusterInfoDto | null = null;
  private clusterInfoError: string | null = null;
  private clusterInfoLoading = false;

  private watchCount = 0;

  constructor(options: InspectorPaneOptions) {
    this.bridge = options.bridge;
    this.toasts = options.toasts;
    this.getLocale = options.getLocale;
    this.onRefreshBranch = options.onRefreshBranch;
    this.onCopyNodeName = options.onCopyNodeName;

    this.element = h('div', { className: 'k8s-inspector-host' });

    this.logsView = new LogsView({
      bridge: this.bridge,
      toasts: this.toasts,
      getLocale: this.getLocale,
    });
    this.eventsView = new EventsView({
      bridge: this.bridge,
      toasts: this.toasts,
      getLocale: this.getLocale,
    });
    this.watchesView = new WatchesView({
      bridge: this.bridge,
      toasts: this.toasts,
      getLocale: this.getLocale,
      onWatchCountChange: (count) => {
        this.watchCount = count;
        if (this.currentNode || this.clusterInfo || this.explainResult || this.activeTab === 'watches') {
          this.renderWorkspace();
        }
      },
    });

    this.disposables.push(
      this.bridge.onEvent('k8s:stream', (payload) => {
        if (payload.kind === 'log') {
          this.logsView.handleStreamEvent(payload);
        } else if (payload.kind === 'events') {
          this.eventsView.handleStreamEvent(payload);
        } else if (payload.kind === 'watch') {
          this.watchesView.handleStreamEvent(payload);
        }
      })
    );

    this.disposables.push(
      this.bridge.onEpochChange(() => {
        this.logsView.reset();
        this.eventsView.reset();
        this.watchesView.reset();
      })
    );
  }

  public getActiveTab(): InspectorTabId {
    return this.activeTab;
  }

  public setDraftDirty(dirty: boolean): void {
    this.draftDirty = dirty;
  }

  public isDraftDirty(): boolean {
    return this.draftDirty;
  }

  public showEmpty(hasContexts: boolean): void {
    const locale = this.getLocale();
    this.currentNode = null;
    this.currentInfo = null;
    clear(this.element);
    this.element.appendChild(
      createEmptyState({
        icon: 'kubernetes',
        title: hasContexts ? t(locale, 'app.readyTitle') : t(locale, 'app.noContextsTitle'),
        description: hasContexts ? t(locale, 'app.readyDesc') : t(locale, 'app.noContextsDesc'),
      })
    );
  }

  public showBootstrapError(message: string, onRetry: () => void): void {
    const locale = this.getLocale();
    clear(this.element);
    this.element.appendChild(
      createErrorState({
        title: t(locale, 'app.bootstrapUnavailable'),
        description: message,
        actionLabel: t(locale, 'app.retry'),
        onAction: onRetry,
      })
    );
  }

  public showInfo(info: NodeInfoSummary, node: ExplorerNodeDto): void {
    const nodeChanged = this.currentNode?.id !== node.id;
    this.currentNode = node;
    this.currentInfo = info;
    if (nodeChanged) {
      this.loadDoc = null;
      this.loadError = null;
      this.draftDirty = false;
      this.getSummary = null;
      this.getError = null;
      this.describeDoc = null;
      this.describeError = null;
      this.keyData = null;
      this.keyRevealed = false;
      this.keyError = null;
      this.activeTab = 'info';
    }
    this.renderWorkspace();
  }

  public async openLoad(
    node: ExplorerNodeDto,
    options: { format?: ResourceDocumentFormat; pinUid?: boolean } = {}
  ): Promise<void> {
    if (options.pinUid && this.draftDirty) {
      const locale = this.getLocale();
      const { promise } = openConfirmDialog({
        title: t(locale, 'inspector.unsavedDraftTitle'),
        message: t(locale, 'inspector.unsavedDraftMessage'),
        confirmLabel: t(locale, 'inspector.discardAndRefresh'),
        danger: true,
      });
      const accepted = await promise;
      if (!accepted) return;
      this.draftDirty = false;
    }

    const sameNode = this.currentNode?.id === node.id;
    this.currentNode = node;
    this.activeTab = 'yaml';
    if (options.format) this.loadFormat = options.format;
    const expectedUid = options.pinUid && sameNode ? (this.loadDoc?.uid ?? node.resource?.uid) : undefined;

    this.loadLoading = true;
    this.loadError = null;
    this.renderWorkspace();

    const res = await this.bridge.op<ResourceDocumentDto>(
      {
        op: 'inspect.load',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
          expectedUid,
          format: this.loadFormat,
        },
      },
      { scope: 'inspect:load' }
    );

    if (res.stale) return;
    this.loadLoading = false;

    if (!res.response.ok) {
      this.loadError = { code: res.response.error.code, message: res.response.error.message };
      this.renderWorkspace();
      return;
    }

    this.loadDoc = res.response.data;
    this.loadFormat = res.response.data.format;
    this.draftDirty = false;
    this.renderWorkspace();
  }

  public async openGet(node: ExplorerNodeDto): Promise<void> {
    this.currentNode = node;
    this.activeTab = 'get';
    this.getLoading = true;
    this.getError = null;
    this.renderWorkspace();

    const res = await this.bridge.op<ResourceGetSummaryDto>(
      {
        op: 'inspect.get',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
          nodeKind: node.kind,
          namespace: node.namespace,
        },
      },
      { scope: 'inspect:get' }
    );

    if (res.stale) return;
    this.getLoading = false;

    if (!res.response.ok) {
      this.getError = res.response.error.message;
      this.renderWorkspace();
      return;
    }

    this.getSummary = res.response.data;
    this.renderWorkspace();
  }

  public async openDescribe(node: ExplorerNodeDto, useKubectl?: boolean): Promise<void> {
    this.currentNode = node;
    this.activeTab = 'describe';
    if (useKubectl !== undefined) {
      this.describeUseKubectl = useKubectl;
    }
    this.describeLoading = true;
    this.describeError = null;
    this.renderWorkspace();

    const res = await this.bridge.op<ResourceDescribeDto>(
      {
        op: 'inspect.describe',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
          useKubectl: this.describeUseKubectl,
        },
      },
      { scope: 'inspect:describe' }
    );

    if (res.stale) return;
    this.describeLoading = false;

    if (!res.response.ok) {
      this.describeError = res.response.error.message;
      this.renderWorkspace();
      return;
    }

    this.describeDoc = res.response.data;
    this.renderWorkspace();
  }

  public async openConfigKey(node: ExplorerNodeDto): Promise<void> {
    this.currentNode = node;
    this.activeTab = 'key';
    this.keyRevealed = false;
    this.keyLoading = true;
    this.keyError = null;
    this.renderWorkspace();

    const kind = node.resource?.kind === 'Secret' ? 'Secret' : 'ConfigMap';
    const res = await this.bridge.op<ConfigKeyDataDto>(
      {
        op: 'inspect.loadConfigKey',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          kind,
          name: node.resource?.name ?? '',
          namespace: node.namespace ?? node.resource?.namespace ?? 'default',
          key: node.resource?.key ?? node.label,
          expectedUid: node.resource?.uid,
        },
      },
      { scope: 'inspect:key' }
    );

    if (res.stale) return;
    this.keyLoading = false;

    if (!res.response.ok) {
      this.keyError = res.response.error.message;
      this.renderWorkspace();
      return;
    }

    this.keyData = res.response.data;
    this.renderWorkspace();
  }

  public async openLogs(node: ExplorerNodeDto): Promise<void> {
    this.currentNode = node;
    this.activeTab = 'logs';
    this.renderWorkspace();
    await this.logsView.loadForNode(node, true);
  }

  public async openEvents(node: ExplorerNodeDto, follow = false): Promise<void> {
    this.currentNode = node;
    this.activeTab = 'events';
    this.renderWorkspace();

    const isObject =
      node.kind !== 'context' &&
      node.kind !== 'namespace' &&
      node.kind !== 'group' &&
      node.kind !== 'subgroup';

    await this.eventsView.loadEvents({
      context: node.context,
      namespace: node.kind === 'namespace' ? node.copyValue : node.namespace,
      involvedObjectName: isObject ? node.resource?.name : undefined,
      involvedObjectUid: isObject ? node.resource?.uid : undefined,
      follow,
    });
  }

  public async openExplain(context: string, initialPath?: string): Promise<void> {
    this.explainContext = context;
    if (initialPath) {
      this.explainPath = initialPath;
    }
    this.activeTab = 'explain';
    this.explainLoading = true;
    this.explainError = null;
    this.renderWorkspace();

    const res = await this.bridge.op<ExplainResultDto>(
      {
        op: 'inspect.explain',
        context,
        params: {
          context,
          fieldPath: this.explainPath,
          useKubectl: this.explainUseKubectl,
        },
      },
      { scope: 'inspect:explain' }
    );

    if (res.stale) return;
    this.explainLoading = false;

    if (!res.response.ok) {
      this.explainError = res.response.error.message;
      this.renderWorkspace();
      return;
    }

    this.explainResult = res.response.data;
    this.renderWorkspace();
  }

  public async openClusterInfo(context: string): Promise<void> {
    this.activeTab = 'cluster-info';
    this.clusterInfoLoading = true;
    this.clusterInfoError = null;
    this.renderWorkspace();

    const res = await this.bridge.op<ClusterInfoDto>(
      {
        op: 'inspect.clusterInfo',
        context,
        params: { context },
      },
      { scope: 'inspect:clusterInfo' }
    );

    if (res.stale) return;
    this.clusterInfoLoading = false;

    if (!res.response.ok) {
      this.clusterInfoError = res.response.error.message;
      this.renderWorkspace();
      return;
    }

    this.clusterInfo = res.response.data;
    this.renderWorkspace();
  }

  public async addWatch(node: ExplorerNodeDto): Promise<void> {
    this.currentNode = node;
    this.activeTab = 'watches';
    this.renderWorkspace();
    await this.watchesView.addWatchForNode(node);
  }

  public async openWatches(context?: string): Promise<void> {
    this.activeTab = 'watches';
    this.renderWorkspace();
    await this.watchesView.refreshList(context);
  }

  public syncWatchSetting(enabled: boolean): void {
    if (!enabled) {
      this.eventsView.reset();
      this.watchesView.reset();
    }
  }

  public dispose(): void {
    this.logsView.dispose();
    this.eventsView.dispose();
    for (const d of this.disposables.splice(0)) {
      d.dispose();
    }
  }

  private renderWorkspace(): void {
    const locale = this.getLocale();
    const node = this.currentNode;
    clear(this.element);

    const tabsList: TabDefinition[] = [];

    if (this.currentInfo && node) {
      tabsList.push({
        id: 'info',
        label: t(locale, 'info.tabSummary'),
        icon: 'info',
        render: () => this.renderInfoTab(this.currentInfo!, node),
      });
    }

    const actions = new Set(node?.actions ?? []);

    if (actions.has('load') || this.loadDoc || this.activeTab === 'yaml') {
      tabsList.push({
        id: 'yaml',
        label: t(locale, 'inspector.tabYaml'),
        icon: 'file',
        render: () => this.renderYamlTab(),
      });
    }

    if (actions.has('get') || this.getSummary || this.activeTab === 'get') {
      tabsList.push({
        id: 'get',
        label: t(locale, 'inspector.tabGet'),
        icon: 'table',
        render: () => this.renderGetTab(),
      });
    }

    if (actions.has('describe') || this.describeDoc || this.activeTab === 'describe') {
      tabsList.push({
        id: 'describe',
        label: t(locale, 'inspector.tabDescribe'),
        icon: 'info',
        render: () => this.renderDescribeTab(),
      });
    }

    if (actions.has('load-config-key') || this.keyData || this.activeTab === 'key') {
      tabsList.push({
        id: 'key',
        label: t(locale, 'inspector.tabKey'),
        icon: node?.resource?.kind === 'Secret' ? 'secret' : 'config',
        render: () => this.renderKeyTab(),
      });
    }

    if (actions.has('logs') || this.logsView.getSessionId() || this.activeTab === 'logs') {
      tabsList.push({
        id: 'logs',
        label: t(locale, 'inspector.tabLogs'),
        icon: 'logs',
        render: () => this.logsView.element,
      });
    }

    if (actions.has('show-events') || actions.has('follow-events') || this.eventsView.isFollowing() || this.activeTab === 'events') {
      tabsList.push({
        id: 'events',
        label: t(locale, 'inspector.tabEvents'),
        icon: 'events',
        render: () => this.eventsView.element,
      });
    }

    if (actions.has('explain') || this.explainResult || this.activeTab === 'explain') {
      tabsList.push({
        id: 'explain',
        label: t(locale, 'inspector.tabExplain'),
        icon: 'book',
        render: () => this.renderExplainTab(),
      });
    }

    if (actions.has('cluster-info') || this.clusterInfo || this.activeTab === 'cluster-info') {
      tabsList.push({
        id: 'cluster-info',
        label: t(locale, 'inspector.tabClusterInfo'),
        icon: 'cluster',
        render: () => this.renderClusterInfoTab(),
      });
    }

    if (this.watchCount > 0 || actions.has('add-watch') || this.activeTab === 'watches') {
      tabsList.push({
        id: 'watches',
        label: t(locale, 'inspector.tabWatches'),
        icon: 'watch',
        badge: this.watchCount > 0 ? String(this.watchCount) : undefined,
        render: () => this.watchesView.element,
      });
    }

    if (tabsList.length === 0) {
      return;
    }

    const tabs = new Tabs(tabsList, this.activeTab, (tabId) => {
      this.activeTab = tabId as InspectorTabId;
      if (node) {
        if (tabId === 'yaml' && !this.loadDoc && !this.loadLoading) {
          void this.openLoad(node);
        } else if (tabId === 'get' && !this.getSummary && !this.getLoading) {
          void this.openGet(node);
        } else if (tabId === 'describe' && !this.describeDoc && !this.describeLoading) {
          void this.openDescribe(node);
        } else if (tabId === 'key' && !this.keyData && !this.keyLoading) {
          void this.openConfigKey(node);
        } else if (tabId === 'logs' && !this.logsView.getSessionId()) {
          void this.openLogs(node);
        } else if (tabId === 'events' && this.eventsView.getEvents().length === 0) {
          void this.openEvents(node, false);
        } else if (tabId === 'explain' && !this.explainResult && !this.explainLoading) {
          const initial = (node.resource?.kind ?? 'pod').toLowerCase();
          void this.openExplain(node.context, initial === 'context' ? 'pod.spec' : initial);
        } else if (tabId === 'cluster-info' && !this.clusterInfo && !this.clusterInfoLoading) {
          void this.openClusterInfo(node.context);
        } else if (tabId === 'watches') {
          void this.watchesView.refreshList(node.context);
        }
      }
    });

    this.element.appendChild(tabs.element);
  }

  private renderInfoTab(info: NodeInfoSummary, dto: ExplorerNodeDto): HTMLDivElement {
    const locale = this.getLocale();
    const actions = new Set(dto.actions);

    const actionRow = h(
      'div',
      { className: 'k8s-info-actions' },
      dto.copyValue
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              onClick: () => this.onCopyNodeName(dto),
            },
            createIcon('copy', '', 12),
            t(locale, 'action.copyName')
          )
        : null,
      dto.expandable
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              onClick: () => this.onRefreshBranch(dto.id),
            },
            createIcon('refresh', '', 12),
            t(locale, 'action.refreshBranch')
          )
        : null,
      actions.has('load')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs', onClick: () => void this.openLoad(dto) },
            createIcon('file', '', 12),
            t(locale, 'action.load')
          )
        : null,
      actions.has('describe')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs', onClick: () => void this.openDescribe(dto) },
            createIcon('info', '', 12),
            t(locale, 'action.describe')
          )
        : null,
      actions.has('load-config-key')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs k8s-btn-primary', onClick: () => void this.openConfigKey(dto) },
            createIcon(dto.resource?.kind === 'Secret' ? 'secret' : 'config', '', 12),
            t(locale, 'action.loadConfigKey')
          )
        : null,
      actions.has('logs')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs', onClick: () => void this.openLogs(dto) },
            createIcon('logs', '', 12),
            t(locale, 'action.logs')
          )
        : null,
      actions.has('cluster-info')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs', onClick: () => void this.openClusterInfo(dto.context) },
            createIcon('cluster', '', 12),
            t(locale, 'action.clusterInfo')
          )
        : null
    );

    const grid = h(
      'dl',
      { className: 'k8s-info-grid' },
      ...info.fields.flatMap((field) => [
        h('dt', { className: 'k8s-info-key' }, field.labelKey ? t(locale, field.labelKey) : field.label),
        h('dd', { className: field.mono ? 'k8s-info-val k8s-mono' : 'k8s-info-val' }, field.value),
      ])
    );

    const hasHiddenSecretKey = Boolean(info.warningKeys?.includes('info.secretValuesHidden'));
    const renderedWarnings: string[] = [
      ...(info.warningKeys ?? []).map((key) => t(locale, key)),
      ...(info.warnings ?? []).filter(
        (w) => !(hasHiddenSecretKey && w === 'Secret values are never exposed in tree listings.')
      ),
    ];

    const warningsBlock =
      renderedWarnings.length > 0
        ? h(
            'div',
            { className: 'k8s-info-warnings' },
            h('div', { className: 'k8s-info-warnings-title' }, t(locale, 'info.warningsTitle')),
            ...renderedWarnings.map((w) => h('p', { className: 'k8s-info-warning-item' }, w))
          )
        : null;

    return h(
      'div',
      { className: 'k8s-inspector-body' },
      h(
        'div',
        { className: 'k8s-info-header' },
        h(
          'div',
          { className: 'k8s-info-heading' },
          h('div', { className: 'k8s-state-title' }, info.title),
          info.subtitle ? h('div', { className: 'k8s-muted-text' }, info.subtitle) : null
        ),
        actionRow
      ),
      grid,
      warningsBlock
    );
  }

  private renderYamlTab(): HTMLDivElement {
    const locale = this.getLocale();
    const node = this.currentNode;
    const activeCode =
      this.loadDoc
        ? this.loadFormat === 'json'
          ? this.loadDoc.json || this.loadDoc.content
          : this.loadDoc.yaml || this.loadDoc.content
        : '';

    const toolbar = h(
      'div',
      { className: 'k8s-inspector-toolbar' },
      h(
        'div',
        { className: 'k8s-btn-group', role: 'group' },
        h(
          'button',
          {
            type: 'button',
            className: this.loadFormat === 'yaml' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
            attrs: { 'aria-pressed': String(this.loadFormat === 'yaml') },
            onClick: () => {
              this.loadFormat = 'yaml';
              if (this.loadDoc && !this.loadDoc.yaml && node) {
                void this.openLoad(node, { format: 'yaml' });
              } else {
                this.renderWorkspace();
              }
            },
          },
          t(locale, 'inspector.formatYaml')
        ),
        h(
          'button',
          {
            type: 'button',
            className: this.loadFormat === 'json' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
            attrs: { 'aria-pressed': String(this.loadFormat === 'json') },
            onClick: () => {
              this.loadFormat = 'json';
              if (this.loadDoc && !this.loadDoc.json && node) {
                void this.openLoad(node, { format: 'json' });
              } else {
                this.renderWorkspace();
              }
            },
          },
          t(locale, 'inspector.formatJson')
        )
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          disabled: !node || this.loadLoading,
          onClick: () => {
            if (node) void this.openLoad(node, { format: this.loadFormat, pinUid: true });
          },
        },
        createIcon('refresh', '', 12),
        t(locale, 'inspector.refresh')
      ),
      h(
        'button',
        {
          type: 'button',
          className: this.loadWrap ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          attrs: { 'aria-pressed': String(this.loadWrap) },
          onClick: () => {
            this.loadWrap = !this.loadWrap;
            this.renderWorkspace();
          },
        },
        createIcon('wrap', '', 12),
        t(locale, 'inspector.wrap')
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          disabled: !activeCode,
          onClick: () => {
            const ok = copyTextSync(activeCode);
            this.toasts.show({
              message: ok
                ? t(locale, 'toast.copied', `${this.loadDoc?.name ?? 'manifest'}.${this.loadFormat}`)
                : t(locale, 'toast.copyFailed'),
              tone: ok ? 'success' : 'warning',
            });
          },
        },
        createIcon('copy', '', 12),
        t(locale, 'inspector.copy')
      ),
      this.bridge.canSaveAs()
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              disabled: !activeCode,
              onClick: () => {
                const ext = this.loadFormat === 'json' ? 'json' : 'yaml';
                const suggestedName = `${this.loadDoc?.name ?? 'resource'}.${ext}`;
                void this.bridge
                  .saveAs({
                    suggestedName,
                    mimeType: ext === 'json' ? 'application/json' : 'application/yaml',
                    data: activeCode,
                  })
                  .then((ok) => {
                    if (ok) {
                      this.toasts.show({ message: t(locale, 'inspector.exported', suggestedName), tone: 'success' });
                    }
                  });
              },
            },
            createIcon('download', '', 12),
            t(locale, 'inspector.export')
          )
        : null,
      this.loadDoc?.uid ? h('span', { className: 'k8s-badge k8s-mono' }, `rv:${this.loadDoc.resourceVersion ?? '-'}`) : null
    );

    const body = h('div', { className: 'k8s-inspector-body' }, toolbar);

    if (this.loadError) {
      const isReplaced = this.loadError.code === 'RESOURCE_CHANGED';
      body.appendChild(
        createErrorState({
          title: isReplaced ? t(locale, 'inspector.resourceChanged') : t(locale, 'action.load'),
          description: this.loadError.message,
          actionLabel: t(locale, 'app.retry'),
          onAction: () => {
            if (node) void this.openLoad(node, { format: this.loadFormat, pinUid: false });
          },
        })
      );
      return body;
    }

    if (this.loadLoading) {
      body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
      return body;
    }

    if (this.loadDoc?.maskedSecret) {
      body.appendChild(
        h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'inspector.secretMaskedNotice'))
      );
    }

    if (this.loadDoc?.truncated && this.loadDoc.warning) {
      body.appendChild(h('div', { className: 'k8s-notice k8s-notice-warning' }, this.loadDoc.warning));
    }

    if (activeCode) {
      body.appendChild(
        renderHighlightedCode({
          code: activeCode,
          format: this.loadFormat,
          wrap: this.loadWrap,
          showLineNumbers: true,
        })
      );
    }

    return body;
  }

  private renderGetTab(): HTMLDivElement {
    const node = this.currentNode;
    return renderGetTabView({
      locale: this.getLocale(),
      hasNode: Boolean(node),
      loading: this.getLoading,
      error: this.getError,
      summary: this.getSummary,
      onRefresh: () => {
        if (node) void this.openGet(node);
      },
    });
  }

  private renderDescribeTab(): HTMLDivElement {
    const node = this.currentNode;
    return renderDescribeTabView({
      locale: this.getLocale(),
      hasNode: Boolean(node),
      loading: this.describeLoading,
      error: this.describeError,
      useKubectl: this.describeUseKubectl,
      doc: this.describeDoc,
      onRefresh: () => {
        if (node) void this.openDescribe(node, this.describeUseKubectl);
      },
      onToggleKubectl: (next) => {
        if (node) void this.openDescribe(node, next);
      },
    });
  }

  private renderKeyTab(): HTMLDivElement {
    const node = this.currentNode;
    return renderKeyTabView({
      locale: this.getLocale(),
      loading: this.keyLoading,
      error: this.keyError,
      data: this.keyData,
      revealed: this.keyRevealed,
      toasts: this.toasts,
      onToggleReveal: () => {
        this.keyRevealed = !this.keyRevealed;
        this.renderWorkspace();
      },
      onRefresh: () => {
        if (node) void this.openConfigKey(node);
      },
    });
  }

  private renderExplainTab(): HTMLDivElement {
    const ctx = this.explainContext || this.currentNode?.context || '';
    return renderExplainTabView({
      locale: this.getLocale(),
      hasContext: Boolean(ctx),
      fieldPath: this.explainPath,
      useKubectl: this.explainUseKubectl,
      loading: this.explainLoading,
      error: this.explainError,
      result: this.explainResult,
      onFieldPathChange: (next) => {
        this.explainPath = next;
      },
      onToggleKubectl: (next) => {
        this.explainUseKubectl = next;
      },
      onRun: (path) => {
        if (ctx) void this.openExplain(ctx, path);
      },
    });
  }

  private renderClusterInfoTab(): HTMLDivElement {
    const ctx = this.currentNode?.context || this.clusterInfo?.context || '';
    return renderClusterInfoTabView({
      locale: this.getLocale(),
      hasContext: Boolean(ctx),
      loading: this.clusterInfoLoading,
      error: this.clusterInfoError,
      info: this.clusterInfo,
      onRefresh: () => {
        if (ctx) void this.openClusterInfo(ctx);
      },
    });
  }
}
