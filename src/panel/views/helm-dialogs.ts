import { t } from '../../shared/i18n.ts';
import type {
  HelmConvertResult,
  HelmDependenciesDto,
  HelmDependencyEntry,
  HelmDryRunDto,
  HelmFetchValuesDto,
  HelmInspectChartDto,
  HelmLintDto,
  HelmMutationResult,
  HelmParameteriseResult,
  HelmReleaseDetailDto,
  HelmTemplateDto,
  HelmTemplatePreviewDto,
  HelmVersionDto,
  MinikubeActionResult,
  MinikubeStatusDto,
} from '../../shared/helm-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { Modal, openConfirmDialog } from '../ui/dialog.ts';
import { clear, copyTextSync, h } from '../ui/dom.ts';
import { renderHighlightedCode } from '../ui/highlight.ts';
import { createIcon } from '../ui/icons.ts';
import { createEmptyState, createErrorState, Table, type ToastManager } from '../ui/primitives.ts';

export type HelmInspectorPayload =
  | { kind: 'release-get'; data: HelmReleaseDetailDto }
  | { kind: 'template-preview'; data: HelmTemplatePreviewDto }
  | { kind: 'inspect-chart'; data: HelmInspectChartDto }
  | { kind: 'fetch-values'; data: HelmFetchValuesDto }
  | { kind: 'template'; title: string; data: HelmTemplateDto }
  | { kind: 'dry-run'; data: HelmDryRunDto }
  | { kind: 'lint'; data: HelmLintDto }
  | { kind: 'dependencies'; data: HelmDependenciesDto }
  | { kind: 'version'; data: HelmVersionDto }
  | { kind: 'convert'; data: HelmConvertResult }
  | { kind: 'parameterise'; data: HelmParameteriseResult }
  | { kind: 'minikube-status'; data: MinikubeStatusDto };

export interface HelmInspectorRenderState {
  loading: boolean;
  error: string | null;
  payload: HelmInspectorPayload | null;
  releaseSubTab: 'manifest' | 'notes' | 'values';
  valuesRevealed: boolean;
  selectedDocIndex: number; // -1 = all YAML
}

export interface HelmInspectorRenderParams {
  locale: string;
  bridge: PanelBridge;
  toasts: ToastManager;
  state: HelmInspectorRenderState;
  onSelectReleaseSubTab: (tab: 'manifest' | 'notes' | 'values') => void;
  onToggleValuesReveal: () => void;
  onSelectPreviewDoc: (index: number) => void;
}

async function exportYamlFile(
  bridge: PanelBridge,
  toasts: ToastManager,
  locale: string,
  suggestedName: string,
  content: string
): Promise<void> {
  if (!bridge.canSaveAs()) {
    toasts.show({ message: t(locale, 'helm.saveUnavailable'), tone: 'warning' });
    return;
  }
  const ok = await bridge.saveAs({
    suggestedName,
    data: content,
    mimeType: 'application/yaml',
  });
  if (ok) {
    toasts.show({ message: t(locale, 'helm.savedAs', suggestedName), tone: 'success' });
  }
}

function makeCopySaveButtons(
  bridge: PanelBridge,
  toasts: ToastManager,
  locale: string,
  text: string,
  suggestedName: string
): HTMLDivElement {
  return h(
    'div',
    { className: 'k8s-helm-subtabs' },
    h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs',
        onClick: () => {
          const ok = copyTextSync(text);
          toasts.show({
            message: ok ? t(locale, 'toast.copied', suggestedName) : t(locale, 'toast.copyFailed'),
            tone: ok ? 'success' : 'warning',
          });
        },
      },
      createIcon('copy', '', 12),
      t(locale, 'action.copyName')
    ),
    h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs',
        dataset: { action: 'helm-save-as' },
        onClick: () => {
          void exportYamlFile(bridge, toasts, locale, suggestedName, text);
        },
      },
      createIcon('download', '', 12),
      t(locale, 'helm.saveAs')
    )
  );
}

/**
 * Renders the active Phase 5 Helm / Minikube view inside InspectorPane's `helm` tab.
 */
