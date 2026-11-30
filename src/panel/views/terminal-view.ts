import * as serializeMod from '@xterm/addon-serialize';
import type { SerializeAddon } from '@xterm/addon-serialize';
import * as xtermMod from '@xterm/xterm';
import type { ITheme, Terminal } from '@xterm/xterm';

type TerminalConstructor = typeof Terminal;
type SerializeAddonConstructor = typeof SerializeAddon;

function resolveModuleExport<T>(mod: unknown, exportName: string): T | undefined {
  if (!mod || typeof mod !== 'object') return undefined;
  const rec = mod as Record<string, unknown>;
  if (typeof rec[exportName] === 'function') {
    return rec[exportName] as T;
  }
  const defKey = 'default';
  const defVal = rec[defKey];
  if (defVal && typeof defVal === 'object') {
    const defRec = defVal as Record<string, unknown>;
    if (typeof defRec[exportName] === 'function') {
      return defRec[exportName] as T;
    }
  }
  return undefined;
}

const TerminalCtor = resolveModuleExport<TerminalConstructor>(xtermMod, 'Terminal');
const SerializeAddonCtor = resolveModuleExport<SerializeAddonConstructor>(serializeMod, 'SerializeAddon');
import type { StreamEventPayload } from '../../protocol.ts';
import { t } from '../../shared/i18n.ts';
import type { PodContainerOption, PodLogsTargetsResponse } from '../../shared/inspect-types.ts';
import type {
  TerminalReattachDto,
  TerminalSessionDto,
} from '../../shared/session-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { clear, h } from '../ui/dom.ts';
import { createIcon } from '../ui/icons.ts';
import { createEmptyState, type ToastManager } from '../ui/primitives.ts';

const SHELL_PRESETS: ReadonlyArray<{ label: string; command: string[] }> = [
  { label: '/bin/sh', command: ['/bin/sh'] },
  { label: '/bin/bash', command: ['/bin/bash'] },
  { label: 'sh', command: ['sh'] },
  { label: 'ash', command: ['ash'] },
];

export interface TerminalViewOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  getLocale: () => string;
  onSessionCountChange?: (count: number) => void;
}

interface AttachedTerminalSession {
  dto: TerminalSessionDto;
  lastSeq: number;
  terminal: Terminal | null;
  serializeAddon: SerializeAddon | null;
  mountEl: HTMLDivElement;
  fallbackEl: HTMLPreElement | null;
  fallbackText: string;
  inputChain: Promise<void>;
  resizeTimer?: ReturnType<typeof setTimeout>;
}

function readCssToken(style: CSSStyleDeclaration, token: string): string | undefined {
  const val = style.getPropertyValue(token).trim();
  return val.length > 0 ? val : undefined;
}

function resolveColorForXterm(tokenValue: string | undefined): string | undefined {
  if (!tokenValue) return undefined;
  return tokenValue;
}

export function buildXtermThemeFromOrca(): ITheme {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return {};
  }
  const style = getComputedStyle(document.documentElement);
  const bg = resolveColorForXterm(readCssToken(style, '--orca-background'));
  const fg = resolveColorForXterm(readCssToken(style, '--orca-foreground'));
  const primary = resolveColorForXterm(readCssToken(style, '--orca-primary'));
  const accent = resolveColorForXterm(readCssToken(style, '--orca-accent'));
  const mutedFg = resolveColorForXterm(readCssToken(style, '--orca-muted-foreground'));
  const destructive = resolveColorForXterm(readCssToken(style, '--orca-destructive'));
  const ready = resolveColorForXterm(readCssToken(style, '--k8s-status-ready'));
  const progressing = resolveColorForXterm(readCssToken(style, '--k8s-status-progressing'));
  const warning = resolveColorForXterm(readCssToken(style, '--k8s-status-warning'));

  return {
    ...(bg ? { background: bg } : {}),
    ...(fg ? { foreground: fg } : {}),
    ...(primary ? { cursor: primary, selectionBackground: accent ?? primary } : {}),
    ...(bg ? { cursorAccent: bg } : {}),
    ...(destructive ? { red: destructive, brightRed: destructive } : {}),
    ...(ready ? { green: ready, brightGreen: ready } : {}),
    ...(warning ? { yellow: warning, brightYellow: warning } : {}),
    ...(progressing ? { blue: progressing, brightBlue: progressing, cyan: progressing } : {}),
    ...(mutedFg ? { brightBlack: mutedFg } : {}),
    ...(fg ? { white: fg, brightWhite: fg } : {}),
  };
}

