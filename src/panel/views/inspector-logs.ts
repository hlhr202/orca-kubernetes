import type { StreamEventPayload } from '../../protocol.ts';
import { t } from '../../shared/i18n.ts';
import type {
  PodLogPodOption,
  PodLogsCatchupResponse,
  PodLogsStartResponse,
  PodLogsTargetsResponse,
} from '../../shared/inspect-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { clear, copyTextSync, h } from '../ui/dom.ts';
import { createIcon } from '../ui/icons.ts';
import { createEmptyState, createErrorState, type ToastManager } from '../ui/primitives.ts';

const MAX_PANEL_LOG_LINES = 3_000;

export interface LogsViewOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  getLocale: () => string;
}

export class LogsView {
  public readonly element: HTMLDivElement;

  private readonly bridge: PanelBridge;
  private readonly toasts: ToastManager;
  private readonly getLocale: () => string;

  private targetNode: ExplorerNodeDto | null = null;
  private pods: PodLogPodOption[] = [];
  private selectedPodName = '';
  private selectedContainer = '';

  private tailLines = 200;
  private sinceSeconds = '';
  private timestamps = false;
  private previous = false;
  private follow = false;
  private wrapLines = false;
  private filterText = '';

  private sessionId: string | null = null;
  private lastSeq = 0;
  private lines: string[] = [];
  private streaming = false;
  private done = false;
  private truncated = false;
  private errorMessage: string | null = null;
  private loading = false;

  private outputEl: HTMLDivElement | null = null;

  constructor(options: LogsViewOptions) {
    this.bridge = options.bridge;
    this.toasts = options.toasts;
    this.getLocale = options.getLocale;
    this.element = h('div', { className: 'k8s-logs-view' });
    this.render();
  }

  public getSessionId(): string | null {
    return this.sessionId;
  }

  public async loadForNode(node: ExplorerNodeDto, autoStart = true): Promise<void> {
    await this.stopActiveSession();
    this.targetNode = node;
    this.pods = [];
    this.selectedPodName = '';
    this.selectedContainer = '';
    this.lines = [];
    this.lastSeq = 0;
    this.done = false;
    this.truncated = false;
    this.errorMessage = null;
    this.loading = true;
    this.render();

    if (!node.resource) {
      this.loading = false;
      this.render();
      return;
    }

    const res = await this.bridge.op<PodLogsTargetsResponse>(
      {
        op: 'logs.targets',
        context: node.context,
        namespace: node.namespace,
        params: {
          context: node.context,
          resource: node.resource,
        },
      },
      { scope: 'logs:targets' }
    );

    if (res.stale) return;
    this.loading = false;

    if (!res.response.ok) {
      this.errorMessage = res.response.error.message;
      this.render();
      return;
    }

    this.pods = res.response.data.pods;
    if (res.response.data.warning && this.pods.length === 0) {
      this.errorMessage = res.response.data.warning;
    }
    if (this.pods.length > 0) {
      const firstPod = this.pods[0]!;
      this.selectedPodName = firstPod.name;
      this.selectedContainer = firstPod.containers[0]?.name ?? '';
      this.render();
      if (autoStart && this.selectedContainer) {
        await this.startSession();
      }
      return;
    }

    this.render();
  }