export function renderHelmInspectorView(params: HelmInspectorRenderParams): HTMLDivElement {
  const { locale, bridge, toasts, state } = params;
  const root = h('div', { className: 'k8s-inspector-body k8s-helm-viewer' });

  if (state.loading) {
    root.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
    return root;
  }

  if (state.error) {
    root.appendChild(
      createErrorState({
        title: t(locale, 'helm.tabTitle'),
        description: state.error,
      })
    );
    return root;
  }

  if (!state.payload) {
    root.appendChild(
      createEmptyState({
        icon: 'helm',
        title: t(locale, 'helm.tabTitle'),
        description: t(locale, 'helm.empty'),
      })
    );
    return root;
  }

  const payload = state.payload;

  if (payload.kind === 'release-get') {
    const d = payload.data;
    const subTabs = h(
      'div',
      { className: 'k8s-helm-subtabs' },
      ...(['manifest', 'notes', 'values'] as const).map((tabKey) => {
        const labelKey =
          tabKey === 'manifest'
            ? 'helm.getManifest'
            : tabKey === 'notes'
              ? 'helm.getNotes'
              : 'helm.getValues';
        return h(
          'button',
          {
            type: 'button',
            className: state.releaseSubTab === tabKey ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
            dataset: { helmSubtab: tabKey },
            onClick: () => params.onSelectReleaseSubTab(tabKey),
          },
          t(locale, labelKey)
        );
      })
    );

    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h(
          'div',
          null,
          h('div', { className: 'k8s-state-title' }, `${d.releaseName} (rev ${d.revision})`),
          h(
            'div',
            { className: 'k8s-helm-meta-row' },
            h('span', { className: 'k8s-badge' }, d.status),
            h('span', { className: 'k8s-mono' }, d.namespace),
            d.chart ? h('span', { className: 'k8s-mono' }, d.chart) : null,
            d.appVersion ? h('span', null, `app ${d.appVersion}`) : null
          )
        ),
        subTabs
      )
    );

    if (state.releaseSubTab === 'manifest') {
      root.appendChild(
        makeCopySaveButtons(bridge, toasts, locale, d.manifest, `${d.releaseName}-r${d.revision}-manifest.yaml`)
      );
      root.appendChild(renderHighlightedCode({ code: d.manifest || t(locale, 'helm.emptyManifest'), format: 'yaml' }));
    } else if (state.releaseSubTab === 'notes') {
      root.appendChild(h('pre', { className: 'k8s-helm-pre' }, d.notes || t(locale, 'helm.noNotes')));
    } else {
      const revealBtn = h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          dataset: { action: 'helm-toggle-values' },
          onClick: () => params.onToggleValuesReveal(),
        },
        createIcon(state.valuesRevealed ? 'lock' : 'unlock', '', 12),
        t(locale, state.valuesRevealed ? 'helm.hideValues' : 'helm.revealValues')
      );

      if (!state.valuesRevealed) {
        root.appendChild(
          h(
            'div',
            { className: 'k8s-helm-values-mask', dataset: { helmValuesMasked: 'true' } },
            h('span', null, t(locale, 'helm.valuesMasked')),
            h('div', { className: 'k8s-mono' }, '••••••••••••••••'),
            revealBtn
          )
        );
      } else {
        root.appendChild(
          h(
            'div',
            { className: 'k8s-helm-subtabs' },
            revealBtn,
            makeCopySaveButtons(bridge, toasts, locale, d.valuesYaml, `${d.releaseName}-r${d.revision}-values.yaml`)
          )
        );
        root.appendChild(
          h(
            'div',
            { dataset: { helmValuesRevealed: 'true' } },
            renderHighlightedCode({ code: d.valuesYaml, format: 'yaml' })
          )
        );
      }
    }
    return root;
  }

  if (payload.kind === 'template-preview') {
    const d = payload.data;
    const pills = h(
      'div',
      { className: 'k8s-helm-doc-pills' },
      h(
        'button',
        {
          type: 'button',
          className: state.selectedDocIndex === -1 ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          onClick: () => params.onSelectPreviewDoc(-1),
        },
        t(locale, 'helm.allDocuments')
      ),
      ...d.documents.map((doc) =>
        h(
          'button',
          {
            type: 'button',
            className:
              state.selectedDocIndex === doc.index ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
            title: doc.source ?? `Document #${doc.index + 1}`,
            onClick: () => params.onSelectPreviewDoc(doc.index),
          },
          doc.kind && doc.name ? `${doc.kind}/${doc.name}` : doc.source || `Doc ${doc.index + 1}`
        )
      )
    );

    const activeDoc =
      state.selectedDocIndex >= 0
        ? d.documents.find((item) => item.index === state.selectedDocIndex)
        : undefined;
    const activeYaml = activeDoc ? activeDoc.yaml : d.rawYaml;

    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h(
          'div',
          null,
          h('div', { className: 'k8s-state-title' }, `${t(locale, 'action.helmTemplatePreview')}: ${d.releaseName}`),
          h(
            'div',
            { className: 'k8s-helm-meta-row' },
            h('span', { className: 'k8s-mono' }, d.chartRef),
            h('span', null, t(locale, 'helm.docCount', d.documents.length))
          )
        ),
        makeCopySaveButtons(bridge, toasts, locale, activeYaml, `${d.releaseName}-preview.yaml`)
      )
    );
    root.appendChild(pills);
    if (activeDoc?.source) {
      root.appendChild(h('div', { className: 'k8s-muted-text k8s-mono' }, `# Source: ${activeDoc.source}`));
    }
    root.appendChild(renderHighlightedCode({ code: activeYaml || t(locale, 'helm.emptyOutput'), format: 'yaml' }));
    return root;
  }

  if (payload.kind === 'inspect-chart') {
    const d = payload.data;
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, `${t(locale, 'action.helmInspectChart')}: ${d.chartRef}`),
        makeCopySaveButtons(bridge, toasts, locale, d.chartYaml, 'Chart.yaml')
      )
    );
    root.appendChild(renderHighlightedCode({ code: d.chartYaml, format: 'yaml' }));
    return root;
  }

  if (payload.kind === 'fetch-values') {
    const d = payload.data;
    const baseName = d.chartRef.replace(/[^A-Za-z0-9._-]/g, '-');
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, `${t(locale, 'action.helmFetchValues')}: ${d.chartRef}`),
        makeCopySaveButtons(bridge, toasts, locale, d.valuesYaml, `${baseName}-values.yaml`)
      )
    );
    root.appendChild(renderHighlightedCode({ code: d.valuesYaml, format: 'yaml' }));
    return root;
  }

  if (payload.kind === 'template') {
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, payload.title),
        makeCopySaveButtons(bridge, toasts, locale, payload.data.yaml, 'rendered-template.yaml')
      )
    );
    root.appendChild(renderHighlightedCode({ code: payload.data.yaml, format: 'yaml' }));
    return root;
  }

  if (payload.kind === 'dry-run') {
    const d = payload.data;
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h(
          'div',
          { className: 'k8s-state-title' },
          `${t(locale, 'action.helmDryRun')}: ${d.namespace}/${d.releaseName}`
        ),
        makeCopySaveButtons(bridge, toasts, locale, d.output, `${d.releaseName}-dryrun.yaml`)
      )
    );
    root.appendChild(h('pre', { className: 'k8s-helm-pre' }, d.output));
    return root;
  }

  if (payload.kind === 'lint') {
    const d = payload.data;
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, `${t(locale, 'action.helmLint')}: ${d.chartDir}`),
        h(
          'span',
          { className: d.passed ? 'k8s-badge k8s-badge-ready' : 'k8s-badge k8s-badge-error' },
          d.passed ? t(locale, 'helm.lintPassed') : t(locale, 'helm.lintFailed', d.exitCode)
        )
      )
    );
    if (d.messages.length > 0) {
      root.appendChild(
        h(
          'div',
          { className: 'k8s-helm-lint-list' },
          ...d.messages.map((m) =>
            h(
              'div',
              {
                className:
                  m.severity === 'ERROR'
                    ? 'k8s-helm-lint-item is-error'
                    : m.severity === 'WARNING'
                      ? 'k8s-helm-lint-item is-warning'
                      : 'k8s-helm-lint-item',
              },
              h('span', { className: 'k8s-badge' }, m.severity),
              m.path ? h('span', { className: 'k8s-mono' }, m.path) : null,
              h('span', null, m.message)
            )
          )
        )
      );
    }
    root.appendChild(h('pre', { className: 'k8s-helm-pre' }, d.output));
    return root;
  }

  if (payload.kind === 'dependencies') {
    const d = payload.data;
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, `${t(locale, 'action.helmDependencies')}: ${d.chartDir}`)
      )
    );
    if (d.dependencies.length > 0) {
      const table = new Table<HelmDependencyEntry>({
        ariaLabel: t(locale, 'action.helmDependencies'),
        emptyLabel: t(locale, 'tree.noItems'),
        getRowId: (row) => `${row.name}:${row.version}`,
        columns: [
          { key: 'name', label: 'Name', mono: true, getValue: (r) => r.name },
          { key: 'version', label: 'Version', mono: true, getValue: (r) => r.version },
          { key: 'repository', label: 'Repository', mono: true, getValue: (r) => r.repository },
          { key: 'status', label: 'Status', getValue: (r) => r.status },
        ],
      });
      table.setRows(d.dependencies);
      root.appendChild(table.element);
    } else {
      root.appendChild(h('pre', { className: 'k8s-helm-pre' }, d.raw || t(locale, 'helm.noDependencies')));
    }
    return root;
  }

  if (payload.kind === 'version') {
    const d = payload.data;
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, t(locale, 'action.helmVersion')),
        h('span', { className: 'k8s-badge k8s-mono' }, d.version)
      )
    );
    root.appendChild(h('pre', { className: 'k8s-helm-pre' }, `Binary: ${d.binary}\n${d.raw}`));
    return root;
  }

  if (payload.kind === 'convert') {
    const d = payload.data;
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, t(locale, 'action.helmConvertToTemplate')),
        makeCopySaveButtons(bridge, toasts, locale, d.templateYaml, 'template.yaml')
      )
    );
    root.appendChild(h('div', { className: 'k8s-muted-text' }, d.message));
    root.appendChild(renderHighlightedCode({ code: d.templateYaml, format: 'yaml' }));
    return root;
  }

  if (payload.kind === 'parameterise') {
    const d = payload.data;
    root.appendChild(
      h(
        'div',
        { className: 'k8s-helm-header' },
        h('div', { className: 'k8s-state-title' }, t(locale, 'action.helmParameterise')),
        makeCopySaveButtons(bridge, toasts, locale, d.valuesYaml, 'values.yaml')
      )
    );
    root.appendChild(h('div', { className: 'k8s-muted-text' }, d.message));
    root.appendChild(h('div', { className: 'k8s-field-label' }, t(locale, 'helm.templateYaml')));
    root.appendChild(renderHighlightedCode({ code: d.templateYaml, format: 'yaml' }));
    root.appendChild(h('div', { className: 'k8s-field-label' }, 'values.yaml'));
    root.appendChild(renderHighlightedCode({ code: d.valuesYaml, format: 'yaml' }));
    return root;
  }

  // minikube-status
  const mk = payload.data;
  root.appendChild(
    h(
      'div',
      { className: 'k8s-helm-header' },
      h('div', { className: 'k8s-state-title' }, t(locale, 'minikube.statusTitle', mk.profile)),
      h(
        'span',
        { className: mk.running ? 'k8s-badge k8s-badge-ready' : 'k8s-badge k8s-badge-warning' },
        mk.running ? t(locale, 'minikube.running') : t(locale, 'minikube.stopped')
      )
    )
  );
  root.appendChild(
    h(
      'dl',
      { className: 'k8s-minikube-grid' },
      h('dt', { className: 'k8s-info-key' }, 'Context'),
      h('dd', { className: 'k8s-mono' }, mk.context),
      h('dt', { className: 'k8s-info-key' }, 'Profile'),
      h('dd', { className: 'k8s-mono' }, mk.profile),
      mk.host ? h('dt', { className: 'k8s-info-key' }, 'Host') : null,
      mk.host ? h('dd', { className: 'k8s-mono' }, mk.host) : null,
      mk.kubelet ? h('dt', { className: 'k8s-info-key' }, 'Kubelet') : null,
      mk.kubelet ? h('dd', { className: 'k8s-mono' }, mk.kubelet) : null,
      mk.apiserver ? h('dt', { className: 'k8s-info-key' }, 'APIServer') : null,
      mk.apiserver ? h('dd', { className: 'k8s-mono' }, mk.apiserver) : null,
      mk.kubeconfig ? h('dt', { className: 'k8s-info-key' }, 'Kubeconfig') : null,
      mk.kubeconfig ? h('dd', { className: 'k8s-mono' }, mk.kubeconfig) : null
    )
  );
  if (mk.raw) {
    root.appendChild(h('pre', { className: 'k8s-helm-pre' }, mk.raw));
  }
  return root;
}

