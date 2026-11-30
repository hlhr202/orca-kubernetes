import { t } from '../../shared/i18n.ts';
import type {
  ConfigKeyMutateResult,
  ConfigKeyTargetKind,
  DeleteContextPlanDto,
  DeleteNamespaceResult,
  DeleteResourceResult,
  ExposeProtocol,
  ExposeServiceType,
  KubeconfigMutationResult,
  MutationResourceResult,
  SetKubeconfigPathsResult,
} from '../../shared/mutation-types.ts';
import type { ExplorerNodeDto } from '../../shared/tree-types.ts';
import type { PanelBridge } from '../bridge.ts';
import { Modal, openConfirmDialog } from '../ui/dialog.ts';
import { clear, h } from '../ui/dom.ts';
import { createIcon } from '../ui/icons.ts';
import { Tabs, type ToastManager } from '../ui/primitives.ts';
import { stagePayloadIfLarge } from './manifest-editor.ts';

export interface BaseDialogDeps {
  bridge: PanelBridge;
  toasts: ToastManager;
  locale: string;
  readOnlyMode: boolean;
}

/* -------------------------------------------------------------------------- */
/* Delete / Delete Now Dialog                                                 */
/* -------------------------------------------------------------------------- */

export async function openDeleteResourceDialog(
  deps: BaseDialogDeps & {
    node: ExplorerNodeDto;
    deleteNow: boolean;
    onSuccess?: (result: DeleteResourceResult) => void;
  }
): Promise<boolean> {
  const { locale, node, deleteNow } = deps;
  const kind = node.resource?.kind ?? node.kind;
  const name = node.resource?.name ?? node.copyValue;

  if (deps.readOnlyMode) {
    deps.toasts.show({ message: t(locale, 'editor.readOnlyNotice'), tone: 'warning' });
    return false;
  }

  const { promise } = openConfirmDialog({
    title: deleteNow
      ? t(locale, 'dialog.deleteNowTitle', kind, name)
      : t(locale, 'dialog.deleteTitle', kind, name),
    message: deleteNow
      ? t(locale, 'dialog.deleteNowMsg', kind, name)
      : t(locale, 'dialog.deleteMsg', kind, name),
    confirmLabel: deleteNow ? t(locale, 'action.deleteNow') : t(locale, 'action.delete'),
    cancelLabel: t(locale, 'dialog.cancel'),
    danger: true,
    requireExactMatch: name,
    matchPrompt: t(locale, 'dialog.typeToConfirm', name),
  });

  const accepted = await promise;
  if (!accepted) return false;

  const res = await deps.bridge.op<DeleteResourceResult>({
    op: 'mutations.delete',
    context: node.context,
    namespace: node.namespace,
    params: {
      context: node.context,
      resource: node.resource,
      confirmName: name,
      deleteNow,
      expectedUid: node.resource?.uid,
      expectedResourceVersion: node.resource?.resourceVersion,
    },
  });

  if (res.stale) return false;
  if (!res.response.ok) {
    deps.toasts.show({ message: res.response.error.message, tone: 'error' });
    return false;
  }

  deps.toasts.show({ message: res.response.data.message, tone: 'success' });
  deps.onSuccess?.(res.response.data);
  return true;
}

/* -------------------------------------------------------------------------- */
/* Scale Workload Dialog                                                      */
/* -------------------------------------------------------------------------- */

