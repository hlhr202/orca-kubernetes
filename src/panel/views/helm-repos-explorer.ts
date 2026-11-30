import { t } from '../../shared/i18n.ts';
import type {
  HelmFetchValuesDto,
  HelmInspectChartDto,
  HelmReposChildrenResponse,
  HelmReposListResponse,
  HelmReposRefreshResponse,
} from '../../shared/helm-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import type { Modal } from '../ui/dialog.ts';
import { clear, copyTextSync, h, type LiveAnnouncer } from '../ui/dom.ts';
import { createIcon, type IconName } from '../ui/icons.ts';
import type { ToastManager } from '../ui/primitives.ts';
import type { SplitView } from '../ui/split-view.ts';
import { Tree, type TreeAction, type TreeNodeData } from '../ui/tree.ts';
import {
  openHelmChartToolsDialog,
  openHelmInstallDialog,
  openHelmRenderDialog,
  type HelmInspectorPayload,
  type HelmToolId,
} from './helm-dialogs.ts';

export interface HelmReposExplorerOptions {
  bridge: PanelBridge;
  splitView: SplitView;
  toasts: ToastManager;
  announcer: LiveAnnouncer;
  getLocale: () => string;
  getActiveContext: () => string;
  getActiveNamespace: () => string;
  onShowHelmPayload: (payload: HelmInspectorPayload) => void;
  onShowHelmLoading: (loading: boolean, error?: string | null) => void;
  onReleaseMutated?: () => void;
}

/**
 * `Helm Repos` collapsible explorer tree following VS Code Kubernetes 1.4.1 hierarchy:
 * Repository (directly under `Helm Repos` heading, zero redundant root node)
 *   → Chart (with `<repo>/` prefix omitted)
 *     → Version leaf (with description & `appVersion` in tooltip)
 */
export class HelmReposExplorer {
  public readonly element: HTMLElement;
  public readonly tree: Tree;

  private readonly bridge: PanelBridge;
  private readonly splitView: SplitView;
  private readonly toasts: ToastManager;
  private readonly announcer: LiveAnnouncer;
  private readonly getLocale: () => string;
  private readonly getActiveContext: () => string;
  private readonly getActiveNamespace: () => string;
  private readonly onShowHelmPayload: (payload: HelmInspectorPayload) => void;
  private readonly onShowHelmLoading: (loading: boolean, error?: string | null) => void;
  private readonly onReleaseMutated?: () => void;

  private readonly bodyWrap: HTMLDivElement;
  private readonly warningEl: HTMLDivElement;
  private readonly chevronHost: HTMLSpanElement;
  private readonly titleSpan: HTMLSpanElement;
  private readonly toggleBtn: HTMLButtonElement;
  private readonly chartToolsBtn: HTMLButtonElement;
  private readonly refreshBtn: HTMLButtonElement;
  private readonly collapseBtn: HTMLButtonElement;

  private readonly dtoById = new Map<string, ExplorerNodeDto>();
  private readonly loadedIds = new Set<string>();
  private rootDtos: ExplorerNodeDto[] = [];
  private collapsed = false;
  private readOnlyMode = false;
  private activeDialog: Modal | null = null;