function readXtermTypography(): { fontFamily: string; fontSize: number; lineHeight: number } {
  const defaults = {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 12,
    lineHeight: 1.4,
  };
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return defaults;
  }
  const style = getComputedStyle(document.documentElement);
  const fontFamily = readCssToken(style, '--k8s-code-font') || readCssToken(style, '--orca-font-mono') || defaults.fontFamily;
  const rawSize = readCssToken(style, '--k8s-code-size');
  const parsedSize = rawSize ? Number.parseFloat(rawSize) : Number.NaN;
  const rawLh = readCssToken(style, '--k8s-code-line-height');
  const parsedLh = rawLh ? Number.parseFloat(rawLh) : Number.NaN;

  return {
    fontFamily,
    fontSize: Number.isFinite(parsedSize) && parsedSize >= 8 && parsedSize <= 32 ? parsedSize : defaults.fontSize,
    lineHeight: Number.isFinite(parsedLh) && parsedLh >= 1 && parsedLh <= 2.4 ? parsedLh : defaults.lineHeight,
  };
}

export class TerminalView {
  public readonly element: HTMLDivElement;

  private readonly bridge: PanelBridge;
  private readonly toasts: ToastManager;
  private readonly getLocale: () => string;
  private readonly onSessionCountChange?: (count: number) => void;

  private readonly sessions = new Map<string, AttachedTerminalSession>();
  private activeSessionId: string | null = null;
  private targetNode: ExplorerNodeDto | null = null;
  private containers: PodContainerOption[] = [];
  private selectedContainer = '';
  private selectedShellIdx = 0;
  private readOnlyMode = false;
  private starting = false;
  private resizeObserver: ResizeObserver | null = null;
  private stageEl: HTMLDivElement | null = null;

  constructor(options: TerminalViewOptions) {
    this.bridge = options.bridge;
    this.toasts = options.toasts;
    this.getLocale = options.getLocale;
    this.onSessionCountChange = options.onSessionCountChange;
    this.element = h('div', { className: 'k8s-terminal-view' });
    this.render();
  }

  public activeCount(): number {
    let count = 0;
    for (const s of this.sessions.values()) {
      if (s.dto.status === 'connected' || s.dto.status === 'connecting') {
        count += 1;
      }
    }
    return count;
  }

  public getSessionIds(): string[] {
    return [...this.sessions.keys()];
  }

  public getActiveSessionId(): string | null {
    return this.activeSessionId;
  }

  public setReadOnlyMode(readOnly: boolean): void {
    if (this.readOnlyMode === readOnly) return;
    this.readOnlyMode = readOnly;
    this.render();
  }

  public syncTheme(): void {
    const theme = buildXtermThemeFromOrca();
    for (const s of this.sessions.values()) {
      if (s.terminal) {
        s.terminal.options.theme = theme;
      }
    }
  }

  public syncTypography(): void {
    const typo = readXtermTypography();
    for (const s of this.sessions.values()) {
      if (s.terminal) {
        s.terminal.options.fontFamily = typo.fontFamily;
        s.terminal.options.fontSize = typo.fontSize;
        s.terminal.options.lineHeight = typo.lineHeight;
      }
    }
    this.fitActiveSession();
  }

  public async openForPod(node: ExplorerNodeDto, autoStart = true): Promise<void> {
    this.targetNode = node;
    this.containers = [];
    this.selectedContainer = '';
    this.render();

    await this.syncExistingSessions(node.context);

    // Fetch container list for the Pod so app / init / ephemeral containers can be selected
    const targetsRes = await this.bridge.op<PodLogsTargetsResponse>(
      {
        op: 'logs.targets',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
        },
      },
      { scope: `terminal:targets:${node.id}` }
    );

    if (!targetsRes.stale && targetsRes.response.ok) {
      const podOpt = targetsRes.response.data.pods[0];
      if (podOpt) {
        this.containers = podOpt.containers;
        this.selectedContainer = podOpt.containers[0]?.name ?? '';
        if (podOpt.uid && node.resource && !node.resource.uid) {
          node.resource.uid = podOpt.uid;
        }
      }
    }