export function openScaleDialog(
  deps: BaseDialogDeps & {
    node: ExplorerNodeDto;
    onSuccess?: (result: MutationResourceResult) => void;
  }
): Modal {
  const { locale, node } = deps;
  const kind = node.resource?.kind ?? 'Deployment';
  const name = node.resource?.name ?? node.label;
  const currentDesired = (() => {
    const raw = node.resource?.replicas ?? '';
    const slash = raw.indexOf('/');
    if (slash >= 0) {
      const parsed = Number(raw.slice(slash + 1));
      if (Number.isInteger(parsed) && parsed >= 0) return parsed;
    }
    return 1;
  })();

  const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const replicasInput = h('input', {
    type: 'number',
    className: 'k8s-input k8s-mono',
    value: String(currentDesired),
    attrs: { min: '0', max: '10000', step: '1', 'aria-label': t(locale, 'dialog.scaleReplicas') },
    onInput: () => {
      errorEl.hidden = true;
    },
  });

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: deps.readOnlyMode,
      onClick: () => {
        void (async () => {
          const val = Number(replicasInput.value.trim());
          if (!Number.isInteger(val) || val < 0 || val > 10000) {
            errorEl.textContent = 'Replicas must be an integer between 0 and 10000.';
            errorEl.hidden = false;
            return;
          }
          submitBtn.disabled = true;
          const res = await deps.bridge.op<MutationResourceResult>({
            op: 'mutations.scale',
            context: node.context,
            namespace: node.namespace,
            params: {
              context: node.context,
              resource: node.resource,
              replicas: val,
              expectedUid: node.resource?.uid,
              expectedResourceVersion: node.resource?.resourceVersion,
              confirmed: true,
            },
          });
          submitBtn.disabled = deps.readOnlyMode;
          if (res.stale) return;
          if (!res.response.ok) {
            errorEl.textContent = res.response.error.message;
            errorEl.hidden = false;
            return;
          }
          deps.toasts.show({ message: res.response.data.message, tone: 'success' });
          modal.close();
          deps.onSuccess?.(res.response.data);
        })();
      },
    },
    t(locale, 'dialog.scaleSubmit')
  );

  const modal = new Modal({
    title: t(locale, 'dialog.scaleTitle', kind, name),
    width: 'sm',
    body: [
      ...(deps.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      h(
        'label',
        { className: 'k8s-field' },
        h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.scaleReplicas')),
        replicasInput
      ),
      errorEl,
    ],
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel')),
      submitBtn,
    ],
  });
  modal.open();
  return modal;
}

/* -------------------------------------------------------------------------- */
/* Expose Resource Dialog                                                     */
/* -------------------------------------------------------------------------- */

export function openExposeDialog(
  deps: BaseDialogDeps & {
    node: ExplorerNodeDto;
    onSuccess?: (result: MutationResourceResult) => void;
  }
): Modal {
  const { locale, node } = deps;
  const kind = node.resource?.kind ?? 'Deployment';
  const name = node.resource?.name ?? node.label;

  const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const svcNameInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    value: `${name}-svc`.slice(0, 63),
    attrs: { 'aria-label': t(locale, 'dialog.exposeServiceName') },
  });
  const portInput = h('input', {
    type: 'number',
    className: 'k8s-input k8s-mono',
    value: '80',
    attrs: { min: '1', max: '65535', 'aria-label': t(locale, 'dialog.exposePort') },
  });
  const targetPortInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    placeholder: '8080',
    attrs: { 'aria-label': t(locale, 'dialog.exposeTargetPort') },
  });
  const protocolSelect = h(
    'select',
    { className: 'k8s-select', attrs: { 'aria-label': t(locale, 'dialog.exposeProtocol') } },
    h('option', { value: 'TCP', selected: true }, 'TCP'),
    h('option', { value: 'UDP' }, 'UDP'),
    h('option', { value: 'SCTP' }, 'SCTP')
  );
  const typeSelect = h(
    'select',
    { className: 'k8s-select', attrs: { 'aria-label': t(locale, 'dialog.exposeServiceType') } },
    h('option', { value: 'ClusterIP', selected: true }, 'ClusterIP'),
    h('option', { value: 'NodePort' }, 'NodePort'),
    h('option', { value: 'LoadBalancer' }, 'LoadBalancer')
  );

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: deps.readOnlyMode,
      onClick: () => {
        void (async () => {
          errorEl.hidden = true;
          const serviceName = svcNameInput.value.trim();
          const port = Number(portInput.value.trim());
          const rawTarget = targetPortInput.value.trim();
          if (!serviceName) {
            errorEl.textContent = 'Service name is required.';
            errorEl.hidden = false;
            return;
          }
          if (!Number.isInteger(port) || port < 1 || port > 65535) {
            errorEl.textContent = 'Port must be an integer between 1 and 65535.';
            errorEl.hidden = false;
            return;
          }
          submitBtn.disabled = true;
          const res = await deps.bridge.op<MutationResourceResult>({
            op: 'mutations.expose',
            context: node.context,
            namespace: node.namespace,
            params: {
              context: node.context,
              resource: node.resource,
              serviceName,
              port,
              targetPort: rawTarget ? (/^\d+$/.test(rawTarget) ? Number(rawTarget) : rawTarget) : undefined,
              protocol: protocolSelect.value as ExposeProtocol,
              serviceType: typeSelect.value as ExposeServiceType,
              expectedUid: node.resource?.uid,
              confirmed: true,
            },
          });
          submitBtn.disabled = deps.readOnlyMode;
          if (res.stale) return;
          if (!res.response.ok) {
            errorEl.textContent = res.response.error.message;
            errorEl.hidden = false;
            return;
          }
          deps.toasts.show({ message: res.response.data.message, tone: 'success' });
          modal.close();
          deps.onSuccess?.(res.response.data);
        })();
      },
    },
    t(locale, 'dialog.exposeSubmit')
  );

  const modal = new Modal({
    title: t(locale, 'dialog.exposeTitle', kind, name),
    width: 'md',
    body: [
      ...(deps.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.exposeServiceName')), svcNameInput),
      h(
        'div',
        { className: 'k8s-form-grid' },
        h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.exposePort')), portInput),
        h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.exposeTargetPort')), targetPortInput)
      ),
      h(
        'div',
        { className: 'k8s-form-grid' },
        h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.exposeProtocol')), protocolSelect),
        h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.exposeServiceType')), typeSelect)
      ),
      errorEl,
    ],
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel')),
      submitBtn,
    ],
  });
  modal.open();
  return modal;
}

