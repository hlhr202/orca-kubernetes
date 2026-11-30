import { t } from '../../shared/i18n.ts';
import type {
  ResourceDocumentDto,
  ResourceDocumentFormat,
} from '../../shared/inspect-types.ts';
import type {
  ApplyPatchMode,
  MultiDocOperationResult,
  MultiDocPreviewResponse,
  MutationResourceResult,
  UploadChunkResult,
} from '../../shared/mutation-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { Modal, openConfirmDialog } from '../ui/dialog.ts';
import { clear, copyTextSync, h } from '../ui/dom.ts';
import { renderHighlightedCode } from '../ui/highlight.ts';
import { createIcon } from '../ui/icons.ts';
import {
  createErrorState,
  DiffView,
  type ToastManager,
} from '../ui/primitives.ts';

const textEncoder = new TextEncoder();
const INLINE_YAML_THRESHOLD_BYTES = 48 * 1024;
const UPLOAD_CHUNK_TARGET_BYTES = 44 * 1024;

let uploadCounter = 0;

export function sliceUtf8Chunks(text: string, maxBytes: number = UPLOAD_CHUNK_TARGET_BYTES): string[] {
  if (textEncoder.encode(text).byteLength <= maxBytes) {
    return [text];
  }
  const chunks: string[] = [];
  let start = 0;
  const len = text.length;

  while (start < len) {
    // Upper bound in UTF-16 code units (at least 1 byte per code unit)
    let end = Math.min(len, start + maxBytes);
    // Avoid splitting a surrogate pair
    if (end < len) {
      const code = text.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff) {
        end -= 1;
      }
    }
    let slice = text.slice(start, end);
    while (textEncoder.encode(slice).byteLength > maxBytes && end > start + 1) {
      end = start + Math.max(1, Math.floor((end - start) * 0.8));
      const code = text.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff && end > start + 1) {
        end -= 1;
      }
      slice = text.slice(start, end);
    }
    chunks.push(slice);
    start = end;
  }

  return chunks;
}

export async function stagePayloadIfLarge(
  bridge: PanelBridge,
  text: string
): Promise<{ ok: true; yaml?: string; uploadId?: string } | { ok: false; message: string }> {
  const byteLength = textEncoder.encode(text).byteLength;
  if (byteLength <= INLINE_YAML_THRESHOLD_BYTES) {
    return { ok: true, yaml: text };
  }

  uploadCounter += 1;
  const uploadId = `up-${Date.now().toString(36)}-${uploadCounter}`;
  const chunks = sliceUtf8Chunks(text, UPLOAD_CHUNK_TARGET_BYTES);

  for (let i = 0; i < chunks.length; i += 1) {
    const res = await bridge.op<UploadChunkResult>(
      {
        op: 'mutations.uploadChunk',
        params: {
          uploadId,
          chunkIndex: i,
          totalChunks: chunks.length,
          chunk: chunks[i]!,
        },
      },
      { scope: `upload:${uploadId}:${i}` }
    );
    if (res.stale) {
      return { ok: false, message: 'Upload superseded by a newer request.' };
    }
    if (!res.response.ok) {
      return { ok: false, message: res.response.error.message };
    }
  }

  return { ok: true, uploadId };
}

export type ManifestViewMode = 'live' | 'draft' | 'diff';

export interface ManifestTabRenderContext {
  locale: string;
  bridge: PanelBridge;
  toasts: ToastManager;
  node: ExplorerNodeDto | null;
  doc: ResourceDocumentDto | null;
  format: ResourceDocumentFormat;
  wrap: boolean;
  loading: boolean;
  error: { code: string; message: string } | null;
  readOnlyMode: boolean;
  viewMode: ManifestViewMode;
  patchMode: ApplyPatchMode;
  draftText: string | null;
  draftSavedText: string | null;
  applying: boolean;
  containerWidthPx: number;
  onFormatChange: (fmt: ResourceDocumentFormat) => void;
  onViewModeChange: (mode: ManifestViewMode) => void;
  onPatchModeChange: (mode: ApplyPatchMode) => void;
  onToggleWrap: () => void;
  onRefresh: (pinUid: boolean) => void;
  onDraftInput: (nextText: string) => void;
  onSaveDraft: () => void;
  onDiscardDraft: () => void;
  onApply: () => void;
}