    // If an active terminal already exists for this exact Pod UID, focus & reattach to it
    const existing = [...this.sessions.values()].find(
      (s) =>
        s.dto.status === 'connected' &&
        s.dto.podName === (node.resource?.name ?? node.label) &&
        s.dto.namespace === (node.namespace ?? node.resource?.namespace ?? 'default') &&
        (!node.resource?.uid || s.dto.podUid === node.resource.uid)
    );
    if (existing) {
      this.activeSessionId = existing.dto.sessionId;
      this.render();
      this.fitActiveSession();
      return;
    }

    this.render();
    if (autoStart && !this.readOnlyMode && this.selectedContainer) {
      await this.startNewSession();
    }
  }

  /**
   * Reattaches to any active worker-hosted terminal sessions (persisting across panel close/reopen).
   */
  public async syncExistingSessions(context?: string): Promise<void> {
    const res = await this.bridge.op<{ sessions: TerminalSessionDto[] }>(
      {
        op: 'terminal.list',
        params: context ? { context } : {},
      },
      { scope: 'terminal:list', bindEpoch: false }
    );
    if (res.stale || !res.response.ok) return;
    const list = Array.isArray(res.response.data?.sessions) ? res.response.data.sessions : [];

    const locale = this.getLocale();
    let changed = false;
    for (const dto of list) {
      if (this.sessions.has(dto.sessionId)) {
        const existing = this.sessions.get(dto.sessionId)!;
        existing.dto = dto;
        continue;
      }
      if (dto.status !== 'connected' && dto.status !== 'connecting') continue;

      const reRes = await this.bridge.op<TerminalReattachDto>(
        {
          op: 'terminal.reattach',
          params: { sessionId: dto.sessionId },
        },
        { scope: `terminal:reattach:${dto.sessionId}` }
      );
      if (reRes.stale || !reRes.response.ok) continue;

      const re = reRes.response.data;
      const attached = this.createAttachedSession(re.session, re.seq);
      if (re.snapshot) {
        this.writeToSession(attached, re.snapshot);
      }
      this.sessions.set(re.session.sessionId, attached);
      if (!this.activeSessionId) {
        this.activeSessionId = re.session.sessionId;
      }
      changed = true;
      this.toasts.show({
        message: t(locale, 'terminal.reattached', `${re.session.podName}/${re.session.container}`),
        tone: 'info',
        durationMs: 2500,
      });
    }

    if (changed) {
      this.notifyCount();
      this.render();
      this.fitActiveSession();
    }
  }

  public async startNewSession(): Promise<void> {
    const locale = this.getLocale();
    if (this.readOnlyMode) {
      this.toasts.show({ message: t(locale, 'terminal.readOnlyNotice'), tone: 'warning' });
      return;
    }
    const node = this.targetNode;
    if (!node || !node.resource?.name || !this.selectedContainer) {
      return;
    }

    const podUid = node.resource.uid ?? '';
    if (!podUid) {
      this.toasts.show({ message: 'Pod UID is required to start a terminal session.', tone: 'error' });
      return;
    }

    this.starting = true;
    this.render();

    const preset = SHELL_PRESETS[this.selectedShellIdx] ?? SHELL_PRESETS[0]!;
    const dims = this.computeTargetDimensions();
    const res = await this.bridge.op<TerminalSessionDto>(
      {
        op: 'terminal.start',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          namespace: node.namespace ?? node.resource.namespace ?? 'default',
          podName: node.resource.name,
          podUid,
          container: this.selectedContainer,
          command: preset.command,
          cols: dims.cols,
          rows: dims.rows,
        },
      },
      { scope: 'terminal:start' }
    );

    this.starting = false;
    if (res.stale) {
      this.render();
      return;
    }

    if (!res.response.ok) {
      this.toasts.show({ message: res.response.error.message, tone: 'error' });
      this.render();
      return;
    }

    const dto = res.response.data;
    const attached = this.createAttachedSession(dto, dto.seq);
    this.sessions.set(dto.sessionId, attached);
    this.activeSessionId = dto.sessionId;
    this.notifyCount();
    this.render();
    this.fitActiveSession();
    attached.terminal?.focus();
  }

  public handleStreamEvent(payload: StreamEventPayload): void {
    if (payload.kind !== 'terminal') return;
    const session = this.sessions.get(payload.streamId);
    if (!session) return;

    if (payload.seq <= session.lastSeq) return;
    session.lastSeq = payload.seq;
    session.dto.seq = payload.seq;

    if (typeof payload.text === 'string' && payload.text.length > 0) {
      this.writeToSession(session, payload.text);
    }

    let statusChanged = false;
    if (payload.status === 'closed' || payload.status === 'error' || payload.done) {
      session.dto.status = payload.status === 'error' ? 'error' : 'closed';
      if (payload.exitCode !== undefined) {
        session.dto.exitCode = payload.exitCode;
      }
      if (payload.error) {
        session.dto.error = payload.error;
      }
      statusChanged = true;
    }

    if (statusChanged) {
      const locale = this.getLocale();
      if (session.dto.exitCode !== undefined) {
        this.writeToSession(
          session,
          `\r\n[${t(locale, 'terminal.exitedWithCode', session.dto.exitCode)}]\r\n`
        );
      } else if (session.dto.error) {
        this.writeToSession(session, `\r\n[${session.dto.error}]\r\n`);
      }
      this.notifyCount();
      this.render();
    }
  }

  public async terminateSession(sessionId: string): Promise<void> {
    const locale = this.getLocale();
    const session = this.sessions.get(sessionId);
    if (!session) return;

    await this.bridge.op<{ closed: boolean }>(
      {
        op: 'terminal.close',
        params: { sessionId },
      },
      { scope: `terminal:close:${sessionId}`, bindEpoch: false }
    );

    this.disposeSessionUi(session);
    this.sessions.delete(sessionId);

    if (this.activeSessionId === sessionId) {
      const remaining = [...this.sessions.keys()];
      this.activeSessionId = remaining[remaining.length - 1] ?? null;
    }

    this.notifyCount();
    this.render();
    this.toasts.show({ message: t(locale, 'terminal.terminated'), tone: 'info', durationMs: 2000 });
  }

  public serializeActiveSession(): string {
    const active = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;
    if (!active) return '';
    if (active.serializeAddon) {
      try {
        return active.serializeAddon.serialize({ scrollback: 500 });
      } catch {
        // fall back to fallbackText
      }
    }
    return active.fallbackText;
  }

  public sendManualInput(sessionId: string, data: string): void {
    const session = this.sessions.get(sessionId);
    if (!session || session.dto.status !== 'connected') return;
    session.inputChain = session.inputChain
      .then(async () => {
        await this.bridge.op<{ accepted: boolean }>(
          {
            op: 'terminal.input',
            params: { sessionId, data },
          },
          { bindEpoch: true }
        );
      })
      .catch(() => {
        // swallow transient input errors; stream close handles disconnects
      });
  }

  public reset(): void {
    for (const session of this.sessions.values()) {
      this.disposeSessionUi(session);
    }
    this.sessions.clear();
    this.activeSessionId = null;
    this.notifyCount();
    this.render();
  }

  /**
   * Disposes local xterm DOM handles on panel close WITHOUT terminating worker sessions
   * so terminals persist and can reattach when the panel reopens.
   */
  public dispose(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    for (const session of this.sessions.values()) {
      this.disposeSessionUi(session);
    }
    this.sessions.clear();
    this.activeSessionId = null;
  }

  private createAttachedSession(dto: TerminalSessionDto, lastSeq: number): AttachedTerminalSession {
    const mountEl = h('div', { className: 'k8s-terminal-mount' });
    const typo = readXtermTypography();
    const theme = buildXtermThemeFromOrca();

    let terminal: Terminal | null = null;
    let serializeAddon: SerializeAddon | null = null;
    let fallbackEl: HTMLPreElement | null = null;

    const record: AttachedTerminalSession = {
      dto,
      lastSeq,
      terminal: null,
      serializeAddon: null,
      mountEl,
      fallbackEl: null,
      fallbackText: '',
      inputChain: Promise.resolve(),
    };

    try {
      if (!TerminalCtor || !SerializeAddonCtor) {
        throw new Error('xterm constructor unavailable in current runtime');
      }
      terminal = new TerminalCtor({
        cols: dto.cols,
        rows: dto.rows,
        cursorBlink: true,
        scrollback: 3000,
        convertEol: false,
        fontFamily: typo.fontFamily,
        fontSize: typo.fontSize,
        lineHeight: typo.lineHeight,
        theme,
      });
      serializeAddon = new SerializeAddonCtor();
      terminal.loadAddon(serializeAddon);
      terminal.open(mountEl);
      terminal.onData((data) => {
        this.sendManualInput(dto.sessionId, data);
      });
      record.terminal = terminal;
      record.serializeAddon = serializeAddon;
    } catch {
      // Headless DOM (e.g. happy-dom without full Canvas2D metrics) uses a safe <pre> renderer
      if (terminal) {
        try {
          terminal.dispose();
        } catch {
          // ignore
        }
      }
      clear(mountEl);
      fallbackEl = h('pre', { className: 'k8s-terminal-fallback' }, '');
      mountEl.appendChild(fallbackEl);
      record.fallbackEl = fallbackEl;
    }

    return record;
  }

  private writeToSession(session: AttachedTerminalSession, text: string): void {
    session.fallbackText += text;
    if (session.fallbackText.length > 256 * 1024) {
      session.fallbackText = session.fallbackText.slice(-256 * 1024);
    }
    if (session.terminal) {
      try {
        session.terminal.write(text);
      } catch {
        // ignore xterm write errors in headless environments
      }
    }
    if (session.fallbackEl) {
      session.fallbackEl.textContent = session.fallbackText;
    }
  }

  private disposeSessionUi(session: AttachedTerminalSession): void {
    if (session.resizeTimer) {
      clearTimeout(session.resizeTimer);
      session.resizeTimer = undefined;
    }
    if (session.terminal) {
      try {
        session.terminal.dispose();
      } catch {
        // ignore
      }
      session.terminal = null;
    }
    session.serializeAddon = null;
  }

  private computeTargetDimensions(): { cols: number; rows: number } {
    const typo = readXtermTypography();
    const width = this.stageEl?.clientWidth ?? 0;
    const height = this.stageEl?.clientHeight ?? 0;
    if (width < 80 || height < 60) {
      return { cols: 80, rows: 24 };
    }
    const charW = Math.max(6, typo.fontSize * 0.62);
    const lineH = Math.max(12, typo.fontSize * typo.lineHeight);
    const cols = Math.min(240, Math.max(20, Math.floor((width - 20) / charW)));
    const rows = Math.min(100, Math.max(6, Math.floor((height - 16) / lineH)));
    return { cols, rows };
  }

  private fitActiveSession(): void {
    const active = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;
    if (!active || active.dto.status !== 'connected') return;
    const { cols, rows } = this.computeTargetDimensions();
    if (cols === active.dto.cols && rows === active.dto.rows) return;

    active.dto.cols = cols;
    active.dto.rows = rows;
    if (active.terminal) {
      try {
        active.terminal.resize(cols, rows);
      } catch {
        // ignore
      }
    }

    if (active.resizeTimer) clearTimeout(active.resizeTimer);
    active.resizeTimer = setTimeout(() => {
      active.resizeTimer = undefined;
      void this.bridge.op<{ resized: boolean }>(
        {
          op: 'terminal.resize',
          params: { sessionId: active.dto.sessionId, cols, rows },
        },
        { bindEpoch: true }
      );
    }, 120);
  }

  private notifyCount(): void {
    this.onSessionCountChange?.(this.activeCount());
  }

  private render(): void {
    const locale = this.getLocale();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    clear(this.element);

    const readOnlyNotice = this.readOnlyMode
      ? h('div', { className: 'k8s-notice-box' }, t(locale, 'terminal.readOnlyNotice'))
      : null;

    // Toolbar: Container selector + Shell selector + New Terminal + Clear + Terminate
    const containerSelect = h(
      'select',
      {
        className: 'k8s-select',
        disabled: this.containers.length === 0 || this.starting,
        attrs: { 'aria-label': t(locale, 'terminal.container') },
        onChange: (event) => {
          this.selectedContainer = (event.target as HTMLSelectElement).value;
        },
      },
      ...(this.containers.length > 0
        ? this.containers.map((c) =>
            h(
              'option',
              { value: c.name, selected: c.name === this.selectedContainer },
              c.category === 'app' ? c.name : `${c.name} [${c.category}]`
            )
          )
        : [h('option', { value: '' }, this.targetNode?.resource?.name ?? t(locale, 'terminal.container'))])
    );

    const shellSelect = h(
      'select',
      {
        className: 'k8s-select',
        disabled: this.starting,
        attrs: { 'aria-label': t(locale, 'terminal.shell') },
        onChange: (event) => {
          this.selectedShellIdx = Number((event.target as HTMLSelectElement).value) || 0;
        },
      },
      ...SHELL_PRESETS.map((preset, idx) =>
        h('option', { value: String(idx), selected: idx === this.selectedShellIdx }, preset.label)
      )
    );

    const active = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;

    const toolbar = h(
      'div',
      { className: 'k8s-terminal-toolbar' },
      containerSelect,
      shellSelect,
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs k8s-btn-primary',
          disabled: this.readOnlyMode || this.starting || !this.targetNode || !this.selectedContainer,
          onClick: () => void this.startNewSession(),
        },
        createIcon('terminal', '', 12),
        this.sessions.size > 0 ? t(locale, 'terminal.newSession') : t(locale, 'terminal.connect')
      ),
      active
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              onClick: () => {
                active.terminal?.clear();
                active.fallbackText = '';
                if (active.fallbackEl) active.fallbackEl.textContent = '';
              },
            },
            t(locale, 'terminal.clear')
          )
        : null,
      active
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs k8s-btn-danger',
              onClick: () => void this.terminateSession(active.dto.sessionId),
            },
            createIcon('stop', '', 12),
            t(locale, 'terminal.terminate')
          )
        : null
    );

    if (readOnlyNotice) this.element.appendChild(readOnlyNotice);
    this.element.appendChild(toolbar);

    if (this.sessions.size === 0) {
      this.element.appendChild(
        createEmptyState({
          icon: 'terminal',
          title: t(locale, 'inspector.tabTerminal'),
          description: t(locale, 'terminal.empty'),
        })
      );
      return;
    }

    // Multi-session tabs bar
    const tabBar = h(
      'div',
      { className: 'k8s-terminal-tabs', role: 'tablist' },
      ...[...this.sessions.values()].map((s) => {
        const isActive = s.dto.sessionId === this.activeSessionId;
        const dotCls = `k8s-terminal-dot is-${s.dto.status}`;
        return h(
          'div',
          {
            className: isActive ? 'k8s-terminal-tab is-active' : 'k8s-terminal-tab',
            role: 'tab',
            tabIndex: isActive ? 0 : -1,
            dataset: { terminalSessionId: s.dto.sessionId },
            attrs: { 'aria-selected': String(isActive) },
            onClick: () => {
              this.activeSessionId = s.dto.sessionId;
              this.render();
              this.fitActiveSession();
              s.terminal?.focus();
            },
          },
          createIcon('terminal', '', 12),
          h('span', { className: dotCls }),
          h('span', { className: 'k8s-terminal-tab-label k8s-mono' }, `${s.dto.podName}/${s.dto.container}`),
          h(
            'button',
            {
              type: 'button',
              className: 'k8s-terminal-tab-close',
              title: t(locale, 'terminal.terminate'),
              attrs: { 'aria-label': t(locale, 'terminal.terminate') },
              onClick: (ev) => {
                ev.stopPropagation();
                void this.terminateSession(s.dto.sessionId);
              },
            },
            createIcon('close', '', 11)
          )
        );
      })
    );

    this.element.appendChild(tabBar);

    const stage = h('div', { className: 'k8s-terminal-stage' });
    this.stageEl = stage;
    if (active) {
      stage.appendChild(active.mountEl);
    }
    this.element.appendChild(stage);

    if (active) {
      const statusText =
        active.dto.status === 'connected'
          ? t(locale, 'terminal.statusConnected')
          : active.dto.status === 'connecting'
            ? t(locale, 'terminal.statusConnecting')
            : active.dto.status === 'error'
              ? t(locale, 'terminal.statusError')
              : t(locale, 'terminal.statusClosed');
      this.element.appendChild(
        h(
          'div',
          { className: 'k8s-terminal-status-bar k8s-mono' },
          h('span', null, `${active.dto.namespace}/${active.dto.podName} (${active.dto.container}) · ${active.dto.command.join(' ')}`),
          h('span', null, `${statusText} · ${active.dto.cols}x${active.dto.rows}`)
        )
      );
    }

    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => {
        this.fitActiveSession();
      });
      this.resizeObserver.observe(stage);
    }
  }
}
