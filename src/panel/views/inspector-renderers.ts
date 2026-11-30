import { t } from '../../shared/i18n.ts';
import type {
  ClusterInfoDto,
  ConfigKeyDataDto,
  ExplainFieldDto,
  ExplainResultDto,
  ResourceDescribeDto,
  ResourceGetRow,
  ResourceGetSummaryDto,
} from '../../shared/inspect-types.ts';
import { copyTextSync, h } from '../ui/dom.ts';
import { createIcon } from '../ui/icons.ts';
import { createErrorState, Table, type ToastManager } from '../ui/primitives.ts';

export function renderGetTabView(params: {
  locale: string;
  hasNode: boolean;
  loading: boolean;
  error: string | null;
  summary: ResourceGetSummaryDto | null;
  onRefresh: () => void;
}): HTMLDivElement {
  const { locale, hasNode, loading, error, summary, onRefresh } = params;
  const body = h(
    'div',
    { className: 'k8s-inspector-body' },
    h(
      'div',
      { className: 'k8s-inspector-toolbar' },
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          disabled: !hasNode || loading,
          onClick: onRefresh,
        },
        createIcon('refresh', '', 12),
        t(locale, 'inspector.refresh')
      ),
      summary?.subtitle ? h('span', { className: 'k8s-muted-text' }, summary.subtitle) : null
    )
  );

  if (error) {
    body.appendChild(
      createErrorState({
        title: t(locale, 'action.get'),
        description: error,
        actionLabel: t(locale, 'app.retry'),
        onAction: onRefresh,
      })
    );
    return body;
  }

  if (loading) {
    body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
    return body;
  }

  if (summary) {
    if (summary.warning) {
      body.appendChild(h('div', { className: 'k8s-notice k8s-notice-warning' }, summary.warning));
    }
    const table = new Table<ResourceGetRow>({
      ariaLabel: summary.title,
      emptyLabel: t(locale, 'tree.noItems'),
      getRowId: (row) => row.id,
      columns: summary.columns.map((col) => ({
        key: col.key,
        label: col.label,
        mono: col.mono,
        align: col.align,
        sortable: true,
        getValue: (row) => row.cells[col.key] ?? '-',
      })),
    });
    table.setRows(summary.rows);
    body.appendChild(table.element);
  }

  return body;
}

export function renderDescribeTabView(params: {
  locale: string;
  hasNode: boolean;
  loading: boolean;
  error: string | null;
  useKubectl: boolean;
  doc: ResourceDescribeDto | null;
  onRefresh: () => void;
  onToggleKubectl: (next: boolean) => void;
}): HTMLDivElement {
  const { locale, hasNode, loading, error, useKubectl, doc, onRefresh, onToggleKubectl } = params;
  const kubectlCheckbox = h('input', {
    type: 'checkbox',
    onChange: (ev) => onToggleKubectl((ev.target as HTMLInputElement).checked),
  });
  kubectlCheckbox.checked = useKubectl;

  const toolbar = h(
    'div',
    { className: 'k8s-inspector-toolbar' },
    h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs',
        disabled: !hasNode || loading,
        onClick: onRefresh,
      },
      createIcon('refresh', '', 12),
      t(locale, 'action.describeRefresh')
    ),
    h('label', { className: 'k8s-checkbox-label' }, kubectlCheckbox, h('span', null, t(locale, 'describe.useKubectl'))),
    doc
      ? h(
          'span',
          { className: 'k8s-badge' },
          doc.source === 'kubectl' ? t(locale, 'describe.sourceKubectl') : t(locale, 'describe.sourceApi')
        )
      : null
  );

  const body = h('div', { className: 'k8s-inspector-body' }, toolbar);

  if (error) {
    body.appendChild(
      createErrorState({
        title: t(locale, 'action.describe'),
        description: error,
        actionLabel: t(locale, 'app.retry'),
        onAction: onRefresh,
      })
    );
    return body;
  }

  if (loading) {
    body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
    return body;
  }

  if (doc) {
    for (const section of doc.sections) {
      const secEl = h(
        'section',
        { className: 'k8s-describe-section' },
        h('h3', { className: 'k8s-section-title' }, section.title)
      );
      if (section.fields && section.fields.length > 0) {
        secEl.appendChild(
          h(
            'dl',
            { className: 'k8s-info-grid' },
            ...section.fields.flatMap((f) => [
              h('dt', { className: 'k8s-info-key' }, f.label),
              h('dd', { className: f.mono ? 'k8s-info-val k8s-mono' : 'k8s-info-val' }, f.value),
            ])
          )
        );
      }
      if (section.table) {
        const tbl = new Table<ResourceGetRow>({
          ariaLabel: section.title,
          getRowId: (r) => r.id,
          columns: section.table.columns.map((col) => ({
            key: col.key,
            label: col.label,
            mono: col.mono,
            align: col.align,
            getValue: (r) => r.cells[col.key] ?? '-',
          })),
        });
        tbl.setRows(section.table.rows);
        secEl.appendChild(tbl.element);
      }
      if (section.text) {
        secEl.appendChild(h('pre', { className: 'k8s-code-pane k8s-raw-pre', dir: 'ltr' }, section.text));
      }
      body.appendChild(secEl);
    }
  }

  return body;
}

