import { clear, h } from './dom.ts';
import { createIcon, type IconName } from './icons.ts';

export type TreeNodeState = 'idle' | 'loading' | 'empty' | 'failed' | 'stale';
export type TreeTone = 'neutral' | 'ready' | 'progressing' | 'warning' | 'error' | 'muted';

export interface TreeAction {
  id: string;
  label: string;
  icon?: IconName;
  danger?: boolean;
  disabled?: boolean;
  onSelect: (node: TreeNodeData) => void;
}

export interface TreeNodeData {
  id: string;
  label: string;
  description?: string;
  tooltip?: string;
  icon?: IconName;
  tone?: TreeTone;
  expandable?: boolean;
  expanded?: boolean;
  state?: TreeNodeState;
  stateMessage?: string;
  children?: TreeNodeData[];
  inlineActions?: TreeAction[];
  contextActions?: TreeAction[];
  meta?: Record<string, unknown>;
}

export interface TreeOptions {
  ariaLabel: string;
  emptyLabel?: string;
  loadingLabel?: string;
  failedLabel?: string;
  noItemsLabel?: string;
  staleLabel?: string;
  failedPillLabel?: string;
  onSelect?: (node: TreeNodeData) => void;
  onActivate?: (node: TreeNodeData) => void;
  onToggleExpand?: (node: TreeNodeData, expanded: boolean) => void;
  getContextActions?: (node: TreeNodeData) => TreeAction[];
}

export interface TreeLabels {
  ariaLabel?: string;
  emptyLabel?: string;
  loadingLabel?: string;
  failedLabel?: string;
  noItemsLabel?: string;
  staleLabel?: string;
  failedPillLabel?: string;
}

interface FlatTreeRow {
  node: TreeNodeData;
  parentId: string | null;
  level: number;
  posInSet: number;
  setSize: number;
  kind: 'node' | 'placeholder';
}

export interface ViewportRect {
  width: number;
  height: number;
}

export function computeFlippedPosition(
  anchorX: number,
  anchorY: number,
  popupWidth: number,
  popupHeight: number,
  viewport: ViewportRect,
  margin = 8
): { left: number; top: number; flippedX: boolean; flippedY: boolean } {
  let left = anchorX;
  let top = anchorY;
  let flippedX = false;
  let flippedY = false;

  if (left + popupWidth + margin > viewport.width) {
    left = Math.max(margin, anchorX - popupWidth);
    flippedX = true;
  }
  if (top + popupHeight + margin > viewport.height) {
    top = Math.max(margin, anchorY - popupHeight);
    flippedY = true;
  }

  left = Math.max(margin, Math.min(left, Math.max(margin, viewport.width - popupWidth - margin)));
  top = Math.max(margin, Math.min(top, Math.max(margin, viewport.height - popupHeight - margin)));

  return { left, top, flippedX, flippedY };
}

export class Tree {
  public readonly element: HTMLDivElement;
  private readonly options: TreeOptions;
  private nodes: TreeNodeData[] = [];
  private flatRows: FlatTreeRow[] = [];
  private selectedId: string | null = null;
  private focusedId: string | null = null;
  private readonly expandedIds = new Set<string>();
  private readonly rowElements = new Map<string, HTMLDivElement>();
  private activeMenu: HTMLDivElement | null = null;
  private activeTooltip: HTMLDivElement | null = null;
  private readonly onDocumentPointerDown: (e: Event) => void;
  private readonly onDocumentKeyDown: (e: KeyboardEvent) => void;