/* -------------------------------------------------------------------------- */
/* Run CronJob Now Dialog                                                     */
/* -------------------------------------------------------------------------- */

export function openRunCronJobDialog(
  deps: BaseDialogDeps & {
    node: ExplorerNodeDto;
    onSuccess?: (result: MutationResourceResult) => void;
  }
): Modal {
  const { locale, node } = deps;
  const name = node.resource?.name ?? node.label;
  const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const jobNameInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    placeholder: `${name}-manual-...`,
    attrs: { 'aria-label': t(locale, 'dialog.runCronJobName') },
  });

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: deps.readOnlyMode,
      onClick: () => {
        void (async () => {
          errorEl.hidden = true;
          submitBtn.disabled = true;
          const res = await deps.bridge.op<MutationResourceResult>({
            op: 'mutations.runCronJobNow',
            context: node.context,
            namespace: node.namespace,
            params: {
              context: node.context,
              resource: node.resource,
              jobName: jobNameInput.value.trim() || undefined,
              expectedUid: node.resource?.uid,
              confirmed: true,
            },
          });
          submitBtn.disabled = deps.readOnlyMode;
          if (res.stale) return;
          if (!res.response.ok) {
            errorEl.textContent = res.response.error.message;
            errorEl.hidden = false;
            return;
          }
          deps.toasts.show({ message: res.response.data.message, tone: 'success' });
          modal.close();
          deps.onSuccess?.(res.response.data);
        })();
      },
    },
    t(locale, 'dialog.runCronSubmit')
  );

  const modal = new Modal({
    title: t(locale, 'dialog.runCronTitle', name),
    width: 'sm',
    body: [
      h('p', { className: 'k8s-modal-message' }, t(locale, 'dialog.runCronMsg', name)),
      ...(deps.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.runCronJobName')), jobNameInput),
      errorEl,
    ],
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel')),
      submitBtn,
    ],
  });
  modal.open();
  return modal;
}

/* -------------------------------------------------------------------------- */
/* Add / Delete ConfigMap & Secret Key Dialogs                                */
/* -------------------------------------------------------------------------- */