export function renderKeyTabView(params: {
  locale: string;
  loading: boolean;
  error: string | null;
  data: ConfigKeyDataDto | null;
  revealed: boolean;
  toasts: ToastManager;
  onToggleReveal: () => void;
  onRefresh: () => void;
}): HTMLDivElement {
  const { locale, loading, error, data, revealed, toasts, onToggleReveal, onRefresh } = params;
  const body = h('div', { className: 'k8s-inspector-body' });

  if (error) {
    body.appendChild(
      createErrorState({
        title: t(locale, 'action.loadConfigKey'),
        description: error,
        actionLabel: t(locale, 'app.retry'),
        onAction: onRefresh,
      })
    );
    return body;
  }

  if (loading) {
    body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
    return body;
  }

  if (!data) return body;

  const stateLabels: Record<ConfigKeyDataDto['state'], { label: string; cls: string }> = {
    value: { label: t(locale, 'key.stateValue'), cls: 'k8s-badge k8s-badge-ready' },
    empty: { label: t(locale, 'key.stateEmpty'), cls: 'k8s-badge' },
    absent: { label: t(locale, 'key.stateAbsent'), cls: 'k8s-badge k8s-badge-warning' },
    binary: { label: t(locale, 'key.stateBinary'), cls: 'k8s-badge k8s-badge-progressing' },
    decode_error: { label: t(locale, 'key.stateDecodeError'), cls: 'k8s-badge k8s-badge-error' },
  };
  const badgeCfg = stateLabels[data.state];

  const hasValue = data.state === 'value' && typeof data.value === 'string';
  const toolbar = h(
    'div',
    { className: 'k8s-inspector-toolbar' },
    h('span', { className: 'k8s-mono' }, `${data.kind}/${data.name} · ${data.key}`),
    h('span', { className: badgeCfg.cls, dataset: { keyState: data.state } }, badgeCfg.label),
    h('span', { className: 'k8s-muted-text k8s-mono' }, t(locale, 'key.bytes', data.byteLength)),
    hasValue && data.isSecret
      ? h(
          'button',
          {
            type: 'button',
            className: 'k8s-btn k8s-btn-xs',
            dataset: { role: 'toggle-reveal' },
            onClick: onToggleReveal,
          },
          createIcon(revealed ? 'lock' : 'unlock', '', 12),
          revealed ? t(locale, 'key.mask') : t(locale, 'key.reveal')
        )
      : null,
    hasValue
      ? h(
          'button',
          {
            type: 'button',
            className: 'k8s-btn k8s-btn-xs',
            onClick: () => {
              const ok = copyTextSync(data.value ?? '');
              toasts.show({
                message: ok ? t(locale, 'toast.copied', data.key) : t(locale, 'toast.copyFailed'),
                tone: ok ? 'success' : 'warning',
              });
            },
          },
          createIcon('copy', '', 12),
          t(locale, 'key.copyValue')
        )
      : null,
    h(
      'button',
      { type: 'button', className: 'k8s-btn k8s-btn-xs', onClick: onRefresh },
      createIcon('refresh', '', 12),
      t(locale, 'inspector.refresh')
    )
  );

  body.appendChild(toolbar);

  if (hasValue) {
    const masked = data.isSecret && !revealed;
    if (masked) {
      body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'key.maskedHint')));
    }
    body.appendChild(
      h(
        'pre',
        {
          className: 'k8s-code-pane k8s-key-value-box',
          dir: 'ltr',
          dataset: { masked: String(masked) },
        },
        masked ? '••••••••••••' : (data.value ?? '')
      )
    );
  } else if (data.message) {
    body.appendChild(h('div', { className: 'k8s-notice' }, data.message));
  }

  return body;
}