/* -------------------------------------------------------------------------- */
/* Helm Release & Chart Dialogs                                               */
/* -------------------------------------------------------------------------- */

function makeField(label: string, control: HTMLElement): HTMLLabelElement {
  return h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, label), control);
}

export function openHelmInstallDialog(options: {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  readOnlyMode: boolean;
  context: string;
  namespace: string;
  initialChartRef?: string;
  initialVersion?: string;
  onSuccess?: () => void;
}): Modal {
  const { bridge, toasts, locale, readOnlyMode, context, namespace } = options;
  const errEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const releaseInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    placeholder: 'my-release',
    dataset: { role: 'helm-release-name' },
  });
  const nsInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    value: namespace || 'default',
    dataset: { role: 'helm-namespace' },
  });
  const chartInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    value: options.initialChartRef ?? '',
    placeholder: 'bitnami/nginx',
    dataset: { role: 'helm-chart-ref' },
  });
  const versionInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    value: options.initialVersion ?? '',
    placeholder: '1.0.0',
    dataset: { role: 'helm-version' },
  });
  const createNsCheck = h('input', { type: 'checkbox' });
  const valuesArea = h('textarea', {
    className: 'k8s-editor-textarea k8s-code-pane',
    rows: 6,
    dir: 'ltr',
    placeholder: 'replicaCount: 2\n',
    dataset: { role: 'helm-values-yaml' },
  });

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: readOnlyMode,
      onClick: () => void runInstall(),
    },
    t(locale, 'action.helmInstall')
  );
  const cancelBtn = h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel'));

  const body = h(
    'div',
    { className: 'k8s-helm-form' },
    readOnlyMode ? h('div', { className: 'k8s-notice-box' }, t(locale, 'helm.readOnlyBlocked')) : null,
    makeField(t(locale, 'helm.releaseName'), releaseInput),
    makeField(t(locale, 'helm.namespace'), nsInput),
    makeField(t(locale, 'helm.chartRef'), chartInput),
    makeField(t(locale, 'helm.versionOptional'), versionInput),
    h('label', { className: 'k8s-checkbox-label' }, createNsCheck, h('span', null, t(locale, 'helm.createNamespace'))),
    makeField(t(locale, 'helm.valuesYaml'), valuesArea),
    errEl
  );

  const modal = new Modal({
    title: t(locale, 'helm.installTitle'),
    body,
    footer: [cancelBtn, submitBtn],
    width: 'md',
  });

  async function runInstall(): Promise<void> {
    if (readOnlyMode) return;
    errEl.hidden = true;
    submitBtn.disabled = true;
    const res = await bridge.op<HelmMutationResult>({
      op: 'helm.release.install',
      context,
      namespace: nsInput.value.trim() || 'default',
      params: {
        context,
        namespace: nsInput.value.trim() || 'default',
        releaseName: releaseInput.value.trim(),
        chartRef: chartInput.value.trim(),
        version: versionInput.value.trim() || undefined,
        valuesYaml: valuesArea.value || undefined,
        createNamespace: createNsCheck.checked,
        confirmed: true,
      },
    });
    submitBtn.disabled = false;
    if (res.stale) return;
    if (!res.response.ok) {
      errEl.textContent = res.response.error.message;
      errEl.hidden = false;
      return;
    }
    toasts.show({ message: res.response.data.message, tone: 'success' });
    modal.close();
    options.onSuccess?.();
  }

  modal.open();
  return modal;
}

