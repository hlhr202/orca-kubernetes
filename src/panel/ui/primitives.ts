import { clear, h } from './dom.ts';
import { createIcon, type IconName } from './icons.ts';

/* -------------------------------------------------------------------------- */
/* Tabs                                                                       */
/* -------------------------------------------------------------------------- */

export interface TabDefinition {
  id: string;
  label: string;
  icon?: IconName;
  badge?: string;
  render: () => Node;
}

let tabsInstanceCounter = 0;

function escapeAttrValue(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, '\\$&');
}

export class Tabs {
  public readonly element: HTMLDivElement;
  private readonly instanceId: number;
  private readonly tabList: HTMLDivElement;
  private readonly panelHost: HTMLDivElement;
  private tabs: TabDefinition[] = [];
  private activeId: string | null = null;
  private readonly onChange?: (tabId: string) => void;

  constructor(tabs: TabDefinition[], initialTabId?: string, onChange?: (tabId: string) => void) {
    tabsInstanceCounter += 1;
    this.instanceId = tabsInstanceCounter;
    this.onChange = onChange;
    this.tabList = h('div', {
      className: 'k8s-tablist',
      role: 'tablist',
    });
    this.panelHost = h('div', {
      className: 'k8s-tabpanel-host',
    });
    this.element = h('div', { className: 'k8s-tabs' }, this.tabList, this.panelHost);
    this.setTabs(tabs, initialTabId);
  }

  public setTabs(tabs: TabDefinition[], activeTabId?: string): void {
    this.tabs = tabs;
    const candidate = activeTabId ?? this.activeId;
    this.activeId =
      candidate && tabs.some((t) => t.id === candidate)
        ? candidate
        : tabs[0]?.id ?? null;
    this.render();
  }

  public getActiveId(): string | null {
    return this.activeId;
  }

  public select(tabId: string, focus = false): void {
    if (!this.tabs.some((t) => t.id === tabId) || this.activeId === tabId) return;
    this.activeId = tabId;
    this.render();
    if (focus) {
      const btn = this.tabList.querySelector<HTMLButtonElement>(`[data-tab-id="${escapeAttrValue(tabId)}"]`);
      btn?.focus();
    }
    this.onChange?.(tabId);
  }

  private render(): void {
    clear(this.tabList);
    clear(this.panelHost);

    const buttons: HTMLButtonElement[] = [];
    for (const tab of this.tabs) {
      const isSelected = tab.id === this.activeId;
      const tabDomId = `k8s-tab-${this.instanceId}-${tab.id}`;
      const panelDomId = `k8s-tabpanel-${this.instanceId}-${tab.id}`;
      const btn = h(
        'button',
        {
          id: tabDomId,
          type: 'button',
          role: 'tab',
          className: isSelected ? 'k8s-tab is-active' : 'k8s-tab',
          tabIndex: isSelected ? 0 : -1,
          dataset: { tabId: tab.id },
          attrs: {
            'aria-selected': String(isSelected),
            'aria-controls': panelDomId,
          },
          onClick: () => this.select(tab.id, false),
          onKeyDown: (event) => {
            const idx = buttons.indexOf(btn);
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              const next = this.tabs[(idx + 1) % this.tabs.length];
              if (next) this.select(next.id, true);
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              const prev = this.tabs[(idx - 1 + this.tabs.length) % this.tabs.length];
              if (prev) this.select(prev.id, true);
            } else if (event.key === 'Home') {
              event.preventDefault();
              if (this.tabs[0]) this.select(this.tabs[0].id, true);
            } else if (event.key === 'End') {
              event.preventDefault();
              const last = this.tabs[this.tabs.length - 1];
              if (last) this.select(last.id, true);
            }
          },
        },
        tab.icon ? createIcon(tab.icon, 'k8s-tab-icon', 14) : null,
        h('span', null, tab.label),
        tab.badge ? h('span', { className: 'k8s-badge' }, tab.badge) : null
      );
      buttons.push(btn);
      this.tabList.appendChild(btn);
    }