export function renderExplainTabView(params: {
  locale: string;
  hasContext: boolean;
  fieldPath: string;
  useKubectl: boolean;
  loading: boolean;
  error: string | null;
  result: ExplainResultDto | null;
  onFieldPathChange: (next: string) => void;
  onToggleKubectl: (next: boolean) => void;
  onRun: (path: string) => void;
}): HTMLDivElement {
  const {
    locale,
    hasContext,
    fieldPath,
    useKubectl,
    loading,
    error,
    result,
    onFieldPathChange,
    onToggleKubectl,
    onRun,
  } = params;

  const pathInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-explain-input k8s-mono',
    value: fieldPath,
    placeholder: t(locale, 'explain.placeholder'),
    attrs: { 'aria-label': t(locale, 'explain.placeholder') },
    onInput: (ev) => onFieldPathChange((ev.target as HTMLInputElement).value),
    onKeyDown: (ev) => {
      if (ev.key === 'Enter' && hasContext) {
        ev.preventDefault();
        onRun((ev.target as HTMLInputElement).value);
      }
    },
  });

  const kubectlBox = h('input', {
    type: 'checkbox',
    onChange: (ev) => onToggleKubectl((ev.target as HTMLInputElement).checked),
  });
  kubectlBox.checked = useKubectl;

  const toolbar = h(
    'div',
    { className: 'k8s-inspector-toolbar' },
    pathInput,
    h('label', { className: 'k8s-checkbox-label' }, kubectlBox, h('span', null, t(locale, 'describe.useKubectl'))),
    h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs k8s-btn-primary',
        disabled: !hasContext || loading,
        onClick: () => onRun(pathInput.value),
      },
      createIcon('book', '', 12),
      t(locale, 'explain.run')
    )
  );

  const body = h('div', { className: 'k8s-inspector-body' }, toolbar);

  if (error) {
    body.appendChild(createErrorState({ title: t(locale, 'action.explain'), description: error }));
    return body;
  }

  if (loading) {
    body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
    return body;
  }

  if (result) {
    body.appendChild(
      h(
        'div',
        { className: 'k8s-explain-summary' },
        h(
          'div',
          { className: 'k8s-explain-meta' },
          h('strong', { className: 'k8s-mono' }, result.fieldPath),
          result.kind ? h('span', { className: 'k8s-badge' }, result.kind) : null,
          result.version ? h('span', { className: 'k8s-badge k8s-mono' }, result.version) : null,
          result.type ? h('span', { className: 'k8s-badge k8s-mono' }, result.type) : null
        ),
        result.rawText
          ? h('pre', { className: 'k8s-code-pane k8s-raw-pre', dir: 'ltr' }, result.rawText)
          : h('p', { className: 'k8s-explain-desc' }, result.description)
      )
    );

    if (result.fields.length > 0) {
      const tbl = new Table<ExplainFieldDto>({
        ariaLabel: result.fieldPath,
        emptyLabel: t(locale, 'explain.noFields'),
        getRowId: (f) => f.name,
        onRowSelect: (f) => onRun(`${result.fieldPath}.${f.name}`),
        columns: [
          {
            key: 'name',
            label: 'Field',
            mono: true,
            sortable: true,
            getValue: (f) => f.name,
            renderCell: (f) =>
              h(
                'span',
                null,
                h('span', { className: 'k8s-mono' }, f.name),
                f.required ? h('span', { className: 'k8s-badge k8s-badge-warning' }, t(locale, 'explain.required')) : null
              ),
          },
          { key: 'type', label: 'Type', mono: true, getValue: (f) => f.type },
          { key: 'description', label: 'Description', getValue: (f) => f.description || '-' },
        ],
      });
      tbl.setRows(result.fields);
      body.appendChild(tbl.element);
    }
  }

  return body;
}

export function renderClusterInfoTabView(params: {
  locale: string;
  hasContext: boolean;
  loading: boolean;
  error: string | null;
  info: ClusterInfoDto | null;
  onRefresh: () => void;
}): HTMLDivElement {
  const { locale, hasContext, loading, error, info, onRefresh } = params;
  const body = h(
    'div',
    { className: 'k8s-inspector-body' },
    h(
      'div',
      { className: 'k8s-inspector-toolbar' },
      h(
        'button',
        {
          type: 'button',
          className: 'k8s-btn k8s-btn-xs',
          disabled: !hasContext || loading,
          onClick: onRefresh,
        },
        createIcon('refresh', '', 12),
        t(locale, 'inspector.refresh')
      )
    )
  );

  if (error) {
    body.appendChild(createErrorState({ title: t(locale, 'action.clusterInfo'), description: error }));
    return body;
  }

  if (loading) {
    body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
    return body;
  }

  if (info) {
    const fields: Array<[string, string, boolean]> = [
      [t(locale, 'info.fieldContext'), info.context, true],
      ...(info.clusterName ? [[t(locale, 'info.fieldCluster'), info.clusterName, true] as [string, string, boolean]] : []),
      [t(locale, 'clusterInfo.server'), info.serverUrl || '-', true],
      [t(locale, 'clusterInfo.version'), info.gitVersion ?? '-', true],
      [t(locale, 'clusterInfo.platform'), info.platform ?? '-', true],
      [t(locale, 'clusterInfo.goVersion'), info.goVersion ?? '-', true],
      [t(locale, 'clusterInfo.coreVersions'), info.coreApiVersions.join(', ') || '-', true],
      [t(locale, 'clusterInfo.apiGroups'), String(info.apiGroupsCount), true],
    ];

    body.appendChild(
      h(
        'dl',
        { className: 'k8s-info-grid' },
        ...fields.flatMap(([k, v, mono]) => [
          h('dt', { className: 'k8s-info-key' }, k),
          h('dd', { className: mono ? 'k8s-info-val k8s-mono' : 'k8s-info-val' }, v),
        ])
      )
    );

    if (info.preferredApiGroups.length > 0) {
      body.appendChild(
        h(
          'div',
          { className: 'k8s-api-groups-pills' },
          ...info.preferredApiGroups.map((g) => h('span', { className: 'k8s-badge k8s-mono' }, g))
        )
      );
    }
  }

  return body;
}