  constructor(options: HelmReposExplorerOptions) {
    this.bridge = options.bridge;
    this.splitView = options.splitView;
    this.toasts = options.toasts;
    this.announcer = options.announcer;
    this.getLocale = options.getLocale;
    this.getActiveContext = options.getActiveContext;
    this.getActiveNamespace = options.getActiveNamespace;
    this.onShowHelmPayload = options.onShowHelmPayload;
    this.onShowHelmLoading = options.onShowHelmLoading;
    this.onReleaseMutated = options.onReleaseMutated;

    const locale = this.getLocale();
    this.warningEl = h('div', { className: 'k8s-helm-warning-banner', hidden: true });

    this.tree = new Tree({
      ariaLabel: t(locale, 'helm.reposTitle'),
      emptyLabel: t(locale, 'helm.reposEmpty'),
      loadingLabel: t(locale, 'tree.loading'),
      failedLabel: t(locale, 'tree.failed'),
      noItemsLabel: t(locale, 'tree.noItems'),
      staleLabel: t(locale, 'tree.stale'),
      failedPillLabel: t(locale, 'tree.failed'),
      onSelect: (node) => {
        this.announcer.announce(node.label);
      },
      onActivate: (node) => {
        const dto = this.dtoById.get(node.id);
        if (dto && (dto.kind === 'helm-chart' || dto.kind === 'helm-chart-version')) {
          void this.inspectChart(dto);
        }
      },
      onToggleExpand: (node, expanded) => {
        const dto = this.dtoById.get(node.id);
        if (dto) dto.expanded = expanded;
        if (!expanded || !dto || !dto.expandable) return;
        if (this.loadedIds.has(dto.id)) return;
        void this.loadChildren(dto);
      },
      getContextActions: (node) => {
        const dto = this.dtoById.get(node.id);
        return dto ? this.buildActions(dto, 'context') : [];
      },
    });

    this.chevronHost = h('span', null, createIcon('chevron-down', '', 12));
    this.titleSpan = h('span', null, t(locale, 'helm.reposTitle'));
    this.toggleBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-section-toggle',
        attrs: { 'aria-expanded': 'true' },
        onClick: () => this.setSectionCollapsed(!this.collapsed),
      },
      this.chevronHost,
      this.titleSpan
    );

    this.chartToolsBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-icon-btn',
        title: t(locale, 'helm.chartTools'),
        attrs: { 'aria-label': t(locale, 'helm.chartTools') },
        dataset: { action: 'helm-chart-tools' },
        onClick: () => this.openChartTools(),
      },
      createIcon('helm', '', 13)
    );

    this.refreshBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-icon-btn',
        title: t(locale, 'helm.reposRefresh'),
        attrs: { 'aria-label': t(locale, 'helm.reposRefresh') },
        dataset: { action: 'helm-repos-refresh' },
        onClick: () => void this.refreshRepos(),
      },
      createIcon('refresh', '', 13)
    );

    this.collapseBtn = h(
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

    const header = h(
      'div',
      { className: 'k8s-pane-header' },
      this.toggleBtn,
      h(
        'div',
        { className: 'k8s-pane-header-actions' },
        this.chartToolsBtn,
        this.refreshBtn,
        this.collapseBtn
      )
    );

    this.bodyWrap = h(
      'div',
      { className: 'k8s-pane-scroll' },
      this.warningEl,
      this.tree.element
    );

    this.element = h(
      'section',
      {
        className: 'k8s-explorer-section is-helm-repos',
        attrs: { 'aria-label': t(locale, 'helm.reposTitle') },
      },
      header,
      this.bodyWrap
    );
  }

  public setReadOnlyMode(readOnly: boolean): void {
    this.readOnlyMode = readOnly;
    this.syncTree();
  }

  public setSectionCollapsed(collapsed: boolean): void {
    this.collapsed = collapsed;
    this.element.classList.toggle('is-collapsed', collapsed);
    this.bodyWrap.hidden = collapsed;
    this.toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    clear(this.chevronHost);
    this.chevronHost.appendChild(
      createIcon(collapsed ? 'chevron-right' : 'chevron-down', collapsed ? 'k8s-icon-rtl-flip' : '', 12)
    );
  }

  /**
   * Repaints localized labels in-place without triggering any worker or Helm repository queries.
   */
  public applyLocale(): void {
    const locale = this.getLocale();
    const title = t(locale, 'helm.reposTitle');
    this.titleSpan.textContent = title;
    this.element.setAttribute('aria-label', title);
    const chartToolsLabel = t(locale, 'helm.chartTools');
    this.chartToolsBtn.title = chartToolsLabel;
    this.chartToolsBtn.setAttribute('aria-label', chartToolsLabel);
    const refreshLabel = t(locale, 'helm.reposRefresh');
    this.refreshBtn.title = refreshLabel;
    this.refreshBtn.setAttribute('aria-label', refreshLabel);
    const collapseLabel = t(locale, 'toolbar.collapseAll');
    this.collapseBtn.title = collapseLabel;
    this.collapseBtn.setAttribute('aria-label', collapseLabel);

    this.tree.setLabels({
      ariaLabel: title,
      emptyLabel: t(locale, 'helm.reposEmpty'),
      loadingLabel: t(locale, 'tree.loading'),
      failedLabel: t(locale, 'tree.failed'),
      noItemsLabel: t(locale, 'tree.noItems'),
      staleLabel: t(locale, 'tree.stale'),
      failedPillLabel: t(locale, 'tree.failed'),
    });
    if (this.rootDtos.length > 0) {
      this.syncTree();
    }
  }

  public collapseAll(): void {
    const clearExpanded = (list: ExplorerNodeDto[]): void => {
      for (const item of list) {
        item.expanded = false;
        if (item.children) clearExpanded(item.children);
      }
    };
    clearExpanded(this.rootDtos);
    this.tree.collapseAll();
  }

  public async loadRepos(): Promise<void> {
    this.loadedIds.clear();
    const res = await this.bridge.op<HelmReposListResponse>(
      { op: 'helm.repos.list' },
      { scope: 'helm.repos.list', bindEpoch: false }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      if (res.response.error.code !== 'NOT_IMPLEMENTED') {
        this.showWarning(res.response.error.message);
      }
      this.rootDtos = [];
      this.syncTree();
      return;
    }

    const data = res.response.data;
    const repos = Array.isArray(data?.repos) ? data.repos : [];
    const warnings = Array.isArray(data?.warnings) ? data.warnings : [];
    const nodes = Array.isArray(data?.nodes) ? data.nodes : [];
    const missingRepos = repos.filter((r) => !r.indexExists);
    if (warnings.length > 0) {
      this.showWarning(warnings.join(' '));
    } else if (missingRepos.length > 0) {
      this.showWarning(
        `${missingRepos.map((r) => `${r.name}-index.yaml`).join(', ')}: ${t(this.getLocale(), 'helm.reposMissingIndex')}`
      );
    } else {
      this.showWarning(null);
    }

    this.rootDtos = nodes;
    this.syncTree();
  }

  public async refreshRepos(): Promise<void> {
    const locale = this.getLocale();
    this.loadedIds.clear();
    const res = await this.bridge.op<HelmReposRefreshResponse>(
      { op: 'helm.repos.refresh' },
      { scope: 'helm.repos.refresh', bindEpoch: false }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      return;
    }

    const data = res.response.data;
    this.rootDtos = data.nodes ?? [];
    this.tree.collapseAll();
    this.syncTree();

    if (data.warnings && data.warnings.length > 0) {
      this.showWarning(data.warnings.join(' '));
    } else {
      this.showWarning(null);
    }
    this.toasts.show({ message: t(locale, 'helm.reposRefreshed'), tone: 'success' });
  }

  public openChartTools(
    initialTool?: HelmToolId,
    prefill?: { chartRef?: string; chartName?: string; version?: string; repositoryUrl?: string }
  ): void {
    this.activeDialog?.close();
    this.activeDialog = openHelmChartToolsDialog({
      bridge: this.bridge,
      toasts: this.toasts,
      locale: this.getLocale(),
      readOnlyMode: this.readOnlyMode,
      context: this.getActiveContext(),
      namespace: this.getActiveNamespace(),
      initialTool,
      prefill,
      onResult: (payload) => {
        this.splitView.setActivePane('secondary');
        this.onShowHelmPayload(payload);
      },
      onReleaseMutated: () => this.onReleaseMutated?.(),
    });
  }

  public dispose(): void {
    this.activeDialog?.close();
    this.activeDialog = null;
    this.tree.dispose();
  }

  private showWarning(message: string | null): void {
    if (!message) {
      this.warningEl.hidden = true;
      this.warningEl.textContent = '';
      return;
    }
    this.warningEl.textContent = message;
    this.warningEl.hidden = false;
  }

  private async loadChildren(dto: ExplorerNodeDto): Promise<void> {
    dto.state = 'loading';
    dto.stateMessage = undefined;
    this.syncTree();

    const res = await this.bridge.op<HelmReposChildrenResponse>(
      {
        op: 'helm.repos.getChildren',
        params: {
          nodeId: dto.id,
          nodeKind: dto.kind,
          repoName: dto.resource?.repoName,
          chartName: dto.resource?.chartName,
        },
      },
      { scope: `helm.repos.children:${dto.id}`, bindEpoch: false }
    );

    if (res.stale) return;
    if (!res.response.ok) {
      dto.state = 'failed';
      dto.stateMessage = res.response.error.message;
      dto.children = [];
      this.syncTree();
      return;
    }

    const data = res.response.data;
    if (data.warning && data.nodes.length === 0) {
      dto.state = 'failed';
      dto.stateMessage = data.warning;
      dto.children = [];
      this.showWarning(data.warning);
      this.syncTree();
      return;
    }

    this.loadedIds.add(dto.id);
    dto.children = data.nodes;
    dto.state = data.nodes.length === 0 ? 'empty' : 'idle';
    dto.stateMessage = data.warning;
    this.syncTree();
  }

  private async inspectChart(dto: ExplorerNodeDto): Promise<void> {
    const chartRef = dto.resource?.chartRef;
    if (!chartRef) return;
    this.splitView.setActivePane('secondary');
    this.onShowHelmLoading(true, null);

    const res = await this.bridge.op<HelmInspectChartDto>(
      {
        op: 'helm.inspectChart',
        params: {
          chartRef,
          version: dto.kind === 'helm-chart-version' ? dto.resource?.chartVersion : undefined,
        },
      },
      { scope: 'helm.inspectChart', bindEpoch: false }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.onShowHelmLoading(false, res.response.error.message);
      return;
    }
    this.onShowHelmPayload({ kind: 'inspect-chart', data: res.response.data });
  }

  private async fetchValues(dto: ExplorerNodeDto): Promise<void> {
    const chartRef = dto.resource?.chartRef;
    if (!chartRef) return;
    this.splitView.setActivePane('secondary');
    this.onShowHelmLoading(true, null);

    const res = await this.bridge.op<HelmFetchValuesDto>(
      {
        op: 'helm.fetchValues',
        params: {
          chartRef,
          version: dto.kind === 'helm-chart-version' ? dto.resource?.chartVersion : undefined,
        },
      },
      { scope: 'helm.fetchValues', bindEpoch: false }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.onShowHelmLoading(false, res.response.error.message);
      return;
    }
    this.onShowHelmPayload({ kind: 'fetch-values', data: res.response.data });
  }

  private buildActions(dto: ExplorerNodeDto, surface: 'inline' | 'context'): TreeAction[] {
    const locale = this.getLocale();
    const out: TreeAction[] = [];
    const chartRef = dto.resource?.chartRef;
    const version = dto.kind === 'helm-chart-version' ? dto.resource?.chartVersion : undefined;

    for (const actionId of dto.actions) {
      if (actionId === 'refresh-branch') {
        out.push({
          id: 'refresh-branch',
          label: t(locale, 'helm.reposRefresh'),
          icon: 'refresh',
          onSelect: () => void this.refreshRepos(),
        });
      } else if (actionId === 'helmInspectChart') {
        if (surface === 'inline') continue;
        out.push({
          id: 'helmInspectChart',
          label: t(locale, 'action.helmInspectChart'),
          icon: 'info',
          onSelect: () => void this.inspectChart(dto),
        });
      } else if (actionId === 'helmFetchValues') {
        if (surface === 'inline') continue;
        out.push({
          id: 'helmFetchValues',
          label: t(locale, 'action.helmFetchValues'),
          icon: 'download',
          onSelect: () => void this.fetchValues(dto),
        });
      } else if (actionId === 'helmTemplate' || actionId === 'helmTemplatePreview' || actionId === 'helmDryRun') {
        if (surface === 'inline') continue;
        const mode =
          actionId === 'helmTemplate'
            ? 'template'
            : actionId === 'helmTemplatePreview'
              ? 'templatePreview'
              : 'dryRun';
        const labelKey =
          actionId === 'helmTemplate'
            ? 'action.helmTemplate'
            : actionId === 'helmTemplatePreview'
              ? 'action.helmTemplatePreview'
              : 'action.helmDryRun';
        out.push({
          id: actionId,
          label: t(locale, labelKey),
          icon: actionId === 'helmDryRun' ? 'play' : 'file',
          onSelect: () => {
            this.activeDialog?.close();
            this.activeDialog = openHelmRenderDialog({
              mode,
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              context: this.getActiveContext(),
              namespace: this.getActiveNamespace(),
              initialChartRef: chartRef,
              initialVersion: version,
              onResult: (payload) => {
                this.splitView.setActivePane('secondary');
                this.onShowHelmPayload(payload);
              },
            });
          },
        });
      } else if (actionId === 'helmInstall') {
        if (surface === 'inline') continue;
        out.push({
          id: 'helmInstall',
          label: t(locale, 'action.helmInstall'),
          icon: 'plus',
          disabled: this.readOnlyMode,
          onSelect: () => {
            this.activeDialog?.close();
            this.activeDialog = openHelmInstallDialog({
              bridge: this.bridge,
              toasts: this.toasts,
              locale,
              readOnlyMode: this.readOnlyMode,
              context: this.getActiveContext(),
              namespace: this.getActiveNamespace(),
              initialChartRef: chartRef,
              initialVersion: version,
              onSuccess: () => this.onReleaseMutated?.(),
            });
          },
        });
      } else if (actionId === 'helmFetch') {
        if (surface === 'inline') continue;
        out.push({
          id: 'helmFetch',
          label: t(locale, 'action.helmFetch'),
          icon: 'download',
          disabled: this.readOnlyMode,
          onSelect: () =>
            this.openChartTools('fetch', {
              chartRef,
              version: dto.resource?.chartVersion,
            }),
        });
      } else if (actionId === 'helmInsertReq') {
        if (surface === 'inline') continue;
        out.push({
          id: 'helmInsertReq',
          label: t(locale, 'action.helmInsertReq'),
          icon: 'plus',
          disabled: this.readOnlyMode,
          onSelect: () =>
            this.openChartTools('insertDependency', {
              chartName: dto.resource?.chartName,
              version: dto.resource?.chartVersion,
              repositoryUrl: dto.resource?.repositoryUrl,
            }),
        });
      } else if (actionId === 'copy-name') {
        out.push({
          id: 'copy-name',
          label: t(locale, 'action.copyName'),
          icon: 'copy',
          onSelect: () => {
            const val = dto.copyValue || dto.label;
            const ok = copyTextSync(val);
            this.toasts.show({
              message: ok ? t(locale, 'toast.copied', val) : t(locale, 'toast.copyFailed'),
              tone: ok ? 'success' : 'warning',
            });
          },
        });
      }
    }

    return out;
  }

  private syncTree(): void {
    this.dtoById.clear();
    const convert = (dto: ExplorerNodeDto): TreeNodeData => {
      this.dtoById.set(dto.id, dto);
      return {
        id: dto.id,
        label: dto.label,
        description: dto.description,
        tooltip: dto.tooltip,
        icon: dto.icon as IconName | undefined,
        tone: dto.tone,
        expandable: dto.expandable,
        expanded: dto.expandable ? this.tree.isExpanded(dto.id) || Boolean(dto.expanded) : false,
        state: dto.state,
        stateMessage: dto.stateMessage,
        inlineActions: this.buildActions(dto, 'inline'),
        children: dto.children ? dto.children.map(convert) : undefined,
      };
    };

    this.tree.setNodes(this.rootDtos.map(convert));
  }
}
