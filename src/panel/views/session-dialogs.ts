import type { OrcaFrameApi } from 'orca/frame';
import type { StreamEventPayload } from '../../protocol.ts';
import { t } from '../../shared/i18n.ts';
import type { PodLogsTargetsResponse } from '../../shared/inspect-types.ts';
import type {
  DashboardSessionDto,
  DashboardStartResult,
  ExecRunResult,
  PortForwardSessionDto,
  PortForwardTargetInfo,
} from '../../shared/session-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { Modal } from '../ui/dialog.ts';
import { clear, copyTextSync, h } from '../ui/dom.ts';
import { createIcon } from '../ui/icons.ts';
import { createEmptyState, type ToastManager } from '../ui/primitives.ts';

/**
 * Parses a command input string into a fixed argument array (`string[]`) client-side.
 * Supports newline-separated arguments (one arg per line) or whitespace-separated tokens
 * with simple single/double quotes — zero server-side shell interpolation.
 */
export function parseExecCommandArgs(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.includes('\n')) {
    return trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  const args: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;
  let escaping = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i]!;
    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }
    if (ch === '\\' && quote !== "'") {
      escaping = true;
      continue;
    }
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/.test(ch)) {
      if (current.length > 0) {
        args.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }

  if (current.length > 0) {
    args.push(current);
  }
  return args;
}

function formatByteCount(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

// ---------------------------------------------------------------------------
// 1. Non-Interactive Exec Dialog
// ---------------------------------------------------------------------------

export interface ExecDialogOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  readOnlyMode: boolean;
  node: ExplorerNodeDto;
}

