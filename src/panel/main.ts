import type { OrcaFrameApi } from 'orca/frame';
import type { Disposable, EditorTypography } from 'orca/host';
import {
  DEFAULT_PLUGIN_SETTINGS,
  type PluginSettings,
} from '../protocol.ts';
import { isRtlLocale as sharedIsRtlLocale, t, type MessageKey } from '../shared/i18n.ts';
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
  applyLocale: (nextLocale: string) => void;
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
  const initialLocale = bridge.getLocale();

  applyLocaleDirection(initialLocale);
  if (!document.documentElement.classList.contains('light') && !document.documentElement.classList.contains('dark')) {
    const prefersLight =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: light)').matches;
    applyColorScheme(prefersLight ? 'light' : 'dark');
  }

  let explorerRef: ClustersExplorer | null = null;
  let helmReposRef: HelmReposExplorer | null = null;

  const titleEl = h('h1', { className: 'k8s-title' }, t(initialLocale, 'app.title'));
  const readOnlyLabelEl = h('span', null, t(initialLocale, 'app.readOnly'));
  const readOnlyBadge = h(
    'span',
    { className: 'k8s-badge k8s-badge-warning', hidden: true },
    createIcon('lock', '', 11),
    readOnlyLabelEl
  );

  const contextBadge = h('span', { className: 'k8s-badge k8s-mono', hidden: true }, '');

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

  const localizedToolbarButtons: Array<{ btn: HTMLButtonElement; key: MessageKey }> = [];
  const makeToolbarButton = (
    key: MessageKey,
    icon: Parameters<typeof createIcon>[0],
    onClick: () => void
  ): HTMLButtonElement => {
    const label = t(initialLocale, key);
    const btn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-icon-btn',
        title: label,
        attrs: { 'aria-label': label },
        onClick,
      },
      createIcon(icon, '', 14)
    );
    localizedToolbarButtons.push({ btn, key });
    return btn;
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
        titleEl
      ),
      readOnlyBadge,
      contextBadge
    ),
    h(
      'div',
      { className: 'k8s-header-group' },
      makeToolbarButton('toolbar.createResource', 'plus', () => explorer.openCreateDialog()),
      makeToolbarButton('toolbar.multiDoc', 'upload', () => explorer.openMultiDocModal('apply')),
      makeToolbarButton('toolbar.kubeconfig', 'sliders', () => explorer.openKubeconfigManager()),
      makeToolbarButton('toolbar.portForwards', 'port-forward', () => explorer.openPortForwardSessions()),
      makeToolbarButton('toolbar.dashboard', 'dashboard', () => explorer.openDashboard()),
      makeToolbarButton('inspector.tabWatches', 'watch', () => {
        splitView.setActivePane('secondary');
        void explorer.inspector.openWatches();
      }),
      makeToolbarButton('toolbar.refreshExplorer', 'refresh', () => {
        void explorer.refreshExplorer(true);
      }),
      makeToolbarButton('toolbar.collapseAll', 'collapse', () => explorer.collapseAll())
    )
  );

  const mobileBackLabelEl = h('span', null, t(initialLocale, 'app.backToClusters'));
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
      mobileBackLabelEl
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

  /**
   * Live zero-query locale switch: updates `lang`/`dir` and repaints all visible UI strings
   * cleanly without issuing any `k8s:bootstrap` or cluster `k8s:op` requests.
   */
  const applyLocale = (nextLocale: string): void => {
    bridge.setLocale(nextLocale);
    applyLocaleDirection(nextLocale);
    titleEl.textContent = t(nextLocale, 'app.title');
    readOnlyLabelEl.textContent = t(nextLocale, 'app.readOnly');
    mobileBackLabelEl.textContent = t(nextLocale, 'app.backToClusters');
    for (const entry of localizedToolbarButtons) {
      const label = t(nextLocale, entry.key);
      entry.btn.title = label;
      entry.btn.setAttribute('aria-label', label);
    }
    explorer.applyLocale();
    helmRepos.applyLocale();
  };

  if (orca) {
    disposables.push(
      orca.on('theme', (event) => {
        applyColorScheme(event.colorScheme);
        explorer.inspector.syncTheme();
      })
    );
    disposables.push(
      orca.on('editor.typography.changed', (typography) => {
        applyEditorTypography(typography);
        explorer.inspector.syncTypography();
      })
    );
    disposables.push(
      orca.on('locale', (payload) => {
        const nextLocale =
          typeof payload === 'string'
            ? payload
            : payload && typeof payload === 'object' && 'locale' in payload && typeof (payload as { locale?: unknown }).locale === 'string'
              ? (payload as { locale: string }).locale
              : orca.locale;
        if (nextLocale) {
          applyLocale(nextLocale);
        }
      })
    );
    if (orca.host.has('editor.readTypography')) {
      void orca.host
        .call('editor.readTypography')
        .then((typography) => {
          if (typography) {
            applyEditorTypography(typography);
            explorer.inspector.syncTypography();
          }
        })
        .catch(() => {
          // keep CSS defaults
        });
    }
  }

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
    applyLocale,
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