export function openAddKeyDialog(
  deps: BaseDialogDeps & {
    node: ExplorerNodeDto;
    onSuccess?: (result: ConfigKeyMutateResult) => void;
  }
): Modal {
  const { locale, node } = deps;
  const kind: ConfigKeyTargetKind = node.kind === 'secret' || node.resource?.kind === 'Secret' ? 'Secret' : 'ConfigMap';
  const name = node.resource?.name ?? node.label;
  const namespace = node.namespace ?? node.resource?.namespace ?? 'default';
  const isSecret = kind === 'Secret';

  const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
  const keyInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    placeholder: 'config.yaml',
    attrs: { 'aria-label': t(locale, 'dialog.addKeyName'), autocomplete: 'off' },
  });

  const secretValueInput = h('input', {
    type: 'password',
    className: 'k8s-input k8s-mono',
    attrs: { 'aria-label': t(locale, 'dialog.addKeyValue'), autocomplete: 'new-password' },
  });
  const cmValueTextarea = h('textarea', {
    className: 'k8s-editor-textarea k8s-code-pane',
    rows: 6,
    dir: 'ltr',
    attrs: { 'aria-label': t(locale, 'dialog.addKeyValue'), spellcheck: 'false' },
  });

  let revealed = false;
  const revealBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-xs',
      onClick: () => {
        revealed = !revealed;
        secretValueInput.type = revealed ? 'text' : 'password';
        revealBtn.textContent = revealed ? t(locale, 'key.mask') : t(locale, 'key.reveal');
      },
    },
    t(locale, 'key.reveal')
  );

  const sendAddKey = async (allowOverwrite: boolean): Promise<void> => {
    const key = keyInput.value.trim();
    const value = isSecret ? secretValueInput.value : cmValueTextarea.value;
    if (!key) {
      errorEl.textContent = 'Key name is required.';
      errorEl.hidden = false;
      return;
    }
    submitBtn.disabled = true;
    errorEl.hidden = true;

    const res = await deps.bridge.op<ConfigKeyMutateResult>({
      op: 'mutations.addConfigKey',
      context: node.context,
      namespace,
      params: {
        context: node.context,
        kind,
        name,
        namespace,
        key,
        value,
        allowOverwrite,
        expectedUid: node.resource?.uid,
        expectedResourceVersion: node.resource?.resourceVersion,
        confirmed: true,
      },
    });
    submitBtn.disabled = deps.readOnlyMode;
    if (res.stale) return;

    if (!res.response.ok) {
      if (
        !allowOverwrite &&
        res.response.error.code === 'CONFLICT' &&
        res.response.error.details?.keyExists === true
      ) {
        const { promise } = openConfirmDialog({
          title: t(locale, 'dialog.addKeyOverwriteTitle'),
          message: t(locale, 'dialog.addKeyOverwriteMsg', key, kind, name),
          confirmLabel: t(locale, 'dialog.confirm'),
          cancelLabel: t(locale, 'dialog.cancel'),
          danger: true,
        });
        const accepted = await promise;
        if (accepted) {
          await sendAddKey(true);
        }
        return;
      }
      errorEl.textContent = res.response.error.message;
      errorEl.hidden = false;
      return;
    }

    deps.toasts.show({ message: res.response.data.message, tone: 'success' });
    modal.close();
    deps.onSuccess?.(res.response.data);
  };

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-primary',
      disabled: deps.readOnlyMode,
      onClick: () => {
        void sendAddKey(false);
      },
    },
    t(locale, 'dialog.addKeySubmit')
  );

  const valueField = isSecret
    ? h(
        'div',
        { className: 'k8s-field' },
        h(
          'div',
          { className: 'k8s-field-label-row' },
          h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.addKeyValue')),
          revealBtn
        ),
        secretValueInput,
        h('div', { className: 'k8s-muted-text' }, t(locale, 'dialog.addKeySecretHint'))
      )
    : h(
        'label',
        { className: 'k8s-field' },
        h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.addKeyValue')),
        cmValueTextarea
      );

  const modal = new Modal({
    title: t(locale, 'dialog.addKeyTitle', kind, name),
    width: 'md',
    body: [
      ...(deps.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.addKeyName')), keyInput),
      valueField,
      errorEl,
    ],
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel')),
      submitBtn,
    ],
  });
  modal.open();
  return modal;
}

export async function openDeleteKeyDialog(
  deps: BaseDialogDeps & {
    node: ExplorerNodeDto;
    onSuccess?: (result: ConfigKeyMutateResult) => void;
  }
): Promise<boolean> {
  const { locale, node } = deps;
  const kind: ConfigKeyTargetKind = node.resource?.kind === 'Secret' ? 'Secret' : 'ConfigMap';
  const name = node.resource?.name ?? '';
  const namespace = node.namespace ?? node.resource?.namespace ?? 'default';
  const key = node.resource?.key ?? node.label;

  if (deps.readOnlyMode) {
    deps.toasts.show({ message: t(locale, 'editor.readOnlyNotice'), tone: 'warning' });
    return false;
  }

  const { promise } = openConfirmDialog({
    title: t(locale, 'dialog.deleteKeyTitle', key, kind, name),
    message: t(locale, 'dialog.deleteKeyMsg', key),
    confirmLabel: t(locale, 'action.deleteKey'),
    cancelLabel: t(locale, 'dialog.cancel'),
    danger: true,
    requireExactMatch: key,
    matchPrompt: t(locale, 'dialog.typeToConfirm', key),
  });

  const accepted = await promise;
  if (!accepted) return false;

  const res = await deps.bridge.op<ConfigKeyMutateResult>({
    op: 'mutations.deleteConfigKey',
    context: node.context,
    namespace,
    params: {
      context: node.context,
      kind,
      name,
      namespace,
      key,
      confirmName: key,
      expectedUid: node.resource?.uid,
      expectedResourceVersion: node.resource?.resourceVersion,
    },
  });

  if (res.stale) return false;
  if (!res.response.ok) {
    deps.toasts.show({ message: res.response.error.message, tone: 'error' });
    return false;
  }
  deps.toasts.show({ message: res.response.data.message, tone: 'success' });
  deps.onSuccess?.(res.response.data);
  return true;
}