    const active = this.tabs.find((t) => t.id === this.activeId);
    if (active) {
      const panel = h(
        'div',
        {
          id: `k8s-tabpanel-${this.instanceId}-${active.id}`,
          className: 'k8s-tabpanel',
          role: 'tabpanel',
          attrs: { 'aria-labelledby': `k8s-tab-${this.instanceId}-${active.id}` },
        },
        active.render()
      );
      this.panelHost.appendChild(panel);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Table                                                                      */
/* -------------------------------------------------------------------------- */

export interface TableColumn<T> {
  key: string;
  label: string;
  sortable?: boolean;
  mono?: boolean;
  align?: 'start' | 'end';
  getValue: (row: T) => string | number;
  renderCell?: (row: T) => Node | string;
}

export interface TableOptions<T> {
  ariaLabel: string;
  columns: TableColumn<T>[];
  emptyLabel?: string;
  getRowId: (row: T) => string;
  onRowSelect?: (row: T) => void;
}

export class Table<T> {
  public readonly element: HTMLDivElement;
  private readonly options: TableOptions<T>;
  private rows: T[] = [];
  private sortKey: string | null = null;
  private sortDir: 'asc' | 'desc' = 'asc';
  private selectedId: string | null = null;

  constructor(options: TableOptions<T>) {
    this.options = options;
    this.element = h('div', { className: 'k8s-table-wrap' });
    this.render();
  }

  public setRows(rows: T[]): void {
    this.rows = [...rows];
    this.render();
  }

  public getSelectedId(): string | null {
    return this.selectedId;
  }

  public sortBy(key: string): void {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = 'asc';
    }
    this.render();
  }

  private getSortedRows(): T[] {
    if (!this.sortKey) return this.rows;
    const col = this.options.columns.find((c) => c.key === this.sortKey);
    if (!col) return this.rows;
    const dir = this.sortDir === 'asc' ? 1 : -1;
    return [...this.rows].sort((a, b) => {
      const av = col.getValue(a);
      const bv = col.getValue(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * dir;
      }
      return String(av).localeCompare(String(bv)) * dir;
    });
  }

  private render(): void {
    clear(this.element);
    const sorted = this.getSortedRows();

    const headerCells = this.options.columns.map((col) => {
      const isSorted = this.sortKey === col.key;
      const ariaSort = isSorted ? (this.sortDir === 'asc' ? 'ascending' : 'descending') : 'none';

      if (col.sortable) {
        return h(
          'th',
          {
            className: col.align === 'end' ? 'k8s-th k8s-align-end' : 'k8s-th',
            attrs: { scope: 'col', 'aria-sort': ariaSort },
          },
          h(
            'button',
            {
              type: 'button',
              className: 'k8s-th-sort-btn',
              onClick: () => this.sortBy(col.key),
            },
            col.label,
            isSorted ? h('span', { className: 'k8s-sort-indicator' }, this.sortDir === 'asc' ? ' ▲' : ' ▼') : null
          )
        );
      }

      return h(
        'th',
        {
          className: col.align === 'end' ? 'k8s-th k8s-align-end' : 'k8s-th',
          attrs: { scope: 'col' },
        },
        col.label
      );
    });

    const tbody = h('tbody');
    if (sorted.length === 0) {
      tbody.appendChild(
        h(
          'tr',
          null,
          h(
            'td',
            {
              className: 'k8s-table-empty',
              attrs: { colspan: this.options.columns.length },
            },
            this.options.emptyLabel ?? 'No rows'
          )
        )
      );
    } else {
      for (const row of sorted) {
        const rowId = this.options.getRowId(row);
        const isSelected = rowId === this.selectedId;
        const tr = h(
          'tr',
          {
            className: isSelected ? 'k8s-tr is-selected' : 'k8s-tr',
            tabIndex: this.options.onRowSelect ? 0 : undefined,
            dataset: { rowId },
            attrs: { 'aria-selected': String(isSelected) },
            onClick: () => {
              if (!this.options.onRowSelect) return;
              this.selectedId = rowId;
              this.render();
              this.options.onRowSelect(row);
            },
            onKeyDown: (event) => {
              if (!this.options.onRowSelect) return;
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                this.selectedId = rowId;
                this.render();
                const restoredRow = this.element.querySelector<HTMLTableRowElement>(
                  `tr[data-row-id="${escapeAttrValue(rowId)}"]`
                );
                restoredRow?.focus();
                this.options.onRowSelect(row);
              }
            },
          },
          ...this.options.columns.map((col) => {
            const content = col.renderCell ? col.renderCell(row) : String(col.getValue(row));
            return h(
              'td',
              {
                className: [
                  'k8s-td',
                  col.mono ? 'k8s-mono' : '',
                  col.align === 'end' ? 'k8s-align-end' : '',
                ]
                  .filter(Boolean)
                  .join(' '),
              },
              content
            );
          })
        );
        tbody.appendChild(tr);
      }
    }

    const tableEl = h(
      'table',
      {
        className: 'k8s-table',
        attrs: { 'aria-label': this.options.ariaLabel },
      },
      h('thead', null, h('tr', null, ...headerCells)),
      tbody
    );

    this.element.appendChild(tableEl);
  }
}

