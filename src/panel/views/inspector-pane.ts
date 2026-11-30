import type { OrcaFrameApi } from 'orca/frame';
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
import type {
  ApplyPatchMode,
  MutationResourceResult,
} from '../../shared/mutation-types.ts';
import type { PortForwardSessionDto } from '../../shared/session-types.ts';
import type { HelmReleaseDetailDto, MinikubeStatusDto } from '../../shared/helm-types.ts';
import type { ExplorerNodeDto, NodeInfoSummary } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { openConfirmDialog } from '../ui/dialog.ts';
import { clear, h } from '../ui/dom.ts';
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
import {
  askApplyConfirmation,
  getLiveDocumentText,
  renderManifestEditorTab,
  stagePayloadIfLarge,
  type ManifestViewMode,
} from './manifest-editor.ts';
import { PortForwardSessionsView } from './session-dialogs.ts';
import { TerminalView } from './terminal-view.ts';
import {
  renderHelmInspectorView,
  type HelmInspectorPayload,
  type HelmInspectorRenderState,
} from './helm-dialogs.ts';

export type InspectorTabId =
  | 'info'
  | 'yaml'
  | 'get'
  | 'describe'
  | 'key'
  | 'logs'
  | 'terminal'
  | 'port-forwards'
  | 'events'
  | 'explain'
  | 'cluster-info'
  | 'watches'
  | 'helm';

export interface InspectorPaneOptions {
  bridge: PanelBridge;
  orca?: OrcaFrameApi;
  toasts: ToastManager;
  getLocale: () => string;
  onRefreshBranch: (nodeId: string) => void;
  onCopyNodeName: (node: ExplorerNodeDto) => void;
  onMutationApplied?: (node: ExplorerNodeDto) => void;
  onOpenExec?: (node: ExplorerNodeDto) => void;
  onOpenPortForward?: (node: ExplorerNodeDto) => void;
  onOpenDashboard?: (context: string) => void;
}

export class InspectorPane {
  public readonly element: HTMLDivElement;

  private readonly bridge: PanelBridge;
  private readonly toasts: ToastManager;
  private readonly getLocale: () => string;
  private readonly onRefreshBranch: (nodeId: string) => void;
  private readonly onCopyNodeName: (node: ExplorerNodeDto) => void;
  private readonly onMutationApplied?: (node: ExplorerNodeDto) => void;
  private readonly onOpenExec?: (node: ExplorerNodeDto) => void;
  private readonly onOpenPortForward?: (node: ExplorerNodeDto) => void;
  private readonly onOpenDashboard?: (context: string) => void;

  private readonly logsView: LogsView;
  private readonly terminalView: TerminalView;
  private readonly portForwardsView: PortForwardSessionsView;
  private readonly eventsView: EventsView;
  private readonly watchesView: WatchesView;
  private readonly disposables: Disposable[] = [];

  private activeTab: InspectorTabId = 'info';
  private currentNode: ExplorerNodeDto | null = null;
  private currentInfo: NodeInfoSummary | null = null;
  private readOnlyMode = false;

  // Load (YAML / JSON) + Draft/Diff/Apply state
  private loadDoc: ResourceDocumentDto | null = null;
  private loadFormat: ResourceDocumentFormat = 'yaml';
  private loadWrap = false;
  private loadError: { code: string; message: string } | null = null;
  private loadLoading = false;
  private draftDirty = false;
  private manifestViewMode: ManifestViewMode = 'live';
  private applyPatchMode: ApplyPatchMode = 'merge';
  private draftText: string | null = null;
  private draftSavedText: string | null = null;
  private applyInFlight = false;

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
  private terminalCount = 0;
  private portForwardCount = 0;

  // Phase 5 Helm / Minikube viewer state
  private helmState: HelmInspectorRenderState = {
    loading: false,
    error: null,
    payload: null,
    releaseSubTab: 'manifest',
    valuesRevealed: false,
    selectedDocIndex: -1,
  };