export function getLiveDocumentText(
  doc: ResourceDocumentDto | null,
  format: ResourceDocumentFormat
): string {
  if (!doc) return '';
  return format === 'json' ? (doc.json || doc.content) : (doc.yaml || doc.content);
}

export function renderManifestEditorTab(ctx: ManifestTabRenderContext): HTMLDivElement {
  const { locale, node, doc, format } = ctx;
  const liveCode = getLiveDocumentText(doc, format);
  const currentDraft = ctx.draftText ?? liveCode;
  const isDirty = ctx.draftText !== null && ctx.draftText !== liveCode;
  const hasSavedDraft = ctx.draftSavedText !== null && ctx.draftSavedText !== liveCode;

  const saveDraftBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-xs',
      dataset: { action: 'save-draft' },
      disabled: !doc || !isDirty,
      onClick: () => ctx.onSaveDraft(),
    },
    t(locale, 'editor.saveDraft')
  );

  const discardDraftBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-xs',
      dataset: { action: 'discard-draft' },
      hidden: !(isDirty || hasSavedDraft),
      onClick: () => ctx.onDiscardDraft(),
    },
    t(locale, 'editor.discardDraft')
  );

  const applyBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-xs k8s-btn-primary',
      dataset: { action: 'apply-manifest' },
      disabled: ctx.readOnlyMode || !doc || !isDirty || ctx.applying,
      title: ctx.readOnlyMode ? t(locale, 'editor.readOnlyNotice') : t(locale, 'editor.apply'),
      onClick: () => ctx.onApply(),
    },
    createIcon('check', '', 12),
    t(locale, 'editor.apply')
  );

  const draftBadgeEl = h('span', { className: 'k8s-badge', hidden: true });
  const syncDraftControls = (nextText: string): void => {
    const dirtyNow = nextText !== liveCode;
    const savedNow = ctx.draftSavedText !== null && ctx.draftSavedText !== liveCode;
    const unsavedNow = dirtyNow && nextText !== ctx.draftSavedText;

    saveDraftBtn.disabled = !doc || !dirtyNow;
    applyBtn.disabled = ctx.readOnlyMode || !doc || !dirtyNow || ctx.applying;
    discardDraftBtn.hidden = !(dirtyNow || savedNow);

    if (unsavedNow) {
      draftBadgeEl.hidden = false;
      draftBadgeEl.className = 'k8s-badge k8s-badge-warning';
      draftBadgeEl.dataset.draftBadge = 'dirty';
      draftBadgeEl.textContent = t(locale, 'editor.dirtyBadge');
    } else if (savedNow) {
      draftBadgeEl.hidden = false;
      draftBadgeEl.className = 'k8s-badge k8s-badge-progressing';
      draftBadgeEl.dataset.draftBadge = 'saved';
      draftBadgeEl.textContent = t(locale, 'editor.savedDraftBadge');
    } else {
      draftBadgeEl.hidden = true;
      delete draftBadgeEl.dataset.draftBadge;
      draftBadgeEl.textContent = '';
    }
  };
  syncDraftControls(currentDraft);

  const toolbar = h(
    'div',
    { className: 'k8s-inspector-toolbar' },
    // Format switcher
    h(
      'div',
      { className: 'k8s-btn-group', role: 'group' },
      h(
        'button',
        {
          type: 'button',
          className: format === 'yaml' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          attrs: { 'aria-pressed': String(format === 'yaml') },
          onClick: () => ctx.onFormatChange('yaml'),
        },
        t(locale, 'inspector.formatYaml')
      ),
      h(
        'button',
        {
          type: 'button',
          className: format === 'json' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          attrs: { 'aria-pressed': String(format === 'json') },
          onClick: () => ctx.onFormatChange('json'),
        },
        t(locale, 'inspector.formatJson')
      )
    ),
    // Live / Edit Draft / Diff mode switcher
    h(
      'div',
      { className: 'k8s-btn-group', role: 'group' },
      h(
        'button',
        {
          type: 'button',
          className: ctx.viewMode === 'live' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          dataset: { manifestMode: 'live' },
          attrs: { 'aria-pressed': String(ctx.viewMode === 'live') },
          onClick: () => ctx.onViewModeChange('live'),
        },
        t(locale, 'editor.modeLive')
      ),
      h(
        'button',
        {
          type: 'button',
          className: ctx.viewMode === 'draft' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          dataset: { manifestMode: 'draft' },
          disabled: !doc,
          attrs: { 'aria-pressed': String(ctx.viewMode === 'draft') },
          onClick: () => ctx.onViewModeChange('draft'),
        },
        createIcon('edit', '', 12),
        t(locale, 'editor.modeDraft')
      ),
      h(
        'button',
        {
          type: 'button',
          className: ctx.viewMode === 'diff' ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
          dataset: { manifestMode: 'diff' },
          disabled: !doc,
          attrs: { 'aria-pressed': String(ctx.viewMode === 'diff') },
          onClick: () => ctx.onViewModeChange('diff'),
        },
        createIcon('diff', '', 12),
        t(locale, 'editor.modeDiff')
      )
    ),
    // Save Draft (explicitly distinct from Apply!)
    saveDraftBtn,
    discardDraftBtn,
    // Patch mode selector
    h(
      'select',
      {
        className: 'k8s-select k8s-select-xs',
        attrs: { 'aria-label': t(locale, 'editor.patchMode') },
        disabled: ctx.readOnlyMode || !doc,
        onChange: (event) => {
          const val = (event.target as HTMLSelectElement).value as ApplyPatchMode;
          ctx.onPatchModeChange(val);
        },
      },
      h('option', { value: 'merge', selected: ctx.patchMode === 'merge' }, t(locale, 'editor.patchMerge')),
      h('option', { value: 'strategic', selected: ctx.patchMode === 'strategic' }, t(locale, 'editor.patchStrategic')),
      h('option', { value: 'server-side', selected: ctx.patchMode === 'server-side' }, t(locale, 'editor.patchServerSide'))
    ),
    // Apply button (write-gated)
    applyBtn,
    // Refresh (UID-pinned)
    h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs',
        disabled: !node || ctx.loading,
        onClick: () => ctx.onRefresh(true),
      },
      createIcon('refresh', '', 12),
      t(locale, 'inspector.refresh')
    ),
    // Wrap
    h(
      'button',
      {
        type: 'button',
        className: ctx.wrap ? 'k8s-btn k8s-btn-xs is-active' : 'k8s-btn k8s-btn-xs',
        attrs: { 'aria-pressed': String(ctx.wrap) },
        onClick: () => ctx.onToggleWrap(),
      },
      createIcon('wrap', '', 12),
      t(locale, 'inspector.wrap')
    ),
    // Copy
    h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs',
        disabled: !liveCode,
        onClick: () => {
          const toCopy = ctx.viewMode === 'draft' ? currentDraft : liveCode;
          const ok = copyTextSync(toCopy);
          ctx.toasts.show({
            message: ok
              ? t(locale, 'toast.copied', `${doc?.name ?? 'manifest'}.${format}`)
              : t(locale, 'toast.copyFailed'),
            tone: ok ? 'success' : 'warning',
          });
        },
      },
      createIcon('copy', '', 12),
      t(locale, 'inspector.copy')
    ),
    // Export (Save As...)
    ctx.bridge.canSaveAs()
      ? h(
          'button',
          {
            type: 'button',
            className: 'k8s-btn k8s-btn-xs',
            disabled: !liveCode,
            onClick: () => {
              const ext = format === 'json' ? 'json' : 'yaml';
              const suggestedName = `${doc?.name ?? 'resource'}.${ext}`;
              const exportContent = ctx.viewMode === 'draft' ? currentDraft : liveCode;
              void ctx.bridge
                .saveAs({
                  suggestedName,
                  mimeType: ext === 'json' ? 'application/json' : 'application/yaml',
                  data: exportContent,
                })
                .then((ok) => {
                  if (ok) {
                    ctx.toasts.show({
                      message: t(locale, 'inspector.exported', suggestedName),
                      tone: 'success',
                    });
                  }
                });
            },
          },
          createIcon('download', '', 12),
          t(locale, 'inspector.export')
        )
      : null,
    // Draft / RV badges (updated reactively in-place while typing)
    draftBadgeEl,
    doc?.uid ? h('span', { className: 'k8s-badge k8s-mono' }, `rv:${doc.resourceVersion ?? '-'}`) : null
  );

  const body = h('div', { className: 'k8s-inspector-body' }, toolbar);

  if (ctx.readOnlyMode && ctx.viewMode !== 'live') {
    body.appendChild(
      h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))
    );
  }

  if (ctx.error) {
    const isReplaced = ctx.error.code === 'RESOURCE_CHANGED';
    body.appendChild(
      createErrorState({
        title: isReplaced ? t(locale, 'inspector.resourceChanged') : t(locale, 'action.load'),
        description: ctx.error.message,
        actionLabel: t(locale, 'app.retry'),
        onAction: () => ctx.onRefresh(false),
      })
    );
    return body;
  }

  if (ctx.loading) {
    body.appendChild(h('div', { className: 'k8s-muted-text' }, t(locale, 'info.loading')));
    return body;
  }

  if (doc?.maskedSecret) {
    body.appendChild(
      h(
        'div',
        { className: 'k8s-notice k8s-notice-warning' },
        ctx.viewMode === 'live'
          ? t(locale, 'inspector.secretMaskedNotice')
          : t(locale, 'editor.secretMaskedEditNotice')
      )
    );
  }

  if (doc?.truncated && doc.warning) {
    body.appendChild(h('div', { className: 'k8s-notice k8s-notice-warning' }, doc.warning));
  }

  if (ctx.viewMode === 'diff' && doc) {
    if (!isDirty) {
      body.appendChild(h('div', { className: 'k8s-notice' }, t(locale, 'editor.noChanges')));
    }
    const diffView = new DiffView({
      before: liveCode,
      after: currentDraft,
      beforeLabel: t(locale, 'editor.modeLive'),
      afterLabel: t(locale, 'editor.modeDraft'),
      mode: ctx.containerWidthPx >= 960 ? 'side-by-side' : 'unified',
    });
    body.appendChild(diffView.element);
    return body;
  }

  if (ctx.viewMode === 'draft' && doc) {
    const textarea = h('textarea', {
      className: ctx.wrap
        ? 'k8s-editor-textarea k8s-code-pane is-wrap'
        : 'k8s-editor-textarea k8s-code-pane',
      value: currentDraft,
      rows: 22,
      dir: 'ltr',
      attrs: {
        'aria-label': t(locale, 'editor.modeDraft'),
        spellcheck: 'false',
      },
      onInput: (event) => {
        const nextText = (event.target as HTMLTextAreaElement).value;
        ctx.onDraftInput(nextText);
        // Update Save Draft / Apply / Discard buttons and dirty badge in-place preserving focus & caret
        syncDraftControls(nextText);
      },
    });
    body.appendChild(textarea);
    return body;
  }

  if (liveCode) {
    body.appendChild(
      renderHighlightedCode({
        code: liveCode,
        format,
        wrap: ctx.wrap,
        showLineNumbers: true,
      })
    );
  }

  return body;
}