/* -------------------------------------------------------------------------- */
/* Delete Namespace Dialog                                                    */
/* -------------------------------------------------------------------------- */

export async function openDeleteNamespaceDialog(
  deps: BaseDialogDeps & {
    node: ExplorerNodeDto;
    onSuccess?: (result: DeleteNamespaceResult) => void;
  }
): Promise<boolean> {
  const { locale, node } = deps;
  const nsName = node.resource?.name ?? node.copyValue;

  if (deps.readOnlyMode) {
    deps.toasts.show({ message: t(locale, 'editor.readOnlyNotice'), tone: 'warning' });
    return false;
  }

  const { promise } = openConfirmDialog({
    title: t(locale, 'dialog.deleteNsTitle', nsName),
    message: t(locale, 'dialog.deleteNsMsg', nsName),
    confirmLabel: t(locale, 'action.deleteNamespace'),
    cancelLabel: t(locale, 'dialog.cancel'),
    danger: true,
    requireExactMatch: nsName,
    matchPrompt: t(locale, 'dialog.typeToConfirm', nsName),
  });

  const accepted = await promise;
  if (!accepted) return false;

  const res = await deps.bridge.op<DeleteNamespaceResult>({
    op: 'mutations.deleteNamespace',
    context: node.context,
    params: {
      context: node.context,
      name: nsName,
      confirmName: nsName,
      expectedUid: node.resource?.uid,
    },
  });

  if (res.stale) return false;
  if (!res.response.ok) {
    deps.toasts.show({ message: res.response.error.message, tone: 'error' });
    return false;
  }

  const data = res.response.data;
  deps.toasts.show({ message: data.message, tone: 'success' });

  // Show structured per-step outcome modal if any dependent inspection step failed or resources existed
  const totalActive = Object.values(data.activeResourceSummary).reduce((a, b) => a + b, 0);
  if (totalActive > 0 || data.steps.some((s) => !s.ok)) {
    const stepList = h(
      'ul',
      { className: 'k8s-step-list' },
      ...data.steps.map((s) =>
        h(
          'li',
          { className: s.ok ? 'k8s-step-ok' : 'k8s-step-warn' },
          h('strong', { className: 'k8s-mono' }, `${s.step}: `),
          s.detail
        )
      )
    );
    const reportModal = new Modal({
      title: t(locale, 'dialog.deleteNsSteps'),
      width: 'md',
      body: [h('p', { className: 'k8s-modal-message' }, data.message), stepList],
      footer: [
        h('button', { type: 'button', className: 'k8s-btn', onClick: () => reportModal.close() }, t(locale, 'dialog.close')),
      ],
    });
    reportModal.open();
  }

  deps.onSuccess?.(data);
  return true;
}

/* -------------------------------------------------------------------------- */
/* Delete Context Dialog (with shared cluster/user ref plan)                  */
/* -------------------------------------------------------------------------- */

