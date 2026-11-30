import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { Window } from 'happy-dom';
import type { OrcaFrameApi } from 'orca/frame';
import type { Disposable, EditorTypography, ThemeChangeEvent } from 'orca/host';
import {
  DEFAULT_PLUGIN_SETTINGS,
  MAX_REQUEST_BYTES,
  errorResponse,
  okResponse,
  type BootstrapPayload,
  type OperationRequestInput,
  type StreamEventPayload,
} from '../src/protocol.ts';
import { interpolateMessage, resolveLocale, t } from '../src/shared/i18n.ts';
import type {
  ClusterInfoDto,
  ConfigKeyDataDto,
  EventsQueryResponse,
  ExplainResultDto,
  PodLogsStartResponse,
  PodLogsTargetsResponse,
  ResourceDescribeDto,
  ResourceDocumentDto,
  WatchItemDto,
} from '../src/shared/inspect-types.ts';
import type { ExplorerNodeDto, NodeInfoSummary, TreeBranchResponse } from '../src/shared/tree-types.ts';
import { PanelBridge } from '../src/panel/bridge.ts';
import {
  applyColorScheme,
  applyEditorTypography,
  applyLocaleDirection,
  mountPanelApp,
} from '../src/panel/main.ts';
import { openConfirmDialog, openEditorDialog, Modal } from '../src/panel/ui/dialog.ts';
import { openAddKeyDialog, openDeleteResourceDialog, openScaleDialog } from '../src/panel/views/mutation-dialogs.ts';
import {
  openDashboardLauncher,
  openExecDialog,
  openPortForwardDialog,
  parseExecCommandArgs,
} from '../src/panel/views/session-dialogs.ts';
import { h } from '../src/panel/ui/dom.ts';
import { renderHighlightedCode } from '../src/panel/ui/highlight.ts';
import { InspectorPane } from '../src/panel/views/inspector-pane.ts';
import { computeLineDiff, DiffView, Table, Tabs, ToastManager } from '../src/panel/ui/primitives.ts';
import { SplitView } from '../src/panel/ui/split-view.ts';
import { computeFlippedPosition, Tree, type TreeNodeData } from '../src/panel/ui/tree.ts';

let domWindow: Window;

function installDom(): void {
  domWindow = new Window({ url: 'https://orca-plugin-frame.local/panel.html', width: 1024, height: 768 });
  const g = globalThis as Record<string, unknown>;
  g.window = domWindow;
  g.document = domWindow.document;
  g.HTMLElement = domWindow.HTMLElement;
  g.HTMLInputElement = domWindow.HTMLInputElement;
  g.HTMLTextAreaElement = domWindow.HTMLTextAreaElement;
  g.HTMLButtonElement = domWindow.HTMLButtonElement;
  g.Element = domWindow.Element;
  g.Node = domWindow.Node;
  g.Event = domWindow.Event;
  g.MouseEvent = domWindow.MouseEvent;
  g.KeyboardEvent = domWindow.KeyboardEvent;
  g.PointerEvent = domWindow.PointerEvent;
  g.CSS = { escape: (val: string) => val };
}

function teardownDom(): void {
  domWindow.close();
}

function dispatchKey(target: EventTarget, key: string, opts?: { shiftKey?: boolean }): void {
  const ev = new domWindow.KeyboardEvent('keydown', { key, bubbles: true, shiftKey: opts?.shiftKey });
  target.dispatchEvent(ev as unknown as Event);
}

function dispatchInput(target: EventTarget): void {
  const ev = new domWindow.Event('input', { bubbles: true });
  target.dispatchEvent(ev as unknown as Event);
}

function createSampleTreeNodes(): TreeNodeData[] {
  return [
    {
      id: 'ctx-dev',
      label: 'dev-cluster',
      description: 'active',
      tooltip: 'Context dev-cluster (https://127.0.0.1:6443)',
      icon: 'cluster',
      tone: 'ready',
      expandable: true,
      expanded: true,
      children: [
        {
          id: 'grp-workloads',
          label: 'Workloads',
          icon: 'workload',
          expandable: true,
          expanded: false,
          children: [
            { id: 'pod-web-1', label: 'web-1', description: 'Running', icon: 'pod', tone: 'ready' },
            { id: 'pod-api-2', label: 'api-2', description: 'CrashLoop', icon: 'pod', tone: 'error', state: 'failed' },
          ],
        },
        {
          id: 'grp-empty',
          label: 'Storage',
          icon: 'storage',
          expandable: true,
          expanded: false,
          state: 'empty',
        },
        {
          id: 'grp-loading',
          label: 'Custom Resources',
          icon: 'crd',
          expandable: true,
          expanded: false,
          state: 'loading',
        },
        {
          id: 'grp-stale',
          label: 'Helm Releases',
          icon: 'helm',
          state: 'stale',
        },
      ],
    },
  ];
}

