import type { OrcaFrameApi } from 'orca/frame';
import type { Disposable, EditorTypography } from 'orca/host';
import {
  COMMAND_IDS,
  DEFAULT_PLUGIN_SETTINGS,
  type BootstrapPayload,
  type PluginSettings,
} from '../protocol.ts';
import { PanelBridge } from './bridge.ts';
import { LiveAnnouncer, clear, copyTextSync, h } from './ui/dom.ts';
import { createIcon } from './ui/icons.ts';
import { createEmptyState, createErrorState, Tabs, ToastManager } from './ui/primitives.ts';
import { SplitView } from './ui/split-view.ts';
import { Tree, type TreeNodeData } from './ui/tree.ts';

const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur']);

export function isRtlLocale(locale: string): boolean {
  const base = locale.toLowerCase().split(/[-_]/)[0] ?? '';
  return RTL_LANGS.has(base);
}

export function applyColorScheme(scheme: 'light' | 'dark'): void {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(scheme);
}

export function applyEditorTypography(typography: EditorTypography): void {
  const style = document.documentElement.style;
  if (typography.fontFamily) {
    style.setProperty('--k8s-code-font', typography.fontFamily);
  }
  if (typeof typography.fontSize === 'number' && typography.fontSize > 0) {
    style.setProperty('--k8s-code-size', `${typography.fontSize}px`);
  }
  if (typeof typography.lineHeight === 'number' && typography.lineHeight > 0) {
    style.setProperty('--k8s-code-line-height', String(typography.lineHeight));
  }
  if (typeof typography.fontLigatures === 'boolean') {
    style.setProperty('--k8s-code-ligatures', typography.fontLigatures ? 'normal' : 'none');
  }
}

export function applyLocaleDirection(locale: string): void {
  document.documentElement.lang = locale || 'en';
  document.documentElement.dir = isRtlLocale(locale) ? 'rtl' : 'ltr';
}

const DEFAULT_EXPLORER_GROUPS: ReadonlyArray<{ id: string; label: string; icon: TreeNodeData['icon'] }> = [
  { id: 'group:namespaces', label: 'Namespaces', icon: 'namespace' },
  { id: 'group:nodes', label: 'Nodes', icon: 'node' },
  { id: 'group:workloads', label: 'Workloads', icon: 'workload' },
  { id: 'group:network', label: 'Network', icon: 'network' },
  { id: 'group:storage', label: 'Storage', icon: 'storage' },
  { id: 'group:configuration', label: 'Configuration', icon: 'config' },
  { id: 'group:crds', label: 'Custom Resources', icon: 'crd' },
  { id: 'group:helm-releases', label: 'Helm Releases', icon: 'helm' },
];

export interface PanelAppHandle {
  bridge: PanelBridge;
  tree: Tree;
  splitView: SplitView;
  toasts: ToastManager;
  refresh: (forceReload?: boolean) => Promise<void>;
  dispose: () => void;
}