  constructor(options: TreeOptions) {
    this.options = options;
    this.element = h('div', {
      className: 'k8s-tree',
      role: 'tree',
      attrs: {
        'aria-label': options.ariaLabel,
      },
      onKeyDown: (event) => this.handleTreeKeyDown(event),
    });

    this.onDocumentPointerDown = (event: Event) => {
      if (this.activeMenu && event.target instanceof Node && !this.activeMenu.contains(event.target)) {
        this.closeContextMenu();
      }
    };
    this.onDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        this.closeContextMenu();
        this.hideTooltip();
      }
    };

    document.addEventListener('pointerdown', this.onDocumentPointerDown);
    document.addEventListener('keydown', this.onDocumentKeyDown);
  }

  public setNodes(nodes: TreeNodeData[]): void {
    this.nodes = nodes;
    this.syncInitialExpanded(nodes);
    this.render();
  }

  public setLabels(labels: TreeLabels): void {
    if (labels.ariaLabel !== undefined) {
      this.options.ariaLabel = labels.ariaLabel;
      this.element.setAttribute('aria-label', labels.ariaLabel);
    }
    if (labels.emptyLabel !== undefined) this.options.emptyLabel = labels.emptyLabel;
    if (labels.loadingLabel !== undefined) this.options.loadingLabel = labels.loadingLabel;
    if (labels.failedLabel !== undefined) this.options.failedLabel = labels.failedLabel;
    if (labels.noItemsLabel !== undefined) this.options.noItemsLabel = labels.noItemsLabel;
    if (labels.staleLabel !== undefined) this.options.staleLabel = labels.staleLabel;
    if (labels.failedPillLabel !== undefined) this.options.failedPillLabel = labels.failedPillLabel;
    this.render();
  }

  public getNodes(): TreeNodeData[] {
    return this.nodes;
  }

  public getSelectedId(): string | null {
    return this.selectedId;
  }

  public getFocusedId(): string | null {
    return this.focusedId;
  }

  public isExpanded(id: string): boolean {
    return this.expandedIds.has(id);
  }

  public selectNode(id: string | null, focus = false): void {
    this.selectedId = id;
    if (id) {
      this.focusedId = id;
    }
    this.render();
    if (focus && id) {
      this.rowElements.get(id)?.focus();
    }
    if (id) {
      const found = this.findNodeById(this.nodes, id);
      if (found) {
        this.options.onSelect?.(found);
      }
    }
  }

  public setExpanded(id: string, expanded: boolean, notify = true): void {
    const node = this.findNodeById(this.nodes, id);
    if (!node || !this.isNodeExpandable(node)) {
      return;
    }
    const wasExpanded = this.expandedIds.has(id);
    if (wasExpanded === expanded) {
      return;
    }
    if (expanded) {
      this.expandedIds.add(id);
    } else {
      this.expandedIds.delete(id);
    }
    node.expanded = expanded;
    this.render();
    if (notify) {
      this.options.onToggleExpand?.(node, expanded);
    }
  }

  public toggleExpand(id: string): void {
    this.setExpanded(id, !this.expandedIds.has(id), true);
  }

  public collapseAll(): void {
    this.expandedIds.clear();
    const clearExpandedFlag = (list: TreeNodeData[]): void => {
      for (const item of list) {
        item.expanded = false;
        if (item.children) {
          clearExpandedFlag(item.children);
        }
      }
    };
    clearExpandedFlag(this.nodes);
    this.render();
  }

  public updateNodeState(id: string, state: TreeNodeState, stateMessage?: string): void {
    const node = this.findNodeById(this.nodes, id);
    if (!node) return;
    node.state = state;
    node.stateMessage = stateMessage;
    this.render();
  }

  public openContextMenuForNode(node: TreeNodeData, clientX: number, clientY: number): void {
    this.closeContextMenu();
    const actions = this.options.getContextActions
      ? this.options.getContextActions(node)
      : node.contextActions ?? [];

    if (actions.length === 0) {
      return;
    }

    const menu = h('div', {
      className: 'k8s-context-menu',
      role: 'menu',
      attrs: { 'aria-label': `Actions for ${node.label}` },
    });

    const buttons: HTMLButtonElement[] = [];
    for (const action of actions) {
      const btn = h(
        'button',
        {
          type: 'button',
          className: action.danger ? 'k8s-menu-item k8s-menu-item-danger' : 'k8s-menu-item',
          role: 'menuitem',
          disabled: action.disabled,
          onClick: (event) => {
            event.stopPropagation();
            this.closeContextMenu();
            action.onSelect(node);
          },
        },
        action.icon ? createIcon(action.icon, 'k8s-menu-item-icon', 14) : null,
        h('span', { className: 'k8s-menu-item-label' }, action.label)
      );
      buttons.push(btn);
      menu.appendChild(btn);
    }

    menu.addEventListener('keydown', (event) => {
      const enabled = buttons.filter((b) => !b.disabled);
      if (enabled.length === 0) return;
      const currentIdx = enabled.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        enabled[(currentIdx + 1) % enabled.length]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        enabled[(currentIdx - 1 + enabled.length) % enabled.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        enabled[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        enabled[enabled.length - 1]?.focus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.closeContextMenu();
        this.rowElements.get(node.id)?.focus();
      } else if (event.key === 'Tab') {
        this.closeContextMenu();
      }
    });

    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    const width = rect.width || 188;
    const height = rect.height || Math.max(36, actions.length * 28 + 8);
    const viewport: ViewportRect = {
      width: window.innerWidth || 800,
      height: window.innerHeight || 600,
    };
    const pos = computeFlippedPosition(clientX, clientY, width, height, viewport);
    menu.style.left = `${pos.left}px`;
    menu.style.top = `${pos.top}px`;
    menu.dataset.flippedX = String(pos.flippedX);
    menu.dataset.flippedY = String(pos.flippedY);

    this.activeMenu = menu;
    buttons.find((b) => !b.disabled)?.focus();
  }

  public closeContextMenu(): void {
    if (this.activeMenu) {
      this.activeMenu.remove();
      this.activeMenu = null;
    }
  }

  public showTooltip(text: string, anchor: HTMLElement): void {
    this.hideTooltip();
    if (!text) return;
    const tip = h(
      'div',
      {
        className: 'k8s-tooltip',
        role: 'tooltip',
      },
      text
    );
    document.body.appendChild(tip);
    const anchorRect = anchor.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const width = tipRect.width || 220;
    const height = tipRect.height || 32;
    const viewport: ViewportRect = {
      width: window.innerWidth || 800,
      height: window.innerHeight || 600,
    };
    const pos = computeFlippedPosition(anchorRect.left + 12, anchorRect.bottom + 6, width, height, viewport);
    tip.style.left = `${pos.left}px`;
    tip.style.top = `${pos.top}px`;
    this.activeTooltip = tip;
  }

  public hideTooltip(): void {
    if (this.activeTooltip) {
      this.activeTooltip.remove();
      this.activeTooltip = null;
    }
  }

  public dispose(): void {
    this.closeContextMenu();
    this.hideTooltip();
    document.removeEventListener('pointerdown', this.onDocumentPointerDown);
    document.removeEventListener('keydown', this.onDocumentKeyDown);
  }

  private syncInitialExpanded(list: TreeNodeData[]): void {
    for (const node of list) {
      if (node.expanded) {
        this.expandedIds.add(node.id);
      }
      if (node.children) {
        this.syncInitialExpanded(node.children);
      }
    }
  }

  private isNodeExpandable(node: TreeNodeData): boolean {
    return Boolean(node.expandable || (node.children && node.children.length > 0));
  }

  private findNodeById(list: TreeNodeData[], id: string): TreeNodeData | undefined {
    for (const node of list) {
      if (node.id === id) return node;
      if (node.children) {
        const match = this.findNodeById(node.children, id);
        if (match) return match;
      }
    }
    return undefined;
  }

  private flattenRows(): FlatTreeRow[] {
    const out: FlatTreeRow[] = [];
    const visit = (list: TreeNodeData[], parentId: string | null, level: number): void => {
      const setSize = list.length;
      list.forEach((node, idx) => {
        out.push({
          node,
          parentId,
          level,
          posInSet: idx + 1,
          setSize,
          kind: 'node',
        });

        if (this.isNodeExpandable(node) && this.expandedIds.has(node.id)) {
          const children = node.children ?? [];
          if (children.length > 0) {
            visit(children, node.id, level + 1);
          } else if (node.state === 'loading' || node.state === 'empty' || node.state === 'failed') {
            const placeholderLabel =
              node.state === 'loading'
                ? node.stateMessage ?? this.options.loadingLabel ?? 'Loading...'
                : node.state === 'failed'
                  ? node.stateMessage ?? this.options.failedLabel ?? 'Failed to load'
                  : node.stateMessage ?? this.options.noItemsLabel ?? 'No items';
            out.push({
              node: {
                id: `${node.id}::__placeholder__`,
                label: placeholderLabel,
                state: node.state,
                tone: node.state === 'failed' ? 'error' : 'muted',
              },
              parentId: node.id,
              level: level + 1,
              posInSet: 1,
              setSize: 1,
              kind: 'placeholder',
            });
          }
        }
      });
    };

    visit(this.nodes, null, 1);
    return out;
  }

  private render(): void {
    clear(this.element);
    this.rowElements.clear();
    this.flatRows = this.flattenRows();

    const interactiveRows = this.flatRows.filter((row) => row.kind === 'node');
    if (interactiveRows.length === 0) {
      this.element.appendChild(
        h('div', { className: 'k8s-tree-empty' }, this.options.emptyLabel ?? 'No resources found')
      );
      return;
    }

    if (!this.focusedId || !interactiveRows.some((r) => r.node.id === this.focusedId)) {
      this.focusedId =
        this.selectedId && interactiveRows.some((r) => r.node.id === this.selectedId)
          ? this.selectedId
          : interactiveRows[0]?.node.id ?? null;
    }

    for (const row of this.flatRows) {
      const { node, level, posInSet, setSize, kind } = row;
      const indentPx = (level - 1) * 16 + 6;

      if (kind === 'placeholder') {
        const placeholderEl = h(
          'div',
          {
            className: `k8s-tree-row k8s-tree-row-placeholder k8s-tree-state-${node.state ?? 'empty'}`,
            style: { 'padding-inline-start': `${indentPx + 18}px` },
            dataset: { state: node.state ?? 'empty' },
          },
          node.state === 'loading' ? createIcon('spinner', 'k8s-spin', 14) : null,
          h('span', { className: 'k8s-tree-label' }, node.label)
        );
        this.element.appendChild(placeholderEl);
        continue;
      }

      const expandable = this.isNodeExpandable(node);
      const expanded = expandable && this.expandedIds.has(node.id);
      const isSelected = this.selectedId === node.id;
      const isFocused = this.focusedId === node.id;
      const nodeState = node.state ?? 'idle';

      const chevronControl = expandable
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-tree-chevron',
              tabIndex: -1,
              attrs: {
                'aria-label': expanded ? `Collapse ${node.label}` : `Expand ${node.label}`,
              },
              onClick: (event) => {
                event.stopPropagation();
                this.focusedId = node.id;
                this.toggleExpand(node.id);
              },
              onDblClick: (event) => {
                event.stopPropagation();
              },
            },
            nodeState === 'loading'
              ? createIcon('spinner', 'k8s-spin', 14)
              : createIcon(expanded ? 'chevron-down' : 'chevron-right', expanded ? '' : 'k8s-icon-rtl-flip', 14)
          )
        : h('span', { className: 'k8s-tree-chevron-spacer', attrs: { 'aria-hidden': 'true' } });

      const iconEl = node.icon
        ? createIcon(node.icon, `k8s-tree-node-icon k8s-tone-${node.tone ?? 'neutral'}`, 15)
        : null;

      const actionsEl =
        node.inlineActions && node.inlineActions.length > 0
          ? h(
              'span',
              { className: 'k8s-tree-actions' },
              ...node.inlineActions.map((action) =>
                h(
                  'button',
                  {
                    type: 'button',
                    className: action.danger ? 'k8s-tree-action-btn k8s-danger' : 'k8s-tree-action-btn',
                    title: action.label,
                    tabIndex: -1,
                    disabled: action.disabled,
                    attrs: { 'aria-label': action.label },
                    onClick: (event) => {
                      event.stopPropagation();
                      action.onSelect(node);
                    },
                  },
                  action.icon ? createIcon(action.icon, '', 13) : action.label
                )
              )
            )
          : null;

      const stateTag =
        nodeState === 'stale'
          ? h('span', { className: 'k8s-tree-state-pill k8s-tree-state-stale' }, this.options.staleLabel ?? 'stale')
          : nodeState === 'failed'
            ? h('span', { className: 'k8s-tree-state-pill k8s-tree-state-failed' }, this.options.failedPillLabel ?? 'failed')
            : null;

      const rowEl = h(
        'div',
        {
          className: [
            'k8s-tree-row',
            isSelected ? 'is-selected' : '',
            nodeState !== 'idle' ? `k8s-tree-state-${nodeState}` : '',
          ]
            .filter(Boolean)
            .join(' '),
          role: 'treeitem',
          tabIndex: isFocused ? 0 : -1,
          style: { 'padding-inline-start': `${indentPx}px` },
          dataset: {
            nodeId: node.id,
            level: String(level),
            state: nodeState,
          },
          attrs: {
            'aria-level': level,
            'aria-posinset': posInSet,
            'aria-setsize': setSize,
            'aria-selected': String(isSelected),
            'aria-expanded': expandable ? String(expanded) : undefined,
            'aria-busy': nodeState === 'loading' ? 'true' : undefined,
          },
          onClick: () => {
            this.closeContextMenu();
            this.selectNode(node.id, true);
          },
          onDblClick: (event) => {
            event.preventDefault();
            window.getSelection?.()?.removeAllRanges();
            if (expandable) {
              this.toggleExpand(node.id);
            } else {
              this.options.onActivate?.(node);
            }
          },
          onContextMenu: (event) => {
            event.preventDefault();
            this.selectNode(node.id, false);
            this.openContextMenuForNode(node, event.clientX, event.clientY);
          },
          onMouseEnter: (event) => {
            if (node.tooltip && event.currentTarget instanceof HTMLElement) {
              this.showTooltip(node.tooltip, event.currentTarget);
            }
          },
          onMouseLeave: () => {
            this.hideTooltip();
          },
          onFocus: () => {
            this.focusedId = node.id;
            this.updateRovingTabIndex();
          },
        },
        chevronControl,
        iconEl,
        h('span', { className: 'k8s-tree-label' }, node.label),
        node.description
          ? h('span', { className: 'k8s-tree-desc' }, node.description)
          : null,
        stateTag,
        actionsEl
      );

      this.rowElements.set(node.id, rowEl);
      this.element.appendChild(rowEl);
    }
  }

  private updateRovingTabIndex(): void {
    for (const [id, el] of this.rowElements.entries()) {
      el.tabIndex = id === this.focusedId ? 0 : -1;
    }
  }

  private handleTreeKeyDown(event: KeyboardEvent): void {
    if (event.target instanceof Element && event.target.closest('button')) {
      return;
    }

    const interactiveRows = this.flatRows.filter((row) => row.kind === 'node');
    if (interactiveRows.length === 0) return;

    const currentIndex = Math.max(
      0,
      interactiveRows.findIndex((row) => row.node.id === this.focusedId)
    );
    const currentRow = interactiveRows[currentIndex];
    if (!currentRow) return;

    const focusRowAt = (index: number): void => {
      const target = interactiveRows[index];
      if (!target) return;
      this.focusedId = target.node.id;
      this.updateRovingTabIndex();
      this.rowElements.get(target.node.id)?.focus();
    };

    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault();
        focusRowAt(Math.min(interactiveRows.length - 1, currentIndex + 1));
        break;
      }
      case 'ArrowUp': {
        event.preventDefault();
        focusRowAt(Math.max(0, currentIndex - 1));
        break;
      }
      case 'Home': {
        event.preventDefault();
        focusRowAt(0);
        break;
      }
      case 'End': {
        event.preventDefault();
        focusRowAt(interactiveRows.length - 1);
        break;
      }
      case 'ArrowRight': {
        event.preventDefault();
        const node = currentRow.node;
        if (!this.isNodeExpandable(node)) return;
        if (!this.expandedIds.has(node.id)) {
          this.setExpanded(node.id, true, true);
          this.rowElements.get(node.id)?.focus();
        } else if (currentIndex + 1 < interactiveRows.length) {
          const next = interactiveRows[currentIndex + 1];
          if (next && next.parentId === node.id) {
            focusRowAt(currentIndex + 1);
          }
        }
        break;
      }
      case 'ArrowLeft': {
        event.preventDefault();
        const node = currentRow.node;
        if (this.isNodeExpandable(node) && this.expandedIds.has(node.id)) {
          this.setExpanded(node.id, false, true);
          this.rowElements.get(node.id)?.focus();
        } else if (currentRow.parentId) {
          const parentIdx = interactiveRows.findIndex((r) => r.node.id === currentRow.parentId);
          if (parentIdx >= 0) {
            focusRowAt(parentIdx);
          }
        }
        break;
      }
      case 'Enter': {
        event.preventDefault();
        this.selectNode(currentRow.node.id, true);
        this.options.onActivate?.(currentRow.node);
        break;
      }
      case ' ': {
        event.preventDefault();
        this.selectNode(currentRow.node.id, true);
        break;
      }
      case 'ContextMenu':
      case 'F10': {
        if (event.key === 'F10' && !event.shiftKey) return;
        event.preventDefault();
        const el = this.rowElements.get(currentRow.node.id);
        const rect = el?.getBoundingClientRect();
        this.openContextMenuForNode(
          currentRow.node,
          rect ? rect.left + 24 : 24,
          rect ? rect.bottom : 24
        );
        break;
      }
      default:
        break;
    }
  }
}