/* -------------------------------------------------------------------------- */
/* ToastManager                                                               */
/* -------------------------------------------------------------------------- */

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  durationMs?: number;
}

export class ToastManager {
  public readonly element: HTMLDivElement;
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private counter = 0;

  constructor() {
    this.element = h('div', {
      className: 'k8s-toast-stack',
      attrs: { 'aria-live': 'polite', 'aria-relevant': 'additions removals' },
    });
  }

  public show(options: ToastOptions): string {
    this.counter += 1;
    const id = `k8s-toast-${this.counter}`;
    const tone = options.tone ?? 'info';

    const iconName: IconName =
      tone === 'success'
        ? 'status-ready'
        : tone === 'warning'
          ? 'status-warning'
          : tone === 'error'
            ? 'status-error'
            : 'info';

    const toastEl = h(
      'div',
      {
        id,
        className: `k8s-toast k8s-toast-${tone}`,
        role: tone === 'error' ? 'alert' : 'status',
      },
      createIcon(iconName, 'k8s-toast-icon', 14),
      h('span', { className: 'k8s-toast-msg' }, options.message),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: 'Dismiss',
          attrs: { 'aria-label': 'Dismiss notification' },
          onClick: () => this.dismiss(id),
        },
        createIcon('close', '', 12)
      )
    );

    this.element.appendChild(toastEl);

    const duration = options.durationMs ?? 4000;
    if (duration > 0) {
      const timer = setTimeout(() => this.dismiss(id), duration);
      this.timers.set(id, timer);
    }

    return id;
  }

  public dismiss(id: string): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    const el = this.element.querySelector(`#${id}`);
    el?.remove();
  }

  public clearAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    clear(this.element);
  }
}

/* -------------------------------------------------------------------------- */
/* DiffView                                                                   */
/* -------------------------------------------------------------------------- */

export interface DiffLine {
  kind: 'context' | 'add' | 'del';
  oldLine?: number;
  newLine?: number;
  text: string;
}

export interface DiffStats {
  added: number;
  removed: number;
  unchanged: number;
}

export const MAX_DIFF_DP_CELLS = 2_000_000;

