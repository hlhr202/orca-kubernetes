import type { OrcaFrameApi } from 'orca/frame';
import {
  COMMAND_IDS,
  type BootstrapPayload,
  type PluginSettings,
} from '../../protocol.ts';
import { t } from '../../shared/i18n.ts';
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
import { createEmptyState, createErrorState, Tabs, type ToastManager } from '../ui/primitives.ts';
import type { SplitView } from '../ui/split-view.ts';
import { Tree, type TreeAction, type TreeNodeData } from '../ui/tree.ts';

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

  private readonly bridge: PanelBridge;
  private readonly orca?: OrcaFrameApi;
  private readonly splitView: SplitView;
  private readonly toasts: ToastManager;
  private readonly announcer: LiveAnnouncer;
  private readonly getLocale: () => string;
  private readonly onSettingsSynced?: (settings: PluginSettings) => void;
  private readonly onBootstrapSynced?: (payload: BootstrapPayload) => void;

  private readonly warningsHost: HTMLDivElement;
  private readonly dtoById = new Map<string, ExplorerNodeDto>();
  private readonly parentById = new Map<string, string | null>();
  private readonly loadedNodeIds = new Set<string>();

  private rootDtos: ExplorerNodeDto[] = [];
  private lastBootstrap: BootstrapPayload | null = null;
  private selectedNodeId: string | null = null;
  private currentInfo: NodeInfoSummary | null = null;
  private warningsDismissed = false;
  private switchModal: Modal | null = null;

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
    this.inspectorHost = h('div', { className: 'k8s-pane-scroll' });

    const locale = this.getLocale();
    this.tree = new Tree({
      ariaLabel: t(locale, 'tree.ariaLabel'),
      emptyLabel: t(locale, 'tree.empty'),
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
          void this.showNodeInfo(dto);
        }
      },
      onActivate: (node) => {
        const dto = this.dtoById.get(node.id);
        if (dto?.kind === 'load-more') {
          void this.handleLoadMore(dto);
        } else if (dto) {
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

    const explorerHeader = h(
      'div',
      { className: 'k8s-pane-header' },
      h('span', null, t(locale, 'app.clusters')),
      h(
        'div',
        { className: 'k8s-pane-header-actions' },
        h(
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
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'k8s-icon-btn',
            title: t(locale, 'toolbar.collapseAll'),
            attrs: { 'aria-label': t(locale, 'toolbar.collapseAll') },
            onClick: () => this.collapseAll(),
          },
          createIcon('collapse', '', 13)
        )
      )
    );

    this.primaryContainer = h(
      'div',
      { className: 'k8s-explorer-pane' },
      explorerHeader,
      this.warningsHost,
      h('div', { className: 'k8s-pane-scroll' }, this.tree.element)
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
      clear(this.inspectorHost);
      this.inspectorHost.appendChild(
        createErrorState({
          title: t(locale, 'app.bootstrapUnavailable'),
          description: result.response.error.message,
          actionLabel: t(locale, 'app.retry'),
          onAction: () => {
            void this.refreshExplorer(true);
          },
        })
      );
      return;
    }

    const payload = result.response.data;
    this.lastBootstrap = payload;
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
    }
  }

  public dispose(): void {
    this.switchModal?.close();
    this.switchModal = null;
    this.tree.dispose();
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
          ? ['refresh-branch', 'copy-name', 'show-info']
          : ['copy-name', 'show-info'],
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
              actions: ['refresh-branch', 'show-info'],
            }))
          : undefined,
      };
    });
  }

  private renderWarnings(
    structured?: KubeconfigWarning[],
    fallbackMessages?: string[]
  ): void {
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
    const locale = this.getLocale();
    clear(this.inspectorHost);
    const hasContexts = (this.lastBootstrap?.contexts.length ?? 0) > 0;
    this.inspectorHost.appendChild(
      createEmptyState({
        icon: 'kubernetes',
        title: hasContexts ? t(locale, 'app.readyTitle') : t(locale, 'app.noContextsTitle'),
        description: hasContexts ? t(locale, 'app.readyDesc') : t(locale, 'app.noContextsDesc'),
      })
    );
  }

  private renderNodeInfo(info: NodeInfoSummary, dto: ExplorerNodeDto): void {
    const locale = this.getLocale();
    clear(this.inspectorHost);

    const tabs = new Tabs([
      {
        id: 'info',
        label: t(locale, 'info.tabSummary'),
        icon: 'info',
        render: () => {
          const actionRow = h(
            'div',
            { className: 'k8s-info-actions' },
            dto.copyValue
              ? h(
                  'button',
                  {
                    type: 'button',
                    className: 'k8s-btn k8s-btn-xs',
                    onClick: () => this.copyNodeName(dto),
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
                    onClick: () => {
                      void this.refreshBranch(dto.id);
                    },
                  },
                  createIcon('refresh', '', 12),
                  t(locale, 'action.refreshBranch')
                )
              : null
          );

          const grid = h(
            'dl',
            { className: 'k8s-info-grid' },
            ...info.fields.flatMap((field) => [
              h(
                'dt',
                { className: 'k8s-info-key' },
                field.labelKey ? t(locale, field.labelKey) : field.label
              ),
              h(
                'dd',
                { className: field.mono ? 'k8s-info-val k8s-mono' : 'k8s-info-val' },
                field.value
              ),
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
        },
      },
    ]);

    this.inspectorHost.appendChild(tabs.element);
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
      } else if (actionId === 'copy-name') {
        if (!dto.copyValue) continue;
        out.push({
          id: 'copy-name',
          label: t(locale, 'action.copyName'),
          icon: 'copy',
          onSelect: () => this.copyNodeName(dto),
        });
      } else if (actionId === 'show-info') {
        // Show Info as context menu action and inline action on leaf/key nodes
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
