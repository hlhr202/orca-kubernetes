export type DomChild = Node | string | number | boolean | null | undefined;

export interface DomProps {
  id?: string;
  className?: string;
  title?: string;
  role?: string;
  tabIndex?: number;
  type?: string;
  name?: string;
  value?: string;
  placeholder?: string;
  disabled?: boolean;
  checked?: boolean;
  selected?: boolean;
  hidden?: boolean;
  readOnly?: boolean;
  rows?: number;
  cols?: number;
  dir?: 'ltr' | 'rtl' | 'auto';
  dataset?: Record<string, string | undefined>;
  attrs?: Record<string, string | number | boolean | undefined>;
  style?: Partial<Record<string, string>>;
  onClick?: (event: MouseEvent) => void;
  onDblClick?: (event: MouseEvent) => void;
  onContextMenu?: (event: MouseEvent) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  onInput?: (event: Event) => void;
  onChange?: (event: Event) => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  onPointerDown?: (event: PointerEvent) => void;
  onMouseEnter?: (event: MouseEvent) => void;
  onMouseLeave?: (event: MouseEvent) => void;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: DomProps | null,
  ...children: DomChild[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    if (props.id !== undefined) el.id = props.id;
    if (props.className !== undefined) el.className = props.className;
    if (props.title !== undefined) el.title = props.title;
    if (props.role !== undefined) el.setAttribute('role', props.role);
    if (props.tabIndex !== undefined) el.tabIndex = props.tabIndex;
    if (props.hidden !== undefined) el.hidden = props.hidden;
    if (props.dir !== undefined) el.dir = props.dir;

    if (props.type !== undefined && 'type' in el) {
      (el as HTMLInputElement).type = props.type;
    }
    if (props.name !== undefined && 'name' in el) {
      (el as HTMLInputElement).name = props.name;
    }
    if (props.value !== undefined && 'value' in el) {
      (el as HTMLInputElement).value = props.value;
    }
    if (props.placeholder !== undefined && 'placeholder' in el) {
      (el as HTMLInputElement).placeholder = props.placeholder;
    }
    if (props.disabled !== undefined && 'disabled' in el) {
      (el as HTMLButtonElement).disabled = props.disabled;
    }
    if (props.checked !== undefined && 'checked' in el) {
      (el as HTMLInputElement).checked = props.checked;
    }
    if (props.selected !== undefined && 'selected' in el) {
      (el as HTMLOptionElement).selected = props.selected;
    }
    if (props.readOnly !== undefined && 'readOnly' in el) {
      (el as HTMLInputElement).readOnly = props.readOnly;
    }
    if (props.rows !== undefined && el instanceof HTMLTextAreaElement) {
      el.rows = props.rows;
    }
    if (props.cols !== undefined && el instanceof HTMLTextAreaElement) {
      el.cols = props.cols;
    }

    if (props.dataset) {
      for (const [key, val] of Object.entries(props.dataset)) {
        if (val !== undefined) {
          el.dataset[key] = val;
        }
      }
    }

    if (props.attrs) {
      for (const [key, val] of Object.entries(props.attrs)) {
        if (val === undefined || val === false) continue;
        el.setAttribute(key, val === true ? '' : String(val));
      }
    }

    if (props.style) {
      for (const [key, val] of Object.entries(props.style)) {
        if (val !== undefined) {
          el.style.setProperty(key, val);
        }
      }
    }

    const target = el as HTMLElement;
    if (props.onClick) target.addEventListener('click', props.onClick);
    if (props.onDblClick) target.addEventListener('dblclick', props.onDblClick);
    if (props.onContextMenu) target.addEventListener('contextmenu', props.onContextMenu);
    if (props.onKeyDown) target.addEventListener('keydown', props.onKeyDown);
    if (props.onInput) target.addEventListener('input', props.onInput);
    if (props.onChange) target.addEventListener('change', props.onChange);
    if (props.onFocus) target.addEventListener('focus', props.onFocus);
    if (props.onBlur) target.addEventListener('blur', props.onBlur);
    if (props.onPointerDown) target.addEventListener('pointerdown', props.onPointerDown);
    if (props.onMouseEnter) target.addEventListener('mouseenter', props.onMouseEnter);
    if (props.onMouseLeave) target.addEventListener('mouseleave', props.onMouseLeave);
  }

  for (const child of children) {
    if (child === null || child === undefined || typeof child === 'boolean') continue;
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else {
      el.appendChild(child);
    }
  }

  return el;
}

export function text(content: string): Text {
  return document.createTextNode(content);
}

export function clear(el: Element): void {
  el.replaceChildren();
}

/**
 * Synchronous clipboard copy inside a user gesture handler.
 * Orca isolated frames deny the async Clipboard API; execCommand('copy') is required.
 */
export function copyTextSync(value: string): boolean {
  if (typeof document === 'undefined' || !document.body) {
    return false;
  }
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.readOnly = true;
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.insetBlockStart = '-9999px';
  textarea.style.insetInlineStart = '-9999px';
  textarea.style.opacity = '0';

  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  let copied = false;
  try {
    copied = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
  } catch {
    copied = false;
  } finally {
    textarea.remove();
    if (previousFocus && previousFocus.isConnected) {
      previousFocus.focus();
    }
  }
  return copied;
}

export class LiveAnnouncer {
  public readonly element: HTMLDivElement;

  constructor(politeness: 'polite' | 'assertive' = 'polite') {
    this.element = h('div', {
      className: 'k8s-sr-only',
      attrs: {
        'aria-live': politeness,
        'aria-atomic': 'true',
        role: politeness === 'assertive' ? 'alert' : 'status',
      },
    });
  }

  public announce(message: string): void {
    this.element.textContent = '';
    this.element.textContent = message;
  }

  public dispose(): void {
    this.element.remove();
  }
}