export function computeLineDiff(
  beforeText: string,
  afterText: string,
  maxDpCells: number = MAX_DIFF_DP_CELLS
): { lines: DiffLine[]; stats: DiffStats } {
  const a = beforeText === '' ? [] : beforeText.split('\n');
  const b = afterText === '' ? [] : afterText.split('\n');

  // Trim identical prefix and suffix lines first to keep DP matrix minimal
  let prefix = 0;
  const minLen = Math.min(a.length, b.length);
  while (prefix < minLen && a[prefix] === b[prefix]) {
    prefix += 1;
  }

  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const lines: DiffLine[] = [];
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  for (let p = 0; p < prefix; p += 1) {
    lines.push({ kind: 'context', oldLine: p + 1, newLine: p + 1, text: a[p] ?? '' });
    unchanged += 1;
  }

  const midA = a.slice(prefix, a.length - suffix);
  const midB = b.slice(prefix, b.length - suffix);
  const m = midA.length;
  const n = midB.length;
  let oldNum = prefix + 1;
  let newNum = prefix + 1;

  if (m * n > maxDpCells) {
    // Fallback cleanly for huge manifests to avoid large DP memory spikes
    for (let i = 0; i < m; i += 1) {
      lines.push({ kind: 'del', oldLine: oldNum, text: midA[i] ?? '' });
      oldNum += 1;
      removed += 1;
    }
    for (let j = 0; j < n; j += 1) {
      lines.push({ kind: 'add', newLine: newNum, text: midB[j] ?? '' });
      newNum += 1;
      added += 1;
    }
  } else if (m > 0 || n > 0) {
    const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i = m - 1; i >= 0; i -= 1) {
      const row = dp[i]!;
      const nextRow = dp[i + 1]!;
      for (let j = n - 1; j >= 0; j -= 1) {
        if (midA[i] === midB[j]) {
          row[j] = (nextRow[j + 1] ?? 0) + 1;
        } else {
          row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (midA[i] === midB[j]) {
        lines.push({ kind: 'context', oldLine: oldNum, newLine: newNum, text: midA[i] ?? '' });
        i += 1;
        j += 1;
        oldNum += 1;
        newNum += 1;
        unchanged += 1;
      } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
        lines.push({ kind: 'del', oldLine: oldNum, text: midA[i] ?? '' });
        i += 1;
        oldNum += 1;
        removed += 1;
      } else {
        lines.push({ kind: 'add', newLine: newNum, text: midB[j] ?? '' });
        j += 1;
        newNum += 1;
        added += 1;
      }
    }

    while (i < m) {
      lines.push({ kind: 'del', oldLine: oldNum, text: midA[i] ?? '' });
      i += 1;
      oldNum += 1;
      removed += 1;
    }
    while (j < n) {
      lines.push({ kind: 'add', newLine: newNum, text: midB[j] ?? '' });
      j += 1;
      newNum += 1;
      added += 1;
    }
  }

  for (let s = 0; s < suffix; s += 1) {
    const idxA = a.length - suffix + s;
    const idxB = b.length - suffix + s;
    lines.push({ kind: 'context', oldLine: idxA + 1, newLine: idxB + 1, text: a[idxA] ?? '' });
    unchanged += 1;
  }

  return { lines, stats: { added, removed, unchanged } };
}

export interface DiffViewOptions {
  before: string;
  after: string;
  beforeLabel?: string;
  afterLabel?: string;
  mode?: 'unified' | 'side-by-side';
}

export class DiffView {
  public readonly element: HTMLDivElement;
  private mode: 'unified' | 'side-by-side';
  private before: string;
  private after: string;
  private readonly beforeLabel: string;
  private readonly afterLabel: string;

  constructor(options: DiffViewOptions) {
    this.before = options.before;
    this.after = options.after;
    this.beforeLabel = options.beforeLabel ?? 'Live';
    this.afterLabel = options.afterLabel ?? 'Draft';
    this.mode = options.mode ?? 'unified';
    this.element = h('div', { className: 'k8s-diff-view', dataset: { mode: this.mode } });
    this.render();
  }

  public getMode(): 'unified' | 'side-by-side' {
    return this.mode;
  }

  public setMode(mode: 'unified' | 'side-by-side'): void {
    this.mode = mode;
    this.element.dataset.mode = mode;
    this.render();
  }

  public update(before: string, after: string): void {
    this.before = before;
    this.after = after;
    this.render();
  }