  constructor(options: InspectorPaneOptions) {
    this.bridge = options.bridge;
    this.toasts = options.toasts;
    this.getLocale = options.getLocale;
    this.onRefreshBranch = options.onRefreshBranch;
    this.onCopyNodeName = options.onCopyNodeName;
    this.onMutationApplied = options.onMutationApplied;
    this.onOpenExec = options.onOpenExec;
    this.onOpenPortForward = options.onOpenPortForward;
    this.onOpenDashboard = options.onOpenDashboard;

    this.element = h('div', { className: 'k8s-inspector-host' });

    this.logsView = new LogsView({
      bridge: this.bridge,
      toasts: this.toasts,
      getLocale: this.getLocale,
    });
    this.terminalView = new TerminalView({
      bridge: this.bridge,
      toasts: this.toasts,
      getLocale: this.getLocale,
      onSessionCountChange: (count) => {
        this.terminalCount = count;
        if (this.currentNode || this.activeTab === 'terminal' || count > 0) {
          this.renderWorkspace();
        }
      },
    });
    this.portForwardsView = new PortForwardSessionsView({
      bridge: this.bridge,
      orca: options.orca,
      toasts: this.toasts,
      getLocale: this.getLocale,
      onCountChange: (count) => {
        this.portForwardCount = count;
        if (this.currentNode || this.activeTab === 'port-forwards' || count > 0) {
          this.renderWorkspace();
        }
      },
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
        } else if (payload.kind === 'terminal') {
          this.terminalView.handleStreamEvent(payload);
        } else if (payload.kind === 'portforward') {
          this.portForwardsView.handleStreamEvent(payload);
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
        this.terminalView.reset();
        this.portForwardsView.reset();
        this.eventsView.reset();
        this.watchesView.reset();
        const kind = this.helmState.payload?.kind;
        const isClusterBound = kind === 'release-get' || kind === 'dry-run' || kind === 'minikube-status';
        this.helmState = {
          ...this.helmState,
          valuesRevealed: false,
          ...(isClusterBound ? { payload: null, loading: false, error: null } : {}),
        };
        if (this.activeTab === 'helm') {
          this.renderWorkspace();
        }
      })
    );
  }

  public getActiveTab(): InspectorTabId {
    return this.activeTab;
  }

  public getManifestViewMode(): ManifestViewMode {
    return this.manifestViewMode;
  }

  public setReadOnlyMode(readOnly: boolean): void {
    if (this.readOnlyMode === readOnly) return;
    this.readOnlyMode = readOnly;
    this.terminalView.setReadOnlyMode(readOnly);
    if (this.currentNode || this.activeTab === 'yaml' || this.activeTab === 'terminal') {
      this.renderWorkspace();
    }
  }

  public syncTheme(): void {
    this.terminalView.syncTheme();
  }

  public syncTypography(): void {
    this.terminalView.syncTypography();
  }

  /**
   * Re-renders inspector UI in the active locale without issuing any worker requests.
   */
  public applyLocale(hasContexts = false): void {
    if (
      this.currentNode ||
      this.clusterInfo ||
      this.explainResult ||
      this.helmState.payload ||
      this.activeTab === 'watches' ||
      this.activeTab === 'terminal' ||
      this.activeTab === 'port-forwards' ||
      this.activeTab === 'helm'
    ) {
      this.renderWorkspace();
      return;
    }
    this.showEmpty(hasContexts);
  }

  public showHelmLoading(loading: boolean, error: string | null = null): void {
    this.activeTab = 'helm';
    this.helmState = {
      ...this.helmState,
      loading,
      error,
    };
    this.renderWorkspace();
  }

  public showHelmPayload(payload: HelmInspectorPayload): void {
    this.activeTab = 'helm';
    this.helmState = {
      loading: false,
      error: null,
      payload,
      releaseSubTab: 'manifest',
      valuesRevealed: false,
      selectedDocIndex: -1,
    };
    this.renderWorkspace();
  }

  public async openHelmReleaseGet(node: ExplorerNodeDto): Promise<void> {
    const releaseName = node.resource?.release ?? node.resource?.name ?? '';
    const revision = node.resource?.revision ?? 1;
    const namespace = node.namespace ?? node.resource?.namespace ?? 'default';
    if (!releaseName) return;

    this.activeTab = 'helm';
    this.helmState = {
      loading: true,
      error: null,
      payload: null,
      releaseSubTab: 'manifest',
      valuesRevealed: false,
      selectedDocIndex: -1,
    };
    this.renderWorkspace();

    const res = await this.bridge.op<HelmReleaseDetailDto>(
      {
        op: 'helm.release.get',
        context: node.context,
        namespace,
        params: {
          context: node.context,
          namespace,
          releaseName,
          revision,
        },
      },
      { scope: 'helm.release.get' }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.showHelmLoading(false, res.response.error.message);
      return;
    }
    this.showHelmPayload({ kind: 'release-get', data: res.response.data });
  }

  public async openMinikubeStatus(context: string): Promise<void> {
    this.showHelmLoading(true, null);
    const res = await this.bridge.op<MinikubeStatusDto>(
      {
        op: 'minikube.status',
        context,
        params: { context },
      },
      { scope: 'minikube.status' }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.showHelmLoading(false, res.response.error.message);
      return;
    }
    this.showHelmPayload({ kind: 'minikube-status', data: res.response.data });
  }

  public getTerminalView(): TerminalView {
    return this.terminalView;
  }

  public getPortForwardsView(): PortForwardSessionsView {
    return this.portForwardsView;
  }

  public setDraftDirty(dirty: boolean): void {
    this.draftDirty = dirty;
  }

  public isDraftDirty(): boolean {
    if (this.draftDirty) return true;
    if (this.draftText === null) return false;
    return this.draftText !== getLiveDocumentText(this.loadDoc, this.loadFormat);
  }

  public getSavedDraftText(): string | null {
    return this.draftSavedText;
  }

  public setDraftContent(text: string): void {
    this.draftText = text;
    this.draftDirty = text !== getLiveDocumentText(this.loadDoc, this.loadFormat);
  }

  public saveDraftLocally(): void {
    if (this.draftText === null) return;
    this.draftSavedText = this.draftText;
    this.toasts.show({
      message: t(this.getLocale(), 'editor.draftSavedToast'),
      tone: 'info',
    });
    this.renderWorkspace();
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
      this.draftText = null;
      this.draftSavedText = null;
      this.manifestViewMode = 'live';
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

  public async openDiff(node: ExplorerNodeDto): Promise<void> {
    if (this.currentNode?.id === node.id && this.loadDoc) {
      this.activeTab = 'yaml';
      this.manifestViewMode = 'diff';
      this.renderWorkspace();
      return;
    }
    await this.openLoad(node, { viewMode: 'diff' });
  }

  public async openEditDraft(node: ExplorerNodeDto): Promise<void> {
    if (this.currentNode?.id === node.id && this.loadDoc) {
      this.activeTab = 'yaml';
      this.manifestViewMode = 'draft';
      this.renderWorkspace();
      return;
    }
    await this.openLoad(node, { viewMode: 'draft' });
  }

  public async openLoad(
    node: ExplorerNodeDto,
    options: { format?: ResourceDocumentFormat; pinUid?: boolean; viewMode?: ManifestViewMode } = {}
  ): Promise<void> {
    if (options.pinUid && this.isDraftDirty()) {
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
      this.draftText = null;
      this.draftSavedText = null;
    }

    const sameNode = this.currentNode?.id === node.id;
    this.currentNode = node;
    this.activeTab = 'yaml';
    if (options.format) this.loadFormat = options.format;
    if (options.viewMode) this.manifestViewMode = options.viewMode;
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
    this.draftText = null;
    this.draftSavedText = null;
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

  public async openTerminal(node: ExplorerNodeDto, autoStart = true): Promise<void> {
    this.currentNode = node;
    this.activeTab = 'terminal';
    this.renderWorkspace();
    await this.terminalView.openForPod(node, autoStart);
  }

  public async openPortForwards(context?: string): Promise<void> {
    this.activeTab = 'port-forwards';
    this.renderWorkspace();
    await this.portForwardsView.refreshList(context);
  }

  public addPortForwardSession(session: PortForwardSessionDto): void {
    this.portForwardsView.upsertSession(session);
    this.activeTab = 'port-forwards';
    this.renderWorkspace();
  }

  public async syncActiveSessions(context?: string): Promise<void> {
    await Promise.all([
      this.terminalView.syncExistingSessions(context),
      this.portForwardsView.refreshList(context),
    ]);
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
    this.terminalView.dispose();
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

    if (
      actions.has('terminal') ||
      this.terminalCount > 0 ||
      this.terminalView.getSessionIds().length > 0 ||
      this.activeTab === 'terminal'
    ) {
      tabsList.push({
        id: 'terminal',
        label: t(locale, 'inspector.tabTerminal'),
        icon: 'terminal',
        badge: this.terminalCount > 0 ? String(this.terminalCount) : undefined,
        render: () => this.terminalView.element,
      });
    }

    if (this.portForwardCount > 0 || this.activeTab === 'port-forwards') {
      tabsList.push({
        id: 'port-forwards',
        label: t(locale, 'inspector.tabPortForwards'),
        icon: 'port-forward',
        badge: this.portForwardCount > 0 ? String(this.portForwardCount) : undefined,
        render: () => this.portForwardsView.element,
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

    if (
      actions.has('helmGet') ||
      this.helmState.payload !== null ||
      this.helmState.loading ||
      this.helmState.error !== null ||
      this.activeTab === 'helm'
    ) {
      tabsList.push({
        id: 'helm',
        label: t(locale, 'helm.tabTitle'),
        icon: 'helm',
        render: () => this.renderHelmTab(),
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
        } else if (tabId === 'terminal' && this.terminalView.getSessionIds().length === 0) {
          void this.openTerminal(node, false);
        } else if (tabId === 'port-forwards') {
          void this.portForwardsView.refreshList(node.context);
        } else if (tabId === 'events' && this.eventsView.getEvents().length === 0) {
          void this.openEvents(node, false);
        } else if (tabId === 'explain' && !this.explainResult && !this.explainLoading) {
          const initial = (node.resource?.kind ?? 'pod').toLowerCase();
          void this.openExplain(node.context, initial === 'context' ? 'pod.spec' : initial);
        } else if (tabId === 'cluster-info' && !this.clusterInfo && !this.clusterInfoLoading) {
          void this.openClusterInfo(node.context);
        } else if (tabId === 'watches') {
          void this.watchesView.refreshList(node.context);
        } else if (tabId === 'helm' && actions.has('helmGet') && !this.helmState.payload && !this.helmState.loading) {
          void this.openHelmReleaseGet(node);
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
      actions.has('terminal')
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              disabled: this.readOnlyMode,
              onClick: () => void this.openTerminal(dto),
            },
            createIcon('terminal', '', 12),
            t(locale, 'action.terminal')
          )
        : null,
      actions.has('exec') && this.onOpenExec
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              disabled: this.readOnlyMode,
              onClick: () => this.onOpenExec?.(dto),
            },
            createIcon('play', '', 12),
            t(locale, 'action.exec')
          )
        : null,
      actions.has('portForward') && this.onOpenPortForward
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              onClick: () => this.onOpenPortForward?.(dto),
            },
            createIcon('port-forward', '', 12),
            t(locale, 'action.portForward')
          )
        : null,
      actions.has('dashboard') && this.onOpenDashboard
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              onClick: () => this.onOpenDashboard?.(dto.context),
            },
            createIcon('dashboard', '', 12),
            t(locale, 'action.dashboard')
          )
        : null,
      actions.has('cluster-info')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs', onClick: () => void this.openClusterInfo(dto.context) },
            createIcon('cluster', '', 12),
            t(locale, 'action.clusterInfo')
          )
        : null,
      actions.has('helmGet')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs k8s-btn-primary', onClick: () => void this.openHelmReleaseGet(dto) },
            createIcon('helm', '', 12),
            t(locale, 'action.helmGet')
          )
        : null,
      actions.has('minikubeStatus')
        ? h(
            'button',
            { type: 'button', className: 'k8s-btn k8s-btn-xs', onClick: () => void this.openMinikubeStatus(dto.context) },
            createIcon('info', '', 12),
            t(locale, 'action.minikubeStatus')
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
    const widthPx = this.element.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 0);

    return renderManifestEditorTab({
      locale,
      bridge: this.bridge,
      toasts: this.toasts,
      node,
      doc: this.loadDoc,
      format: this.loadFormat,
      wrap: this.loadWrap,
      loading: this.loadLoading,
      error: this.loadError,
      readOnlyMode: this.readOnlyMode,
      viewMode: this.manifestViewMode,
      patchMode: this.applyPatchMode,
      draftText: this.draftText,
      draftSavedText: this.draftSavedText,
      applying: this.applyInFlight,
      containerWidthPx: widthPx,
      onFormatChange: (fmt) => {
        this.loadFormat = fmt;
        if (this.loadDoc && node) {
          const hasText = fmt === 'json' ? Boolean(this.loadDoc.json) : Boolean(this.loadDoc.yaml);
          if (!hasText) {
            void this.openLoad(node, { format: fmt });
            return;
          }
        }
        this.renderWorkspace();
      },
      onViewModeChange: (mode) => {
        this.manifestViewMode = mode;
        this.renderWorkspace();
      },
      onPatchModeChange: (mode) => {
        this.applyPatchMode = mode;
      },
      onToggleWrap: () => {
        this.loadWrap = !this.loadWrap;
        this.renderWorkspace();
      },
      onRefresh: (pinUid) => {
        if (node) void this.openLoad(node, { format: this.loadFormat, pinUid });
      },
      onDraftInput: (nextText) => {
        this.setDraftContent(nextText);
      },
      onSaveDraft: () => {
        this.saveDraftLocally();
      },
      onDiscardDraft: () => {
        this.draftText = null;
        this.draftSavedText = null;
        this.draftDirty = false;
        this.manifestViewMode = 'live';
        this.renderWorkspace();
      },
      onApply: () => {
        void this.applyCurrentDraft();
      },
    });
  }

  private async applyCurrentDraft(): Promise<void> {
    const locale = this.getLocale();
    const node = this.currentNode;
    const doc = this.loadDoc;
    if (this.readOnlyMode || !node || !doc || this.draftText === null) {
      return;
    }

    const targetLabel = doc.namespace ? `${doc.kind} ${doc.namespace}/${doc.name}` : `${doc.kind} ${doc.name}`;
    const accepted = await askApplyConfirmation(locale, targetLabel, this.applyPatchMode);
    if (!accepted) return;

    this.applyInFlight = true;
    this.renderWorkspace();

    const staged = await stagePayloadIfLarge(this.bridge, this.draftText);
    if (!staged.ok) {
      this.applyInFlight = false;
      this.toasts.show({ message: staged.message, tone: 'error' });
      this.renderWorkspace();
      return;
    }

    const res = await this.bridge.op<MutationResourceResult>({
      op: 'mutations.apply',
      context: node.context,
      namespace: node.namespace,
      params: {
        context: node.context,
        resource: node.resource,
        yaml: staged.yaml,
        uploadId: staged.uploadId,
        expectedUid: doc.uid,
        expectedResourceVersion: doc.resourceVersion,
        mode: this.applyPatchMode,
        confirmed: true,
      },
    });

    this.applyInFlight = false;
    if (res.stale) return;
    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      this.renderWorkspace();
      return;
    }

    this.draftText = null;
    this.draftSavedText = null;
    this.draftDirty = false;
    this.manifestViewMode = 'live';
    this.toasts.show({
      message: res.response.data.message || t(locale, 'editor.applySuccess', doc.name),
      tone: 'success',
    });
    this.onMutationApplied?.(node);
    await this.openLoad(node, { format: this.loadFormat, pinUid: false, viewMode: 'live' });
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

  private renderHelmTab(): HTMLDivElement {
    return renderHelmInspectorView({
      locale: this.getLocale(),
      bridge: this.bridge,
      toasts: this.toasts,
      state: this.helmState,
      onSelectReleaseSubTab: (tab) => {
        this.helmState = { ...this.helmState, releaseSubTab: tab };
        this.renderWorkspace();
      },
      onToggleValuesReveal: () => {
        this.helmState = { ...this.helmState, valuesRevealed: !this.helmState.valuesRevealed };
        this.renderWorkspace();
      },
      onSelectPreviewDoc: (index) => {
        this.helmState = { ...this.helmState, selectedDocIndex: index };
        this.renderWorkspace();
      },
    });
  }
}
