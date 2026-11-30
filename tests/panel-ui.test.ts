import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { Window } from 'happy-dom';
import type { OrcaFrameApi } from 'orca/frame';
import type { Disposable, EditorTypography, ThemeChangeEvent } from 'orca/host';
import {
  DEFAULT_PLUGIN_SETTINGS,
  MAX_REQUEST_BYTES,
  okResponse,
  type BootstrapPayload,
  type OperationRequestInput,
} from '../src/protocol.ts';
import { interpolateMessage, resolveLocale, t } from '../src/shared/i18n.ts';
import type { NodeInfoSummary, TreeBranchResponse } from '../src/shared/tree-types.ts';
import { PanelBridge } from '../src/panel/bridge.ts';
import {
  applyColorScheme,
  applyEditorTypography,
  applyLocaleDirection,
  mountPanelApp,
} from '../src/panel/main.ts';
import { openConfirmDialog, openEditorDialog, Modal } from '../src/panel/ui/dialog.ts';
import { h } from '../src/panel/ui/dom.ts';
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
});