export function openExecDialog(options: ExecDialogOptions): Modal {
  const { bridge, toasts, locale, readOnlyMode, node } = options;
  const podName = node.resource?.name ?? node.label;
  const namespace = node.namespace ?? node.resource?.namespace ?? 'default';
  let podUid = node.resource?.uid ?? '';
  let selectedContainer = '';
  let running = false;

  const containerSelect = h(
    'select',
    {
      className: 'k8s-select',
      attrs: { 'aria-label': t(locale, 'exec.container') },
      onChange: (ev) => {
        selectedContainer = (ev.target as HTMLSelectElement).value;
      },
    },
    h('option', { value: '' }, '...')
  );

  const cmdInput = h('textarea', {
    className: 'k8s-input k8s-mono',
    rows: 2,
    placeholder: t(locale, 'exec.commandPlaceholder'),
    attrs: {
      'aria-label': t(locale, 'exec.commandLabel'),
      spellcheck: 'false',
    },
  });

  const timeoutInput = h('input', {
    type: 'number',
    className: 'k8s-input k8s-mono',
    value: '30000',
    attrs: { min: '1000', max: '115000', 'aria-label': t(locale, 'exec.timeoutLabel') },
  });

  const argvPreviewHost = h('div', { className: 'k8s-exec-argv' });
  const resultHost = h('div', { className: 'k8s-exec-result', hidden: true });
  const errorBanner = h('div', { className: 'k8s-pf-error-banner', hidden: true });

  const renderArgvPreview = (): string[] => {
    const argv = parseExecCommandArgs(cmdInput.value);
    clear(argvPreviewHost);
    argvPreviewHost.appendChild(h('span', null, t(locale, 'exec.argsPreview')));
    for (const arg of argv) {
      argvPreviewHost.appendChild(h('span', { className: 'k8s-exec-arg-pill' }, arg));
    }
    return argv;
  };

  cmdInput.addEventListener('input', () => {
    renderArgvPreview();
  });

  const runBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: readOnlyMode,
      onClick: () => void executeCommand(),
    },
    createIcon('play', '', 12),
    t(locale, 'exec.run')
  );

  const renderExecResult = (res: ExecRunResult): void => {
    resultHost.hidden = false;
    clear(resultHost);
    const badgeCls = res.exitCode === 0 ? 'k8s-badge k8s-badge-ready' : 'k8s-badge k8s-badge-error';
    resultHost.appendChild(
      h(
        'div',
        { className: 'k8s-exec-result-meta' },
        h('span', { className: badgeCls, dataset: { execExitCode: String(res.exitCode) } }, t(locale, 'exec.exitCode', res.exitCode)),
        h('span', { className: 'k8s-mono' }, `${res.durationMs} ms`)
      )
    );

    const buildStreamBlock = (label: string, text: string, isStderr: boolean): HTMLElement =>
      h(
        'div',
        null,
        h(
          'div',
          { className: 'k8s-exec-stream-header' },
          h('span', null, label),
          text
            ? h(
                'button',
                {
                  type: 'button',
                  className: 'k8s-btn k8s-btn-xs',
                  onClick: () => {
                    const ok = copyTextSync(text);
                    toasts.show({
                      message: ok ? t(locale, 'toast.copied', label) : t(locale, 'toast.copyFailed'),
                      tone: ok ? 'success' : 'warning',
                    });
                  },
                },
                createIcon('copy', '', 11),
                t(locale, 'inspector.copy')
              )
            : null
        ),
        h(
          'pre',
          {
            className: isStderr ? 'k8s-exec-pre is-stderr' : 'k8s-exec-pre',
            dataset: { execStream: isStderr ? 'stderr' : 'stdout' },
          },
          text || t(locale, 'exec.emptyOutput')
        )
      );

    resultHost.appendChild(buildStreamBlock(t(locale, 'exec.stdout'), res.stdout, false));
    resultHost.appendChild(buildStreamBlock(t(locale, 'exec.stderr'), res.stderr, true));
  };

  const executeCommand = async (): Promise<void> => {
    if (readOnlyMode || running) return;
    errorBanner.hidden = true;
    const argv = renderArgvPreview();
    if (argv.length === 0) {
      errorBanner.hidden = false;
      errorBanner.textContent = t(locale, 'exec.commandRequired');
      return;
    }
    if (!selectedContainer) {
      errorBanner.hidden = false;
      errorBanner.textContent = 'Select a target container.';
      return;
    }

    const parsedTimeout = Number.parseInt(timeoutInput.value, 10);
    const timeoutMs = Number.isFinite(parsedTimeout) ? parsedTimeout : 30000;

    running = true;
    runBtn.disabled = true;
    runBtn.textContent = t(locale, 'exec.running');

    const res = await bridge.op<ExecRunResult>(
      {
        op: 'exec.run',
        context: node.context,
        namespace,
        params: {
          context: node.context,
          namespace,
          podName,
          podUid,
          container: selectedContainer,
          command: argv,
          timeoutMs,
        },
      },
      { scope: 'exec:run', timeoutMs: Math.min(120_000, timeoutMs + 5_000) }
    );

    running = false;
    runBtn.disabled = readOnlyMode;
    runBtn.textContent = t(locale, 'exec.run');

    if (res.stale) return;
    if (!res.response.ok) {
      errorBanner.hidden = false;
      errorBanner.textContent = res.response.error.message;
      return;
    }

    renderExecResult(res.response.data);
  };

  const body = h(
    'div',
    { className: 'k8s-exec-form' },
    readOnlyMode ? h('div', { className: 'k8s-notice-box' }, t(locale, 'exec.readOnlyNotice')) : null,
    h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'exec.container')), containerSelect),
    h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'exec.commandLabel')), cmdInput),
    argvPreviewHost,
    h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'exec.timeoutLabel')), timeoutInput),
    errorBanner,
    resultHost
  );

  const modal = new Modal({
    title: t(locale, 'exec.title', podName),
    width: 'lg',
    body,
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.close')),
      runBtn,
    ],
  });
  modal.open();
  renderArgvPreview();

  // Populate containers lazily via logs.targets
  void bridge
    .op<PodLogsTargetsResponse>(
      {
        op: 'logs.targets',
        context: node.context,
        namespace,
        params: { context: node.context, resource: node.resource },
      },
      { scope: `exec:targets:${node.id}` }
    )
    .then((res) => {
      if (res.stale || !res.response.ok) return;
      const podOpt = res.response.data.pods[0];
      if (!podOpt) return;
      if (podOpt.uid && !podUid) podUid = podOpt.uid;
      clear(containerSelect);
      for (const c of podOpt.containers) {
        containerSelect.appendChild(
          h('option', { value: c.name }, c.category === 'app' ? c.name : `${c.name} [${c.category}]`)
        );
      }
      selectedContainer = podOpt.containers[0]?.name ?? '';
      containerSelect.value = selectedContainer;
    });

  return modal;
}

// ---------------------------------------------------------------------------
// 2. Port Forward Dialog (Pod / Service / Deployment)
// ---------------------------------------------------------------------------

export interface PortForwardDialogOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  node: ExplorerNodeDto;
  onStarted?: (session: PortForwardSessionDto) => void;
}

