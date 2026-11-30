import { h } from './dom.ts';
import { createIcon } from './icons.ts';

let dialogIdCounter = 0;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector = [
    'button:not([disabled])',
    'input:not([disabled])',
    'textarea:not([disabled])',
    'select:not([disabled])',
    'a[href]',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.hidden && el.getAttribute('aria-hidden') !== 'true'
  );
}

export interface ModalOptions {
  title: string;
  body: Node | Node[];
  footer?: Node[];
  width?: 'sm' | 'md' | 'lg';
  closeOnBackdrop?: boolean;
  onClose?: () => void;
}

export class Modal {
  public readonly backdrop: HTMLDivElement;
  public readonly dialog: HTMLDivElement;
  private readonly onClose?: () => void;
  private readonly previousFocus: HTMLElement | null;
  private closed = false;

  constructor(options: ModalOptions) {
    this.onClose = options.onClose;
    this.previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    dialogIdCounter += 1;
    const titleId = `k8s-dialog-title-${dialogIdCounter}`;

    const closeBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-icon-btn',
        title: 'Close',
        attrs: { 'aria-label': 'Close dialog' },
        onClick: () => this.close(),
      },
      createIcon('close', '', 14)
    );

    const header = h(
      'div',
      { className: 'k8s-modal-header' },
      h('h2', { id: titleId, className: 'k8s-modal-title' }, options.title),
      closeBtn
    );

    const bodyNodes = Array.isArray(options.body) ? options.body : [options.body];
    const bodyEl = h('div', { className: 'k8s-modal-body' }, ...bodyNodes);

    const footerEl =
      options.footer && options.footer.length > 0
        ? h('div', { className: 'k8s-modal-footer' }, ...options.footer)
        : null;

    this.dialog = h(
      'div',
      {
        className: `k8s-modal k8s-modal-${options.width ?? 'md'}`,
        role: 'dialog',
        tabIndex: -1,
        attrs: {
          'aria-modal': 'true',
          'aria-labelledby': titleId,
        },
        onKeyDown: (event) => this.handleKeyDown(event),
      },
      header,
      bodyEl,
      footerEl
    );

    this.backdrop = h(
      'div',
      {
        className: 'k8s-modal-backdrop',
        onClick: (event) => {
          if (options.closeOnBackdrop !== false && event.target === this.backdrop) {
            this.close();
          }
        },
      },
      this.dialog
    );
  }

  public open(parent: HTMLElement = document.body): void {
    if (this.closed) return;
    parent.appendChild(this.backdrop);
    const focusables = getFocusableElements(this.dialog);
    const initialTarget = focusables.find((el) => el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') ?? focusables[0];
    if (initialTarget) {
      initialTarget.focus();
    } else {
      this.dialog.focus();
    }
  }

  public close(): void {
    if (this.closed) return;
    this.closed = true;
    this.backdrop.remove();
    if (this.previousFocus && this.previousFocus.isConnected) {
      this.previousFocus.focus();
    }
    this.onClose?.();
  }

  public isOpen(): boolean {
    return !this.closed && this.backdrop.isConnected;
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
      return;
    }

    if (event.key === 'Tab') {
      const focusables = getFocusableElements(this.dialog);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !this.dialog.contains(active)) {
          event.preventDefault();
          last?.focus();
        }
      } else if (active === last || !this.dialog.contains(active)) {
        event.preventDefault();
        first?.focus();
      }
    }
  }
}

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  /** When set, user must type this exact string before the Confirm button enables. */
  requireExactMatch?: string;
  matchPrompt?: string;
}

