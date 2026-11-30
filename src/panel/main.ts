import type { OrcaFrameApi } from 'orca/frame';
import type { Disposable, EditorTypography } from 'orca/host';
import {
  DEFAULT_PLUGIN_SETTINGS,
  type PluginSettings,
} from '../protocol.ts';
import { isRtlLocale as sharedIsRtlLocale, t } from '../shared/i18n.ts';
import { PanelBridge } from './bridge.ts';
import { LiveAnnouncer, clear, h } from './ui/dom.ts';
import { createIcon } from './ui/icons.ts';
import { ToastManager } from './ui/primitives.ts';
import { SplitView } from './ui/split-view.ts';
import type { Tree } from './ui/tree.ts';
import { ClustersExplorer } from './views/clusters-explorer.ts';
import { HelmReposExplorer } from './views/helm-repos-explorer.ts';
import type { InspectorPane } from './views/inspector-pane.ts';

export function isRtlLocale(locale: string): boolean {
  return sharedIsRtlLocale(locale);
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

export interface PanelAppHandle {
  bridge: PanelBridge;
  explorer: ClustersExplorer;
  helmRepos: HelmReposExplorer;
  inspector: InspectorPane;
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
  const locale = bridge.getLocale();

  applyLocaleDirection(locale);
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
        explorerRef?.inspector.syncTheme();
      })
    );
    disposables.push(
      orca.on('editor.typography.changed', (typography) => {
        applyEditorTypography(typography);
        explorerRef?.inspector.syncTypography();
      })
    );
    if (orca.host.has('editor.readTypography')) {
      void orca.host
        .call('editor.readTypography')
        .then((typography) => {
          if (typography) {
            applyEditorTypography(typography);
            explorerRef?.inspector.syncTypography();
          }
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
    t(locale, 'app.readOnly')
  );

  const contextBadge = h('span', { className: 'k8s-badge k8s-mono', hidden: true }, '');

  let explorerRef: ClustersExplorer | null = null;
  let helmReposRef: HelmReposExplorer | null = null;
  const splitView = new SplitView({
    initialRatio: 0.32,
    minPrimaryPx: 180,
    minSecondaryPx: 240,
    onRatioChange: (ratio) => {
      explorerRef?.persistSplitRatio(ratio);
    },
  });

  const explorer = new ClustersExplorer({
    bridge,
    orca,
    splitView,
    toasts,
    announcer,
    getLocale: () => bridge.getLocale(),
    onSettingsSynced: (settings) => {
      currentSettings = settings;
      readOnlyBadge.hidden = !settings.readOnlyMode;
      helmReposRef?.setReadOnlyMode(settings.readOnlyMode);
    },
    onBootstrapSynced: (payload) => {
      if (payload.activeContext) {
        contextBadge.hidden = false;
        contextBadge.textContent = payload.activeNamespace
          ? `${payload.activeContext} (${payload.activeNamespace})`
          : payload.activeContext;
      } else {
        contextBadge.hidden = true;
      }
    },
  });
  explorerRef = explorer;

  const helmRepos = new HelmReposExplorer({
    bridge,
    splitView,
    toasts,
    announcer,
    getLocale: () => bridge.getLocale(),
    getActiveContext: () => explorer.getActiveContext(),
    getActiveNamespace: () => explorer.getActiveNamespace(),
    onShowHelmPayload: (payload) => explorer.inspector.showHelmPayload(payload),
    onShowHelmLoading: (loading, error) => explorer.inspector.showHelmLoading(loading, error),
    onReleaseMutated: () => explorer.refreshHelmReleasesBranch(),
  });
  helmReposRef = helmRepos;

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
        h('h1', { className: 'k8s-title' }, t(locale, 'app.title'))
      ),
      readOnlyBadge,
      contextBadge
    ),
    h(
      'div',
      { className: 'k8s-header-group' },
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'toolbar.createResource'),
          attrs: { 'aria-label': t(locale, 'toolbar.createResource') },
          onClick: () => explorer.openCreateDialog(),
        },
        createIcon('plus', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'toolbar.multiDoc'),
          attrs: { 'aria-label': t(locale, 'toolbar.multiDoc') },
          onClick: () => explorer.openMultiDocModal('apply'),
        },
        createIcon('upload', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'toolbar.kubeconfig'),
          attrs: { 'aria-label': t(locale, 'toolbar.kubeconfig') },
          onClick: () => explorer.openKubeconfigManager(),
        },
        createIcon('sliders', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'toolbar.portForwards'),
          attrs: { 'aria-label': t(locale, 'toolbar.portForwards') },
          onClick: () => explorer.openPortForwardSessions(),
        },
        createIcon('port-forward', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'toolbar.dashboard'),
          attrs: { 'aria-label': t(locale, 'toolbar.dashboard') },
          onClick: () => explorer.openDashboard(),
        },
        createIcon('dashboard', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'inspector.tabWatches'),
          attrs: { 'aria-label': t(locale, 'inspector.tabWatches') },
          onClick: () => {
            splitView.setActivePane('secondary');
            void explorer.inspector.openWatches();
          },
        },
        createIcon('watch', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'toolbar.refreshExplorer'),
          attrs: { 'aria-label': t(locale, 'toolbar.refreshExplorer') },
          onClick: () => {
            void explorer.refreshExplorer(true);
          },
        },
        createIcon('refresh', '', 14)
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-icon-btn',
          title: t(locale, 'toolbar.collapseAll'),
          attrs: { 'aria-label': t(locale, 'toolbar.collapseAll') },
          onClick: () => explorer.collapseAll(),
        },
        createIcon('collapse', '', 14)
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
      t(locale, 'app.backToClusters')
    )
  );

  const explorerStack = h(
    'div',
    { className: 'k8s-explorer-stack' },
    explorer.primaryContainer,
    helmRepos.element
  );

  splitView.primaryPane.appendChild(explorerStack);
  splitView.secondaryPane.appendChild(mobileBackBar);
  splitView.secondaryPane.appendChild(explorer.inspectorHost);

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
      explorer.setReadOnlyMode(settings.readOnlyMode);
      helmRepos.setReadOnlyMode(settings.readOnlyMode);
      explorer.inspector.syncWatchSetting(settings.enableWatchStream);
    })
  );

  disposables.push(
    bridge.onEvent('k8s:status', (status) => {
      readOnlyBadge.hidden = !status.readOnlyMode;
      explorer.setReadOnlyMode(status.readOnlyMode);
      helmRepos.setReadOnlyMode(status.readOnlyMode);
      if (status.activeContext) {
        contextBadge.hidden = false;
        contextBadge.textContent = status.activeNamespace
          ? `${status.activeContext} (${status.activeNamespace})`
          : status.activeContext;
      } else {
        contextBadge.hidden = true;
      }
    })
  );

  disposables.push(
    bridge.onEvent('k8s:command', ({ commandId }) => {
      explorer.handleCommandEvent(commandId, currentSettings.readOnlyMode);
    })
  );

  const refresh = async (forceReload = false): Promise<void> => {
    await explorer.refreshExplorer(forceReload);
    if (bridge.isConnectedToHost()) {
      await helmRepos.loadRepos();
    }
  };
  if (bridge.isConnectedToHost()) {
    void refresh(false);
  }

  return {
    bridge,
    explorer,
    helmRepos,
    inspector: explorer.inspector,
    tree: explorer.tree,
    splitView,
    toasts,
    refresh,
    dispose: () => {
      explorer.dispose();
      helmRepos.dispose();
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