export function openPortForwardDialog(options: PortForwardDialogOptions): Modal {
  const { bridge, toasts, locale, node, onStarted } = options;
  const targetKind = node.resource?.kind ?? 'Pod';
  const targetName = node.resource?.name ?? node.label;

  let targetInfo: PortForwardTargetInfo | null = null;
  let starting = false;

  const statusLine = h('div', { className: 'k8s-field-hint' }, t(locale, 'pf.inspecting'));
  const portChipsHost = h('div', { className: 'k8s-pf-port-chips', hidden: true });
  const errorBanner = h('div', { className: 'k8s-pf-error-banner', hidden: true });

  const remotePortInput = h('input', {
    type: 'number',
    className: 'k8s-input k8s-mono',
    placeholder: '8080',
    attrs: { min: '1', max: '65535', 'aria-label': t(locale, 'pf.remotePort'), 'data-role': 'pf-remote-port' },
  });

  const localPortInput = h('input', {
    type: 'number',
    className: 'k8s-input k8s-mono',
    placeholder: t(locale, 'pf.localPortPlaceholder'),
    attrs: { min: '1', max: '65535', 'aria-label': t(locale, 'pf.localPort'), 'data-role': 'pf-local-port' },
  });

  const backendPodSelect = h(
    'select',
    {
      className: 'k8s-select',
      attrs: { 'aria-label': t(locale, 'pf.backendPod'), 'data-role': 'pf-backend-pod' },
    },
    h('option', { value: '' }, t(locale, 'pf.selectBackendPod'))
  );
  const backendPodField = h(
    'label',
    { className: 'k8s-field', hidden: true },
    h('span', { className: 'k8s-field-label' }, t(locale, 'pf.backendPod')),
    backendPodSelect
  );

  const startBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: true,
      attrs: { 'data-action': 'pf-start' },
      onClick: () => void submitForward(),
    },
    createIcon('port-forward', '', 12),
    t(locale, 'pf.start')
  );

  const syncStartEnabled = (): void => {
    if (starting || !targetInfo) {
      startBtn.disabled = true;
      return;
    }
    const rPort = Number.parseInt(remotePortInput.value, 10);
    const validRemote = Number.isInteger(rPort) && rPort >= 1 && rPort <= 65535;
    const needsPod = targetInfo.requiresPodSelection;
    const hasPod = !needsPod || backendPodSelect.value.trim().length > 0;
    startBtn.disabled = !(validRemote && hasPod);
  };

  remotePortInput.addEventListener('input', syncStartEnabled);
  backendPodSelect.addEventListener('change', syncStartEnabled);

  const submitForward = async (): Promise<void> => {
    if (!targetInfo || starting) return;
    errorBanner.hidden = true;

    const remotePort = Number.parseInt(remotePortInput.value, 10);
    const localPortRaw = localPortInput.value.trim();
    const localPort = localPortRaw ? Number.parseInt(localPortRaw, 10) : undefined;

    let backendPodName: string | undefined;
    let backendPodUid: string | undefined;
    if (targetInfo.requiresPodSelection) {
      backendPodName = backendPodSelect.value.trim();
      const matched = targetInfo.backendPods?.find((p) => p.name === backendPodName);
      backendPodUid = matched?.uid;
    }

    starting = true;
    syncStartEnabled();

    const res = await bridge.op<PortForwardSessionDto>(
      {
        op: 'portforward.start',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
          remotePort,
          ...(localPort !== undefined ? { localPort } : {}),
          ...(backendPodName ? { backendPodName } : {}),
          ...(backendPodUid ? { backendPodUid } : {}),
        },
      },
      { scope: 'pf:start' }
    );

    starting = false;
    syncStartEnabled();

    if (res.stale) return;
    if (!res.response.ok) {
      errorBanner.hidden = false;
      errorBanner.textContent = res.response.error.message;
      return;
    }

    const session = res.response.data;
    modal.close();
    toasts.show({
      message: t(locale, 'pf.started', session.localPort, session.podName, session.podRemotePort),
      tone: 'success',
    });
    onStarted?.(session);
  };

  const body = h(
    'div',
    { className: 'k8s-pf-form' },
    statusLine,
    portChipsHost,
    backendPodField,
    h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'pf.remotePort')), remotePortInput),
    h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'pf.localPort')), localPortInput),
    errorBanner
  );

  const modal = new Modal({
    title: t(locale, 'pf.title', targetKind, targetName),
    width: 'md',
    body,
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel')),
      startBtn,
    ],
  });
  modal.open();

  void bridge
    .op<PortForwardTargetInfo>(
      {
        op: 'portforward.inspectTarget',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
        },
      },
      { scope: `pf:inspect:${node.id}` }
    )
    .then((res) => {
      if (res.stale) return;
      if (!res.response.ok) {
        statusLine.hidden = true;
        errorBanner.hidden = false;
        errorBanner.textContent = res.response.error.message;
        return;
      }

      targetInfo = res.response.data;
      statusLine.hidden = true;

      // Prefill ONLY the first declared TCP port (editable); leave blank if none declared
      if (targetInfo.defaultRemotePort !== undefined) {
        remotePortInput.value = String(targetInfo.defaultRemotePort);
      } else {
        statusLine.hidden = false;
        statusLine.textContent = t(locale, 'pf.noDeclaredPorts');
      }

      if (targetInfo.declaredTcpPorts.length > 0) {
        portChipsHost.hidden = false;
        clear(portChipsHost);
        for (const p of targetInfo.declaredTcpPorts) {
          const label = p.name ? `${p.port}/${p.protocol} (${p.name})` : `${p.port}/${p.protocol}`;
          portChipsHost.appendChild(
            h(
              'button',
              {
                type: 'button',
                className: 'k8s-btn k8s-btn-xs',
                onClick: () => {
                  remotePortInput.value = String(p.port);
                  syncStartEnabled();
                },
              },
              label
            )
          );
        }
      }

      if (targetInfo.requiresPodSelection) {
        backendPodField.hidden = false;
        clear(backendPodSelect);
        // Never silently pre-select a backend Pod for Deployments!
        backendPodSelect.appendChild(h('option', { value: '' }, t(locale, 'pf.selectBackendPod')));
        const pods = targetInfo.backendPods ?? [];
        for (const pod of pods) {
          backendPodSelect.appendChild(
            h('option', { value: pod.name }, `${pod.name} (${pod.status})`)
          );
        }
        backendPodSelect.value = '';
        if (pods.length === 0) {
          errorBanner.hidden = false;
          errorBanner.textContent = targetInfo.warning ?? t(locale, 'pf.noBackendPods');
        }
      }

      syncStartEnabled();
    });

  return modal;
}