  private render(): void {
    clear(this.element);
    const { lines, stats } = computeLineDiff(this.before, this.after);

    const header = h(
      'div',
      { className: 'k8s-diff-header' },
      h(
        'div',
        { className: 'k8s-diff-stats' },
        h('span', { className: 'k8s-diff-stat-add' }, `+${stats.added}`),
        h('span', { className: 'k8s-diff-stat-del' }, `-${stats.removed}`),
        h('span', { className: 'k8s-muted-text' }, `${this.beforeLabel} → ${this.afterLabel}`)
      ),
      h(
        'div',
        { className: 'k8s-diff-mode-toggle', role: 'group', attrs: { 'aria-label': 'Diff layout mode' } },
        h(
          'button',
          {
            type: 'button',
            className: this.mode === 'unified' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
            attrs: { 'aria-pressed': String(this.mode === 'unified') },
            onClick: () => this.setMode('unified'),
          },
          'Unified'
        ),
        h(
          'button',
          {
            type: 'button',
            className: this.mode === 'side-by-side' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
            attrs: { 'aria-pressed': String(this.mode === 'side-by-side') },
            onClick: () => this.setMode('side-by-side'),
          },
          'Side-by-side'
        )
      )
    );

    const body = h('div', {
      className: `k8s-diff-body k8s-code-pane k8s-diff-${this.mode}`,
      dir: 'ltr',
    });

    if (this.mode === 'unified') {
      for (const line of lines) {
        const marker = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' ';
        body.appendChild(
          h(
            'div',
            { className: `k8s-diff-row k8s-diff-row-${line.kind}` },
            h('span', { className: 'k8s-diff-ln' }, line.oldLine !== undefined ? String(line.oldLine) : ''),
            h('span', { className: 'k8s-diff-ln' }, line.newLine !== undefined ? String(line.newLine) : ''),
            h('span', { className: 'k8s-diff-marker' }, marker),
            h('span', { className: 'k8s-diff-code' }, line.text)
          )
        );
      }
    } else {
      const leftPane = h('div', { className: 'k8s-diff-side' });
      const rightPane = h('div', { className: 'k8s-diff-side' });

      for (const line of lines) {
        if (line.kind === 'context') {
          leftPane.appendChild(
            h(
              'div',
              { className: 'k8s-diff-row k8s-diff-row-context' },
              h('span', { className: 'k8s-diff-ln' }, String(line.oldLine ?? '')),
              h('span', { className: 'k8s-diff-code' }, line.text)
            )
          );
          rightPane.appendChild(
            h(
              'div',
              { className: 'k8s-diff-row k8s-diff-row-context' },
              h('span', { className: 'k8s-diff-ln' }, String(line.newLine ?? '')),
              h('span', { className: 'k8s-diff-code' }, line.text)
            )
          );
        } else if (line.kind === 'del') {
          leftPane.appendChild(
            h(
              'div',
              { className: 'k8s-diff-row k8s-diff-row-del' },
              h('span', { className: 'k8s-diff-ln' }, String(line.oldLine ?? '')),
              h('span', { className: 'k8s-diff-code' }, line.text)
            )
          );
          rightPane.appendChild(
            h('div', { className: 'k8s-diff-row k8s-diff-row-empty' }, h('span', { className: 'k8s-diff-ln' }, ''), h('span', { className: 'k8s-diff-code' }, ''))
          );
        } else {
          leftPane.appendChild(
            h('div', { className: 'k8s-diff-row k8s-diff-row-empty' }, h('span', { className: 'k8s-diff-ln' }, ''), h('span', { className: 'k8s-diff-code' }, ''))
          );
          rightPane.appendChild(
            h(
              'div',
              { className: 'k8s-diff-row k8s-diff-row-add' },
              h('span', { className: 'k8s-diff-ln' }, String(line.newLine ?? '')),
              h('span', { className: 'k8s-diff-code' }, line.text)
            )
          );
        }
      }

      body.appendChild(leftPane);
      body.appendChild(rightPane);
    }

    this.element.appendChild(header);
    this.element.appendChild(body);
  }
}

/* -------------------------------------------------------------------------- */
/* EmptyState & ErrorState                                                    */
/* -------------------------------------------------------------------------- */

export interface StateCardOptions {
  icon?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function createEmptyState(options: StateCardOptions): HTMLDivElement {
  return h(
    'div',
    { className: 'k8s-state-card' },
    createIcon(options.icon ?? 'info', 'k8s-state-icon', 22),
    h('div', { className: 'k8s-state-title' }, options.title),
    options.description ? h('p', { className: 'k8s-state-desc' }, options.description) : null,
    options.actionLabel && options.onAction
      ? h(
          'button',
          {
            type: 'button',
            className: 'k8s-btn k8s-btn-primary',
            onClick: options.onAction,
          },
          options.actionLabel
        )
      : null
  );
}

export function createErrorState(options: StateCardOptions): HTMLDivElement {
  return h(
    'div',
    { className: 'k8s-state-card k8s-state-card-error', role: 'alert' },
    createIcon(options.icon ?? 'status-error', 'k8s-state-icon k8s-tone-error', 22),
    h('div', { className: 'k8s-state-title' }, options.title),
    options.description ? h('p', { className: 'k8s-state-desc' }, options.description) : null,
    options.actionLabel && options.onAction
      ? h(
          'button',
          {
            type: 'button',
            className: 'k8s-btn',
            onClick: options.onAction,
          },
          options.actionLabel
        )
      : null
  );
}