export function openDeleteContextDialog(
  deps: BaseDialogDeps & {
    contextName: string;
    onSuccess?: (result: KubeconfigMutationResult) => void;
  }
): Modal {
  const { locale, contextName } = deps;
  const planHost = h('div', { className: 'k8s-delete-ctx-plan' }, h('div', { className: 'k8s-muted-text' }, t(locale, 'dialog.deleteCtxLoading')));
  const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });

  let deleteCluster = false;
  let deleteUser = false;
  let planLoaded = false;

  const matchInput = h('input', {
    type: 'text',
    className: 'k8s-input k8s-mono',
    placeholder: contextName,
    attrs: { 'aria-label': t(locale, 'dialog.typeToConfirm', contextName), autocomplete: 'off' },
    onInput: () => {
      syncButton();
    },
  });

  const submitBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn k8s-btn-danger',
      disabled: true,
      onClick: () => {
        void (async () => {
          submitBtn.disabled = true;
          errorEl.hidden = true;
          const res = await deps.bridge.op<KubeconfigMutationResult>(
            {
              op: 'kubeconfig.deleteContext',
              params: {
                contextName,
                confirmName: matchInput.value,
                deleteUnusedCluster: deleteCluster,
                deleteUnusedUser: deleteUser,
              },
            },
            { scope: 'kubeconfig:deleteContext', bindEpoch: false }
          );
          if (res.stale) return;
          if (!res.response.ok) {
            errorEl.textContent = res.response.error.message;
            errorEl.hidden = false;
            syncButton();
            return;
          }
          deps.toasts.show({ message: res.response.data.message, tone: 'success' });
          modal.close();
          deps.onSuccess?.(res.response.data);
        })();
      },
    },
    t(locale, 'action.deleteContext')
  );

  const syncButton = (): void => {
    submitBtn.disabled = deps.readOnlyMode || !planLoaded || matchInput.value !== contextName;
  };

  const modal = new Modal({
    title: t(locale, 'dialog.deleteCtxTitle', contextName),
    width: 'md',
    body: [
      ...(deps.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      planHost,
      h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'dialog.typeToConfirm', contextName)), matchInput),
      errorEl,
    ],
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.cancel')),
      submitBtn,
    ],
  });
  modal.open();

  void deps.bridge
    .op<DeleteContextPlanDto>({
      op: 'kubeconfig.planDeleteContext',
      params: { contextName },
    })
    .then((res) => {
      if (res.stale) return;
      clear(planHost);
      if (!res.response.ok) {
        errorEl.textContent = res.response.error.message;
        errorEl.hidden = false;
        return;
      }
      const plan = res.response.data;
      planLoaded = true;
      for (const warn of plan.warnings) {
        planHost.appendChild(h('div', { className: 'k8s-notice k8s-notice-warning' }, warn));
      }
      if (plan.clusterName) {
        if (plan.canDeleteCluster) {
          planHost.appendChild(
            h(
              'label',
              { className: 'k8s-checkbox-row' },
              h('input', {
                type: 'checkbox',
                onChange: (ev) => {
                  deleteCluster = (ev.target as HTMLInputElement).checked;
                },
              }),
              h('span', null, t(locale, 'dialog.deleteCtxRemoveCluster', plan.clusterName))
            )
          );
        } else {
          planHost.appendChild(
            h('div', { className: 'k8s-muted-text' }, t(locale, 'dialog.deleteCtxSharedCluster', plan.clusterName, plan.clusterSharedBy.join(', ')))
          );
        }
      }
      if (plan.userName) {
        if (plan.canDeleteUser) {
          planHost.appendChild(
            h(
              'label',
              { className: 'k8s-checkbox-row' },
              h('input', {
                type: 'checkbox',
                onChange: (ev) => {
                  deleteUser = (ev.target as HTMLInputElement).checked;
                },
              }),
              h('span', null, t(locale, 'dialog.deleteCtxRemoveUser', plan.userName))
            )
          );
        } else {
          planHost.appendChild(
            h('div', { className: 'k8s-muted-text' }, t(locale, 'dialog.deleteCtxSharedUser', plan.userName, plan.userSharedBy.join(', ')))
          );
        }
      }
      syncButton();
    });

  return modal;
}

/* -------------------------------------------------------------------------- */
/* Kubeconfig Manager Dialog (Set Kubeconfig / Merge / Save)                  */
/* -------------------------------------------------------------------------- */