export function openHelmRollbackDialog(options: {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  readOnlyMode: boolean;
  context: string;
  namespace: string;
  releaseName: string;
  initialRevision?: number;
  onSuccess?: () => void;
}): Modal {
  const { bridge, toasts, locale, readOnlyMode, context, namespace, releaseName } = options;
  const errEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const revInput = h('input', {
    type: 'number',
    className: 'k8s-input k8s-mono',
    value: String(options.initialRevision ?? 1),
    attrs: { min: '1', step: '1' },
  });

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: readOnlyMode,
      onClick: () => void runRollback(),
    },
    t(locale, 'action.helmRollback')
  );
  const cancelBtn = h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel'));

  const modal = new Modal({
    title: t(locale, 'helm.rollbackTitle', releaseName),
    body: h(
      'div',
      { className: 'k8s-helm-form' },
      readOnlyMode ? h('div', { className: 'k8s-notice-box' }, t(locale, 'helm.readOnlyBlocked')) : null,
      makeField(t(locale, 'helm.revision'), revInput),
      errEl
    ),
    footer: [cancelBtn, submitBtn],
    width: 'sm',
  });

  async function runRollback(): Promise<void> {
    if (readOnlyMode) return;
    const revision = Number(revInput.value);
    if (!Number.isInteger(revision) || revision < 1) {
      errEl.textContent = t(locale, 'helm.invalidRevision');
      errEl.hidden = false;
      return;
    }
    errEl.hidden = true;
    submitBtn.disabled = true;
    const res = await bridge.op<HelmMutationResult>({
      op: 'helm.release.rollback',
      context,
      namespace,
      params: { context, namespace, releaseName, revision, confirmed: true },
    });
    submitBtn.disabled = false;
    if (res.stale) return;
    if (!res.response.ok) {
      errEl.textContent = res.response.error.message;
      errEl.hidden = false;
      return;
    }
    toasts.show({ message: res.response.data.message, tone: 'success' });
    modal.close();
    options.onSuccess?.();
  }

  modal.open();
  return modal;
}