/* -------------------------------------------------------------------------- */
/* Create Resource Modal (`extension.vsKubernetesCreate`)                     */
/* -------------------------------------------------------------------------- */

export interface CreateResourceDialogOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  context: string;
  namespace?: string;
  readOnlyMode: boolean;
  onSuccess?: (result: MutationResourceResult) => void;
}

export function openCreateResourceDialog(opts: CreateResourceDialogOptions): Modal {
  const { locale, context, namespace } = opts;
  const template = [
    'apiVersion: v1',
    'kind: ConfigMap',
    'metadata:',
    '  name: example-config',
    `  namespace: ${namespace ?? 'default'}`,
    'data:',
    '  key: value',
    '',
  ].join('\n');

  const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const textarea = h('textarea', {
    className: 'k8s-editor-textarea k8s-code-pane',
    value: template,
    rows: 14,
    dir: 'ltr',
    attrs: { 'aria-label': t(locale, 'editor.createTitle'), spellcheck: 'false' },
    onInput: () => {
      errorEl.hidden = true;
    },
  });

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: opts.readOnlyMode,
      onClick: () => {
        void (async () => {
          const text = textarea.value.trim();
          if (!text) {
            errorEl.textContent = 'Manifest YAML is required.';
            errorEl.hidden = false;
            return;
          }
          submitBtn.disabled = true;
          const staged = await stagePayloadIfLarge(opts.bridge, text);
          if (!staged.ok) {
            submitBtn.disabled = opts.readOnlyMode;
            errorEl.textContent = staged.message;
            errorEl.hidden = false;
            return;
          }
          const res = await opts.bridge.op<MutationResourceResult>({
            op: 'mutations.create',
            context,
            namespace,
            params: {
              context,
              namespace,
              yaml: staged.yaml,
              uploadId: staged.uploadId,
              confirmed: true,
            },
          });
          submitBtn.disabled = opts.readOnlyMode;
          if (res.stale) return;
          if (!res.response.ok) {
            errorEl.textContent = res.response.error.message;
            errorEl.hidden = false;
            return;
          }
          opts.toasts.show({ message: res.response.data.message, tone: 'success' });
          modal.close();
          opts.onSuccess?.(res.response.data);
        })();
      },
    },
    t(locale, 'editor.createSubmit')
  );

  const bodyNodes: Node[] = [
    h('p', { className: 'k8s-modal-message' }, t(locale, 'editor.createDesc', context)),
    ...(opts.readOnlyMode
      ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
      : []),
    textarea,
    errorEl,
  ];

  const modal = new Modal({
    title: t(locale, 'editor.createTitle'),
    width: 'lg',
    body: bodyNodes,
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel')),
      submitBtn,
    ],
  });
  modal.open();
  return modal;
}