export function openKubeconfigManagerDialog(
  deps: BaseDialogDeps & {
    currentSources: string[];
    onChanged?: (nextEpoch?: string) => void;
  }
): Modal {
  const { locale } = deps;
  const paths = [...deps.currentSources];

  const renderPathsTab = (): HTMLDivElement => {
    const listHost = h('div', { className: 'k8s-path-list' });
    const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
    const addInput = h('input', {
      type: 'text',
      className: 'k8s-input k8s-mono',
      placeholder: t(locale, 'kubeconfig.addPathPlaceholder'),
      attrs: { 'aria-label': t(locale, 'kubeconfig.addPathPlaceholder') },
    });

    const redraw = (): void => {
      clear(listHost);
      paths.forEach((p, idx) => {
        listHost.appendChild(
          h(
            'div',
            { className: 'k8s-path-row' },
            h('span', { className: 'k8s-mono k8s-path-text' }, p),
            h(
              'button',
              {
                type: 'button',
                className: 'k8s-icon-btn',
                title: 'Remove',
                attrs: { 'aria-label': `Remove ${p}` },
                onClick: () => {
                  paths.splice(idx, 1);
                  redraw();
                },
              },
              createIcon('trash', '', 12)
            )
          )
        );
      });
    };
    redraw();

    const addBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-xs',
        onClick: () => {
          const val = addInput.value.trim();
          if (!val) return;
          paths.push(val);
          addInput.value = '';
          redraw();
        },
      },
      t(locale, 'kubeconfig.addPath')
    );

    const applyPathsBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-primary',
        onClick: () => {
          void (async () => {
            errorEl.hidden = true;
            const res = await deps.bridge.op<SetKubeconfigPathsResult>(
              { op: 'kubeconfig.setPaths', params: { paths } },
              { scope: 'kubeconfig:setPaths', bindEpoch: false }
            );
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            deps.toasts.show({ message: `Updated kubeconfig paths (${res.response.data.paths.length}).`, tone: 'success' });
            modal.close();
            deps.onChanged?.(res.response.data.identityEpoch);
          })();
        },
      },
      t(locale, 'kubeconfig.savePaths')
    );

    return h(
      'div',
      { className: 'k8s-kc-section' },
      h('p', { className: 'k8s-modal-message' }, t(locale, 'kubeconfig.pathsDesc')),
      listHost,
      h('div', { className: 'k8s-form-row' }, addInput, addBtn),
      errorEl,
      h('div', { className: 'k8s-kc-actions' }, applyPathsBtn)
    );
  };

  const renderMergeTab = (): HTMLDivElement => {
    const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
    const targetInput = h('input', {
      type: 'text',
      className: 'k8s-input k8s-mono',
      value: deps.currentSources[0] ?? '',
      attrs: { 'aria-label': t(locale, 'kubeconfig.targetPath') },
    });
    const yamlInput = h('textarea', {
      className: 'k8s-editor-textarea k8s-code-pane',
      rows: 9,
      dir: 'ltr',
      attrs: { 'aria-label': t(locale, 'kubeconfig.tabMerge'), spellcheck: 'false' },
    });
    let overwrite = false;
    const overwriteBox = h('input', {
      type: 'checkbox',
      onChange: (ev) => {
        overwrite = (ev.target as HTMLInputElement).checked;
      },
    });
    const submitBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-primary',
        disabled: deps.readOnlyMode,
        onClick: () => {
          void (async () => {
            errorEl.hidden = true;
            const text = yamlInput.value.trim();
            if (!text) {
              errorEl.textContent = 'Kubeconfig YAML is required.';
              errorEl.hidden = false;
              return;
            }
            submitBtn.disabled = true;
            const staged = await stagePayloadIfLarge(deps.bridge, text);
            if (!staged.ok) {
              submitBtn.disabled = deps.readOnlyMode;
              errorEl.textContent = staged.message;
              errorEl.hidden = false;
              return;
            }
            const res = await deps.bridge.op<KubeconfigMutationResult>(
              {
                op: 'kubeconfig.merge',
                params: {
                  yaml: staged.yaml,
                  uploadId: staged.uploadId,
                  targetPath: targetInput.value.trim() || undefined,
                  overwriteConflicts: overwrite,
                  confirmed: true,
                },
              },
              { scope: 'kubeconfig:merge', bindEpoch: false }
            );
            submitBtn.disabled = deps.readOnlyMode;
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            deps.toasts.show({ message: res.response.data.message, tone: 'success' });
            modal.close();
            deps.onChanged?.(res.response.data.identityEpoch);
          })();
        },
      },
      t(locale, 'kubeconfig.mergeSubmit')
    );

    return h(
      'div',
      { className: 'k8s-kc-section' },
      h('p', { className: 'k8s-modal-message' }, t(locale, 'kubeconfig.mergeDesc')),
      ...(deps.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'kubeconfig.targetPath')), targetInput),
      yamlInput,
      h('label', { className: 'k8s-checkbox-row' }, overwriteBox, h('span', null, t(locale, 'kubeconfig.overwriteConflicts'))),
      errorEl,
      h('div', { className: 'k8s-kc-actions' }, submitBtn)
    );
  };

  const renderSaveTab = (): HTMLDivElement => {
    const errorEl = h('div', { className: 'k8s-form-error', hidden: true, attrs: { role: 'alert' } });
    const targetInput = h('input', {
      type: 'text',
      className: 'k8s-input k8s-mono',
      placeholder: '/path/to/kubeconfig.yaml',
      attrs: { 'aria-label': t(locale, 'kubeconfig.targetPath') },
    });
    const yamlInput = h('textarea', {
      className: 'k8s-editor-textarea k8s-code-pane',
      rows: 9,
      dir: 'ltr',
      attrs: { 'aria-label': t(locale, 'kubeconfig.tabSave'), spellcheck: 'false' },
    });
    let allowOverwrite = false;
    const overwriteBox = h('input', {
      type: 'checkbox',
      onChange: (ev) => {
        allowOverwrite = (ev.target as HTMLInputElement).checked;
      },
    });
    const submitBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-primary',
        disabled: deps.readOnlyMode,
        onClick: () => {
          void (async () => {
            errorEl.hidden = true;
            const targetPath = targetInput.value.trim();
            const text = yamlInput.value.trim();
            if (!targetPath || !text) {
              errorEl.textContent = 'Target path and kubeconfig YAML are required.';
              errorEl.hidden = false;
              return;
            }
            submitBtn.disabled = true;
            const staged = await stagePayloadIfLarge(deps.bridge, text);
            if (!staged.ok) {
              submitBtn.disabled = deps.readOnlyMode;
              errorEl.textContent = staged.message;
              errorEl.hidden = false;
              return;
            }
            const res = await deps.bridge.op<KubeconfigMutationResult>(
              {
                op: 'kubeconfig.save',
                params: {
                  yaml: staged.yaml,
                  uploadId: staged.uploadId,
                  targetPath,
                  allowOverwrite,
                  confirmed: true,
                },
              },
              { scope: 'kubeconfig:save', bindEpoch: false }
            );
            submitBtn.disabled = deps.readOnlyMode;
            if (res.stale) return;
            if (!res.response.ok) {
              errorEl.textContent = res.response.error.message;
              errorEl.hidden = false;
              return;
            }
            deps.toasts.show({ message: res.response.data.message, tone: 'success' });
            modal.close();
            deps.onChanged?.(res.response.data.identityEpoch);
          })();
        },
      },
      t(locale, 'kubeconfig.saveSubmit')
    );

    return h(
      'div',
      { className: 'k8s-kc-section' },
      h('p', { className: 'k8s-modal-message' }, t(locale, 'kubeconfig.saveDesc')),
      ...(deps.readOnlyMode
        ? [h('div', { className: 'k8s-notice k8s-notice-warning' }, t(locale, 'editor.readOnlyNotice'))]
        : []),
      h('label', { className: 'k8s-field' }, h('span', { className: 'k8s-field-label' }, t(locale, 'kubeconfig.targetPath')), targetInput),
      yamlInput,
      h('label', { className: 'k8s-checkbox-row' }, overwriteBox, h('span', null, t(locale, 'kubeconfig.allowOverwrite'))),
      errorEl,
      h('div', { className: 'k8s-kc-actions' }, submitBtn)
    );
  };

  const tabs = new Tabs(
    [
      { id: 'paths', label: t(locale, 'kubeconfig.tabPaths'), render: renderPathsTab },
      { id: 'merge', label: t(locale, 'kubeconfig.tabMerge'), render: renderMergeTab },
      { id: 'save', label: t(locale, 'kubeconfig.tabSave'), render: renderSaveTab },
    ],
    'paths'
  );

  const modal = new Modal({
    title: t(locale, 'kubeconfig.title'),
    width: 'lg',
    body: tabs.element,
    footer: [
      h('button', { type: 'button', className: 'k8s-btn', onClick: () => modal.close() }, t(locale, 'dialog.close')),
    ],
  });
  modal.open();
  return modal;
}