  public async startSession(): Promise<void> {
    if (!this.targetNode || !this.selectedPodName || !this.selectedContainer) {
      return;
    }
    await this.stopActiveSession();

    const selectedPod = this.pods.find((p) => p.name === this.selectedPodName);
    const ns = selectedPod?.namespace ?? this.targetNode.namespace ?? 'default';
    const parsedSince = Number(this.sinceSeconds);

    this.lines = [];
    this.lastSeq = 0;
    this.done = false;
    this.truncated = false;
    this.errorMessage = null;
    this.loading = true;
    this.render();

    const res = await this.bridge.op<PodLogsStartResponse>(
      {
        op: 'logs.start',
        context: this.targetNode.context,
        namespace: ns,
        params: {
          context: this.targetNode.context,
          namespace: ns,
          podName: this.selectedPodName,
          podUid: selectedPod?.uid,
          container: this.selectedContainer,
          tailLines: this.tailLines > 0 ? this.tailLines : undefined,
          sinceSeconds:
            this.sinceSeconds.trim().length > 0 && Number.isFinite(parsedSince) && parsedSince > 0
              ? Math.trunc(parsedSince)
              : undefined,
          timestamps: this.timestamps,
          previous: this.previous,
          follow: this.follow,
        },
      },
      { scope: 'logs:start' }
    );

    if (res.stale) return;
    this.loading = false;

    if (!res.response.ok) {
      this.errorMessage = res.response.error.message;
      this.streaming = false;
      this.render();
      return;
    }

    const data = res.response.data;
    this.sessionId = data.sessionId;
    this.lastSeq = data.seq;
    this.lines = [...data.lines];
    this.done = data.done;
    this.truncated = data.truncated;
    this.streaming = data.follow && !data.done;
    this.errorMessage = data.error ?? null;
    this.render();
  }

  public async catchup(): Promise<void> {
    if (!this.sessionId) return;
    const res = await this.bridge.op<PodLogsCatchupResponse>(
      {
        op: 'logs.catchup',
        params: {
          sessionId: this.sessionId,
          afterSeq: this.lastSeq,
        },
      },
      { scope: 'logs:catchup' }
    );
    if (res.stale || !res.response.ok) return;
    const data = res.response.data;
    if (data.lines.length > 0) {
      this.appendLines(data.lines);
    }
    this.lastSeq = Math.max(this.lastSeq, data.seq);
    this.done = data.done;
    this.truncated = this.truncated || data.truncated;
    if (data.done) this.streaming = false;
    if (data.error) this.errorMessage = data.error;
    this.render();
  }

  public async stopActiveSession(): Promise<void> {
    const id = this.sessionId;
    this.streaming = false;
    if (!id) return;
    this.sessionId = null;
    this.done = true;
    await this.bridge.op(
      { op: 'logs.stop', params: { sessionId: id } },
      { scope: `logs:stop:${id}`, bindEpoch: false }
    );
  }

  public handleStreamEvent(payload: StreamEventPayload): void {
    if (payload.kind !== 'log' || !this.sessionId || payload.streamId !== this.sessionId) {
      return;
    }

    const incoming = payload.lines ?? [];
    if (payload.seq > this.lastSeq + Math.max(1, incoming.length) && incoming.length > 0) {
      // Gap detected: trigger cursor catch-up cleanly
      void this.catchup();
      return;
    }

    if (incoming.length > 0) {
      this.appendLines(incoming);
    }
    this.lastSeq = Math.max(this.lastSeq, payload.seq);
    if (payload.truncated) this.truncated = true;
    if (payload.error) this.errorMessage = payload.error;
    if (payload.done) {
      this.done = true;
      this.streaming = false;
    }
    this.render();
  }

  public reset(): void {
    this.sessionId = null;
    this.streaming = false;
    this.done = false;
    this.lines = [];
    this.lastSeq = 0;
    this.render();
  }

  public dispose(): void {
    void this.stopActiveSession();
  }

  private appendLines(newLines: string[]): void {
    this.lines.push(...newLines);
    if (this.lines.length > MAX_PANEL_LOG_LINES) {
      this.lines.splice(0, this.lines.length - MAX_PANEL_LOG_LINES);
      this.truncated = true;
    }
  }

  private getFilteredLines(): string[] {
    const needle = this.filterText.trim().toLowerCase();
    if (!needle) return this.lines;
    return this.lines.filter((line) => line.toLowerCase().includes(needle));
  }

