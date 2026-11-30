import type { OrcaFrameApi } from 'orca/frame';
import {
  COMMAND_IDS,
  type BootstrapPayload,
  type PluginSettings,
} from '../../protocol.ts';
import { t } from '../../shared/i18n.ts';
import type { KubeconfigMutationResult } from '../../shared/mutation-types.ts';
import {
  EXPLORER_GROUP_SPECS,
  type ExplorerNodeDto,
  type KubeconfigWarning,
  type NodeInfoSummary,
  type TreeBranchResponse,
} from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { Modal } from '../ui/dialog.ts';
import { clear, copyTextSync, h, type LiveAnnouncer } from '../ui/dom.ts';
import { createIcon, type IconName } from '../ui/icons.ts';
import { type ToastManager } from '../ui/primitives.ts';
import type { SplitView } from '../ui/split-view.ts';
import { Tree, type TreeAction, type TreeNodeData } from '../ui/tree.ts';
import { InspectorPane } from './inspector-pane.ts';
import { openCreateResourceDialog, openMultiDocDialog } from './manifest-editor.ts';
import {
  openAddKeyDialog,
  openDeleteContextDialog,
  openDeleteKeyDialog,
  openDeleteNamespaceDialog,
  openDeleteResourceDialog,
  openExposeDialog,
  openKubeconfigManagerDialog,
  openRunCronJobDialog,
  openScaleDialog,
} from './mutation-dialogs.ts';
import {
  openDashboardLauncher,
  openExecDialog,
  openPortForwardDialog,
} from './session-dialogs.ts';
import {
  openHelmRollbackDialog,
  openHelmUninstallDialog,
  openMinikubeActionDialog,
} from './helm-dialogs.ts';

const SPLIT_RATIO_STORAGE_KEY = 'ui.splitRatio';

export interface ClustersExplorerOptions {
  bridge: PanelBridge;
  orca?: OrcaFrameApi;
  splitView: SplitView;
  toasts: ToastManager;
  announcer: LiveAnnouncer;
  getLocale: () => string;
  onSettingsSynced?: (settings: PluginSettings) => void;
  onBootstrapSynced?: (payload: BootstrapPayload) => void;
}

function mapDtoIcon(icon?: ExplorerNodeDto['icon']): IconName | undefined {
  return icon as IconName | undefined;
}

export class ClustersExplorer {
  public readonly tree: Tree;
  public readonly primaryContainer: HTMLDivElement;
  public readonly inspectorHost: HTMLDivElement;
  public readonly inspector: InspectorPane;

  private readonly bridge: PanelBridge;
  private readonly orca?: OrcaFrameApi;
  private readonly splitView: SplitView;
  private readonly toasts: ToastManager;
  private readonly announcer: LiveAnnouncer;
  private readonly getLocale: () => string;
  private readonly onSettingsSynced?: (settings: PluginSettings) => void;
  private readonly onBootstrapSynced?: (payload: BootstrapPayload) => void;

  private readonly warningsHost: HTMLDivElement;
  private readonly clustersTitleSpan: HTMLSpanElement;
  private readonly refreshHeaderBtn: HTMLButtonElement;
  private readonly collapseHeaderBtn: HTMLButtonElement;
  private readonly dtoById = new Map<string, ExplorerNodeDto>();
  private readonly parentById = new Map<string, string | null>();
  private readonly loadedNodeIds = new Set<string>();

  private rootDtos: ExplorerNodeDto[] = [];
  private lastBootstrap: BootstrapPayload | null = null;
  private lastStructuredWarnings?: KubeconfigWarning[];
  private lastFallbackWarnings?: string[];
  private selectedNodeId: string | null = null;
  private currentInfo: NodeInfoSummary | null = null;
  private warningsDismissed = false;
  private readOnlyMode = false;
  private switchModal: Modal | null = null;
  private activeDialog: Modal | null = null;