export async function openHelmUninstallDialog(options: {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  readOnlyMode: boolean;
  context: string;
  namespace: string;
  releaseName: string;
  onSuccess?: () => void;
}): Promise<boolean> {
  const { bridge, toasts, locale, readOnlyMode, context, namespace, releaseName } = options;
  if (readOnlyMode) {
    toasts.show({ message: t(locale, 'helm.readOnlyBlocked'), tone: 'warning' });
    return false;
  }

  const { promise } = openConfirmDialog({
    title: t(locale, 'helm.uninstallTitle', releaseName),
    message: t(locale, 'helm.uninstallMsg', releaseName, namespace),
    confirmLabel: t(locale, 'action.helmUninstall'),
    cancelLabel: t(locale, 'dialog.cancel'),
    danger: true,
    requireExactMatch: releaseName,
    matchPrompt: t(locale, 'dialog.typeToConfirm', releaseName),
  });

  const confirmed = await promise;
  if (!confirmed) return false;

  const res = await bridge.op<HelmMutationResult>({
    op: 'helm.release.uninstall',
    context,
    namespace,
    params: {
      context,
      namespace,
      releaseName,
      confirmName: releaseName,
    },
  });

  if (res.stale) return false;
  if (!res.response.ok) {
    toasts.show({ message: res.response.error.message, tone: 'error' });
    return false;
  }
  toasts.show({ message: res.response.data.message, tone: 'success' });
  options.onSuccess?.();
  return true;
}

export function openHelmRenderDialog(options: {
  mode: 'template' | 'templatePreview' | 'dryRun';
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  context: string;
  namespace: string;
  initialChartRef?: string;
  initialVersion?: string;
  onResult: (payload: HelmInspectorPayload) => void;
}): Modal {
  const { mode, bridge, toasts, locale, context, namespace } = options;
  const errEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const releaseInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: 'preview-release' });
  const nsInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: namespace || 'default' });
  const chartInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    value: options.initialChartRef ?? '',
    placeholder: 'bitnami/nginx',
  });
  const versionInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    value: options.initialVersion ?? '',
  });
  const valuesArea = h('textarea', {
    className: 'k8s-editor-textarea k8s-code-pane',
    rows: 5,
    dir: 'ltr',
    placeholder: 'replicaCount: 1\n',
  });

  const titleKey =
    mode === 'template'
      ? 'action.helmTemplate'
      : mode === 'templatePreview'
        ? 'action.helmTemplatePreview'
        : 'action.helmDryRun';

  const submitBtn = h('button', { type: 'button', className: 'k8s-btn k8s-btn-primary', onClick: () => void submit() }, t(locale, 'helm.run'));
  const cancelBtn = h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel'));

  const modal = new Modal({
    title: t(locale, titleKey),
    body: h(
      'div',
      { className: 'k8s-helm-form' },
      makeField(t(locale, 'helm.releaseName'), releaseInput),
      makeField(t(locale, 'helm.namespace'), nsInput),
      makeField(t(locale, 'helm.chartRef'), chartInput),
      makeField(t(locale, 'helm.versionOptional'), versionInput),
      makeField(t(locale, 'helm.valuesYaml'), valuesArea),
      errEl
    ),
    footer: [cancelBtn, submitBtn],
    width: 'md',
  });

  async function submit(): Promise<void> {
    errEl.hidden = true;
    submitBtn.disabled = true;
    const op =
      mode === 'template'
        ? 'helm.template'
        : mode === 'templatePreview'
          ? 'helm.templatePreview'
          : 'helm.dryRun';

    const res = await bridge.op<unknown>({
      op,
      context: mode === 'dryRun' ? context : undefined,
      namespace: nsInput.value.trim() || 'default',
      params: {
        context: mode === 'dryRun' ? context : undefined,
        namespace: nsInput.value.trim() || 'default',
        releaseName: releaseInput.value.trim(),
        chartRef: chartInput.value.trim(),
        version: versionInput.value.trim() || undefined,
        valuesYaml: valuesArea.value || undefined,
      },
    });
    submitBtn.disabled = false;
    if (res.stale) return;
    if (!res.response.ok) {
      errEl.textContent = res.response.error.message;
      errEl.hidden = false;
      return;
    }

    if (mode === 'template') {
      options.onResult({
        kind: 'template',
        title: `${t(locale, 'action.helmTemplate')}: ${releaseInput.value.trim()}`,
        data: res.response.data as HelmTemplateDto,
      });
    } else if (mode === 'templatePreview') {
      options.onResult({ kind: 'template-preview', data: res.response.data as HelmTemplatePreviewDto });
    } else {
      options.onResult({ kind: 'dry-run', data: res.response.data as HelmDryRunDto });
    }
    toasts.show({ message: t(locale, titleKey), tone: 'success', durationMs: 2000 });
    modal.close();
  }

  modal.open();
  return modal;
}