export function openConfirmDialog(
  options: ConfirmDialogOptions,
  parent: HTMLElement = document.body
): { modal: Modal; promise: Promise<boolean> } {
  let resolved = false;
  let resolvePromise!: (confirmed: boolean) => void;
  const promise = new Promise<boolean>((resolve) => {
    resolvePromise = resolve;
  });

  const finish = (value: boolean, modal: Modal): void => {
    if (resolved) return;
    resolved = true;
    modal.close();
    resolvePromise(value);
  };

  const confirmBtn = h(
    'button',
    {
      type: 'button',
      className: options.danger ? 'k8s-btn k8s-btn-danger' : 'k8s-btn k8s-btn-primary',
      disabled: Boolean(options.requireExactMatch),
      onClick: () => finish(true, modal),
    },
    options.confirmLabel ?? 'Confirm'
  );

  const cancelBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn',
      onClick: () => finish(false, modal),
    },
    options.cancelLabel ?? 'Cancel'
  );

  const bodyNodes: Node[] = [
    h('p', { className: 'k8s-modal-message' }, options.message),
  ];

  if (options.requireExactMatch) {
    const expected = options.requireExactMatch;
    const matchInput = h('input', {
      type: 'text',
      className: 'k8s-input k8s-mono',
      placeholder: expected,
      attrs: {
        'aria-label': options.matchPrompt ?? `Type ${expected} to confirm`,
        autocomplete: 'off',
        spellcheck: 'false',
      },
      onInput: (event) => {
        const val = (event.target as HTMLInputElement).value;
        confirmBtn.disabled = val !== expected;
      },
      onKeyDown: (event) => {
        if (event.key === 'Enter' && !confirmBtn.disabled) {
          event.preventDefault();
          finish(true, modal);
        }
      },
    });

    bodyNodes.push(
      h(
        'label',
        { className: 'k8s-field' },
        h(
          'span',
          { className: 'k8s-field-label' },
          options.matchPrompt ?? `Type "${expected}" to confirm:`
        ),
        matchInput
      )
    );
  }

  const modal = new Modal({
    title: options.title,
    body: bodyNodes,
    footer: [cancelBtn, confirmBtn],
    width: 'sm',
    onClose: () => {
      if (!resolved) {
        resolved = true;
        resolvePromise(false);
      }
    },
  });

  modal.open(parent);
  return { modal, promise };
}

export interface EditorDialogOptions {
  title: string;
  initialValue: string;
  description?: string;
  saveLabel?: string;
  cancelLabel?: string;
  readOnly?: boolean;
  validate?: (value: string) => string | null;
}

export function openEditorDialog(
  options: EditorDialogOptions,
  parent: HTMLElement = document.body
): { modal: Modal; promise: Promise<string | null> } {
  let resolved = false;
  let resolvePromise!: (result: string | null) => void;
  const promise = new Promise<string | null>((resolve) => {
    resolvePromise = resolve;
  });

  const errorBanner = h('div', {
    className: 'k8s-form-error',
    hidden: true,
    attrs: { role: 'alert' },
  });

  const textarea = h('textarea', {
    className: 'k8s-editor-textarea k8s-code-pane',
    value: options.initialValue,
    readOnly: options.readOnly,
    rows: 14,
    dir: 'ltr',
    attrs: {
      'aria-label': options.title,
      spellcheck: 'false',
    },
    onInput: () => {
      if (!errorBanner.hidden) {
        errorBanner.hidden = true;
        errorBanner.textContent = '';
      }
    },
  });

  const finish = (value: string | null, modal: Modal): void => {
    if (resolved) return;
    resolved = true;
    modal.close();
    resolvePromise(value);
  };

  const cancelBtn = h(
    'button',
    {
      type: 'button',
      className: 'k8s-btn',
      onClick: () => finish(null, modal),
    },
    options.cancelLabel ?? (options.readOnly ? 'Close' : 'Cancel')
  );

  const footer: Node[] = [cancelBtn];
  if (!options.readOnly) {
    const saveBtn = h(
      'button',
      {
        type: 'button',
        className: 'k8s-btn k8s-btn-primary',
        onClick: () => {
          const val = textarea.value;
          if (options.validate) {
            const err = options.validate(val);
            if (err) {
              errorBanner.textContent = err;
              errorBanner.hidden = false;
              textarea.focus();
              return;
            }
          }
          finish(val, modal);
        },
      },
      options.saveLabel ?? 'Save'
    );
    footer.push(saveBtn);
  }

  const bodyNodes: Node[] = [];
  if (options.description) {
    bodyNodes.push(h('p', { className: 'k8s-modal-message' }, options.description));
  }
  bodyNodes.push(textarea, errorBanner);

  const modal = new Modal({
    title: options.title,
    body: bodyNodes,
    footer,
    width: 'lg',
    onClose: () => {
      if (!resolved) {
        resolved = true;
        resolvePromise(null);
      }
    },
  });

  modal.open(parent);
  return { modal, promise };
}