// ---------------------------------------------------------------------------
// 3. Port Forward Sessions Drawer / Tab View
// ---------------------------------------------------------------------------

export interface PortForwardSessionsViewOptions {
  bridge: PanelBridge;
  orca?: OrcaFrameApi;
  toasts: ToastManager;
  getLocale: () => string;
  onCountChange?: (count: number) => void;
}

export class PortForwardSessionsView {
  public readonly element: HTMLDivElement;

  private readonly bridge: PanelBridge;
  private readonly orca?: OrcaFrameApi;
  private readonly toasts: ToastManager;
  private readonly getLocale: () => string;
  private readonly onCountChange?: (count: number) => void;

  private sessions: PortForwardSessionDto[] = [];

  constructor(options: PortForwardSessionsViewOptions) {
    this.bridge = options.bridge;
    this.orca = options.orca;
    this.toasts = options.toasts;
    this.getLocale = options.getLocale;
    this.onCountChange = options.onCountChange;
    this.element = h('div', { className: 'k8s-pf-sessions' });
    this.render();
  }

  public activeCount(): number {
    return this.sessions.filter((s) => s.status === 'active').length;
  }

  public getSessions(): PortForwardSessionDto[] {
    return [...this.sessions];
  }

  public upsertSession(session: PortForwardSessionDto): void {
    const idx = this.sessions.findIndex((s) => s.sessionId === session.sessionId);
    if (session.status === 'stopped') {
      if (idx !== -1) this.sessions.splice(idx, 1);
    } else if (idx !== -1) {
      this.sessions[idx] = session;
    } else {
      this.sessions.push(session);
    }
    this.onCountChange?.(this.activeCount());
    this.render();
  }

  public async refreshList(context?: string): Promise<void> {
    const res = await this.bridge.op<{ sessions: PortForwardSessionDto[] }>(
      {
        op: 'portforward.list',
        params: context ? { context } : {},
      },
      { scope: 'pf:list', bindEpoch: false }
    );
    if (res.stale || !res.response.ok) return;
    this.sessions = Array.isArray(res.response.data?.sessions) ? res.response.data.sessions : [];
    this.onCountChange?.(this.activeCount());
    this.render();
  }