export type HelmToolId =
  | 'version'
  | 'install'
  | 'lint'
  | 'dependencies'
  | 'fetch'
  | 'depUp'
  | 'create'
  | 'package'
  | 'insertDependency'
  | 'convertToTemplate'
  | 'parameterise';

export function openHelmChartToolsDialog(options: {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  readOnlyMode: boolean;
  context?: string;
  namespace?: string;
  initialTool?: HelmToolId;
  prefill?: { chartRef?: string; chartName?: string; version?: string; repositoryUrl?: string };
  onResult: (payload: HelmInspectorPayload) => void;
  onReleaseMutated?: () => void;
}): Modal {
  const { bridge, toasts, locale, readOnlyMode } = options;
  let activeTool: HelmToolId = options.initialTool ?? 'version';
  const navHost = h('div', { className: 'k8s-helm-tools-nav' });
  const formHost = h('div', { className: 'k8s-helm-form' });
  const errEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });

  const toolItems: Array<{ id: HelmToolId; labelKey: Parameters<typeof t>[1]; isWrite?: boolean }> = [
    { id: 'version', labelKey: 'action.helmVersion' },
    { id: 'install', labelKey: 'action.helmInstall', isWrite: true },
    { id: 'lint', labelKey: 'action.helmLint' },
    { id: 'dependencies', labelKey: 'action.helmDependencies' },
    { id: 'fetch', labelKey: 'action.helmFetch', isWrite: true },
    { id: 'depUp', labelKey: 'action.helmDepUp', isWrite: true },
    { id: 'create', labelKey: 'action.helmCreate', isWrite: true },
    { id: 'package', labelKey: 'action.helmPackage', isWrite: true },
    { id: 'insertDependency', labelKey: 'action.helmInsertReq', isWrite: true },
    { id: 'convertToTemplate', labelKey: 'action.helmConvertToTemplate' },
    { id: 'parameterise', labelKey: 'action.helmParameterise' },
  ];

  let runHandler: () => Promise<void> = async () => {};
  const runBtn = h('button', { type: 'button', className: 'k8s-btn k8s-btn-primary', onClick: () => void runHandler() }, t(locale, 'helm.run'));
  const closeBtn = h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.close'));

  const renderToolForm = (): void => {
    clear(navHost);
    clear(formHost);
    errEl.hidden = true;

    for (const item of toolItems) {
      navHost.appendChild(
        h(
          'button',
          {
            type: 'button',
            className: activeTool === item.id ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
            dataset: { helmTool: item.id },
            onClick: () => {
              activeTool = item.id;
              renderToolForm();
            },
          },
          t(locale, item.labelKey)
        )
      );
    }

    const activeSpec = toolItems.find((item) => item.id === activeTool);
    const blockedWrite = Boolean(activeSpec?.isWrite && readOnlyMode);
    runBtn.disabled = blockedWrite;
    if (blockedWrite) {
      formHost.appendChild(h('div', { className: 'k8s-notice-box' }, t(locale, 'helm.readOnlyBlocked')));
    }

    if (activeTool === 'version') {
      formHost.appendChild(h('p', { className: 'k8s-modal-message' }, t(locale, 'helm.versionDesc')));
      runHandler = async () => {
        const res = await bridge.op<HelmVersionDto>({ op: 'helm.version' });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        options.onResult({ kind: 'version', data: res.response.data });
        modal.close();
      };
    } else if (activeTool === 'install') {
      const releaseInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: 'my-release' });
      const nsInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: options.namespace || 'default' });
      const chartInput = h('input', {
        type: 'text',
        className: 'k8s-input k8s-mono',
        value: options.prefill?.chartRef ?? '',
        placeholder: './my-chart or oci://registry/chart',
      });
      const verInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: options.prefill?.version ?? '' });
      const createNsCheck = h('input', { type: 'checkbox' });
      const valsArea = h('textarea', { className: 'k8s-editor-textarea k8s-code-pane', rows: 4, dir: 'ltr' });
      formHost.append(
        makeField(t(locale, 'helm.releaseName'), releaseInput),
        makeField(t(locale, 'helm.namespace'), nsInput),
        makeField(t(locale, 'helm.chartRef'), chartInput),
        makeField(t(locale, 'helm.versionOptional'), verInput),
        h('label', { className: 'k8s-checkbox-label' }, createNsCheck, h('span', null, t(locale, 'helm.createNamespace'))),
        makeField(t(locale, 'helm.valuesYaml'), valsArea)
      );
      runHandler = async () => {
        const ctx = options.context ?? '';
        const ns = nsInput.value.trim() || 'default';
        const res = await bridge.op<HelmMutationResult>({
          op: 'helm.release.install',
          context: ctx,
          namespace: ns,
          params: {
            context: ctx,
            namespace: ns,
            releaseName: releaseInput.value.trim(),
            chartRef: chartInput.value.trim(),
            version: verInput.value.trim() || undefined,
            valuesYaml: valsArea.value || undefined,
            createNamespace: createNsCheck.checked,
            confirmed: true,
          },
        });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        toasts.show({ message: res.response.data.message, tone: 'success' });
        modal.close();
        options.onReleaseMutated?.();
      };
    } else if (activeTool === 'lint') {
      const dirInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/chart' });
      const valsArea = h('textarea', { className: 'k8s-editor-textarea k8s-code-pane', rows: 4, dir: 'ltr' });
      formHost.append(makeField(t(locale, 'helm.chartDir'), dirInput), makeField(t(locale, 'helm.valuesYaml'), valsArea));
      runHandler = async () => {
        const res = await bridge.op<HelmLintDto>({ op: 'helm.lint', params: { chartDir: dirInput.value.trim(), valuesYaml: valsArea.value || undefined } });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        options.onResult({ kind: 'lint', data: res.response.data });
        modal.close();
      };
    } else if (activeTool === 'dependencies') {
      const dirInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/chart' });
      formHost.append(makeField(t(locale, 'helm.chartDir'), dirInput));
      runHandler = async () => {
        const res = await bridge.op<HelmDependenciesDto>({ op: 'helm.dependencies', params: { chartDir: dirInput.value.trim() } });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        options.onResult({ kind: 'dependencies', data: res.response.data });
        modal.close();
      };
    } else if (activeTool === 'fetch') {
      const chartInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: options.prefill?.chartRef ?? '' });
      const verInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: options.prefill?.version ?? '' });
      const destInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/destination' });
      const untarCheck = h('input', { type: 'checkbox' });
      formHost.append(
        makeField(t(locale, 'helm.chartRef'), chartInput),
        makeField(t(locale, 'helm.versionOptional'), verInput),
        makeField(t(locale, 'helm.destinationDir'), destInput),
        h('label', { className: 'k8s-checkbox-label' }, untarCheck, h('span', null, t(locale, 'helm.untar')))
      );
      runHandler = async () => {
        const res = await bridge.op<HelmMutationResult>({
          op: 'helm.fetch',
          params: { chartRef: chartInput.value.trim(), version: verInput.value.trim() || undefined, destinationDir: destInput.value.trim(), untar: untarCheck.checked, confirmed: true },
        });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        toasts.show({ message: res.response.data.message, tone: 'success' });
        modal.close();
      };
    } else if (activeTool === 'depUp') {
      const dirInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/chart' });
      formHost.append(makeField(t(locale, 'helm.chartDir'), dirInput));
      runHandler = async () => {
        const res = await bridge.op<HelmMutationResult>({ op: 'helm.depUp', params: { chartDir: dirInput.value.trim(), confirmed: true } });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        toasts.show({ message: res.response.data.message, tone: 'success' });
        modal.close();
      };
    } else if (activeTool === 'create') {
      const parentInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/workspace' });
      const nameInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: 'my-chart' });
      formHost.append(makeField(t(locale, 'helm.parentDir'), parentInput), makeField(t(locale, 'helm.chartName'), nameInput));
      runHandler = async () => {
        const res = await bridge.op<HelmMutationResult>({ op: 'helm.create', params: { parentDir: parentInput.value.trim(), chartName: nameInput.value.trim(), confirmed: true } });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        toasts.show({ message: res.response.data.message, tone: 'success' });
        modal.close();
      };
    } else if (activeTool === 'package') {
      const dirInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/chart' });
      const destInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/output' });
      formHost.append(makeField(t(locale, 'helm.chartDir'), dirInput), makeField(t(locale, 'helm.destinationOptional'), destInput));
      runHandler = async () => {
        const res = await bridge.op<HelmMutationResult>({
          op: 'helm.package',
          params: { chartDir: dirInput.value.trim(), destinationDir: destInput.value.trim() || undefined, confirmed: true },
        });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        toasts.show({ message: res.response.data.message, tone: 'success' });
        modal.close();
      };
    } else if (activeTool === 'insertDependency') {
      const dirInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: '/path/to/chart' });
      const nameInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: options.prefill?.chartName ?? '' });
      const verInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: options.prefill?.version ?? '' });
      const repoInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: options.prefill?.repositoryUrl ?? '' });
      formHost.append(
        makeField(t(locale, 'helm.chartDir'), dirInput),
        makeField(t(locale, 'helm.depName'), nameInput),
        makeField(t(locale, 'helm.depVersion'), verInput),
        makeField(t(locale, 'helm.depRepo'), repoInput)
      );
      runHandler = async () => {
        const res = await bridge.op<HelmMutationResult>({
          op: 'helm.insertDependency',
          params: { chartDir: dirInput.value.trim(), name: nameInput.value.trim(), version: verInput.value.trim(), repository: repoInput.value.trim(), confirmed: true },
        });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        toasts.show({ message: res.response.data.message, tone: 'success' });
        modal.close();
      };
    } else if (activeTool === 'convertToTemplate') {
      const yamlArea = h('textarea', { className: 'k8s-editor-textarea k8s-code-pane', rows: 6, dir: 'ltr' });
      const fileInput = h('input', { type: 'text', className: 'k8s-input k8s-mono' });
      const writeCheck = h('input', { type: 'checkbox', disabled: readOnlyMode });
      const dirInput = h('input', { type: 'text', className: 'k8s-input k8s-mono' });
      const tmplInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: 'deployment.yaml' });
      formHost.append(
        makeField(t(locale, 'helm.sourceYaml'), yamlArea),
        makeField(t(locale, 'helm.filePathOptional'), fileInput),
        h('label', { className: 'k8s-checkbox-label' }, writeCheck, h('span', null, t(locale, 'helm.writeToDisk'))),
        makeField(t(locale, 'helm.chartDir'), dirInput),
        makeField(t(locale, 'helm.templateName'), tmplInput)
      );
      runHandler = async () => {
        const res = await bridge.op<HelmConvertResult>({
          op: 'helm.convertToTemplate',
          params: {
            yaml: yamlArea.value || undefined,
            filePath: fileInput.value.trim() || undefined,
            writeFile: writeCheck.checked,
            chartDir: dirInput.value.trim() || undefined,
            templateName: tmplInput.value.trim() || undefined,
            confirmed: writeCheck.checked ? true : undefined,
          },
        });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        options.onResult({ kind: 'convert', data: res.response.data });
        modal.close();
      };
    } else {
      const tmplArea = h('textarea', { className: 'k8s-editor-textarea k8s-code-pane', rows: 5, dir: 'ltr' });
      const valsArea = h('textarea', { className: 'k8s-editor-textarea k8s-code-pane', rows: 3, dir: 'ltr' });
      const propInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: 'spec.replicas' });
      const paramInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', placeholder: 'replicaCount' });
      const writeCheck = h('input', { type: 'checkbox', disabled: readOnlyMode });
      const dirInput = h('input', { type: 'text', className: 'k8s-input k8s-mono' });
      const relInput = h('input', { type: 'text', className: 'k8s-input k8s-mono', value: 'templates/deployment.yaml' });
      formHost.append(
        makeField(t(locale, 'helm.templateYaml'), tmplArea),
        makeField(t(locale, 'helm.valuesYaml'), valsArea),
        makeField(t(locale, 'helm.propertyPath'), propInput),
        makeField(t(locale, 'helm.parameterName'), paramInput),
        h('label', { className: 'k8s-checkbox-label' }, writeCheck, h('span', null, t(locale, 'helm.writeToDisk'))),
        makeField(t(locale, 'helm.chartDir'), dirInput),
        makeField(t(locale, 'helm.templateRelPath'), relInput)
      );
      runHandler = async () => {
        const res = await bridge.op<HelmParameteriseResult>({
          op: 'helm.parameterise',
          params: {
            templateYaml: tmplArea.value,
            valuesYaml: valsArea.value || undefined,
            propertyPath: propInput.value.trim(),
            parameterName: paramInput.value.trim(),
            writeFile: writeCheck.checked,
            chartDir: dirInput.value.trim() || undefined,
            templateRelPath: relInput.value.trim() || undefined,
            confirmed: writeCheck.checked ? true : undefined,
          },
        });
        if (res.stale) return;
        if (!res.response.ok) { errEl.textContent = res.response.error.message; errEl.hidden = false; return; }
        options.onResult({ kind: 'parameterise', data: res.response.data });
        modal.close();
      };
    }
  };

  const modal = new Modal({
    title: t(locale, 'helm.chartTools'),
    body: [navHost, formHost, errEl],
    footer: [closeBtn, runBtn],
    width: 'lg',
  });

  renderToolForm();
  modal.open();
  return modal;
}