export function mountPanelApp(root: HTMLElement, orcaApi?: OrcaFrameApi): PanelAppHandle {
  const orca = orcaApi ?? (typeof window !== 'undefined' ? window.orca : undefined);
  const bridge = new PanelBridge(orca);
  const disposables: Disposable[] = [];
  const announcer = new LiveAnnouncer('polite');
  const toasts = new ToastManager();

  let currentSettings: PluginSettings = { ...DEFAULT_PLUGIN_SETTINGS };
  let lastBootstrap: BootstrapPayload | null = null;
  let selectedNode: TreeNodeData | null = null;

  applyLocaleDirection(bridge.getLocale());
  if (!document.documentElement.classList.contains('light') && !document.documentElement.classList.contains('dark')) {
    const prefersLight =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: light)').matches;
    applyColorScheme(prefersLight ? 'light' : 'dark');
  }

  if (orca) {
    disposables.push(
      orca.on('theme', (event) => {
        applyColorScheme(event.colorScheme);
      })
    );
    disposables.push(
      orca.on('editor.typography.changed', (typography) => {
        applyEditorTypography(typography);
      })
    );
    if (orca.host.has('editor.readTypography')) {
      void orca.host
        .call('editor.readTypography')
        .then((typography) => {
          if (typography) applyEditorTypography(typography);
        })
        .catch(() => {
          // keep CSS defaults
        });
    }
  }

  const readOnlyBadge = h(
    'span',
    { className: 'k8s-badge k8s-badge-warning', hidden: true },
    createIcon('lock', '', 11),
    'Read-Only'
  );

  const epochBadge = h('span', { className: 'k8s-badge k8s-mono' }, 'M0');

  const splitView = new SplitView({
    initialRatio: 0.3,
    minPrimaryPx: 180,
    minSecondaryPx: 240,
  });

  const inspectorHost = h('div', { className: 'k8s-pane-scroll' });

  const renderInspector = (): void => {
    clear(inspectorHost);
    if (!selectedNode) {
      inspectorHost.appendChild(
        createEmptyState({
          icon: 'kubernetes',
          title: 'Kubernetes Explorer Ready',
          description: lastBootstrap
            ? `Connected to Orca Host API ${lastBootstrap.apiVersion.major}.${lastBootstrap.apiVersion.minor}. Select a cluster or resource group to inspect.`
            : 'Waiting for cluster discovery (Phase 1 kubeconfig & direct HTTPS transport).',
        })
      );
      return;
    }

    const tabs = new Tabs([
      {
        id: 'summary',
        label: 'Summary',
        icon: 'info',
        render: () =>
          h(
            'div',
            { className: 'k8s-inspector-body' },
            h('div', { className: 'k8s-state-title' }, selectedNode?.label ?? ''),
            h(
              'p',
              { className: 'k8s-state-desc' },
              selectedNode?.description ??
                'Resource inspection, Describe, Logs, Events, and Live Watch are mounted in this workspace.'
            )
          ),
      },
      {
        id: 'yaml',
        label: 'YAML',
        icon: 'file',
        render: () =>
          h(
            'div',
            { className: 'k8s-inspector-body' },
            h(
              'pre',
              { className: 'k8s-code-pane' },
              `# ${selectedNode?.label ?? 'resource'}\n# Manifest inspection arrives in Phase 2.`
            )
          ),
      },
    ]);

    inspectorHost.appendChild(tabs.element);
  };

  const tree = new Tree({
    ariaLabel: 'Kubernetes Clusters Explorer',
    emptyLabel: 'No Kubernetes contexts discovered yet.',
    onSelect: (node) => {
      selectedNode = node;
      splitView.setActivePane('secondary');
      renderInspector();
      announcer.announce(`Selected ${node.label}`);
    },
  });

  const buildShellNodes = (payload: BootstrapPayload | null): TreeNodeData[] => {
    const contextNodes: TreeNodeData[] =
      payload && payload.contexts.length > 0
        ? payload.contexts.map((ctx) => ({
            id: `context:${ctx.name}`,
            label: ctx.name,
            description: ctx.namespace ? `ns: ${ctx.namespace}` : undefined,
            icon: 'cluster',
            tone: ctx.isCurrent ? 'ready' : 'muted',
            expandable: ctx.isCurrent,
            expanded: ctx.isCurrent,
            inlineActions: [
              {
                id: 'copy-name',
                label: 'Copy Name',
                icon: 'copy',
                onSelect: (n) => {
                  const ok = copyTextSync(n.label);
                  toasts.show({
                    message: ok ? `Copied "${n.label}"` : 'Copy failed',
                    tone: ok ? 'success' : 'warning',
                  });
                },
              },
            ],
            children: ctx.isCurrent
              ? DEFAULT_EXPLORER_GROUPS.map((g) => ({
                  id: `${ctx.name}:${g.id}`,
                  label: g.label,
                  icon: g.icon,
                  expandable: true,
                  state: 'empty',
                }))
              : undefined,
          }))
        : [
            {
              id: 'context:pending',
              label: 'Clusters',
              description: 'awaiting kubeconfig',
              icon: 'cluster',
              tone: 'muted',
              expandable: true,
              expanded: true,
              children: DEFAULT_EXPLORER_GROUPS.map((g) => ({
                id: g.id,
                label: g.label,
                icon: g.icon,
                expandable: true,
                state: 'empty',
              })),
            },
          ];

    return contextNodes;
  };

  const refresh = async (forceReload = false): Promise<void> => {
    const result = await bridge.bootstrap({ forceReload });
    if (result.stale) return;
    if (result.response.ok) {
      lastBootstrap = result.response.data;
      currentSettings = result.response.data.settings;
      readOnlyBadge.hidden = !currentSettings.readOnlyMode;
      epochBadge.textContent = result.response.data.identityEpoch.slice(0, 10);
      tree.setNodes(buildShellNodes(lastBootstrap));
      renderInspector();
    } else {
      tree.setNodes(buildShellNodes(null));
      clear(inspectorHost);
      inspectorHost.appendChild(
        createErrorState({
          title: 'Worker Bootstrap Unavailable',
          description: result.response.error.message,
          actionLabel: 'Retry',
          onAction: () => {
            void refresh(true);
          },
        })
      );
    }
  };

  const header = h(
    'header',
    { className: 'k8s-header' },
    h(
      'div',
      { className: 'k8s-header-group' },
      h(
        'div',
        { className: 'k8s-brand' },
        createIcon('kubernetes', 'k8s-brand-icon', 16),
        h('h1', { className: 'k8s-title' }, 'Kubernetes')
      ),
      readOnlyBadge,
      epochBadge
    ),
    h(
      'div',
      { className: 'k8s-header-group' },
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: 'Refresh Explorer',
          attrs: { 'aria-label': 'Refresh Explorer' },
          onClick: () => {
            void refresh(true);
          },
        },
        createIcon('refresh', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: 'Collapse All',
          attrs: { 'aria-label': 'Collapse All' },
          onClick: () => tree.collapseAll(),
        },
        createIcon('collapse', '', 14)
      )
    )
  );

  const explorerHeader = h(
    'div',
    { className: 'k8s-pane-header' },
    h('span', null, 'Clusters'),
    h(
      'div',
      { className: 'k8s-pane-header-actions' },
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: 'Collapse All',
          attrs: { 'aria-label': 'Collapse All' },
          onClick: () => tree.collapseAll(),
        },
        createIcon('collapse', '', 13)
      )
    )
  );

  const mobileBackBar = h(
    'div',
    { className: 'k8s-mobile-back-bar' },
    h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs',
        onClick: () => splitView.setActivePane('primary'),
      },
      createIcon('arrow-left', 'k8s-icon-rtl-flip', 12),
      'Clusters'
    )
  );

  splitView.primaryPane.appendChild(explorerHeader);
  splitView.primaryPane.appendChild(h('div', { className: 'k8s-pane-scroll' }, tree.element));
  splitView.secondaryPane.appendChild(mobileBackBar);
  splitView.secondaryPane.appendChild(inspectorHost);

  const workspace = h('main', { className: 'k8s-workspace' }, splitView.element);

  clear(root);
  root.appendChild(header);
  root.appendChild(workspace);
  root.appendChild(toasts.element);
  root.appendChild(announcer.element);

  disposables.push(
    bridge.onEvent('k8s:settings', ({ settings }) => {
      currentSettings = settings;
      readOnlyBadge.hidden = !settings.readOnlyMode;
    })
  );

  disposables.push(
    bridge.onEvent('k8s:command', ({ commandId }) => {
      if (commandId === COMMAND_IDS.refresh || commandId === COMMAND_IDS.clearCache) {
        void refresh(true);
      } else if (commandId === COMMAND_IDS.toggleReadOnly) {
        toasts.show({
          message: currentSettings.readOnlyMode ? 'Read-Only Mode enabled' : 'Read-Only Mode disabled',
          tone: 'info',
        });
      }
    })
  );

  tree.setNodes(buildShellNodes(null));
  renderInspector();
  if (bridge.isConnectedToHost()) {
    void refresh(false);
  }

  return {
    bridge,
    tree,
    splitView,
    toasts,
    refresh,
    dispose: () => {
      tree.dispose();
      splitView.dispose();
      toasts.clearAll();
      announcer.dispose();
      for (const disposable of disposables.splice(0)) {
        disposable.dispose();
      }
    },
  };
}

if (typeof document !== 'undefined') {
  const mount = (): void => {
    const appEl = document.getElementById('app');
    if (appEl && !appEl.dataset.mounted) {
      appEl.dataset.mounted = 'true';
      mountPanelApp(appEl);
    }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
}