  public handleStreamEvent(payload: StreamEventPayload): void {
    if (payload.kind !== 'portforward') return;
    const first = Array.isArray(payload.items) ? (payload.items[0] as PortForwardSessionDto | undefined) : undefined;
    if (first && first.sessionId) {
      this.upsertSession(first);
    } else if (payload.done) {
      this.sessions = this.sessions.filter((s) => s.sessionId !== payload.streamId);
      this.onCountChange?.(this.activeCount());
      this.render();
    }
  }

  public reset(): void {
    this.sessions = [];
    this.onCountChange?.(0);
    this.render();
  }

  private async stopSession(session: PortForwardSessionDto): Promise<void> {
    const locale = this.getLocale();
    const res = await this.bridge.op<{ stopped: boolean }>(
      {
        op: 'portforward.stop',
        params: { sessionId: session.sessionId },
      },
      { scope: `pf:stop:${session.sessionId}`, bindEpoch: false }
    );
    if (res.stale) return;
    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      return;
    }
    this.sessions = this.sessions.filter((s) => s.sessionId !== session.sessionId);
    this.onCountChange?.(this.activeCount());
    this.render();
    this.toasts.show({ message: t(locale, 'pf.stopped', session.localPort), tone: 'info' });
  }

  private render(): void {
    const locale = this.getLocale();
    clear(this.element);

    if (this.sessions.length === 0) {
      this.element.appendChild(
        createEmptyState({
          icon: 'port-forward',
          title: t(locale, 'inspector.tabPortForwards'),
          description: t(locale, 'pf.empty'),
        })
      );
      return;
    }

    const canOpenExternal = typeof this.orca?.shell?.openExternal === 'function';

    for (const s of this.sessions) {
      const badgeCls =
        s.status === 'active'
          ? 'k8s-badge k8s-badge-ready'
          : s.status === 'error'
            ? 'k8s-badge k8s-badge-error'
            : 'k8s-badge';
      const statusLabel =
        s.status === 'active'
          ? t(locale, 'pf.statusActive')
          : s.status === 'error'
            ? t(locale, 'pf.statusError')
            : t(locale, 'pf.statusStopped');

      this.element.appendChild(
        h(
          'div',
          { className: 'k8s-pf-card', dataset: { pfSessionId: s.sessionId } },
          h(
            'div',
            { className: 'k8s-pf-card-head' },
            h(
              'span',
              { className: 'k8s-pf-card-title' },
              createIcon('port-forward', 'k8s-tone-ready', 13),
              `${s.targetKind} ${s.namespace}/${s.targetName}${s.targetKind !== 'Pod' ? ` → ${s.podName}` : ''}`
            ),
            h('span', { className: badgeCls }, statusLabel)
          ),
          h(
            'div',
            { className: 'k8s-pf-card-meta k8s-mono' },
            h('span', null, `${s.localHost}:${s.localPort} → :${s.podRemotePort}`),
            h(
              'span',
              null,
              `conn ${s.activeConnections}/${s.totalConnections} · ↓${formatByteCount(s.bytesIn)} ↑${formatByteCount(s.bytesOut)}`
            )
          ),
          s.lastError ? h('div', { className: 'k8s-pf-error-banner' }, s.lastError) : null,
          h(
            'div',
            { className: 'k8s-pf-card-actions' },
            h(
              'button',
              {
                type: 'button',
                className: 'k8s-btn k8s-btn-xs',
                onClick: () => {
                  const ok = copyTextSync(s.url);
                  this.toasts.show({
                    message: ok ? t(locale, 'toast.copied', s.url) : t(locale, 'toast.copyFailed'),
                    tone: ok ? 'success' : 'warning',
                  });
                },
              },
              createIcon('copy', '', 11),
              t(locale, 'pf.copyUrl')
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'k8s-btn k8s-btn-xs',
                onClick: () => {
                  if (canOpenExternal) {
                    void this.orca!.shell!.openExternal(s.url);
                  } else {
                    copyTextSync(s.url);
                    this.toasts.show({ message: t(locale, 'pf.browserOpenUnavailable'), tone: 'info' });
                  }
                },
              },
              createIcon('external-link', '', 11),
              t(locale, 'pf.openExternal')
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'k8s-btn k8s-btn-xs k8s-btn-danger',
                attrs: { 'data-action': 'pf-stop' },
                onClick: () => void this.stopSession(s),
              },
              createIcon('stop', '', 11),
              t(locale, 'pf.stop')
            )
          )
        )
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Kubernetes Dashboard Launcher & Browser-Mode Degradation Modal
// ---------------------------------------------------------------------------

export interface DashboardLauncherOptions {
  bridge: PanelBridge;
  orca?: OrcaFrameApi;
  toasts: ToastManager;
  locale: string;
  context: string;
}

export function openDashboardLauncher(options: DashboardLauncherOptions): Modal {
  const { bridge, orca, toasts, locale, context } = options;
  const contentHost = h('div', { className: 'k8s-dashboard-box' }, h('p', null, t(locale, 'dashboard.starting')));
  let activeSession: DashboardSessionDto | null = null;

  const stopBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-danger',
      hidden: true,
      attrs: { 'data-action': 'dashboard-stop' },
      onClick: () => {
        if (!activeSession) return;
        const sid = activeSession.sessionId;
        void bridge
          .op<{ stopped: boolean }>({ op: 'dashboard.stop', params: { sessionId: sid } }, { bindEpoch: false })
          .then((res) => {
            if (!res.stale && res.response.ok) {
              activeSession = null;
              toasts.show({ message: t(locale, 'dashboard.stopped'), tone: 'info' });
              modal.close();
            }
          });
      },
    },
    createIcon('stop', '', 12),
    t(locale, 'dashboard.stop')
  );

  const modal = new Modal({
    title: t(locale, 'dashboard.title'),
    width: 'md',
    body: contentHost,
    footer: [
      stopBtn,
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.close')),
    ],
  });
  modal.open();

  void bridge
    .op<DashboardStartResult>(
      {
        op: 'dashboard.start',
        context,
        params: { context },
      },
      { scope: 'dashboard:start' }
    )
    .then(async (res) => {
      if (res.stale) return;
      clear(contentHost);
      if (!res.response.ok) {
        contentHost.appendChild(
          h('div', { className: 'k8s-pf-error-banner', dataset: { dashboardError: res.response.error.code } }, res.response.error.message)
        );
        return;
      }

      const session = res.response.data.session;
      activeSession = session;
      stopBtn.hidden = false;

      const canOpenExternal = typeof orca?.shell?.openExternal === 'function';

      contentHost.appendChild(h('p', null, t(locale, 'dashboard.running', session.context)));
      contentHost.appendChild(
        h(
          'div',
          { className: 'k8s-field-hint k8s-mono' },
          t(locale, 'dashboard.serviceInfo', session.serviceNamespace, session.serviceName, session.serviceScheme, session.servicePort)
        )
      );
      contentHost.appendChild(h('div', { className: 'k8s-dashboard-url', dataset: { dashboardUrl: session.url } }, session.url));

      if (!canOpenExternal) {
        contentHost.appendChild(
          h('div', { className: 'k8s-notice-box', dataset: { browserFallback: 'true' } }, t(locale, 'dashboard.browserModeNotice'))
        );
      }

      const actionsRow = h(
        'div',
        { className: 'k8s-pf-card-actions' },
        canOpenExternal
          ? h(
              'button',
              {
                type: 'button',
                className: 'k8s-btn k8s-btn-primary',
                attrs: { 'data-action': 'dashboard-open-external' },
                onClick: () => {
                  void orca!.shell!.openExternal(session.url);
                },
              },
              createIcon('external-link', '', 12),
              t(locale, 'dashboard.openExternal')
            )
          : null,
        h(
          'button',
          {
            type: 'button',
            className: canOpenExternal ? 'k8s-btn' : 'k8s-btn k8s-btn-primary',
            attrs: { 'data-action': 'dashboard-copy-url' },
            onClick: () => {
              const ok = copyTextSync(session.url);
              toasts.show({
                message: ok ? t(locale, 'toast.copied', session.url) : t(locale, 'toast.copyFailed'),
                tone: ok ? 'success' : 'warning',
              });
            },
          },
          createIcon('copy', '', 12),
          t(locale, 'dashboard.copyUrl')
        )
      );
      contentHost.appendChild(actionsRow);

      if (canOpenExternal) {
        try {
          await orca!.shell!.openExternal(session.url);
        } catch {
          // URL & button remain available in the modal
        }
      }
    });

  return modal;
}