export async function openMinikubeActionDialog(options: {
  action: 'start' | 'stop';
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  readOnlyMode: boolean;
  context: string;
  onSuccess?: () => void;
}): Promise<boolean> {
  const { action, bridge, toasts, locale, readOnlyMode, context } = options;
  if (readOnlyMode) {
    toasts.show({ message: t(locale, 'helm.readOnlyBlocked'), tone: 'warning' });
    return false;
  }

  const { promise } = openConfirmDialog({
    title: t(locale, action === 'start' ? 'minikube.startTitle' : 'minikube.stopTitle', context),
    message: t(locale, action === 'start' ? 'minikube.startMsg' : 'minikube.stopMsg', context),
    confirmLabel: t(locale, action === 'start' ? 'action.minikubeStart' : 'action.minikubeStop'),
    cancelLabel: t(locale, 'dialog.cancel'),
    danger: action === 'stop',
  });

  const confirmed = await promise;
  if (!confirmed) return false;

  const res = await bridge.op<MinikubeActionResult>({
    op: action === 'start' ? 'minikube.start' : 'minikube.stop',
    context,
    params: { context, confirmed: true },
  });

  if (res.stale) return false;
  if (!res.response.ok) {
    toasts.show({ message: res.response.error.message, tone: 'error' });
    return false;
  }
  toasts.show({ message: res.response.data.message, tone: 'success' });
  options.onSuccess?.();
  return true;
}