describe('Panel UI Primitives & PanelBridge (happy-dom)', () => {
  beforeEach(() => {
    installDom();
  });

  afterEach(() => {
    teardownDom();
  });

  it('renders accessible Tree with ARIA roles, roving tabindex, keyboard navigation, states, and edge-flipped context menu', () => {
    const selected: string[] = [];
    const activated: string[] = [];
    const contextTriggered: string[] = [];

    const tree = new Tree({
      ariaLabel: 'Clusters',
      onSelect: (node) => selected.push(node.id),
      onActivate: (node) => activated.push(node.id),
      getContextActions: (node) => [
        {
          id: 'copy',
          label: `Copy ${node.label}`,
          icon: 'copy',
          onSelect: (n) => contextTriggered.push(n.id),
        },
      ],
    });
    document.body.appendChild(tree.element);
    tree.setNodes(createSampleTreeNodes());

    assert.equal(tree.element.getAttribute('role'), 'tree');
    const initialItems = tree.element.querySelectorAll<HTMLElement>('[role="treeitem"]');
    assert.equal(initialItems.length, 5);
    assert.equal(initialItems[0]?.getAttribute('aria-level'), '1');
    assert.equal(initialItems[0]?.getAttribute('aria-expanded'), 'true');
    assert.equal(initialItems[1]?.getAttribute('aria-level'), '2');
    assert.equal(initialItems[1]?.getAttribute('aria-expanded'), 'false');

    // Roving tabindex: exactly one item has tabindex=0
    const zeroTabItems = Array.from(initialItems).filter((el) => el.tabIndex === 0);
    assert.equal(zeroTabItems.length, 1);

    // ArrowDown moves focus from ctx-dev to grp-workloads
    dispatchKey(tree.element, 'ArrowDown');
    assert.equal(tree.getFocusedId(), 'grp-workloads');

    // ArrowRight expands grp-workloads
    dispatchKey(tree.element, 'ArrowRight');
    assert.equal(tree.isExpanded('grp-workloads'), true);
    assert.equal(tree.element.querySelectorAll('[role="treeitem"]').length, 7);

    // Second ArrowRight moves into first child pod-web-1
    dispatchKey(tree.element, 'ArrowRight');
    assert.equal(tree.getFocusedId(), 'pod-web-1');

    // Enter selects & activates pod-web-1
    dispatchKey(tree.element, 'Enter');
    assert.equal(tree.getSelectedId(), 'pod-web-1');
    assert.deepEqual(selected.slice(-1), ['pod-web-1']);
    assert.deepEqual(activated.slice(-1), ['pod-web-1']);

    // ArrowLeft moves back to parent grp-workloads, second ArrowLeft collapses it
    dispatchKey(tree.element, 'ArrowLeft');
    assert.equal(tree.getFocusedId(), 'grp-workloads');
    dispatchKey(tree.element, 'ArrowLeft');
    assert.equal(tree.isExpanded('grp-workloads'), false);

    // Loading / empty / failed / stale visual states
    tree.setExpanded('grp-loading', true);
    assert.ok(tree.element.querySelector('.k8s-tree-row-placeholder.k8s-tree-state-loading'));
    tree.setExpanded('grp-empty', true);
    assert.ok(tree.element.querySelector('.k8s-tree-row-placeholder.k8s-tree-state-empty'));
    assert.ok(tree.element.querySelector('.k8s-tree-state-stale'));

    // Edge-flipping context menu calculation & DOM interaction
    const flipped = computeFlippedPosition(780, 580, 200, 120, { width: 800, height: 600 });
    assert.equal(flipped.flippedX, true);
    assert.equal(flipped.flippedY, true);
    assert.ok(flipped.left + 200 <= 800);
    assert.ok(flipped.top + 120 <= 600);

    const rootNode = tree.getNodes()[0]!;
    tree.openContextMenuForNode(rootNode, 790, 590);
    const menuItem = document.querySelector<HTMLButtonElement>('[role="menuitem"]');
    assert.ok(menuItem);
    menuItem.click();
    assert.deepEqual(contextTriggered, ['ctx-dev']);
    assert.equal(document.querySelector('[role="menu"]'), null);

    // RTL context menu and tooltip use physical left coordinates (not insetInlineStart) and close on Tab
    document.documentElement.dir = 'rtl';
    tree.openContextMenuForNode(rootNode, 120, 140);
    const rtlMenu = document.querySelector<HTMLDivElement>('[role="menu"]')!;
    assert.equal(rtlMenu.style.left, '120px');
    assert.equal(rtlMenu.style.top, '140px');
    assert.equal(rtlMenu.style.insetInlineStart, '');
    dispatchKey(rtlMenu, 'Tab');
    assert.equal(document.querySelector('[role="menu"]'), null);

    const firstRowEl = tree.element.querySelector<HTMLElement>('[role="treeitem"]')!;
    tree.showTooltip('CRD tooltip', firstRowEl);
    const rtlTip = document.querySelector<HTMLDivElement>('[role="tooltip"]')!;
    assert.ok(rtlTip.style.left.endsWith('px'));
    assert.equal(rtlTip.style.insetInlineStart, '');
    tree.hideTooltip();
    document.documentElement.dir = 'ltr';

    // Keydown on a focused child button inside a tree row is ignored by tree keyboard handler
    const chevronBtn = firstRowEl.querySelector<HTMLButtonElement>('.k8s-tree-chevron')!;
    const activatedBefore = activated.length;
    dispatchKey(chevronBtn, 'Enter');
    assert.equal(activated.length, activatedBefore);

    // Double-click on chevron stops propagation so row does not toggle twice
    const expandedBefore = tree.isExpanded('ctx-dev');
    chevronBtn.dispatchEvent(new domWindow.MouseEvent('dblclick', { bubbles: true }) as unknown as Event);
    assert.equal(tree.isExpanded('ctx-dev'), expandedBefore);

    // Collapse All
    tree.collapseAll();
    assert.equal(tree.isExpanded('ctx-dev'), false);
    assert.equal(tree.element.querySelectorAll('[role="treeitem"]').length, 1);

    tree.dispose();
  });

  it('supports SplitView keyboard resize, clamping, RTL inversion, and mobile pane toggle', () => {
    const changes: number[] = [];
    const split = new SplitView({
      initialRatio: 0.3,
      minRatio: 0.2,
      maxRatio: 0.7,
      onRatioChange: (r) => changes.push(r),
    });
    document.body.appendChild(split.element);

    assert.equal(split.getRatio(), 0.3);
    assert.equal(split.divider.getAttribute('role'), 'separator');

    dispatchKey(split.divider, 'ArrowRight');
    assert.equal(split.getRatio(), 0.32);

    dispatchKey(split.divider, 'Home');
    assert.equal(split.getRatio(), 0.2);

    dispatchKey(split.divider, 'End');
    assert.equal(split.getRatio(), 0.7);

    // RTL reverses ArrowLeft/ArrowRight resize direction
    document.documentElement.dir = 'rtl';
    dispatchKey(split.divider, 'ArrowRight');
    assert.equal(split.getRatio(), 0.68);
    document.documentElement.dir = 'ltr';

    // Narrow mobile active pane switch
    split.setActivePane('secondary');
    assert.equal(split.getActivePane(), 'secondary');
    assert.equal(split.element.dataset.activePane, 'secondary');
    assert.ok(changes.length >= 4);

    split.dispose();
  });

  it('enforces Modal focus trap & Escape, ConfirmDialog exact-match gate, and EditorDialog validation', async () => {
    const trigger = h('button', { type: 'button' }, 'Open');
    document.body.appendChild(trigger);
    trigger.focus();

    // Basic Modal Tab focus trap, Escape & focus restoration
    const okBtn = h('button', { type: 'button', id: 'modal-ok-btn' }, 'OK');
    const modal = new Modal({
      title: 'Inspect',
      body: h('p', null, 'Details'),
      footer: [okBtn],
    });
    modal.open();
    assert.equal(modal.isOpen(), true);
    assert.equal(modal.dialog.getAttribute('role'), 'dialog');
    assert.equal(modal.dialog.getAttribute('aria-modal'), 'true');

    // Focus trap cycles from last button back to first close button on Tab, and wraps on Shift+Tab
    okBtn.focus();
    dispatchKey(modal.dialog, 'Tab');
    const closeBtn = modal.dialog.querySelector<HTMLButtonElement>('.k8s-icon-btn')!;
    assert.equal(document.activeElement, closeBtn);
    dispatchKey(modal.dialog, 'Tab', { shiftKey: true });
    assert.equal(document.activeElement, okBtn);

    dispatchKey(modal.dialog, 'Escape');
    assert.equal(modal.isOpen(), false);
    assert.equal(document.activeElement, trigger);

    // ConfirmDialog with requireExactMatch
    const { modal: confirmModal, promise: confirmPromise } = openConfirmDialog({
      title: 'Delete Pod',
      message: 'This action cannot be undone.',
      danger: true,
      requireExactMatch: 'web-1',
    });
    const confirmBtn = confirmModal.dialog.querySelector<HTMLButtonElement>('.k8s-btn-danger')!;
    const matchInput = confirmModal.dialog.querySelector<HTMLInputElement>('input')!;
    assert.equal(confirmBtn.disabled, true);

    matchInput.value = 'web-2';
    dispatchInput(matchInput);
    assert.equal(confirmBtn.disabled, true);

    matchInput.value = 'web-1';
    dispatchInput(matchInput);
    assert.equal(confirmBtn.disabled, false);

    confirmBtn.click();
    assert.equal(await confirmPromise, true);

    // EditorDialog validation
    const { modal: editModal, promise: editPromise } = openEditorDialog({
      title: 'Edit Manifest',
      initialValue: 'kind: Pod',
      validate: (val) => (val.includes('apiVersion:') ? null : 'apiVersion is required'),
    });
    const textarea = editModal.dialog.querySelector<HTMLTextAreaElement>('textarea')!;
    const saveBtn = editModal.dialog.querySelector<HTMLButtonElement>('.k8s-btn-primary')!;
    const errBanner = editModal.dialog.querySelector<HTMLDivElement>('.k8s-form-error')!;

    saveBtn.click();
    assert.equal(errBanner.hidden, false);
    assert.equal(editModal.isOpen(), true);

    textarea.value = 'apiVersion: v1\nkind: Pod';
    dispatchInput(textarea);
    saveBtn.click();
    assert.equal(await editPromise, 'apiVersion: v1\nkind: Pod');
  });

  it('supports Tabs, sortable Table, ToastManager, and unified/side-by-side DiffView', () => {
    // Tabs
    const tabChanges: string[] = [];
    const tabs = new Tabs(
      [
        { id: 'overview', label: 'Overview', render: () => h('div', null, 'Overview content') },
        { id: 'events', label: 'Events', badge: '2', render: () => h('div', null, 'Events content') },
      ],
      'overview',
      (id) => tabChanges.push(id)
    );
    document.body.appendChild(tabs.element);
    assert.equal(tabs.getActiveId(), 'overview');
    const firstTab = tabs.element.querySelector<HTMLButtonElement>('[role="tab"]')!;
    dispatchKey(firstTab, 'ArrowRight');
    assert.equal(tabs.getActiveId(), 'events');
    assert.deepEqual(tabChanges, ['events']);

    // Table sorting & selection (including focus restoration on keyboard Enter)
    const selectedRows: string[] = [];
    const table = new Table<{ name: string; restarts: number }>({
      ariaLabel: 'Pods',
      columns: [
        { key: 'name', label: 'Name', sortable: true, getValue: (r) => r.name },
        { key: 'restarts', label: 'Restarts', sortable: true, align: 'end', getValue: (r) => r.restarts },
      ],
      getRowId: (r) => r.name,
      onRowSelect: (r) => selectedRows.push(r.name),
    });
    document.body.appendChild(table.element);
    table.setRows([
      { name: 'zeta', restarts: 1 },
      { name: 'alpha', restarts: 5 },
    ]);
    table.sortBy('name');
    const firstCell = table.element.querySelector('tbody tr td');
    assert.equal(firstCell?.textContent, 'alpha');
    const firstRow = table.element.querySelector<HTMLTableRowElement>('tbody tr')!;
    firstRow.focus();
    dispatchKey(firstRow, 'Enter');
    assert.deepEqual(selectedRows, ['alpha']);
    const activeRow = document.activeElement as HTMLElement | null;
    assert.equal(activeRow?.dataset.rowId, 'alpha');

    // ToastManager
    const toasts = new ToastManager();
    document.body.appendChild(toasts.element);
    const toastId = toasts.show({ message: 'Refreshed', tone: 'success', durationMs: 0 });
    assert.equal(toasts.element.querySelectorAll('.k8s-toast').length, 1);
    toasts.dismiss(toastId);
    assert.equal(toasts.element.querySelectorAll('.k8s-toast').length, 0);

    // DiffView + DP cap fallback
    const diffResult = computeLineDiff('replicas: 1\nimage: nginx:1.25', 'replicas: 3\nimage: nginx:1.25');
    assert.equal(diffResult.stats.added, 1);
    assert.equal(diffResult.stats.removed, 1);
    assert.equal(diffResult.stats.unchanged, 1);

    const cappedFallback = computeLineDiff('head\na\nb\ntail', 'head\nx\ny\ntail', 1);
    assert.equal(cappedFallback.stats.unchanged, 2);
    assert.equal(cappedFallback.stats.removed, 2);
    assert.equal(cappedFallback.stats.added, 2);

    const diffView = new DiffView({
      before: 'replicas: 1\nimage: nginx:1.25',
      after: 'replicas: 3\nimage: nginx:1.25',
    });
    assert.equal(diffView.getMode(), 'unified');
    assert.equal(diffView.element.querySelectorAll('.k8s-diff-row-add').length, 1);
    assert.equal(diffView.element.querySelectorAll('.k8s-diff-row-del').length, 1);

    diffView.setMode('side-by-side');
    assert.equal(diffView.getMode(), 'side-by-side');
    assert.equal(diffView.element.querySelectorAll('.k8s-diff-side').length, 2);
  });

  it('enforces PanelBridge 60 KiB guard, generation suppression, identityEpoch reset, and host feature detection', async () => {
    let requestCalls = 0;
    const pendingResolvers: Array<(value: unknown) => void> = [];

    const mockOrca = {
      api: { major: 1, minor: 10 },
      locale: 'en-US',
      host: {
        has: () => false,
        call: async () => undefined,
      },
      plugin: {
        request: async (_name: string, _input: unknown) => {
          requestCalls += 1;
          return new Promise((resolve) => {
            pendingResolvers.push(resolve);
          });
        },
        on: () => ({ dispose: () => {} }),
      },
      storage: {} as OrcaFrameApi['storage'],
      settings: {} as OrcaFrameApi['settings'],
      on: () => ({ dispose: () => {} }),
    } as unknown as OrcaFrameApi;

    const bridge = new PanelBridge(mockOrca);

    // 1. Over-budget request (> 60 KiB) rejected locally without calling IPC
    const oversized = 'x'.repeat(MAX_REQUEST_BYTES + 256);
    const overRes = await bridge.op({ op: 'manifest.apply', params: { yaml: oversized } });
    assert.equal(overRes.stale, false);
    assert.equal(overRes.response.ok, false);
    if (!overRes.response.ok) {
      assert.equal(overRes.response.error.code, 'TOO_LARGE');
    }
    assert.equal(requestCalls, 0);

    // 2. Generation-based stale-response guard
    const firstReq = bridge.op({ op: 'pods.list' }, { scope: 'pods' });
    const secondReq = bridge.op({ op: 'pods.list' }, { scope: 'pods' });
    assert.equal(requestCalls, 2);

    pendingResolvers[1]?.(okResponse({ items: ['fresh'] }, 'k8s-epoch-1'));
    pendingResolvers[0]?.(okResponse({ items: ['stale'] }, 'k8s-epoch-1'));

    const [res1, res2] = await Promise.all([firstReq, secondReq]);
    assert.equal(res1.stale, true);
    assert.equal(res2.stale, false);
    assert.equal(res2.response.ok, true);

    // 3. Global bumpGeneration() and resetBoundary() invalidate unbound/pre-epoch in-flight requests
    const preEpochReq = bridge.op({ op: 'events.list' }, { scope: 'events', bindEpoch: false });
    bridge.bumpGeneration();
    pendingResolvers[2]?.(okResponse({ items: ['late'] }, 'k8s-epoch-1'));
    const preEpochRes = await preEpochReq;
    assert.equal(preEpochRes.stale, true);

    const epochTransitions: Array<[string | undefined, string | undefined]> = [];
    bridge.onEpochChange((next, prev) => epochTransitions.push([prev, next]));

    const inFlight = bridge.op({ op: 'nodes.list' }, { scope: 'nodes', bindEpoch: false });
    bridge.resetBoundary('k8s-epoch-2');
    pendingResolvers[3]?.(okResponse({ items: [] }, 'k8s-epoch-1'));

    const afterReset = await inFlight;
    assert.equal(afterReset.stale, true);
    assert.equal(bridge.getIdentityEpoch(), 'k8s-epoch-2');
    assert.deepEqual(epochTransitions, [['k8s-epoch-1', 'k8s-epoch-2']]);

    // 4. updateSettings() adopts a rotated identityEpoch and notifies listeners
    const settingsReq = bridge.updateSettings({ kubeconfigPath: '/synthetic/kubeconfig' });
    pendingResolvers[4]?.(okResponse({ ...DEFAULT_PLUGIN_SETTINGS, kubeconfigPath: '/synthetic/kubeconfig' }, 'k8s-epoch-3'));
    const settingsRes = await settingsReq;
    assert.equal(settingsRes.stale, false);
    assert.equal(settingsRes.response.ok, true);
    assert.equal(bridge.getIdentityEpoch(), 'k8s-epoch-3');
    assert.deepEqual(epochTransitions.slice(-1), [['k8s-epoch-2', 'k8s-epoch-3']]);

    // 5. Feature-detected shell/files graceful degradation in browser mode
    assert.equal(bridge.canOpenExternal(), false);
    assert.equal(await bridge.openExternal('https://example.com'), false);
    assert.equal(bridge.canSaveAs(), false);
    assert.equal(await bridge.saveAs({ data: 'kind: Pod' }), false);
  });

  it('mounts panel app with theme, typography, RTL locale sync, and worker bootstrap', async () => {
    const themeHandlers = new Set<(e: ThemeChangeEvent) => void>();
    const typoHandlers = new Set<(e: EditorTypography) => void>();

    const mockBootstrap: BootstrapPayload = {
      pluginVersion: '1.0.0',
      apiVersion: { major: 1, minor: 10 },
      identityEpoch: 'k8s-boot-01',
      settings: { ...DEFAULT_PLUGIN_SETTINGS, readOnlyMode: true },
      contexts: [{ name: 'kind-local', namespace: 'default', isCurrent: true }],
      activeContext: 'kind-local',
      activeNamespace: 'default',
      warnings: [],
      capabilities: { statusBar: true, notifications: true },
    };

    const mockOrca = {
      api: { major: 1, minor: 10 },
      locale: 'ar-SA',
      host: {
        has: (method: string) => method === 'editor.readTypography',
        call: async () => ({ fontFamily: 'JetBrains Mono', fontSize: 13, lineHeight: 1.6, fontLigatures: false }),
      },
      plugin: {
        request: async () => okResponse(mockBootstrap, mockBootstrap.identityEpoch),
        on: (): Disposable => ({ dispose: () => {} }),
      },
      storage: {} as OrcaFrameApi['storage'],
      settings: {} as OrcaFrameApi['settings'],
      on: (event: string, handler: (payload: unknown) => void): Disposable => {
        if (event === 'theme') themeHandlers.add(handler as (e: ThemeChangeEvent) => void);
        if (event === 'editor.typography.changed') typoHandlers.add(handler as (e: EditorTypography) => void);
        return { dispose: () => {} };
      },
    } as unknown as OrcaFrameApi;

    const appRoot = h('div', { id: 'app', className: 'k8s-root' });
    document.body.appendChild(appRoot);

    const handle = mountPanelApp(appRoot, mockOrca);
    await handle.refresh(false);

    // RTL locale applied
    assert.equal(document.documentElement.dir, 'rtl');
    assert.equal(document.documentElement.lang, 'ar-SA');

    // Theme switching updates html.light / html.dark without clearing nodes
    for (const fn of themeHandlers) fn({ colorScheme: 'light' });
    assert.equal(document.documentElement.classList.contains('light'), true);
    assert.equal(document.documentElement.classList.contains('dark'), false);

    applyColorScheme('dark');
    assert.equal(document.documentElement.classList.contains('dark'), true);

    // Typography synced
    applyEditorTypography({ fontFamily: 'Fira Code', fontSize: 14, lineHeight: 1.55, fontLigatures: true });
    assert.equal(document.documentElement.style.getPropertyValue('--k8s-code-font'), 'Fira Code');
    assert.equal(document.documentElement.style.getPropertyValue('--k8s-code-size'), '14px');

    applyLocaleDirection('en-US');
    assert.equal(document.documentElement.dir, 'ltr');

    // Explorer rendered active context + 8 ordered VS Code Kubernetes 1.4.1 groups
    const rows = Array.from(appRoot.querySelectorAll<HTMLElement>('[role="treeitem"] .k8s-tree-label')).map(
      (el) => el.textContent
    );
    assert.deepEqual(rows, [
      'kind-local',
      'Namespaces',
      'Nodes',
      'Workloads',
      'Network',
      'Storage',
      'Configuration',
      'Custom Resources',
      'Helm Releases',
    ]);

    handle.dispose();
  });

  it('supports ClustersExplorer lazy expansion, Refresh Branch, Collapse All, Copy Name, Show Info, Load more, storage ratio, and zh-CN i18n preserving English group names', async () => {
    // 1. i18n single-pass opaque interpolation & locale resolution
    assert.equal(resolveLocale('zh-CN'), 'zh-CN');
    assert.equal(resolveLocale('zh-Hans'), 'zh-CN');
    assert.equal(resolveLocale('en-US'), 'en');
    assert.equal(
      interpolateMessage('Copied "{0}" with {1}', ['{1}', 'safe']),
      'Copied "{1}" with safe',
      'Interpolation must be strictly single-pass opaque'
    );
    assert.equal(t('zh-CN', 'toolbar.refreshExplorer'), '刷新浏览器');
    assert.equal(t('en-US', 'toolbar.refreshExplorer'), 'Refresh Explorer');

    // Mock execCommand('copy') to capture copied raw text
    let copiedText = '';
    (document as unknown as { execCommand: (cmd: string) => boolean }).execCommand = (cmd: string) => {
      if (cmd === 'copy') {
        const active = document.activeElement as HTMLTextAreaElement | null;
        copiedText = active?.value ?? '';
        return true;
      }
      return false;
    };

    const storageMap = new Map<string, unknown>([['ui.splitRatio', 0.42]]);
    let nsFetchCount = 0;
    let depFetchCount = 0;

    const mockBootstrap: BootstrapPayload = {
      pluginVersion: '1.0.0',
      apiVersion: { major: 1, minor: 10 },
      identityEpoch: 'k8s-p1-ui-01',
      settings: { ...DEFAULT_PLUGIN_SETTINGS },
      contexts: [
        { name: 'dev-ctx', namespace: 'default', isCurrent: true, server: 'https://127.0.0.1:6443' },
        { name: 'inactive-ctx', namespace: 'prod', isCurrent: false, server: 'https://127.0.0.1:6444' },
      ],
      activeContext: 'dev-ctx',
      activeNamespace: 'default',
      warnings: [],
      kubeconfigWarnings: [{ code: 'KUBECONFIG_MISSING', message: 'Optional config missing' }],
      capabilities: { statusBar: true, notifications: true },
    };

    const mockOrca = {
      api: { major: 1, minor: 10 },
      locale: 'zh-CN',
      host: { has: () => false, call: async () => undefined },
      plugin: {
        request: async (name: string, input: unknown) => {
          if (name === 'k8s:bootstrap') {
            return okResponse(mockBootstrap, mockBootstrap.identityEpoch);
          }
          if (name === 'k8s:op') {
            const req = input as OperationRequestInput;
            if (req.op === 'clusters.getChildren') {
              const p = req.params ?? {};
              if (p.nodeKind === 'group' && (p.resource as { groupKey?: string })?.groupKey === 'namespaces') {
                nsFetchCount += 1;
                const branch: TreeBranchResponse = {
                  nodes: [
                    {
                      id: 'dev-ctx:namespace:default',
                      kind: 'namespace',
                      label: '* default',
                      copyValue: 'default',
                      icon: 'namespace',
                      tone: 'ready',
                      expandable: false,
                      context: 'dev-ctx',
                      namespace: 'default',
                      resource: { kind: 'Namespace', name: 'default' },
                      actions: ['copy-name', 'show-info'],
                    },
                  ],
                  fetchedAt: Date.now(),
                };
                return okResponse(branch, mockBootstrap.identityEpoch);
              }
              if (p.nodeKind === 'group' && (p.resource as { groupKey?: string })?.groupKey === 'workloads') {
                const branch: TreeBranchResponse = {
                  nodes: [
                    {
                      id: 'dev-ctx:subgroup:deployments',
                      kind: 'subgroup',
                      label: 'Deployments',
                      copyValue: 'Deployments',
                      icon: 'deployment',
                      expandable: true,
                      context: 'dev-ctx',
                      namespace: 'default',
                      resource: { subgroupKey: 'deployments' },
                      actions: ['refresh-branch', 'show-info'],
                    },
                  ],
                  fetchedAt: Date.now(),
                };
                return okResponse(branch, mockBootstrap.identityEpoch);
              }
              if (p.nodeKind === 'subgroup' && (p.resource as { subgroupKey?: string })?.subgroupKey === 'deployments') {
                depFetchCount += 1;
                const branch: TreeBranchResponse = {
                  nodes: [
                    {
                      id: 'dev-ctx:deployment:default:web',
                      kind: 'deployment',
                      label: 'web',
                      copyValue: 'web',
                      icon: 'status-ready',
                      tone: 'ready',
                      expandable: true,
                      context: 'dev-ctx',
                      namespace: 'default',
                      resource: { kind: 'Deployment', name: 'web', namespace: 'default' },
                      actions: ['refresh-branch', 'copy-name', 'show-info'],
                    },
                  ],
                  fetchedAt: Date.now(),
                };
                return okResponse(branch, mockBootstrap.identityEpoch);
              }
              if (p.nodeKind === 'group' && (p.resource as { groupKey?: string })?.groupKey === 'custom-resources') {
                const branch: TreeBranchResponse = {
                  nodes: [
                    {
                      id: 'dev-ctx:crd-inst:w-1',
                      kind: 'crd-instance',
                      label: 'w-1',
                      copyValue: 'w-1',
                      icon: 'crd',
                      expandable: false,
                      context: 'dev-ctx',
                      actions: ['copy-name', 'show-info'],
                    },
                    {
                      id: 'dev-ctx:load-more:widgets',
                      kind: 'load-more',
                      label: 'Load more...',
                      copyValue: '',
                      icon: 'more',
                      expandable: false,
                      context: 'dev-ctx',
                      cursor: {
                        token: 'p2',
                        group: 'alpha.example.io',
                        version: 'v1',
                        plural: 'widgets',
                        crdName: 'widgets.alpha.example.io',
                        namespaced: true,
                        namespace: 'default',
                        crdUid: 'u1',
                        crdResourceVersion: '100',
                        listResourceVersion: '900',
                        queryKey: 'q1',
                        expiresAt: Date.now() + 60_000,
                      },
                      actions: ['load-more'],
                    },
                  ],
                  fetchedAt: Date.now(),
                };
                return okResponse(branch, mockBootstrap.identityEpoch);
              }
              if (p.nodeKind === 'load-more') {
                const branch: TreeBranchResponse = {
                  nodes: [
                    {
                      id: 'dev-ctx:crd-inst:w-2',
                      kind: 'crd-instance',
                      label: 'w-2',
                      copyValue: 'w-2',
                      icon: 'crd',
                      expandable: false,
                      context: 'dev-ctx',
                      actions: ['copy-name', 'show-info'],
                    },
                  ],
                  fetchedAt: Date.now(),
                };
                return okResponse(branch, mockBootstrap.identityEpoch);
              }
            }
            if (req.op === 'clusters.getNodeInfo') {
              const info: NodeInfoSummary = {
                nodeId: String(req.params?.nodeId ?? ''),
                nodeKind: 'namespace',
                title: 'default',
                subtitle: 'Namespace',
                fields: [
                  { label: 'Context', labelKey: 'info.fieldContext', value: 'dev-ctx', mono: true },
                  { label: 'Name', labelKey: 'info.fieldName', value: 'default', mono: true },
                ],
                warnings: ['Secret values are never exposed in tree listings.'],
                warningKeys: ['info.secretValuesHidden'],
              };
              return okResponse(info, mockBootstrap.identityEpoch);
            }
          }
          return okResponse({}, mockBootstrap.identityEpoch);
        },
        on: (): Disposable => ({ dispose: () => {} }),
      },
      storage: {
        get: async <T>(k: string) => storageMap.get(k) as T | undefined,
        set: async (k: string, v: unknown) => {
          storageMap.set(k, v);
        },
        delete: async (k: string) => {
          storageMap.delete(k);
        },
        keys: async () => [...storageMap.keys()],
        onDidChange: (): Disposable => ({ dispose: () => {} }),
      },
      settings: {} as OrcaFrameApi['settings'],
      on: (): Disposable => ({ dispose: () => {} }),
    } as unknown as OrcaFrameApi;

    const appRoot = h('div', { id: 'app', className: 'k8s-root' });
    document.body.appendChild(appRoot);

    const handle = mountPanelApp(appRoot, mockOrca);
    await handle.refresh(false);
    await new Promise((r) => setTimeout(r, 10));

    // SplitView restored persisted ratio from storage:own and persists updates
    assert.equal(handle.splitView.getRatio(), 0.42);
    handle.splitView.setRatio(0.36);
    assert.equal(storageMap.get('ui.splitRatio'), 0.36);

    // zh-CN chrome localized, while all 8 Clusters group names remain exact English
    const refreshBtn = appRoot.querySelector<HTMLButtonElement>('.k8s-header button[aria-label="刷新浏览器"]');
    assert.ok(refreshBtn, 'Header toolbar should be localized in zh-CN');
    const labels = Array.from(appRoot.querySelectorAll<HTMLElement>('[role="treeitem"] .k8s-tree-label')).map(
      (el) => el.textContent
    );
    assert.deepEqual(labels, [
      'dev-ctx',
      'Namespaces',
      'Nodes',
      'Workloads',
      'Network',
      'Storage',
      'Configuration',
      'Custom Resources',
      'Helm Releases',
      'inactive-ctx',
    ]);

    // Inactive context has no Refresh Branch action
    const inactiveRow = appRoot.querySelector<HTMLElement>('[data-node-id="context:inactive-ctx"]')!;
    assert.equal(inactiveRow.getAttribute('aria-expanded'), null);
    assert.equal(inactiveRow.querySelector('button[aria-label="刷新分支"]'), null);

    // Lazy expand Namespaces -> '* default', Copy Name copies raw 'default' (not '* default')
    handle.tree.setExpanded('dev-ctx:group:namespaces', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(nsFetchCount, 1);

    const nsRow = appRoot.querySelector<HTMLElement>('[data-node-id="dev-ctx:namespace:default"]')!;
    assert.ok(nsRow);
    assert.equal(nsRow.querySelector('.k8s-tree-label')?.textContent, '* default');
    assert.equal(nsRow.querySelector('button[aria-label="刷新分支"]'), null, 'Leaf node must not show Refresh Branch');

    const copyBtn = nsRow.querySelector<HTMLButtonElement>('button[aria-label="复制名称"]')!;
    assert.ok(copyBtn);
    copyBtn.click();
    assert.equal(copiedText, 'default');

    // Show Info renders localized zh-CN field labels & warning in secondary pane
    const infoBtn = nsRow.querySelector<HTMLButtonElement>('button[aria-label="显示信息"]')!;
    assert.ok(infoBtn);
    infoBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    const infoGridText = appRoot.querySelector('.k8s-info-grid')?.textContent ?? '';
    assert.ok(infoGridText.includes('dev-ctx'));
    assert.ok(infoGridText.includes('上下文'), 'Show Info fields must localize in zh-CN');
    assert.ok(infoGridText.includes('名称'), 'Show Info fields must localize in zh-CN');
    assert.ok(
      appRoot.querySelector('.k8s-info-warnings')?.textContent?.includes('树列表绝不展示 Secret 的值。'),
      'Show Info warning keys must localize in zh-CN'
    );

    // Refresh Branch on parent purges expanded child loadedNodeIds & expanded state so re-expanding child fetches fresh data
    handle.tree.setExpanded('dev-ctx:group:workloads', true);
    await new Promise((r) => setTimeout(r, 10));
    handle.tree.setExpanded('dev-ctx:subgroup:deployments', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(depFetchCount, 1);
    assert.ok(appRoot.querySelector('[data-node-id="dev-ctx:deployment:default:web"]'));

    await handle.explorer.refreshBranch('dev-ctx:group:workloads');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(handle.tree.isExpanded('dev-ctx:subgroup:deployments'), false, 'Descendant must collapse when parent refreshes');
    handle.tree.setExpanded('dev-ctx:subgroup:deployments', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(depFetchCount, 2, 'Re-expanding descendant after parent Refresh Branch must trigger a fresh load');

    // Refresh Branch forces fresh worker fetch
    await handle.explorer.refreshBranch('dev-ctx:group:namespaces');
    assert.equal(nsFetchCount, 2);

    // Refresh Explorer clears stale expandedIds so previously expanded groups do not render aria-expanded="true" with zero children
    await handle.refresh(true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(handle.tree.isExpanded('context:dev-ctx'), true);
    assert.equal(handle.tree.isExpanded('dev-ctx:group:namespaces'), false);
    const nsGroupRowAfterRefresh = appRoot.querySelector<HTMLElement>('[data-node-id="dev-ctx:group:namespaces"]')!;
    assert.equal(nsGroupRowAfterRefresh.getAttribute('aria-expanded'), 'false');
    handle.tree.setExpanded('dev-ctx:group:namespaces', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(nsFetchCount, 3, 'Expanding group after Refresh Explorer must trigger fresh fetch');

    // Load more replaces continuation node in place with next page
    handle.tree.setExpanded('dev-ctx:group:custom-resources', true);
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(appRoot.querySelector('[data-node-id="dev-ctx:load-more:widgets"]'));
    handle.tree.selectNode('dev-ctx:load-more:widgets');
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(appRoot.querySelector('[data-node-id="dev-ctx:load-more:widgets"]'), null);
    assert.ok(appRoot.querySelector('[data-node-id="dev-ctx:crd-inst:w-2"]'));

    // Collapse All collapses all expanded branches
    handle.explorer.collapseAll();
    assert.equal(handle.tree.isExpanded('context:dev-ctx'), false);

    handle.dispose();
  });

  it('renders safe DOM YAML/JSON highlighter and Phase 2 InspectorPane (Load UID-pin & draft guard, Secret mask/reveal, Logs filter/stream, Events, Watches, Explain, Cluster Info)', async () => {
    // 1. Safe DOM highlighter (YAML + JSON + XSS neutralization)
    const yamlEl = renderHighlightedCode({
      code: '# comment\napiVersion: v1\nreplicas: 3\nready: true\nnote: "<script>alert(1)</script>"',
      format: 'yaml',
      wrap: true,
    });
    assert.ok(yamlEl.classList.contains('is-wrap'));
    assert.equal(yamlEl.querySelectorAll('script').length, 0, 'Highlighter must never create raw HTML elements');
    assert.ok(yamlEl.querySelectorAll('.k8s-tok-key').length >= 4);
    assert.ok(yamlEl.querySelectorAll('.k8s-tok-num').length >= 1);
    assert.ok(yamlEl.querySelectorAll('.k8s-tok-bool').length >= 1);
    assert.ok(yamlEl.querySelectorAll('.k8s-tok-comment').length >= 1);

    const jsonEl = renderHighlightedCode({
      code: '{\n  "name": "web-1",\n  "count": 2,\n  "ready": false,\n  "empty": null\n}',
      format: 'json',
    });
    assert.ok(jsonEl.querySelectorAll('.k8s-tok-key').length >= 4);
    assert.ok(jsonEl.querySelectorAll('.k8s-tok-null').length >= 1);

    // 2. InspectorPane full interaction suite
    const streamHandlers = new Set<(payload: StreamEventPayload) => void>();
    const savedFiles: Array<{ suggestedName?: string; data: string }> = [];
    let simulateResourceChanged = false;

    const mockOrca = {
      api: { major: 1, minor: 10 },
      locale: 'en-US',
      host: { has: () => false, call: async () => undefined },
      files: {
        saveAs: async (opts: { suggestedName?: string; data: string }) => {
          savedFiles.push(opts);
          return true;
        },
      },
      plugin: {
        request: async (_name: string, input: unknown) => {
          const req = input as OperationRequestInput;
          if (req.op === 'inspect.load') {
            if (simulateResourceChanged && req.params?.expectedUid) {
              return errorResponse('RESOURCE_CHANGED', 'Pod UID changed', undefined, 'k8s-p2-ui');
            }
            const doc: ResourceDocumentDto = {
              context: 'dev-ctx',
              apiVersion: 'v1',
              kind: 'Pod',
              name: 'web-1',
              namespace: 'default',
              uid: 'pod-web-1',
              resourceVersion: '11',
              format: req.params?.format === 'json' ? 'json' : 'yaml',
              content: 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: web-1\n',
              yaml: 'apiVersion: v1\nkind: Pod\nmetadata:\n  name: web-1\n',
              json: '{\n  "apiVersion": "v1",\n  "kind": "Pod"\n}',
              maskedSecret: false,
              fetchedAt: Date.now(),
            };
            return okResponse(doc, 'k8s-p2-ui');
          }
          if (req.op === 'inspect.describe') {
            const desc: ResourceDescribeDto = {
              context: 'dev-ctx',
              kind: 'Pod',
              name: 'web-1',
              namespace: 'default',
              source: 'api',
              sections: [
                { id: 'metadata', title: 'Metadata', fields: [{ label: 'Name', value: 'web-1', mono: true }] },
              ],
              relatedEvents: [],
              fetchedAt: Date.now(),
            };
            return okResponse(desc, 'k8s-p2-ui');
          }
          if (req.op === 'inspect.loadConfigKey') {
            const keyData: ConfigKeyDataDto = {
              context: 'dev-ctx',
              kind: 'Secret',
              name: 'db-creds',
              namespace: 'default',
              key: 'password',
              state: 'value',
              value: 'MY_SUPER_SECRET_123',
              byteLength: 19,
              isSecret: true,
              encoding: 'utf8',
              fetchedAt: Date.now(),
            };
            return okResponse(keyData, 'k8s-p2-ui');
          }
          if (req.op === 'logs.targets') {
            const targets: PodLogsTargetsResponse = {
              pods: [
                {
                  name: 'web-1',
                  namespace: 'default',
                  uid: 'pod-web-1',
                  status: 'Running',
                  containers: [
                    { name: 'nginx', category: 'app' },
                    { name: 'init-db', category: 'init' },
                    { name: 'debugger', category: 'ephemeral' },
                  ],
                },
              ],
            };
            return okResponse(targets, 'k8s-p2-ui');
          }
          if (req.op === 'logs.start') {
            const started: PodLogsStartResponse = {
              sessionId: 'log-ui-1',
              podName: 'web-1',
              namespace: 'default',
              container: 'nginx',
              follow: true,
              seq: 1,
              lines: ['INFO server started', 'ERROR connection refused'],
              done: false,
              truncated: false,
            };
            return okResponse(started, 'k8s-p2-ui');
          }
          if (req.op === 'events.list') {
            const evRes: EventsQueryResponse = {
              context: 'dev-ctx',
              namespace: 'default',
              listResourceVersion: '800',
              events: [
                {
                  uid: 'ev-1',
                  name: 'web-1.1',
                  namespace: 'default',
                  type: 'Warning',
                  reason: 'BackOff',
                  message: 'Back-off restarting container',
                  count: 3,
                  sortTimestamp: Date.now(),
                  involvedKind: 'Pod',
                  involvedName: 'web-1',
                },
              ],
              fetchedAt: Date.now(),
            };
            return okResponse(evRes, 'k8s-p2-ui');
          }
          if (req.op === 'watch.add') {
            const item: WatchItemDto = {
              watchId: 'watch-ui-1',
              context: 'dev-ctx',
              targetKind: 'object',
              label: 'web-1 (default)',
              namespace: 'default',
              path: '/api/v1/namespaces/default/pods',
              resourceVersion: '800',
              status: 'active',
              eventCount: 0,
              startedAt: Date.now(),
            };
            return okResponse(item, 'k8s-p2-ui');
          }
          if (req.op === 'watch.delete') {
            return okResponse({ deleted: true }, 'k8s-p2-ui');
          }
          if (req.op === 'inspect.explain') {
            const exp: ExplainResultDto = {
              context: 'dev-ctx',
              fieldPath: 'pod.spec',
              source: 'openapi',
              kind: 'Pod',
              version: 'v1',
              type: 'PodSpec',
              description: 'Specification of the desired behavior of the pod.',
              fields: [{ name: 'containers', type: '[]Container', required: true, description: 'Containers list' }],
              fetchedAt: Date.now(),
            };
            return okResponse(exp, 'k8s-p2-ui');
          }
          if (req.op === 'inspect.clusterInfo') {
            const ci: ClusterInfoDto = {
              context: 'dev-ctx',
              serverUrl: 'https://127.0.0.1:6443',
              gitVersion: 'v1.31.2',
              platform: 'linux/amd64',
              apiGroupsCount: 3,
              coreApiVersions: ['v1'],
              preferredApiGroups: ['apps/v1'],
              fetchedAt: Date.now(),
            };
            return okResponse(ci, 'k8s-p2-ui');
          }
          return okResponse({}, 'k8s-p2-ui');
        },
        on: (event: string, handler: (payload: unknown) => void): Disposable => {
          if (event === 'k8s:stream') streamHandlers.add(handler as (p: StreamEventPayload) => void);
          return {
            dispose: () => {
              if (event === 'k8s:stream') streamHandlers.delete(handler as (p: StreamEventPayload) => void);
            },
          };
        },
      },
      storage: {} as OrcaFrameApi['storage'],
      settings: {} as OrcaFrameApi['settings'],
      on: (): Disposable => ({ dispose: () => {} }),
    } as unknown as OrcaFrameApi;

    const bridge = new PanelBridge(mockOrca);
    const toasts = new ToastManager();
    const inspector = new InspectorPane({
      bridge,
      toasts,
      getLocale: () => 'en-US',
      onRefreshBranch: () => {},
      onCopyNodeName: () => {},
    });
    document.body.appendChild(inspector.element);

    const podNode: ExplorerNodeDto = {
      id: 'dev-ctx:pod:default:web-1',
      kind: 'pod',
      label: 'web-1',
      copyValue: 'web-1',
      expandable: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', name: 'web-1', namespace: 'default', uid: 'pod-web-1' },
      actions: ['load', 'get', 'describe', 'logs', 'show-events', 'add-watch', 'explain'],
    };

    // Load YAML + Save As + Unsaved draft guard + UID-pinned RESOURCE_CHANGED
    await inspector.openLoad(podNode);
    assert.ok(inspector.element.querySelector('.k8s-code-viewer'));
    const saveAsBtn = Array.from(inspector.element.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.includes('Save As')
    )!;
    assert.ok(saveAsBtn);
    saveAsBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(savedFiles.length, 1);
    assert.equal(savedFiles[0]?.suggestedName, 'web-1.yaml');

    // Unsaved draft guard blocks refresh until user confirms via ConfirmDialog
    inspector.setDraftDirty(true);
    const pendingRefresh = inspector.openLoad(podNode, { pinUid: true });
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
    assert.ok(dialog, 'Dirty draft refresh must open ConfirmDialog');
    const cancelBtn = dialog.querySelector<HTMLButtonElement>('.k8s-btn:not(.k8s-btn-danger)')!;
    cancelBtn.click();
    await pendingRefresh;
    assert.equal(inspector.isDraftDirty(), true, 'Cancelling ConfirmDialog must preserve dirty draft');

    // UID-pinned refresh shows RESOURCE_CHANGED error state cleanly
    inspector.setDraftDirty(false);
    simulateResourceChanged = true;
    await inspector.openLoad(podNode, { pinUid: true });
    assert.ok(inspector.element.textContent?.includes('UID changed'));
    simulateResourceChanged = false;

    // Secret key inspection: masked by default, reveal toggle works without modal
    const secretKeyNode: ExplorerNodeDto = {
      id: 'dev-ctx:secret-key:default:db-creds:password',
      kind: 'data-key',
      label: 'password',
      copyValue: 'password',
      expandable: false,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Secret', name: 'db-creds', namespace: 'default', key: 'password' },
      actions: ['load-config-key', 'copy-name', 'show-info'],
    };
    await inspector.openConfigKey(secretKeyNode);
    const valBoxBefore = inspector.element.querySelector<HTMLElement>('.k8s-key-value-box')!;
    assert.equal(valBoxBefore.dataset.masked, 'true');
    assert.equal(valBoxBefore.textContent?.includes('MY_SUPER_SECRET_123'), false);

    const revealBtn = inspector.element.querySelector<HTMLButtonElement>('[data-role="toggle-reveal"]')!;
    revealBtn.click();
    const valBoxAfter = inspector.element.querySelector<HTMLElement>('.k8s-key-value-box')!;
    assert.equal(valBoxAfter.dataset.masked, 'false');
    assert.equal(valBoxAfter.textContent, 'MY_SUPER_SECRET_123');

    // Logs: app/init/ephemeral containers, stream append, filter
    await inspector.openLogs(podNode);
    assert.ok(inspector.element.textContent?.includes('init-db [init]'));
    assert.ok(inspector.element.textContent?.includes('debugger [ephemeral]'));
    for (const fn of streamHandlers) {
      fn({ streamId: 'log-ui-1', kind: 'log', seq: 2, lines: ['WARN disk almost full'] });
    }
    assert.equal(inspector.element.querySelectorAll('.k8s-log-line').length, 3);
    const filterEl = inspector.element.querySelector<HTMLInputElement>('.k8s-log-filter')!;
    filterEl.value = 'ERROR';
    dispatchInput(filterEl);
    assert.equal(inspector.element.querySelectorAll('.k8s-log-line').length, 1);

    // Events table
    await inspector.openEvents(podNode, false);
    assert.ok(inspector.element.textContent?.includes('BackOff'));
    assert.ok(inspector.element.textContent?.includes('3'));

    // Watches: add & delete
    await inspector.addWatch(podNode);
    assert.ok(inspector.element.querySelector('[data-watch-id="watch-ui-1"]'));
    const delWatchBtn = inspector.element.querySelector<HTMLButtonElement>('button[aria-label="Delete Watch"]')!;
    delWatchBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(inspector.element.querySelector('[data-watch-id="watch-ui-1"]'), null);

    // Describe, Explain & Cluster Info
    await inspector.openDescribe(podNode);
    assert.ok(inspector.element.textContent?.includes('Metadata'));
    await inspector.openExplain('dev-ctx', 'pod.spec');
    assert.ok(inspector.element.textContent?.includes('containers'));
    await inspector.openClusterInfo('dev-ctx');
    assert.ok(inspector.element.textContent?.includes('v1.31.2'));

    inspector.dispose();
  });

  it('supports Phase 3 Manifest Live/Draft separation (Save Draft != Apply), DiffView, readOnlyMode gating, Delete/Scale/AddKey dialogs & Use Namespace ordered branch reopen', async () => {
    const calledOps: Array<{ op: string; params?: Record<string, unknown> }> = [];
    let currentNamespace = 'default';
    let currentEpoch = 'k8s-p3-epoch-1';
    let addKeyConflictOnce = true;

    const mockOrca = {
      api: { major: 1, minor: 10 },
      locale: 'en-US',
      host: { has: () => false, call: async () => undefined },
      plugin: {
        request: async (name: string, input: unknown) => {
          if (name === 'k8s:bootstrap') {
            const payload: BootstrapPayload = {
              pluginVersion: '1.0.0',
              apiVersion: { major: 1, minor: 10 },
              identityEpoch: currentEpoch,
              settings: { ...DEFAULT_PLUGIN_SETTINGS },
              contexts: [
                { name: 'dev-ctx', namespace: currentNamespace, isCurrent: true },
                { name: 'inactive-ctx', namespace: 'default', isCurrent: false },
              ],
              activeContext: 'dev-ctx',
              activeNamespace: currentNamespace,
              warnings: [],
              kubeconfigSources: ['/tmp/kc.yaml'],
              capabilities: { statusBar: true, notifications: false },
            };
            return okResponse(payload, currentEpoch);
          }
          if (name === 'k8s:op') {
            const req = input as OperationRequestInput;
            calledOps.push({ op: req.op, params: req.params });

            if (req.op === 'inspect.load') {
              return okResponse(
                {
                  context: 'dev-ctx',
                  kind: 'ConfigMap',
                  name: 'app-config',
                  namespace: currentNamespace,
                  uid: 'cm-ui-1',
                  resourceVersion: '700',
                  format: 'yaml',
                  content: 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: app-config\ndata:\n  mode: live\n',
                  yaml: 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: app-config\ndata:\n  mode: live\n',
                  json: '{"kind":"ConfigMap"}',
                  maskedSecret: false,
                  truncated: false,
                  fetchedAt: Date.now(),
                },
                currentEpoch
              );
            }
            if (req.op === 'mutations.apply') {
              return okResponse(
                { action: 'applied', kind: 'ConfigMap', name: 'app-config', namespace: currentNamespace, uid: 'cm-ui-1', resourceVersion: '701', message: 'Applied ConfigMap app-config.' },
                currentEpoch
              );
            }
            if (req.op === 'mutations.delete') {
              return okResponse(
                { action: req.params?.deleteNow ? 'deleted-now' : 'deleted', kind: 'Pod', name: 'web-1', message: 'Deleted Pod web-1.' },
                currentEpoch
              );
            }
            if (req.op === 'mutations.scale') {
              return okResponse(
                { action: 'scaled', kind: 'Deployment', name: 'web', message: 'Scaled Deployment web to 4.' },
                currentEpoch
              );
            }
            if (req.op === 'mutations.addConfigKey') {
              if (addKeyConflictOnce && req.params?.allowOverwrite !== true) {
                addKeyConflictOnce = false;
                return {
                  ok: false,
                  error: { code: 'CONFLICT', message: 'Key exists', details: { keyExists: true, key: 'api.key' } },
                  identityEpoch: currentEpoch,
                };
              }
              return okResponse(
                { action: 'updated', kind: 'Secret', name: 'app-secret', namespace: 'default', key: 'api.key', keyCount: 2, overwritten: true, message: 'Updated key api.key.' },
                currentEpoch
              );
            }
            if (req.op === 'kubeconfig.useNamespace') {
              currentNamespace = String(req.params?.namespace ?? 'staging');
              currentEpoch = 'k8s-p3-epoch-2';
              return okResponse(
                {
                  action: 'use-namespace',
                  changed: true,
                  noOp: false,
                  targetPath: '/tmp/kc.yaml',
                  activeContext: 'dev-ctx',
                  activeNamespace: currentNamespace,
                  identityEpoch: currentEpoch,
                  message: `Switched namespace to ${currentNamespace}.`,
                },
                currentEpoch
              );
            }
            if (req.op === 'clusters.getChildren') {
              const nodeId = String(req.params?.nodeId ?? '');
              if (nodeId === 'dev-ctx:group:workloads') {
                return okResponse(
                  {
                    nodes: [
                      {
                        id: 'dev-ctx:subgroup:deployments',
                        kind: 'subgroup',
                        label: 'Deployments',
                        copyValue: 'Deployments',
                        expandable: true,
                        context: 'dev-ctx',
                        namespace: currentNamespace,
                        resource: { subgroupKey: 'deployments', name: 'Deployments' },
                        actions: ['refresh-branch'],
                      },
                    ],
                    fetchedAt: Date.now(),
                  },
                  currentEpoch
                );
              }
              if (nodeId === 'dev-ctx:group:configuration') {
                return okResponse(
                  {
                    nodes: [
                      {
                        id: 'dev-ctx:subgroup:configmaps',
                        kind: 'subgroup',
                        label: 'Config Maps',
                        copyValue: 'Config Maps',
                        expandable: true,
                        context: 'dev-ctx',
                        namespace: currentNamespace,
                        resource: { subgroupKey: 'configmaps', name: 'Config Maps' },
                        actions: ['refresh-branch'],
                      },
                    ],
                    fetchedAt: Date.now(),
                  },
                  currentEpoch
                );
              }
              return okResponse({ nodes: [], fetchedAt: Date.now() }, currentEpoch);
            }
            if (req.op === 'clusters.getNodeInfo') {
              return okResponse({ nodeId: 'n1', nodeKind: 'pod', title: 'web-1', fields: [] }, currentEpoch);
            }
          }
          return okResponse({}, currentEpoch);
        },
        on: (): Disposable => ({ dispose: () => {} }),
      },
      storage: {} as OrcaFrameApi['storage'],
      settings: {} as OrcaFrameApi['settings'],
      on: (): Disposable => ({ dispose: () => {} }),
    } as unknown as OrcaFrameApi;

    const appRoot = document.createElement('div');
    document.body.appendChild(appRoot);
    const app = mountPanelApp(appRoot, mockOrca);
    await app.refresh(false);

    // 1. Live vs Draft separation: Edit Draft + Save Draft != Apply + client-side DiffView (zero write dry-runs)
    const cmNode: ExplorerNodeDto = {
      id: 'dev-ctx:configmap:default:app-config',
      kind: 'configmap',
      label: 'app-config',
      copyValue: 'app-config',
      expandable: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'ConfigMap', plural: 'configmaps', version: 'v1', name: 'app-config', namespace: 'default', uid: 'cm-ui-1', resourceVersion: '700' },
      actions: ['load', 'diff', 'apply', 'addKey', 'delete', 'deleteNow'],
    };

    await app.inspector.openLoad(cmNode);
    const editBtn = app.inspector.element.querySelector<HTMLButtonElement>('[data-manifest-mode="draft"]')!;
    editBtn.click();
    const saveDraftBtnInitial = app.inspector.element.querySelector<HTMLButtonElement>('[data-action="save-draft"]')!;
    const applyBtnInitial = app.inspector.element.querySelector<HTMLButtonElement>('[data-action="apply-manifest"]')!;
    assert.equal(saveDraftBtnInitial.disabled, true, 'Save Draft starts disabled when draft matches Live');
    assert.equal(applyBtnInitial.disabled, true, 'Apply starts disabled when draft matches Live');

    const editorArea = app.inspector.element.querySelector<HTMLTextAreaElement>('textarea.k8s-editor-textarea')!;
    assert.ok(editorArea);
    editorArea.focus();
    editorArea.value = 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: app-config\ndata:\n  mode: draft-edited\n';
    dispatchInput(editorArea);
    assert.equal(app.inspector.isDraftDirty(), true);
    // Reactive DOM update while typing (no re-render, button enables immediately!)
    assert.equal(saveDraftBtnInitial.disabled, false, 'Save Draft must enable immediately on textarea input');
    assert.equal(applyBtnInitial.disabled, false, 'Apply must enable immediately on textarea input');
    assert.ok(app.inspector.element.querySelector('[data-draft-badge="dirty"]'));

    // Click Save Draft directly in DOM -> MUST NOT invoke mutations.apply
    saveDraftBtnInitial.click();
    assert.equal(calledOps.some((c) => c.op === 'mutations.apply'), false, 'Save Draft must NOT call mutations.apply');
    assert.ok(app.inspector.element.querySelector('[data-draft-badge="saved"]'));

    // Client-side DiffView shows added/removed lines with ZERO worker write calls
    const diffBtn = app.inspector.element.querySelector<HTMLButtonElement>('[data-manifest-mode="diff"]')!;
    diffBtn.click();
    assert.ok(app.inspector.element.querySelector('.k8s-diff-view'));
    assert.ok(app.inspector.element.textContent?.includes('mode: draft-edited'));
    assert.equal(calledOps.some((c) => c.op === 'mutations.apply'), false, 'Diff must NOT invoke write dry-runs');

    // Read-Only Mode disables Apply button, renders read-only notice & disables rendered tree inline Use Context button live
    const useCtxInlineBefore = appRoot.querySelector<HTMLButtonElement>('button[aria-label="Use Context"]')!;
    assert.ok(useCtxInlineBefore);
    assert.equal(useCtxInlineBefore.disabled, false);

    app.explorer.setReadOnlyMode(true);
    const applyBtnRo = app.inspector.element.querySelector<HTMLButtonElement>('[data-action="apply-manifest"]')!;
    assert.equal(applyBtnRo.disabled, true);
    assert.ok(app.inspector.element.textContent?.includes('Read-Only Mode'));
    const useCtxInlineRo = appRoot.querySelector<HTMLButtonElement>('button[aria-label="Use Context"]')!;
    assert.equal(useCtxInlineRo.disabled, true, 'Toggling readOnlyMode must immediately disable inline Use Context button');

    // Re-enable writes -> Apply opens confirmation modal and sends mutations.apply
    app.explorer.setReadOnlyMode(false);
    const applyBtnRw = app.inspector.element.querySelector<HTMLButtonElement>('[data-action="apply-manifest"]')!;
    assert.equal(applyBtnRw.disabled, false);
    applyBtnRw.click();
    const applyDialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    assert.ok(applyDialog);
    applyDialog.querySelector<HTMLButtonElement>('.k8s-btn-primary')!.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(calledOps.some((c) => c.op === 'mutations.apply'), true);

    // 2. Delete Now dialog requires exact resource name before enabling confirm
    const podNode: ExplorerNodeDto = {
      id: 'dev-ctx:pod:default:web-1',
      kind: 'pod',
      label: 'web-1',
      copyValue: 'web-1',
      expandable: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Pod', name: 'web-1', namespace: 'default', uid: 'pod-web-1' },
      actions: ['delete', 'deleteNow'],
    };
    const delPromise = openDeleteResourceDialog({
      bridge: app.bridge,
      toasts: app.toasts,
      locale: 'en-US',
      readOnlyMode: false,
      node: podNode,
      deleteNow: true,
    });
    const delDialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    assert.ok(delDialog.textContent?.includes('gracePeriodSeconds=0'));
    const delConfirmBtn = delDialog.querySelector<HTMLButtonElement>('.k8s-btn-danger')!;
    const delInput = delDialog.querySelector<HTMLInputElement>('input')!;
    assert.equal(delConfirmBtn.disabled, true);
    delInput.value = 'web-1';
    dispatchInput(delInput);
    assert.equal(delConfirmBtn.disabled, false);
    delConfirmBtn.click();
    assert.equal(await delPromise, true);

    // 3. Scale dialog submits mutations.scale
    const depNode: ExplorerNodeDto = {
      id: 'dev-ctx:deployment:default:web',
      kind: 'deployment',
      label: 'web',
      copyValue: 'web',
      expandable: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Deployment', name: 'web', namespace: 'default', uid: 'dep-web', replicas: '2/2' },
      actions: ['scale'],
    };
    const scaleModal = openScaleDialog({
      bridge: app.bridge,
      toasts: app.toasts,
      locale: 'en-US',
      readOnlyMode: false,
      node: depNode,
    });
    const scaleInput = scaleModal.dialog.querySelector<HTMLInputElement>('input[type="number"]')!;
    scaleInput.value = '4';
    scaleModal.dialog.querySelector<HTMLButtonElement>('.k8s-btn-primary')!.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(
      calledOps.some((c) => c.op === 'mutations.scale' && c.params?.replicas === 4),
      true
    );

    // 4. Add Key dialog on Secret: masked password input + 409 keyExists overwrite confirmation flow
    const secNode: ExplorerNodeDto = {
      id: 'dev-ctx:secret:default:app-secret',
      kind: 'secret',
      label: 'app-secret',
      copyValue: 'app-secret',
      expandable: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Secret', name: 'app-secret', namespace: 'default', uid: 'sec-1' },
      actions: ['addKey'],
    };
    const addKeyModal = openAddKeyDialog({
      bridge: app.bridge,
      toasts: app.toasts,
      locale: 'en-US',
      readOnlyMode: false,
      node: secNode,
    });
    const keyNameInput = addKeyModal.dialog.querySelector<HTMLInputElement>('input[type="text"]')!;
    const secretValInput = addKeyModal.dialog.querySelector<HTMLInputElement>('input[type="password"]')!;
    assert.ok(secretValInput, 'Secret value input must be masked (type="password") by default');
    keyNameInput.value = 'api.key';
    secretValInput.value = 'NEW_MASKED_SECRET_VALUE';
    addKeyModal.dialog.querySelector<HTMLButtonElement>('.k8s-btn-primary')!.click();
    await new Promise((r) => setTimeout(r, 20));
    // Overwrite ConfirmDialog should now be open
    const overwriteDialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).find((d) =>
      d.textContent?.includes('Overwrite')
    )!;
    assert.ok(overwriteDialog, '409 keyExists conflict must prompt overwrite confirmation');
    overwriteDialog.querySelector<HTMLButtonElement>('.k8s-btn-danger')!.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(
      calledOps.some((c) => c.op === 'mutations.addConfigKey' && c.params?.allowOverwrite === true),
      true
    );

    // 5. Use Namespace reopens previously open built-in branches in exact order with fresh forceRefresh=true
    await app.explorer.refreshBranch('dev-ctx:group:workloads');
    await app.explorer.refreshBranch('dev-ctx:subgroup:deployments');
    await app.explorer.refreshBranch('dev-ctx:group:configuration');
    await app.explorer.refreshBranch('dev-ctx:subgroup:configmaps');

    calledOps.length = 0;
    await app.explorer.useNamespace('dev-ctx', 'staging');

    const reopenedOrder = calledOps
      .filter((c) => c.op === 'clusters.getChildren')
      .map((c) => ({
        nodeId: c.params?.nodeId,
        namespace: c.params?.namespace,
        forceRefresh: c.params?.forceRefresh,
      }));
    assert.deepEqual(reopenedOrder, [
      { nodeId: 'dev-ctx:group:workloads', namespace: 'staging', forceRefresh: true },
      { nodeId: 'dev-ctx:subgroup:deployments', namespace: 'staging', forceRefresh: true },
      { nodeId: 'dev-ctx:group:configuration', namespace: 'staging', forceRefresh: true },
      { nodeId: 'dev-ctx:subgroup:configmaps', namespace: 'staging', forceRefresh: true },
    ]);
    assert.equal(app.bridge.getIdentityEpoch(), 'k8s-p3-epoch-2');

    app.dispose();
  });

  it('supports Phase 4 Terminal, Exec dialog, Port Forward prefill + Deployment Pod requirement, Port Forward Sessions drawer, and Dashboard desktop + browser-mode fallback', async () => {
    // 1. parseExecCommandArgs tokenizer (fixed argv, zero shell interpolation)
    assert.deepEqual(parseExecCommandArgs('ls -la "/var/log/my app"'), ['ls', '-la', '/var/log/my app']);
    assert.deepEqual(parseExecCommandArgs('sh\n-c\necho $HOME; id'), ['sh', '-c', 'echo $HOME; id']);

    const calledOps: Array<{ op: string; params?: Record<string, unknown> }> = [];
    const openedUrls: string[] = [];
    const streamHandlers = new Set<(payload: StreamEventPayload) => void>();
    const commandHandlers = new Set<(payload: { commandId: string; timestamp: number }) => void>();
    let enableShellOpenExternal = true;
    let activePfList: Array<Record<string, unknown>> = [];

    const makeMockOrca = (): OrcaFrameApi =>
      ({
        api: { major: 1, minor: 10 },
        locale: 'en-US',
        host: { has: () => false, call: async () => undefined },
        ...(enableShellOpenExternal
          ? {
              shell: {
                openExternal: async (url: string) => {
                  openedUrls.push(url);
                },
              },
            }
          : {}),
        plugin: {
          request: async (name: string, input: unknown) => {
            if (name === 'k8s:bootstrap') {
              const payload: BootstrapPayload = {
                pluginVersion: '1.0.0',
                apiVersion: { major: 1, minor: 10 },
                identityEpoch: 'k8s-p4-ui',
                settings: { ...DEFAULT_PLUGIN_SETTINGS },
                contexts: [{ name: 'dev-ctx', namespace: 'default', isCurrent: true }],
                activeContext: 'dev-ctx',
                activeNamespace: 'default',
                warnings: [],
                capabilities: { statusBar: true, notifications: false },
              };
              return okResponse(payload, 'k8s-p4-ui');
            }
            const req = input as OperationRequestInput;
            calledOps.push({ op: req.op, params: req.params });

            if (req.op === 'logs.targets') {
              return okResponse(
                {
                  pods: [
                    {
                      name: 'web-1',
                      namespace: 'default',
                      uid: 'pod-web-1',
                      status: 'Running',
                      containers: [{ name: 'nginx', category: 'app' }],
                    },
                  ],
                },
                'k8s-p4-ui'
              );
            }
            if (req.op === 'terminal.list') {
              return okResponse(
                {
                  sessions: [
                    {
                      sessionId: 'term-reattach-1',
                      context: 'dev-ctx',
                      namespace: 'default',
                      podName: 'web-1',
                      podUid: 'pod-web-1',
                      container: 'nginx',
                      command: ['/bin/sh'],
                      cols: 80,
                      rows: 24,
                      status: 'connected',
                      seq: 2,
                      startedAt: Date.now(),
                    },
                  ],
                },
                'k8s-p4-ui'
              );
            }
            if (req.op === 'terminal.reattach') {
              return okResponse(
                {
                  session: {
                    sessionId: 'term-reattach-1',
                    context: 'dev-ctx',
                    namespace: 'default',
                    podName: 'web-1',
                    podUid: 'pod-web-1',
                    container: 'nginx',
                    command: ['/bin/sh'],
                    cols: 80,
                    rows: 24,
                    status: 'connected',
                    seq: 2,
                    startedAt: Date.now(),
                  },
                  snapshot: 'REATTACHED_PROMPT$ ',
                  seq: 2,
                  truncated: false,
                },
                'k8s-p4-ui'
              );
            }
            if (req.op === 'terminal.close') {
              return okResponse({ closed: true }, 'k8s-p4-ui');
            }
            if (req.op === 'exec.run') {
              return okResponse(
                {
                  context: 'dev-ctx',
                  namespace: 'default',
                  podName: 'web-1',
                  podUid: 'pod-web-1',
                  container: 'nginx',
                  command: req.params?.command ?? [],
                  stdout: 'hello-stdout\n',
                  stderr: 'warn-stderr\n',
                  exitCode: 7,
                  status: 'Failure',
                  durationMs: 18,
                },
                'k8s-p4-ui'
              );
            }
            if (req.op === 'portforward.inspectTarget') {
              const resObj = req.params?.resource as { kind?: string; name?: string } | undefined;
              if (resObj?.kind === 'Deployment') {
                return okResponse(
                  {
                    context: 'dev-ctx',
                    targetKind: 'Deployment',
                    name: 'web',
                    namespace: 'default',
                    uid: 'dep-web',
                    declaredTcpPorts: [{ port: 8080, protocol: 'TCP', name: 'http' }],
                    defaultRemotePort: 8080,
                    requiresPodSelection: true,
                    backendPods: [
                      { name: 'web-1', namespace: 'default', uid: 'pod-web-1', status: 'Running', ready: true, ports: [] },
                      { name: 'web-2', namespace: 'default', uid: 'pod-web-2', status: 'Running', ready: true, ports: [] },
                    ],
                  },
                  'k8s-p4-ui'
                );
              }
              return okResponse(
                {
                  context: 'dev-ctx',
                  targetKind: 'Pod',
                  name: 'web-1',
                  namespace: 'default',
                  uid: 'pod-web-1',
                  declaredTcpPorts: [
                    { port: 8080, protocol: 'TCP', name: 'http' },
                    { port: 9090, protocol: 'TCP', name: 'metrics' },
                  ],
                  defaultRemotePort: 8080,
                  requiresPodSelection: false,
                },
                'k8s-p4-ui'
              );
            }
            if (req.op === 'portforward.start') {
              const session = {
                sessionId: 'pf-ui-1',
                context: 'dev-ctx',
                targetKind: (req.params?.resource as { kind?: string })?.kind ?? 'Pod',
                targetName: (req.params?.resource as { name?: string })?.name ?? 'web-1',
                namespace: 'default',
                podName: String(req.params?.backendPodName ?? 'web-1'),
                podUid: String(req.params?.backendPodUid ?? 'pod-web-1'),
                localHost: '127.0.0.1',
                localPort: 54321,
                remotePort: Number(req.params?.remotePort ?? 8080),
                podRemotePort: Number(req.params?.remotePort ?? 8080),
                url: 'http://127.0.0.1:54321',
                status: 'active',
                activeConnections: 0,
                totalConnections: 1,
                bytesIn: 128,
                bytesOut: 64,
                startedAt: Date.now(),
              };
              activePfList = [session];
              return okResponse(session, 'k8s-p4-ui');
            }
            if (req.op === 'portforward.list') {
              return okResponse({ sessions: activePfList }, 'k8s-p4-ui');
            }
            if (req.op === 'portforward.stop') {
              activePfList = [];
              return okResponse({ stopped: true }, 'k8s-p4-ui');
            }
            if (req.op === 'dashboard.start') {
              return okResponse(
                {
                  reused: false,
                  session: {
                    sessionId: 'dash-ui-1',
                    context: 'dev-ctx',
                    serviceName: 'kubernetes-dashboard',
                    serviceNamespace: 'kubernetes-dashboard',
                    servicePort: 443,
                    serviceScheme: 'https',
                    localHost: '127.0.0.1',
                    localPort: 55123,
                    url: 'http://127.0.0.1:55123/',
                    status: 'running',
                    startedAt: Date.now(),
                  },
                },
                'k8s-p4-ui'
              );
            }
            if (req.op === 'dashboard.stop') {
              return okResponse({ stopped: true }, 'k8s-p4-ui');
            }
            return okResponse({}, 'k8s-p4-ui');
          },
          on: (event: string, handler: (payload: unknown) => void): Disposable => {
            if (event === 'k8s:stream') streamHandlers.add(handler as (p: StreamEventPayload) => void);
            if (event === 'k8s:command') commandHandlers.add(handler as (p: { commandId: string; timestamp: number }) => void);
            return {
              dispose: () => {
                if (event === 'k8s:stream') streamHandlers.delete(handler as (p: StreamEventPayload) => void);
                if (event === 'k8s:command') commandHandlers.delete(handler as (p: { commandId: string; timestamp: number }) => void);
              },
            };
          },
        },
        storage: {} as OrcaFrameApi['storage'],
        settings: {} as OrcaFrameApi['settings'],
        on: (): Disposable => ({ dispose: () => {} }),
      }) as unknown as OrcaFrameApi;

    const appRoot = document.createElement('div');
    document.body.appendChild(appRoot);
    const app = mountPanelApp(appRoot, makeMockOrca());
    await app.refresh(false);
    await new Promise((r) => setTimeout(r, 20));

    // 2. Terminal reattached automatically on bootstrap & renders stream updates
    const termView = app.inspector.getTerminalView();
    assert.deepEqual(termView.getSessionIds(), ['term-reattach-1']);
    for (const fn of streamHandlers) {
      fn({ streamId: 'term-reattach-1', kind: 'terminal', seq: 3, text: 'whoami\r\nroot\r\n' });
    }
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(termView.serializeActiveSession().includes('REATTACHED_PROMPT$'));
    assert.ok(termView.serializeActiveSession().includes('root'));
    await termView.terminateSession('term-reattach-1');
    assert.equal(termView.getSessionIds().length, 0);

    // 3. Exec dialog: parses fixed argv array & displays separated stdout, stderr, exitCode
    const podNode: ExplorerNodeDto = {
      id: 'dev-ctx:pod:default:web-1',
      kind: 'pod',
      label: 'web-1',
      copyValue: 'web-1',
      expandable: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Pod', plural: 'pods', version: 'v1', name: 'web-1', namespace: 'default', uid: 'pod-web-1' },
      actions: ['terminal', 'exec', 'portForward'],
    };
    const execModal = openExecDialog({
      bridge: app.bridge,
      toasts: app.toasts,
      locale: 'en-US',
      readOnlyMode: false,
      node: podNode,
    });
    await new Promise((r) => setTimeout(r, 20));
    const cmdArea = execModal.dialog.querySelector<HTMLTextAreaElement>('textarea')!;
    cmdArea.value = 'cat /etc/hosts';
    dispatchInput(cmdArea);
    execModal.dialog.querySelector<HTMLButtonElement>('.k8s-btn-primary')!.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(execModal.dialog.querySelector('[data-exec-exit-code="7"]')?.textContent?.includes('7'), true);
    assert.ok(execModal.dialog.querySelector('[data-exec-stream="stdout"]')?.textContent?.includes('hello-stdout'));
    assert.ok(execModal.dialog.querySelector('[data-exec-stream="stderr"]')?.textContent?.includes('warn-stderr'));
    execModal.close();

    // 4. Port Forward dialog on Deployment: prefills first TCP port 8080, NEVER auto-selects Pod, requires explicit choice
    const depNode: ExplorerNodeDto = {
      id: 'dev-ctx:deployment:default:web',
      kind: 'deployment',
      label: 'web',
      copyValue: 'web',
      expandable: true,
      context: 'dev-ctx',
      namespace: 'default',
      resource: { kind: 'Deployment', plural: 'deployments', version: 'v1', name: 'web', namespace: 'default', uid: 'dep-web' },
      actions: ['portForward'],
    };
    const pfModal = openPortForwardDialog({
      bridge: app.bridge,
      toasts: app.toasts,
      locale: 'en-US',
      node: depNode,
      onStarted: (s) => app.inspector.addPortForwardSession(s),
    });
    await new Promise((r) => setTimeout(r, 20));
    const remoteInput = pfModal.dialog.querySelector<HTMLInputElement>('[data-role="pf-remote-port"]')!;
    const podSelect = pfModal.dialog.querySelector<HTMLSelectElement>('[data-role="pf-backend-pod"]')!;
    const startPfBtn = pfModal.dialog.querySelector<HTMLButtonElement>('[data-action="pf-start"]')!;
    assert.equal(remoteInput.value, '8080', 'Must prefill only the first declared TCP port');
    assert.equal(podSelect.value, '', 'Deployment port-forward must NEVER silently auto-select a backend Pod');
    assert.equal(startPfBtn.disabled, true, 'Start button must stay disabled until user selects a Deployment backend Pod');

    podSelect.value = 'web-2';
    podSelect.dispatchEvent(new domWindow.Event('change', { bubbles: true }) as unknown as Event);
    assert.equal(startPfBtn.disabled, false);
    startPfBtn.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(
      calledOps.some((c) => c.op === 'portforward.start' && c.params?.backendPodName === 'web-2' && c.params?.backendPodUid === 'pod-web-2'),
      true
    );

    // 5. Port Forward Sessions drawer opens via kubernetes.showPortForwards command and supports Stop
    for (const fn of commandHandlers) {
      fn({ commandId: 'kubernetes.showPortForwards', timestamp: Date.now() });
    }
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(app.inspector.getActiveTab(), 'port-forwards');
    assert.ok(app.inspector.element.querySelector('[data-pf-session-id="pf-ui-1"]'));
    app.inspector.element.querySelector<HTMLButtonElement>('[data-action="pf-stop"]')!.click();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(app.inspector.element.querySelector('[data-pf-session-id="pf-ui-1"]'), null);

    // 6. Dashboard launcher: Desktop mode calls orca.shell.openExternal; Browser mode shows fallback notice
    const dashDesktopModal = openDashboardLauncher({
      bridge: app.bridge,
      orca: makeMockOrca(),
      toasts: app.toasts,
      locale: 'en-US',
      context: 'dev-ctx',
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(openedUrls, ['http://127.0.0.1:55123/']);
    assert.equal(dashDesktopModal.dialog.querySelector('[data-browser-fallback="true"]'), null);
    dashDesktopModal.close();

    enableShellOpenExternal = false;
    const browserOrca = makeMockOrca();
    const browserBridge = new PanelBridge(browserOrca);
    const dashBrowserModal = openDashboardLauncher({
      bridge: browserBridge,
      orca: browserOrca,
      toasts: app.toasts,
      locale: 'en-US',
      context: 'dev-ctx',
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.ok(dashBrowserModal.dialog.querySelector('[data-browser-fallback="true"]'), 'Browser mode must render degradation notice');
    assert.equal(dashBrowserModal.dialog.querySelector('[data-action="dashboard-open-external"]'), null);
    assert.ok(dashBrowserModal.dialog.querySelector('[data-action="dashboard-copy-url"]'));
    dashBrowserModal.close();

    app.dispose();
  });
});