  constructor(options: ClustersExplorerOptions) {
    this.bridge = options.bridge;
    this.orca = options.orca;
    this.splitView = options.splitView;
    this.toasts = options.toasts;
    this.announcer = options.announcer;
    this.getLocale = options.getLocale;
    this.onSettingsSynced = options.onSettingsSynced;
    this.onBootstrapSynced = options.onBootstrapSynced;

    this.warningsHost = h('div', { className: 'k8s-warning-host', hidden: true });
    this.inspector = new InspectorPane({
      bridge: this.bridge,
      orca: this.orca,
      toasts: this.toasts,
      getLocale: this.getLocale,
      onRefreshBranch: (nodeId) => {
        void this.refreshBranch(nodeId);
      },
      onCopyNodeName: (dto) => this.copyNodeName(dto),
      onMutationApplied: (dto) => {
        this.refreshParentOrBranch(dto);
      },
      onOpenExec: (dto) => this.openExecModal(dto),
      onOpenPortForward: (dto) => this.openPortForwardModal(dto),
      onOpenDashboard: (ctx) => this.openDashboard(ctx),
    });
    this.inspectorHost = h('div', { className: 'k8s-pane-scroll' }, this.inspector.element);

    const locale = this.getLocale();
    this.tree = new Tree({
      ariaLabel: t(locale, 'tree.ariaLabel'),
      emptyLabel: t(locale, 'tree.empty'),
      loadingLabel: t(locale, 'tree.loading'),
      failedLabel: t(locale, 'tree.failed'),
      noItemsLabel: t(locale, 'tree.noItems'),
      staleLabel: t(locale, 'tree.stale'),
      failedPillLabel: t(locale, 'tree.failed'),
      onSelect: (node) => {
        this.selectedNodeId = node.id;
        const dto = this.dtoById.get(node.id);
        this.announcer.announce(node.label);
        if (dto?.kind === 'load-more') {
          void this.handleLoadMore(dto);
          return;
        }
        if (dto) {
          this.splitView.setActivePane('secondary');
          if (dto.kind === 'data-key') {
            void this.showNodeInfo(dto).then(() => this.inspector.openConfigKey(dto));
          } else {
            void this.showNodeInfo(dto);
          }
        }
      },
      onActivate: (node) => {
        const dto = this.dtoById.get(node.id);
        if (dto?.kind === 'load-more') {
          void this.handleLoadMore(dto);
        } else if (dto?.kind === 'data-key') {
          this.splitView.setActivePane('secondary');
          void this.inspector.openConfigKey(dto);
        } else if (dto) {
          this.splitView.setActivePane('secondary');
          void this.showNodeInfo(dto);
        }
      },
      onToggleExpand: (node, expanded) => {
        const dto = this.dtoById.get(node.id);
        if (dto) {
          dto.expanded = expanded;
        }
        if (!expanded) return;
        if (!dto || !dto.expandable) return;
        if (this.loadedNodeIds.has(dto.id)) return;
        if (dto.children && dto.children.length > 0) {
          this.loadedNodeIds.add(dto.id);
          return;
        }
        void this.loadBranch(dto, false);
      },
      getContextActions: (node) => {
        const dto = this.dtoById.get(node.id);
        return dto ? this.buildActions(dto, 'context') : [];
      },
    });

    const clustersChevron = h('span', null, createIcon('chevron-down', '', 12));
    const clustersScroll = h('div', { className: 'k8s-pane-scroll' }, this.tree.element);
    let clustersCollapsed = false;
    this.clustersTitleSpan = h('span', null, t(locale, 'app.clusters'));
    const clustersToggle = h(
      'button',
      {
        type: 'button',
        className: 'k8s-section-toggle',
        attrs: { 'aria-expanded': 'true' },
        onClick: () => {
          clustersCollapsed = !clustersCollapsed;
          this.primaryContainer.classList.toggle('is-collapsed', clustersCollapsed);
          clustersScroll.hidden = clustersCollapsed;
          this.warningsHost.hidden = clustersCollapsed || this.warningsHost.childNodes.length === 0;
          clustersToggle.setAttribute('aria-expanded', clustersCollapsed ? 'false' : 'true');
          clear(clustersChevron);
          clustersChevron.appendChild(
            createIcon(
              clustersCollapsed ? 'chevron-right' : 'chevron-down',
              clustersCollapsed ? 'k8s-icon-rtl-flip' : '',
              12
            )
          );
        },
      },
      clustersChevron,
      this.clustersTitleSpan
    );

    this.refreshHeaderBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-icon-btn',
        title: t(locale, 'toolbar.refreshExplorer'),
        attrs: { 'aria-label': t(locale, 'toolbar.refreshExplorer') },
        onClick: () => {
          void this.refreshExplorer(true);
        },
      },
      createIcon('refresh', '', 13)
    );

    this.collapseHeaderBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-icon-btn',
        title: t(locale, 'toolbar.collapseAll'),
        attrs: { 'aria-label': t(locale, 'toolbar.collapseAll') },
        onClick: () => this.collapseAll(),
      },
      createIcon('collapse', '', 13)
    );

    const explorerHeader = h(
      'div',
      { className: 'k8s-pane-header' },
      clustersToggle,
      h(
        'div',
        { className: 'k8s-pane-header-actions' },
        this.refreshHeaderBtn,
        this.collapseHeaderBtn
      )
    );

    this.primaryContainer = h(
      'div',
      { className: 'k8s-explorer-pane k8s-explorer-section is-clusters' },
      explorerHeader,
      this.warningsHost,
      clustersScroll
    );

    this.renderEmptyInspector();
    void this.restoreSplitRatio();
  }

  public async restoreSplitRatio(): Promise<void> {
    if (!this.orca?.storage?.get) return;
    try {
      const saved = await this.orca.storage.get<number>(SPLIT_RATIO_STORAGE_KEY);
      if (typeof saved === 'number' && Number.isFinite(saved) && saved >= 0.18 && saved <= 0.72) {
        this.splitView.setRatio(saved);
      }
    } catch {
      // ignore storage errors
    }
  }

  public persistSplitRatio(ratio: number): void {
    if (!this.orca?.storage?.set) return;
    void this.orca.storage.set(SPLIT_RATIO_STORAGE_KEY, ratio).catch(() => {
      // non-fatal UI preference failure
    });
  }

  public getActiveNamespace(): string {
    return this.lastBootstrap?.activeNamespace ?? 'default';
  }

  public refreshHelmReleasesBranch(): void {
    const ctx = this.getActiveContext();
    if (!ctx) return;
    const helmGroupId = `${ctx}:group:helm-releases`;
    if (this.dtoById.has(helmGroupId)) {
      void this.refreshBranch(helmGroupId);
    }
  }

  public collapseAll(): void {
    const clearDtoExpanded = (list: ExplorerNodeDto[]): void => {
      for (const item of list) {
        item.expanded = false;
        if (item.children) clearDtoExpanded(item.children);
      }
    };
    clearDtoExpanded(this.rootDtos);
    this.tree.collapseAll();
  }

  /**
   * Re-renders localized UI strings in-place without triggering any worker or cluster queries.
   */
  public applyLocale(): void {
    const locale = this.getLocale();
    this.clustersTitleSpan.textContent = t(locale, 'app.clusters');
    const refreshLabel = t(locale, 'toolbar.refreshExplorer');
    this.refreshHeaderBtn.title = refreshLabel;
    this.refreshHeaderBtn.setAttribute('aria-label', refreshLabel);
    const collapseLabel = t(locale, 'toolbar.collapseAll');
    this.collapseHeaderBtn.title = collapseLabel;
    this.collapseHeaderBtn.setAttribute('aria-label', collapseLabel);

    this.tree.setLabels({
      ariaLabel: t(locale, 'tree.ariaLabel'),
      emptyLabel: t(locale, 'tree.empty'),
      loadingLabel: t(locale, 'tree.loading'),
      failedLabel: t(locale, 'tree.failed'),
      noItemsLabel: t(locale, 'tree.noItems'),
      staleLabel: t(locale, 'tree.stale'),
      failedPillLabel: t(locale, 'tree.failed'),
    });
    if (this.rootDtos.length > 0) {
      this.syncTreeFromDtos();
    }
    if (this.lastStructuredWarnings || this.lastFallbackWarnings) {
      this.renderWarnings(this.lastStructuredWarnings, this.lastFallbackWarnings);
    }
    this.inspector.applyLocale(Boolean(this.lastBootstrap?.contexts.length));
  }

  public async refreshExplorer(forceReload = false): Promise<void> {
    const locale = this.getLocale();
    if (forceReload) {
      this.loadedNodeIds.clear();
      this.warningsDismissed = false;
    }

    const result = await this.bridge.bootstrap({ forceReload });
    if (result.stale) return;

    if (!result.response.ok) {
      this.rootDtos = [];
      this.syncTreeFromDtos();
      this.inspector.showBootstrapError(result.response.error.message, () => {
        void this.refreshExplorer(true);
      });
      return;
    }

    const payload = result.response.data;
    this.lastBootstrap = payload;
    this.setReadOnlyMode(payload.settings.readOnlyMode);
    this.onSettingsSynced?.(payload.settings);
    this.onBootstrapSynced?.(payload);

    if (forceReload) {
      // Clear stale expanded & loaded state before mounting fresh root DTOs so
      // previously expanded groups never render aria-expanded="true" with zero children.
      this.loadedNodeIds.clear();
      this.tree.collapseAll();
    }

    this.renderWarnings(payload.kubeconfigWarnings, payload.warnings);
    this.rootDtos = this.deriveRootDtos(payload);
    this.syncTreeFromDtos();
    if (payload.activeContext) {
      void this.inspector.syncActiveSessions(payload.activeContext);
    }

    if (forceReload) {
      this.toasts.show({ message: t(locale, 'app.refreshed'), tone: 'info', durationMs: 2200 });
    }

    if (this.selectedNodeId && this.dtoById.has(this.selectedNodeId)) {
      const selectedDto = this.dtoById.get(this.selectedNodeId);
      if (selectedDto) {
        void this.showNodeInfo(selectedDto);
        return;
      }
    }
    this.renderEmptyInspector();
  }

  public async refreshBranch(nodeId: string): Promise<void> {
    const dto = this.dtoById.get(nodeId);
    if (!dto || !dto.expandable) return;
    this.tree.setExpanded(dto.id, true, false);
    await this.loadBranch(dto, true);
  }

  public async clearCache(): Promise<void> {
    const locale = this.getLocale();
    const res = await this.bridge.op<{ invalidated: number }>({
      op: 'clusters.clearCache',
    });
    if (!res.stale && res.response.ok) {
      this.toasts.show({
        message: t(locale, 'app.cacheCleared', res.response.data.invalidated),
        tone: 'info',
      });
    }
    await this.refreshExplorer(true);
  }

  public openSwitchContextModal(): void {
    const locale = this.getLocale();
    const contexts = this.lastBootstrap?.contexts ?? [];
    if (contexts.length === 0) {
      this.toasts.show({ message: t(locale, 'app.noOtherContexts'), tone: 'warning' });
      return;
    }

    this.switchModal?.close();
    const listEl = h(
      'div',
      { className: 'k8s-context-list' },
      ...contexts.map((ctx) =>
        h(
          'button',
          {
            type: 'button',
            className: ctx.isCurrent ? 'k8s-btn is-active k8s-context-choice' : 'k8s-btn k8s-context-choice',
            onClick: () => {
              this.switchModal?.close();
              void this.selectContext(ctx.name);
            },
          },
          createIcon('cluster', ctx.isCurrent ? 'k8s-tone-ready' : 'k8s-tone-muted', 14),
          h('span', { className: 'k8s-context-choice-name' }, ctx.name),
          ctx.isCurrent
            ? h('span', { className: 'k8s-badge k8s-badge-ready' }, t(locale, 'tree.activeBadge'))
            : null
        )
      )
    );

    const modal = new Modal({
      title: t(locale, 'app.switchContextPrompt'),
      width: 'sm',
      body: listEl,
      footer: [
        h(
          'button',
          {
            type: 'button',
            className: 'k8s-btn',
            onClick: () => modal.close(),
          },
          t(locale, 'app.dismiss')
        ),
      ],
    });
    this.switchModal = modal;
    modal.open();
  }

  public async selectContext(contextName: string): Promise<void> {
    const locale = this.getLocale();
    const res = await this.bridge.op<{
      activeContext?: string;
      rootNodes?: ExplorerNodeDto[];
    }>(
      {
        op: 'clusters.selectContext',
        params: { context: contextName },
      },
      { scope: 'selectContext', bindEpoch: false }
    );

    if (res.stale) return;
    if (!res.response.ok) {
      this.toasts.show({
        message: res.response.error.message,
        tone: 'error',
      });
      return;
    }

    this.loadedNodeIds.clear();
    this.tree.collapseAll();
    if (res.response.identityEpoch) {
      this.bridge.resetBoundary(res.response.identityEpoch);
    }
    this.toasts.show({
      message: t(locale, 'app.contextSwitched', contextName),
      tone: 'success',
    });
    await this.refreshExplorer(false);
  }

  public handleCommandEvent(commandId: string, readOnlyMode: boolean): void {
    const locale = this.getLocale();
    if (commandId === COMMAND_IDS.refresh || commandId === COMMAND_IDS.clearCache) {
      void this.refreshExplorer(true);
    } else if (commandId === COMMAND_IDS.switchContext) {
      this.openSwitchContextModal();
    } else if (commandId === COMMAND_IDS.toggleReadOnly) {
      this.toasts.show({
        message: readOnlyMode
          ? t(locale, 'app.readOnlyEnabled')
          : t(locale, 'app.readOnlyDisabled'),
        tone: 'info',
      });
    } else if (commandId === COMMAND_IDS.showPortForwards) {
      this.openPortForwardSessions();
    }
  }

  public openExecModal(dto: ExplorerNodeDto): void {
    this.activeDialog?.close();
    this.activeDialog = openExecDialog({
      bridge: this.bridge,
      toasts: this.toasts,
      locale: this.getLocale(),
      readOnlyMode: this.readOnlyMode,
      node: dto,
    });
  }

  public openPortForwardModal(dto: ExplorerNodeDto): void {
    this.activeDialog?.close();
    this.activeDialog = openPortForwardDialog({
      bridge: this.bridge,
      toasts: this.toasts,
      locale: this.getLocale(),
      node: dto,
      onStarted: (session) => {
        this.splitView.setActivePane('secondary');
        this.inspector.addPortForwardSession(session);
      },
    });
  }

  public openPortForwardSessions(): void {
    this.splitView.setActivePane('secondary');
    void this.inspector.openPortForwards(this.getActiveContext() || undefined);
  }

  public openDashboard(contextName?: string): void {
    const context = contextName || this.getActiveContext();
    if (!context) {
      this.toasts.show({ message: t(this.getLocale(), 'app.noContextsTitle'), tone: 'warning' });
      return;
    }
    this.activeDialog?.close();
    this.activeDialog = openDashboardLauncher({
      bridge: this.bridge,
      orca: this.orca,
      toasts: this.toasts,
      locale: this.getLocale(),
      context,
    });
  }

  public setReadOnlyMode(readOnly: boolean): void {
    if (this.readOnlyMode === readOnly) return;
    this.readOnlyMode = readOnly;
    this.inspector.setReadOnlyMode(readOnly);
    if (this.rootDtos.length > 0) {
      this.syncTreeFromDtos();
    }
  }

  public getActiveContext(): string {
    return this.lastBootstrap?.activeContext ?? '';
  }

  public openCreateDialog(): void {
    const context = this.getActiveContext();
    if (!context) {
      this.toasts.show({ message: t(this.getLocale(), 'app.noContextsTitle'), tone: 'warning' });
      return;
    }
    this.activeDialog?.close();
    this.activeDialog = openCreateResourceDialog({
      bridge: this.bridge,
      toasts: this.toasts,
      locale: this.getLocale(),
      context,
      namespace: this.lastBootstrap?.activeNamespace,
      readOnlyMode: this.readOnlyMode,
      onSuccess: () => {
        void this.refreshExplorer(true);
      },
    });
  }

  public openMultiDocModal(initialOperation: 'apply' | 'create' | 'delete' = 'apply'): void {
    const context = this.getActiveContext();
    if (!context) {
      this.toasts.show({ message: t(this.getLocale(), 'app.noContextsTitle'), tone: 'warning' });
      return;
    }
    this.activeDialog?.close();
    this.activeDialog = openMultiDocDialog({
      bridge: this.bridge,
      toasts: this.toasts,
      locale: this.getLocale(),
      context,
      readOnlyMode: this.readOnlyMode,
      initialOperation,
      onSuccess: () => {
        void this.refreshExplorer(true);
      },
    });
  }

  public openKubeconfigManager(): void {
    this.activeDialog?.close();
    this.activeDialog = openKubeconfigManagerDialog({
      bridge: this.bridge,
      toasts: this.toasts,
      locale: this.getLocale(),
      readOnlyMode: this.readOnlyMode,
      currentSources: this.lastBootstrap?.kubeconfigSources ?? [],
      onChanged: (nextEpoch) => {
        this.loadedNodeIds.clear();
        this.tree.collapseAll();
        if (nextEpoch) {
          this.bridge.resetBoundary(nextEpoch);
        }
        void this.refreshExplorer(true);
      },
    });
  }

  public async useContext(contextName: string): Promise<void> {
    const locale = this.getLocale();
    if (this.readOnlyMode) {
      this.toasts.show({ message: t(locale, 'editor.readOnlyNotice'), tone: 'warning' });
      return;
    }
    const res = await this.bridge.op<KubeconfigMutationResult>(
      {
        op: 'kubeconfig.useContext',
        params: { contextName },
      },
      { scope: 'kubeconfig:useContext', bindEpoch: false }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      return;
    }
    this.loadedNodeIds.clear();
    this.tree.collapseAll();
    if (res.response.data.identityEpoch) {
      this.bridge.resetBoundary(res.response.data.identityEpoch);
    }
    this.toasts.show({ message: t(locale, 'app.contextSwitched', contextName), tone: 'success' });
    await this.refreshExplorer(false);
  }

  /**
   * Switches the active namespace for `contextName` via `kubeconfig.useNamespace`.
   * When changed, clears stale rows/cursors/watches, resets epoch, refreshes root,
   * and reopens previously open built-in lists (groups & subgroups) in their exact order.
   */
  public async useNamespace(contextName: string, namespace: string): Promise<void> {
    const locale = this.getLocale();
    if (this.readOnlyMode) {
      this.toasts.show({ message: t(locale, 'editor.readOnlyNotice'), tone: 'warning' });
      return;
    }

    // Snapshot ordered open built-in group/subgroup node IDs BEFORE switching
    const openBuiltinIds: string[] = [];
    const collectOpenBuiltins = (nodes?: ExplorerNodeDto[]): void => {
      if (!nodes) return;
      for (const n of nodes) {
        const isOpen = this.tree.isExpanded(n.id) || Boolean(n.expanded);
        if (isOpen && (n.kind === 'group' || n.kind === 'subgroup') && n.context === contextName) {
          openBuiltinIds.push(n.id);
        }
        if (isOpen && n.children) {
          collectOpenBuiltins(n.children);
        }
      }
    };
    collectOpenBuiltins(this.rootDtos);

    const res = await this.bridge.op<KubeconfigMutationResult>(
      {
        op: 'kubeconfig.useNamespace',
        context: contextName,
        params: { context: contextName, namespace },
      },
      { scope: 'kubeconfig:useNamespace', bindEpoch: false }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      return;
    }

    if (res.response.data.noOp) {
      this.toasts.show({
        message: t(locale, 'kubeconfig.namespaceUnchanged', namespace),
        tone: 'info',
      });
      return;
    }

    // Tear down all stale rows/cursors/watches and rotate epoch cleanly
    this.loadedNodeIds.clear();
    this.tree.collapseAll();
    if (res.response.data.identityEpoch) {
      this.bridge.resetBoundary(res.response.data.identityEpoch);
    }

    await this.refreshExplorer(false);

    // Reopen previously open built-in branches in exact order with fresh worker fetches
    for (const branchId of openBuiltinIds) {
      const targetDto = this.dtoById.get(branchId);
      if (targetDto && targetDto.expandable) {
        this.tree.setExpanded(targetDto.id, true, false);
        await this.loadBranch(targetDto, true);
      }
    }

    this.toasts.show({
      message: t(locale, 'kubeconfig.namespaceSwitched', namespace),
      tone: 'success',
    });
  }

  public dispose(): void {
    this.switchModal?.close();
    this.switchModal = null;
    this.activeDialog?.close();
    this.activeDialog = null;
    this.inspector.dispose();
    this.tree.dispose();
  }

  private refreshParentOrBranch(dto: ExplorerNodeDto): void {
    const parentId = this.parentById.get(dto.id);
    if (parentId && this.dtoById.has(parentId)) {
      const parent = this.dtoById.get(parentId)!;
      if (parent.expandable) {
        void this.refreshBranch(parent.id);
        return;
      }
    }
    if (dto.expandable) {
      void this.refreshBranch(dto.id);
    }
  }

  private deriveRootDtos(payload: BootstrapPayload): ExplorerNodeDto[] {
    if (payload.rootNodes && payload.rootNodes.length > 0) {
      return structuredClone(payload.rootNodes);
    }
    if (payload.contexts.length === 0) {
      return [];
    }
    return payload.contexts.map((ctx) => {
      const effectiveNs = ctx.namespace ?? 'default';
      return {
        id: `context:${ctx.name}`,
        kind: 'context',
        label: ctx.name,
        copyValue: ctx.name,
        description: ctx.isCurrent ? effectiveNs : undefined,
        tooltip: ctx.server ? `${ctx.name}\n${ctx.server}` : ctx.name,
        icon: 'cluster',
        tone: ctx.isCurrent ? 'ready' : 'muted',
        expandable: ctx.isCurrent,
        expanded: ctx.isCurrent,
        context: ctx.name,
        namespace: effectiveNs,
        resource: { kind: 'Context', name: ctx.name, namespace: effectiveNs },
        actions: ctx.isCurrent
          ? ['refresh-branch', 'cluster-info', 'dashboard', 'show-events', 'follow-events', 'explain', 'deleteContext', 'copy-name', 'show-info']
          : ['useContext', 'deleteContext', 'copy-name', 'show-info'],
        children: ctx.isCurrent
          ? EXPLORER_GROUP_SPECS.map((g) => ({
              id: `${ctx.name}:group:${g.key}`,
              kind: 'group',
              label: g.label,
              copyValue: g.label,
              icon: g.icon,
              expandable: true,
              expanded: false,
              context: ctx.name,
              namespace: effectiveNs,
              resource: { groupKey: g.key, name: g.label },
              actions:
                g.key === 'namespaces' || g.key === 'nodes' || g.key === 'custom-resources'
                  ? ['refresh-branch', 'get', 'add-watch', 'show-info']
                  : ['refresh-branch', 'show-info'],
            }))
          : undefined,
      };
    });
  }

  private renderWarnings(
    structured?: KubeconfigWarning[],
    fallbackMessages?: string[]
  ): void {
    this.lastStructuredWarnings = structured;
    this.lastFallbackWarnings = fallbackMessages;
    clear(this.warningsHost);
    if (this.warningsDismissed) {
      this.warningsHost.hidden = true;
      return;
    }

    const messages =
      structured && structured.length > 0
        ? structured.map((w) => w.message)
        : fallbackMessages ?? [];

    if (messages.length === 0) {
      this.warningsHost.hidden = true;
      return;
    }

    const locale = this.getLocale();
    this.warningsHost.hidden = false;
    this.warningsHost.appendChild(
      h(
        'div',
        { className: 'k8s-warning-banner', role: 'status' },
        h(
          'div',
          { className: 'k8s-warning-banner-header' },
          h(
            'span',
            { className: 'k8s-warning-banner-title' },
            createIcon('status-warning', 'k8s-tone-warning', 13),
            t(locale, 'warning.bannerTitle', messages.length)
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'k8s-icon-btn',
              title: t(locale, 'app.dismiss'),
              attrs: { 'aria-label': t(locale, 'app.dismiss') },
              onClick: () => {
                this.warningsDismissed = true;
                this.warningsHost.hidden = true;
              },
            },
            createIcon('close', '', 12)
          )
        ),
        h(
          'ul',
          { className: 'k8s-warning-list' },
          ...messages.slice(0, 3).map((msg) => h('li', null, msg))
        )
      )
    );
  }

  private purgeDescendants(parent: ExplorerNodeDto): void {
    const walk = (children?: ExplorerNodeDto[]): void => {
      if (!children) return;
      for (const child of children) {
        this.loadedNodeIds.delete(child.id);
        this.tree.setExpanded(child.id, false, false);
        child.expanded = false;
        walk(child.children);
      }
    };
    walk(parent.children);
  }

  private async loadBranch(dto: ExplorerNodeDto, forceRefresh: boolean): Promise<void> {
    const locale = this.getLocale();
    dto.state = 'loading';
    dto.stateMessage = t(locale, 'tree.loading');
    this.syncTreeFromDtos();

    const result = await this.bridge.op<TreeBranchResponse>(
      {
        op: 'clusters.getChildren',
        context: dto.context,
        namespace: dto.namespace,
        params: {
          nodeId: dto.id,
          nodeKind: dto.kind,
          context: dto.context,
          namespace: dto.namespace,
          resource: dto.resource,
          forceRefresh,
        },
      },
      { scope: `branch:${dto.id}` }
    );

    if (result.stale) {
      return;
    }

    if (!result.response.ok) {
      this.purgeDescendants(dto);
      dto.state = 'failed';
      dto.stateMessage = result.response.error.message;
      dto.children = [];
      this.syncTreeFromDtos();
      this.toasts.show({
        message: t(locale, 'toast.loadFailed', dto.label, result.response.error.message),
        tone: 'error',
      });
      return;
    }

    const branch = result.response.data;
    this.purgeDescendants(dto);
    dto.children = branch.nodes;
    dto.expanded = true;
    this.loadedNodeIds.add(dto.id);

    if (branch.nodes.length === 0) {
      dto.state = 'empty';
      dto.stateMessage = branch.warning ?? t(locale, 'tree.noItems');
    } else if (branch.stale) {
      dto.state = 'stale';
      dto.stateMessage = branch.warning;
    } else {
      dto.state = 'idle';
      dto.stateMessage = undefined;
    }

    if (branch.truncated) {
      this.toasts.show({
        message: branch.warning ?? t(locale, 'toast.branchTruncated'),
        tone: 'warning',
      });
    }

    this.syncTreeFromDtos();
  }

  private async handleLoadMore(loadMoreDto: ExplorerNodeDto): Promise<void> {
    const locale = this.getLocale();
    const parentId = this.parentById.get(loadMoreDto.id);
    const parentDto = parentId ? this.dtoById.get(parentId) : undefined;
    if (!parentDto || !loadMoreDto.cursor) {
      return;
    }

    loadMoreDto.state = 'loading';
    this.syncTreeFromDtos();

    const result = await this.bridge.op<TreeBranchResponse>(
      {
        op: 'clusters.getChildren',
        context: loadMoreDto.context,
        namespace: loadMoreDto.namespace,
        params: {
          nodeId: loadMoreDto.id,
          nodeKind: 'load-more',
          context: loadMoreDto.context,
          namespace: loadMoreDto.namespace,
          resource: loadMoreDto.resource,
          cursor: loadMoreDto.cursor,
          forceRefresh: true,
        },
      },
      { scope: `load-more:${parentDto.id}` }
    );

    if (result.stale) return;

    if (!result.response.ok) {
      loadMoreDto.state = 'failed';
      loadMoreDto.stateMessage = result.response.error.message;
      this.syncTreeFromDtos();
      this.toasts.show({
        message: t(locale, 'toast.loadFailed', parentDto.label, result.response.error.message),
        tone: 'error',
      });
      return;
    }

    const existing = (parentDto.children ?? []).filter((child) => child.id !== loadMoreDto.id);
    const seenIds = new Set(existing.map((c) => c.id));
    const appended = result.response.data.nodes.filter((n) => !seenIds.has(n.id));
    parentDto.children = [...existing, ...appended];
    this.syncTreeFromDtos();
  }

  public async showNodeInfo(dto: ExplorerNodeDto): Promise<void> {
    const locale = this.getLocale();
    const result = await this.bridge.op<NodeInfoSummary>(
      {
        op: 'clusters.getNodeInfo',
        context: dto.context,
        namespace: dto.namespace,
        params: {
          nodeId: dto.id,
          nodeKind: dto.kind,
          context: dto.context,
          namespace: dto.namespace,
          resource: dto.resource,
        },
      },
      { scope: 'node-info' }
    );

    if (result.stale) return;
    if (result.response.ok) {
      this.currentInfo = result.response.data;
      this.renderNodeInfo(this.currentInfo, dto);
    } else {
      // Fallback to local DTO summary if worker op failed
      this.renderNodeInfo(
        {
          nodeId: dto.id,
          nodeKind: dto.kind,
          title: dto.label,
          subtitle: dto.kind,
          fields: [
            { label: t(locale, 'info.fieldContext'), value: dto.context, mono: true },
            ...(dto.namespace
              ? [{ label: t(locale, 'info.fieldNamespace'), value: dto.namespace, mono: true }]
              : []),
          ],
          warnings: [result.response.error.message],
        },
        dto
      );
    }
  }

  private renderEmptyInspector(): void {
    const hasContexts = (this.lastBootstrap?.contexts.length ?? 0) > 0;
    this.inspector.showEmpty(hasContexts);
  }

  private renderNodeInfo(info: NodeInfoSummary, dto: ExplorerNodeDto): void {
    this.inspector.showInfo(info, dto);
  }

  private copyNodeName(dto: ExplorerNodeDto): void {
    const locale = this.getLocale();
    const target = dto.copyValue || dto.label;
    const ok = copyTextSync(target);
    this.toasts.show({
      message: ok ? t(locale, 'toast.copied', target) : t(locale, 'toast.copyFailed'),
      tone: ok ? 'success' : 'warning',
    });
  }

  private buildActions(dto: ExplorerNodeDto, surface: 'inline' | 'context'): TreeAction[] {
    const locale = this.getLocale();
    const out: TreeAction[] = [];

    const openInspector = (fn: () => void): void => {
      this.splitView.setActivePane('secondary');
      fn();
    };

    for (const actionId of dto.actions) {
      if (actionId === 'refresh-branch') {
        if (!dto.expandable) continue;
        out.push({
          id: 'refresh-branch',
          label: t(locale, 'action.refreshBranch'),
          icon: 'refresh',
          onSelect: () => {
            void this.refreshBranch(dto.id);
          },
        });
      } else if (actionId === 'load') {
        if (surface === 'inline') continue;
        out.push({
          id: 'load',
          label: t(locale, 'action.load'),
          icon: 'file',
          onSelect: () => openInspector(() => void this.inspector.openLoad(dto)),
        });
      } else if (actionId === 'get') {
        if (surface === 'inline') continue;
        out.push({
          id: 'get',
          label: t(locale, 'action.get'),
          icon: 'table',
          onSelect: () => openInspector(() => void this.inspector.openGet(dto)),
        });
      } else if (actionId === 'describe') {
        if (surface === 'inline') continue;
        out.push({
          id: 'describe',
          label: t(locale, 'action.describe'),
          icon: 'info',
          onSelect: () => openInspector(() => void this.inspector.openDescribe(dto)),
        });
      } else if (actionId === 'load-config-key') {
        out.push({
          id: 'load-config-key',
          label: t(locale, 'action.loadConfigKey'),
          icon: dto.resource?.kind === 'Secret' ? 'secret' : 'config',
          onSelect: () => openInspector(() => void this.inspector.openConfigKey(dto)),
        });
      } else if (actionId === 'logs') {
        if (surface === 'inline' && dto.kind !== 'pod') continue;
        out.push({
          id: 'logs',
          label: t(locale, 'action.logs'),
          icon: 'logs',
          onSelect: () => openInspector(() => void this.inspector.openLogs(dto)),
        });
      } else if (actionId === 'terminal') {
        if (surface === 'inline' && dto.kind !== 'pod') continue;
        out.push({
          id: 'terminal',
          label: t(locale, 'action.terminal'),
          icon: 'terminal',
          disabled: this.readOnlyMode,
          onSelect: () => openInspector(() => void this.inspector.openTerminal(dto)),
        });
      } else if (actionId === 'exec') {
        if (surface === 'inline') continue;
        out.push({
          id: 'exec',
          label: t(locale, 'action.exec'),
          icon: 'play',
          disabled: this.readOnlyMode,
          onSelect: () => this.openExecModal(dto),
        });
      } else if (actionId === 'portForward') {
        if (surface === 'inline') continue;
        out.push({
          id: 'portForward',
          label: t(locale, 'action.portForward'),
          icon: 'port-forward',
          onSelect: () => this.openPortForwardModal(dto),
        });
      } else if (actionId === 'dashboard') {
        if (surface === 'inline') continue;
        out.push({
          id: 'dashboard',
          label: t(locale, 'action.dashboard'),
          icon: 'dashboard',
          onSelect: () => this.openDashboard(dto.context),
        });
      } else if (actionId === 'helmGet') {
        if (surface === 'inline' && dto.kind !== 'helm-revision') continue;
        out.push({
          id: 'helmGet',
          label: t(locale, 'action.helmGet'),
          icon: 'helm',
          onSelect: () => openInspector(() => void this.inspector.openHelmReleaseGet(dto)),
        });
      } else if (actionId === 'helmRollback') {
        if (surface === 'inline') continue;
        out.push({
          id: 'helmRollback',
          label: t(locale, 'action.helmRollback'),
          icon: 'refresh',
          disabled: this.readOnlyMode,
          onSelect: () => {
            const releaseName = dto.resource?.release ?? dto.resource?.name ?? '';
            if (!releaseName) return;
            this.activeDialog?.close();
            this.activeDialog = openHelmRollbackDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              context: dto.context,
              namespace: dto.namespace ?? dto.resource?.namespace ?? 'default',
              releaseName,
              initialRevision: dto.resource?.revision ?? 1,
              onSuccess: () => this.refreshHelmReleasesBranch(),
            });
          },
        });
      } else if (actionId === 'helmUninstall') {
        if (surface === 'inline') continue;
        out.push({
          id: 'helmUninstall',
          label: t(locale, 'action.helmUninstall'),
          icon: 'trash',
          danger: true,
          disabled: this.readOnlyMode,
          onSelect: () => {
            const releaseName = dto.resource?.release ?? dto.resource?.name ?? '';
            if (!releaseName) return;
            void openHelmUninstallDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              context: dto.context,
              namespace: dto.namespace ?? dto.resource?.namespace ?? 'default',
              releaseName,
              onSuccess: () => this.refreshHelmReleasesBranch(),
            });
          },
        });
      } else if (actionId === 'minikubeStatus') {
        if (surface === 'inline') continue;
        out.push({
          id: 'minikubeStatus',
          label: t(locale, 'action.minikubeStatus'),
          icon: 'info',
          onSelect: () => openInspector(() => void this.inspector.openMinikubeStatus(dto.context)),
        });
      } else if (actionId === 'minikubeStart') {
        if (surface === 'inline') continue;
        out.push({
          id: 'minikubeStart',
          label: t(locale, 'action.minikubeStart'),
          icon: 'play',
          disabled: this.readOnlyMode,
          onSelect: () => {
            void openMinikubeActionDialog({
              action: 'start',
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              context: dto.context,
              onSuccess: () => void this.refreshExplorer(true),
            });
          },
        });
      } else if (actionId === 'minikubeStop') {
        if (surface === 'inline') continue;
        out.push({
          id: 'minikubeStop',
          label: t(locale, 'action.minikubeStop'),
          icon: 'stop',
          danger: true,
          disabled: this.readOnlyMode,
          onSelect: () => {
            void openMinikubeActionDialog({
              action: 'stop',
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              context: dto.context,
              onSuccess: () => void this.refreshExplorer(true),
            });
          },
        });
      } else if (actionId === 'show-events') {
        if (surface === 'inline') continue;
        out.push({
          id: 'show-events',
          label: t(locale, 'action.showEvents'),
          icon: 'events',
          onSelect: () => openInspector(() => void this.inspector.openEvents(dto, false)),
        });
      } else if (actionId === 'follow-events') {
        if (surface === 'inline') continue;
        out.push({
          id: 'follow-events',
          label: t(locale, 'action.followEvents'),
          icon: 'events',
          onSelect: () => openInspector(() => void this.inspector.openEvents(dto, true)),
        });
      } else if (actionId === 'explain') {
        if (surface === 'inline') continue;
        out.push({
          id: 'explain',
          label: t(locale, 'action.explain'),
          icon: 'book',
          onSelect: () => {
            const initial = (dto.resource?.kind ?? 'pod').toLowerCase();
            openInspector(() =>
              void this.inspector.openExplain(dto.context, initial === 'context' ? 'pod.spec' : initial)
            );
          },
        });
      } else if (actionId === 'cluster-info') {
        if (surface === 'inline') continue;
        out.push({
          id: 'cluster-info',
          label: t(locale, 'action.clusterInfo'),
          icon: 'cluster',
          onSelect: () => openInspector(() => void this.inspector.openClusterInfo(dto.context)),
        });
      } else if (actionId === 'add-watch') {
        if (surface === 'inline') continue;
        out.push({
          id: 'add-watch',
          label: t(locale, 'action.addWatch'),
          icon: 'watch',
          onSelect: () => openInspector(() => void this.inspector.addWatch(dto)),
        });
      } else if (actionId === 'diff') {
        if (surface === 'inline') continue;
        out.push({
          id: 'diff',
          label: t(locale, 'action.diff'),
          icon: 'diff',
          onSelect: () => openInspector(() => void this.inspector.openDiff(dto)),
        });
      } else if (actionId === 'apply') {
        if (surface === 'inline') continue;
        out.push({
          id: 'apply',
          label: t(locale, 'action.apply'),
          icon: 'edit',
          disabled: this.readOnlyMode,
          onSelect: () => openInspector(() => void this.inspector.openEditDraft(dto)),
        });
      } else if (actionId === 'scale') {
        if (surface === 'inline') continue;
        out.push({
          id: 'scale',
          label: t(locale, 'action.scale'),
          icon: 'scale',
          disabled: this.readOnlyMode,
          onSelect: () => {
            this.activeDialog?.close();
            this.activeDialog = openScaleDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              onSuccess: () => this.refreshParentOrBranch(dto),
            });
          },
        });
      } else if (actionId === 'expose') {
        if (surface === 'inline') continue;
        out.push({
          id: 'expose',
          label: t(locale, 'action.expose'),
          icon: 'service',
          disabled: this.readOnlyMode,
          onSelect: () => {
            this.activeDialog?.close();
            this.activeDialog = openExposeDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              onSuccess: () => {
                const svcSub = `${dto.context}:subgroup:services`;
                if (this.dtoById.has(svcSub)) void this.refreshBranch(svcSub);
              },
            });
          },
        });
      } else if (actionId === 'runCronJobNow') {
        if (surface === 'inline') continue;
        out.push({
          id: 'runCronJobNow',
          label: t(locale, 'action.runCronJobNow'),
          icon: 'play',
          disabled: this.readOnlyMode,
          onSelect: () => {
            this.activeDialog?.close();
            this.activeDialog = openRunCronJobDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              onSuccess: () => {
                const jobsSub = `${dto.context}:subgroup:jobs`;
                if (this.dtoById.has(jobsSub)) void this.refreshBranch(jobsSub);
              },
            });
          },
        });
      } else if (actionId === 'addKey') {
        if (surface === 'inline') continue;
        out.push({
          id: 'addKey',
          label: t(locale, 'action.addKey'),
          icon: 'plus',
          disabled: this.readOnlyMode,
          onSelect: () => {
            this.activeDialog?.close();
            this.activeDialog = openAddKeyDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              onSuccess: () => {
                if (dto.expandable) void this.refreshBranch(dto.id);
              },
            });
          },
        });
      } else if (actionId === 'deleteKey') {
        if (surface === 'inline') continue;
        out.push({
          id: 'deleteKey',
          label: t(locale, 'action.deleteKey'),
          icon: 'trash',
          danger: true,
          disabled: this.readOnlyMode,
          onSelect: () => {
            void openDeleteKeyDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              onSuccess: () => this.refreshParentOrBranch(dto),
            });
          },
        });
      } else if (actionId === 'delete') {
        if (surface === 'inline') continue;
        out.push({
          id: 'delete',
          label: t(locale, 'action.delete'),
          icon: 'trash',
          danger: true,
          disabled: this.readOnlyMode,
          onSelect: () => {
            void openDeleteResourceDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              deleteNow: false,
              onSuccess: () => this.refreshParentOrBranch(dto),
            });
          },
        });
      } else if (actionId === 'deleteNow') {
        if (surface === 'inline') continue;
        out.push({
          id: 'deleteNow',
          label: t(locale, 'action.deleteNow'),
          icon: 'zap',
          danger: true,
          disabled: this.readOnlyMode,
          onSelect: () => {
            void openDeleteResourceDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              deleteNow: true,
              onSuccess: () => this.refreshParentOrBranch(dto),
            });
          },
        });
      } else if (actionId === 'useContext') {
        out.push({
          id: 'useContext',
          label: t(locale, 'action.useContext'),
          icon: 'check',
          disabled: this.readOnlyMode,
          onSelect: () => {
            void this.useContext(dto.context);
          },
        });
      } else if (actionId === 'deleteContext') {
        if (surface === 'inline') continue;
        out.push({
          id: 'deleteContext',
          label: t(locale, 'action.deleteContext'),
          icon: 'trash',
          danger: true,
          disabled: this.readOnlyMode,
          onSelect: () => {
            this.activeDialog?.close();
            this.activeDialog = openDeleteContextDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              contextName: dto.context,
              onSuccess: (res) => {
                this.loadedNodeIds.clear();
                this.tree.collapseAll();
                if (res.identityEpoch) this.bridge.resetBoundary(res.identityEpoch);
                void this.refreshExplorer(false);
              },
            });
          },
        });
      } else if (actionId === 'useNamespace') {
        out.push({
          id: 'useNamespace',
          label: t(locale, 'action.useNamespace'),
          icon: 'check',
          disabled: this.readOnlyMode,
          onSelect: () => {
            void this.useNamespace(dto.context, dto.resource?.name ?? dto.copyValue);
          },
        });
      } else if (actionId === 'deleteNamespace') {
        if (surface === 'inline') continue;
        out.push({
          id: 'deleteNamespace',
          label: t(locale, 'action.deleteNamespace'),
          icon: 'trash',
          danger: true,
          disabled: this.readOnlyMode,
          onSelect: () => {
            void openDeleteNamespaceDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              node: dto,
              onSuccess: () => this.refreshParentOrBranch(dto),
            });
          },
        });
      } else if (actionId === 'copy-name') {
        if (!dto.copyValue) continue;
        out.push({
          id: 'copy-name',
          label: t(locale, 'action.copyName'),
          icon: 'copy',
          onSelect: () => this.copyNodeName(dto),
        });
      } else if (actionId === 'show-info') {
        if (surface === 'inline' && dto.actions.includes('refresh-branch') && dto.actions.includes('copy-name')) {
          continue;
        }
        out.push({
          id: 'show-info',
          label: t(locale, 'action.showInfo'),
          icon: 'info',
          onSelect: () => {
            this.splitView.setActivePane('secondary');
            void this.showNodeInfo(dto);
          },
        });
      } else if (actionId === 'load-more') {
        out.push({
          id: 'load-more',
          label: t(locale, 'action.loadMore'),
          icon: 'more',
          onSelect: () => {
            void this.handleLoadMore(dto);
          },
        });
      }
    }

    return out;
  }

  private syncTreeFromDtos(): void {
    this.dtoById.clear();
    this.parentById.clear();

    const convert = (dto: ExplorerNodeDto, parentId: string | null): TreeNodeData => {
      this.dtoById.set(dto.id, dto);
      this.parentById.set(dto.id, parentId);
      const isCurrentlyExpanded = this.tree.isExpanded(dto.id) || Boolean(dto.expanded);
      return {
        id: dto.id,
        label: dto.kind === 'load-more' ? t(this.getLocale(), 'tree.loadMore') : dto.label,
        description: dto.description,
        tooltip: dto.tooltip,
        icon: mapDtoIcon(dto.icon),
        tone: dto.tone,
        expandable: dto.expandable,
        expanded: dto.expandable ? isCurrentlyExpanded : false,
        state: dto.state,
        stateMessage: dto.stateMessage,
        inlineActions: this.buildActions(dto, 'inline'),
        children: dto.children ? dto.children.map((child) => convert(child, dto.id)) : undefined,
      };
    };

    const treeNodes = this.rootDtos.map((dto) => convert(dto, null));
    this.tree.setNodes(treeNodes);
  }
}