/* -------------------------------------------------------------------------- */
/* Multi-Doc Apply File / Create File / Delete Uri Modal                      */
/* -------------------------------------------------------------------------- */

export interface MultiDocDialogOptions {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  context: string;
  readOnlyMode: boolean;
  initialOperation?: 'apply' | 'create' | 'delete';
  onSuccess?: (result: MultiDocOperationResult) => void;
}

export function openMultiDocDialog(opts: MultiDocDialogOptions): Modal {
  const { locale, context } = opts;
  let operation: 'apply' | 'create' | 'delete' = opts.initialOperation ?? 'apply';
  let sourceMode: 'yaml' | 'file' = 'yaml';
  let deleteNow = false;
  let lastPreview: MultiDocPreviewResponse | null = null;
  let stagedUploadId: string | undefined;

  const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const previewHost = h('div', { className: 'k8s-multidoc-preview' });
  const resultsHost = h('div', { className: 'k8s-multidoc-results' });

  const yamlTextarea = h('textarea', {
    className: 'k8s-editor-textarea k8s-code-pane',
    rows: 10,
    dir: 'ltr',
    placeholder: t(locale, 'multidoc.yamlPlaceholder'),
    attrs: { 'aria-label': t(locale, 'multidoc.sourceYaml'), spellcheck: 'false' },
    onInput: () => {
      lastPreview = null;
      stagedUploadId = undefined;
      executeBtn.disabled = true;
      errorEl.hidden = true;
    },
  });

  const pathInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    placeholder: t(locale, 'multidoc.pathPlaceholder'),
    hidden: true,
    attrs: { 'aria-label': t(locale, 'multidoc.sourcePath') },
    onInput: () => {
      lastPreview = null;
      executeBtn.disabled = true;
      errorEl.hidden = true;
    },
  });

  const deleteNowCheckbox = h('input', {
    type: 'checkbox',
    onChange: (event) => {
      deleteNow = (event.target as HTMLInputElement).checked;
    },
  });
  const deleteNowWrap = h(
    'label',
    { className: 'k8s-checkbox-row', hidden: operation !== 'delete' },
    deleteNowCheckbox,
    h('span', null, t(locale, 'multidoc.deleteNow'))
  );

  const opSelect = h(
    'select',
    {
      className: 'k8s-select',
      attrs: { 'aria-label': t(locale, 'multidoc.title') },
      onChange: (event) => {
        operation = (event.target as HTMLSelectElement).value as 'apply' | 'create' | 'delete';
        deleteNowWrap.hidden = operation !== 'delete';
      },
    },
    h('option', { value: 'apply', selected: operation === 'apply' }, t(locale, 'multidoc.opApply')),
    h('option', { value: 'create', selected: operation === 'create' }, t(locale, 'multidoc.opCreate')),
    h('option', { value: 'delete', selected: operation === 'delete' }, t(locale, 'multidoc.opDelete'))
  );

  const srcYamlBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-xs is-active',
      onClick: () => {
        sourceMode = 'yaml';
        srcYamlBtn.classList.add('is-active');
        srcFileBtn.classList.remove('is-active');
        yamlTextarea.hidden = false;
        pathInput.hidden = true;
        lastPreview = null;
        executeBtn.disabled = true;
      },
    },
    t(locale, 'multidoc.sourceYaml')
  );
  const srcFileBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-xs',
      onClick: () => {
        sourceMode = 'file';
        srcFileBtn.classList.add('is-active');
        srcYamlBtn.classList.remove('is-active');
        yamlTextarea.hidden = true;
        pathInput.hidden = false;
        lastPreview = null;
        executeBtn.disabled = true;
      },
    },
    t(locale, 'multidoc.sourcePath')
  );

  const renderPreviewTable = (preview: MultiDocPreviewResponse): void => {
    clear(previewHost);
    previewHost.appendChild(
      h(
        'div',
        { className: 'k8s-multidoc-summary' },
        t(locale, 'multidoc.summary', preview.totalDocuments, preview.validCount, preview.invalidCount)
      )
    );
    const rows = preview.documents.map((doc) =>
      h(
        'tr',
        null,
        h('td', { className: 'k8s-td k8s-mono' }, String(doc.index + 1)),
        h('td', { className: 'k8s-td' }, doc.kind || '-'),
        h('td', { className: 'k8s-td k8s-mono' }, doc.name || '-'),
        h('td', { className: 'k8s-td k8s-mono' }, doc.namespace ?? (doc.namespaced ? 'default' : '<cluster>')),
        h(
          'td',
          { className: doc.valid ? 'k8s-td k8s-tone-ready' : 'k8s-td k8s-tone-error' },
          doc.valid ? 'OK' : (doc.error ?? 'Invalid')
        )
      )
    );
    previewHost.appendChild(
      h(
        'table',
        { className: 'k8s-table' },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            h('th', { className: 'k8s-th' }, t(locale, 'multidoc.colIndex')),
            h('th', { className: 'k8s-th' }, t(locale, 'multidoc.colKind')),
            h('th', { className: 'k8s-th' }, t(locale, 'multidoc.colName')),
            h('th', { className: 'k8s-th' }, t(locale, 'multidoc.colNamespace')),
            h('th', { className: 'k8s-th' }, t(locale, 'multidoc.colStatus'))
          )
        ),
        h('tbody', null, ...rows)
      )
    );
  };

  const renderResults = (result: MultiDocOperationResult): void => {
    clear(resultsHost);
    resultsHost.appendChild(
      h(
        'div',
        { className: 'k8s-multidoc-summary' },
        t(locale, 'multidoc.resultsSummary', result.succeeded, result.failed)
      )
    );
    for (const outcome of result.outcomes) {
      resultsHost.appendChild(
        h(
          'div',
          { className: outcome.ok ? 'k8s-multidoc-outcome is-ok' : 'k8s-multidoc-outcome is-err' },
          h('span', { className: 'k8s-mono' }, `#${outcome.index + 1} ${outcome.kind}/${outcome.name}`),
          h('span', null, outcome.message)
        )
      );
    }
  };

  const previewBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn',
      onClick: () => {
        void (async () => {
          errorEl.hidden = true;
          clear(resultsHost);
          let payloadParams: Record<string, unknown> = { context };

          if (sourceMode === 'file') {
            const fp = pathInput.value.trim();
            if (!fp) {
              errorEl.textContent = 'Enter a local file path to preview.';
              errorEl.hidden = false;
              return;
            }
            payloadParams = { context, filePath: fp };
          } else {
            const text = yamlTextarea.value.trim();
            if (!text) {
              errorEl.textContent = 'Paste multi-document YAML to preview.';
              errorEl.hidden = false;
              return;
            }
            const staged = await stagePayloadIfLarge(opts.bridge, text);
            if (!staged.ok) {
              errorEl.textContent = staged.message;
              errorEl.hidden = false;
              return;
            }
            stagedUploadId = staged.uploadId;
            payloadParams = { context, yaml: staged.yaml, uploadId: staged.uploadId };
          }

          const res = await opts.bridge.op<MultiDocPreviewResponse>({
            op: 'mutations.previewMultiDoc',
            context,
            params: payloadParams,
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errorEl.textContent = res.response.error.message;
            errorEl.hidden = false;
            return;
          }
          lastPreview = res.response.data;
          renderPreviewTable(lastPreview);
          executeBtn.disabled = opts.readOnlyMode || lastPreview.validCount === 0;
        })();
      },
    },
    t(locale, 'multidoc.preview')
  );

  const executeBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: true,
      onClick: () => {
        void (async () => {
          if (!lastPreview) return;
          executeBtn.disabled = true;
          errorEl.hidden = true;

          const opName =
            operation === 'apply'
              ? 'mutations.applyMultiDoc'
              : operation === 'create'
                ? 'mutations.createMultiDoc'
                : 'mutations.deleteMultiDoc';

          let params: Record<string, unknown>;
          if (sourceMode === 'file') {
            params = { context, filePath: pathInput.value.trim(), deleteNow, confirmed: true };
          } else {
            let uploadIdToUse = stagedUploadId;
            // Clear stagedUploadId immediately before execute since worker consumes it;
            // if retrying after a prior failed execute, re-stage automatically.
            stagedUploadId = undefined;
            if (uploadIdToUse) {
              params = { context, uploadId: uploadIdToUse, deleteNow, confirmed: true };
            } else {
              const staged = await stagePayloadIfLarge(opts.bridge, yamlTextarea.value);
              if (!staged.ok) {
                errorEl.textContent = staged.message;
                errorEl.hidden = false;
                executeBtn.disabled = opts.readOnlyMode;
                return;
              }
              params = {
                context,
                yaml: staged.yaml,
                uploadId: staged.uploadId,
                deleteNow,
                confirmed: true,
              };
            }
          }

          const res = await opts.bridge.op<MultiDocOperationResult>({
            op: opName,
            context,
            params,
          });
          if (res.stale) return;
          if (!res.response.ok) {
            errorEl.textContent = res.response.error.message;
            errorEl.hidden = false;
            executeBtn.disabled = opts.readOnlyMode;
            return;
          }
          stagedUploadId = undefined;
          renderResults(res.response.data);
          opts.toasts.show({
            message: t(locale, 'multidoc.resultsSummary', res.response.data.succeeded, res.response.data.failed),
            tone: res.response.data.failed > 0 ? 'warning' : 'success',
          });
          opts.onSuccess?.(res.response.data);
        })();
      },
    },
    t(locale, 'multidoc.execute')
  );

  const modal = new Modal({
    title: t(locale, 'multidoc.title'),
    width: 'lg',
    body: [
      ...(opts.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      h(
        'div',
        { className: 'k8s-form-row' },
        opSelect,
        h('div', { className: 'k8s-btn-group', role: 'group' }, srcYamlBtn, srcFileBtn)
      ),
      deleteNowWrap,
      yamlTextarea,
      pathInput,
      errorEl,
      previewHost,
      resultsHost,
    ],
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.close')),
      previewBtn,
      executeBtn,
    ],
  });
  modal.open();
  return modal;
}

export async function askApplyConfirmation(
  locale: string,
  targetLabel: string,
  patchMode: ApplyPatchMode
): Promise<boolean> {
  const { promise } = openConfirmDialog({
    title: t(locale, 'editor.applyConfirmTitle'),
    message: t(locale, 'editor.applyConfirmMsg', targetLabel, patchMode),
    confirmLabel: t(locale, 'editor.apply'),
    cancelLabel: t(locale, 'dialog.cancel'),
  });
  return promise;
}