  private render(): void {
    const locale = this.getLocale();
    clear(this.element);

    const selectedPod = this.pods.find((p) => p.name === this.selectedPodName);
    const containers = selectedPod?.containers ?? [];

    const podSelect = h(
      'select',
      {
        className: 'k8s-select',
        attrs: { 'aria-label': t(locale, 'logs.pod') },
        onChange: (ev) => {
          const select = ev.target as HTMLSelectElement;
          this.selectedPodName = select.value;
          const nextPod = this.pods.find((p) => p.name === this.selectedPodName);
          this.selectedContainer = nextPod?.containers[0]?.name ?? '';
          this.render();
        },
      },
      ...this.pods.map((pod) =>
        h(
          'option',
          {
            attrs: {
              value: pod.name,
              ...(pod.name === this.selectedPodName ? { selected: 'selected' } : {}),
            },
          },
          pod.status ? `${pod.name} (${pod.status})` : pod.name
        )
      )
    );

    const catLabel = (cat: 'app' | 'init' | 'ephemeral'): string =>
      cat === 'init'
        ? t(locale, 'logs.catInit')
        : cat === 'ephemeral'
          ? t(locale, 'logs.catEphemeral')
          : t(locale, 'logs.catApp');

    const containerSelect = h(
      'select',
      {
        className: 'k8s-select',
        attrs: { 'aria-label': t(locale, 'logs.container') },
        onChange: (ev) => {
          this.selectedContainer = (ev.target as HTMLSelectElement).value;
        },
      },
      ...containers.map((c) =>
        h(
          'option',
          {
            attrs: {
              value: c.name,
              ...(c.name === this.selectedContainer ? { selected: 'selected' } : {}),
            },
          },
          `${c.name} [${catLabel(c.category)}]`
        )
      )
    );

    const tailInput = h('input', {
      type: 'number',
      className: 'k8s-input k8s-input-num',
      value: String(this.tailLines),
      attrs: { min: '1', max: '10000', 'aria-label': t(locale, 'logs.tailLines') },
      onInput: (ev) => {
        const val = Number((ev.target as HTMLInputElement).value);
        if (Number.isFinite(val) && val > 0) this.tailLines = Math.trunc(val);
      },
    });

    const sinceInput = h('input', {
      type: 'number',
      className: 'k8s-input k8s-input-num',
      value: this.sinceSeconds,
      placeholder: 's',
      attrs: { min: '1', 'aria-label': t(locale, 'logs.sinceSeconds') },
      onInput: (ev) => {
        this.sinceSeconds = (ev.target as HTMLInputElement).value;
      },
    });

    const makeCheckbox = (
      labelText: string,
      checked: boolean,
      onChange: (next: boolean) => void
    ): HTMLLabelElement => {
      const input = h('input', {
        type: 'checkbox',
        onChange: (ev) => onChange((ev.target as HTMLInputElement).checked),
      });
      input.checked = checked;
      return h('label', { className: 'k8s-checkbox-label' }, input, h('span', null, labelText));
    };

    const filterInput = h('input', {
      type: 'search',
      className: 'k8s-input k8s-log-filter',
      value: this.filterText,
      placeholder: t(locale, 'logs.filterPlaceholder'),
      attrs: { 'aria-label': t(locale, 'logs.filterPlaceholder') },
      onInput: (ev) => {
        this.filterText = (ev.target as HTMLInputElement).value;
        this.renderLinesOnly();
      },
    });

    const statusBadge = this.streaming
      ? h('span', { className: 'k8s-badge k8s-badge-ready' }, t(locale, 'logs.statusStreaming'))
      : this.truncated
        ? h('span', { className: 'k8s-badge k8s-badge-warning' }, t(locale, 'logs.statusTruncated'))
        : this.done && this.lines.length > 0
          ? h('span', { className: 'k8s-badge' }, t(locale, 'logs.statusEof'))
          : null;

    const controlsBar = h(
      'div',
      { className: 'k8s-inspector-toolbar' },
      this.pods.length > 0
        ? h('label', { className: 'k8s-field-inline' }, h('span', null, t(locale, 'logs.pod')), podSelect)
        : null,
      containers.length > 0
        ? h('label', { className: 'k8s-field-inline' }, h('span', null, t(locale, 'logs.container')), containerSelect)
        : null,
      h('label', { className: 'k8s-field-inline' }, h('span', null, t(locale, 'logs.tailLines')), tailInput),
      h('label', { className: 'k8s-field-inline' }, h('span', null, t(locale, 'logs.sinceSeconds')), sinceInput),
      makeCheckbox(t(locale, 'logs.timestamps'), this.timestamps, (v) => {
        this.timestamps = v;
      }),
      makeCheckbox(t(locale, 'logs.previous'), this.previous, (v) => {
        this.previous = v;
      }),
      makeCheckbox(t(locale, 'logs.follow'), this.follow, (v) => {
        this.follow = v;
      })
    );

    const actionsBar = h(
      'div',
      { className: 'k8s-inspector-toolbar' },
      this.streaming
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs k8s-btn-danger',
              onClick: () => {
                void this.stopActiveSession().then(() => this.render());
              },
            },
            createIcon('stop', '', 12),
            t(locale, 'logs.stop')
          )
        : h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs k8s-btn-primary',
              disabled: !this.selectedPodName || !this.selectedContainer || this.loading,
              onClick: () => {
                void this.startSession();
              },
            },
            createIcon('play', '', 12),
            this.follow ? t(locale, 'logs.follow') : t(locale, 'inspector.refresh')
          ),
      filterInput,
      h(
        'button',
        {
          type: 'button',
          className: this.wrapLines ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          attrs: { 'aria-pressed': String(this.wrapLines) },
          onClick: () => {
            this.wrapLines = !this.wrapLines;
            this.render();
          },
        },
        createIcon('wrap', '', 12),
        t(locale, 'inspector.wrap')
      ),
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          disabled: this.lines.length === 0,
          onClick: () => {
            const text = this.getFilteredLines().join('\n');
            const ok = copyTextSync(text);
            this.toasts.show({
              message: ok
                ? t(locale, 'toast.copied', `${this.selectedPodName}/${this.selectedContainer} logs`)
                : t(locale, 'toast.copyFailed'),
              tone: ok ? 'success' : 'warning',
            });
          },
        },
        createIcon('copy', '', 12),
        t(locale, 'inspector.copy')
      ),
      this.bridge.canSaveAs()
        ? h(
            'button',
            {
              type: 'button',
              className: 'k8s-btn k8s-btn-xs',
              disabled: this.lines.length === 0,
              onClick: () => {
                const fileName = `${this.selectedPodName || 'pod'}-${this.selectedContainer || 'container'}.log`;
                void this.bridge
                  .saveAs({
                    suggestedName: fileName,
                    mimeType: 'text/plain',
                    data: this.getFilteredLines().join('\n'),
                  })
                  .then((saved) => {
                    if (saved) {
                      this.toasts.show({ message: t(locale, 'inspector.exported', fileName), tone: 'success' });
                    }
                  });
              },
            },
            createIcon('download', '', 12),
            t(locale, 'inspector.export')
          )
        : null,
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          disabled: this.lines.length === 0,
          onClick: () => {
            this.lines = [];
            this.renderLinesOnly();
          },
        },
        t(locale, 'logs.clear')
      ),
      statusBadge
    );

    this.element.appendChild(controlsBar);
    this.element.appendChild(actionsBar);

    if (this.errorMessage) {
      this.element.appendChild(
        createErrorState({
          title: t(locale, 'action.logs'),
          description: this.errorMessage,
          actionLabel: t(locale, 'app.retry'),
          onAction: () => {
            void this.startSession();
          },
        })
      );
      return;
    }

    if (!this.loading && this.pods.length === 0) {
      this.element.appendChild(
        createEmptyState({
          icon: 'logs',
          title: t(locale, 'logs.noTargets'),
        })
      );
      return;
    }

    this.outputEl = h('div', {
      className: this.wrapLines ? 'k8s-log-output k8s-code-pane is-wrap' : 'k8s-log-output k8s-code-pane',
      dir: 'ltr',
    });
    this.element.appendChild(this.outputEl);
    this.renderLinesOnly();
  }

  private renderLinesOnly(): void {
    if (!this.outputEl) return;
    clear(this.outputEl);
    const visible = this.getFilteredLines();
    const frag = document.createDocumentFragment();
    for (let i = 0; i < visible.length; i += 1) {
      const row = document.createElement('div');
      row.className = 'k8s-log-line';
      row.textContent = visible[i] ?? '';
      frag.appendChild(row);
    }
    this.outputEl.appendChild(frag);
    this.outputEl.scrollTop = this.outputEl.scrollHeight;
  }
}
