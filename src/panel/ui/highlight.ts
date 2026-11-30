import { h } from './dom.ts';

export type HighlightFormat = 'yaml' | 'json';

function makeToken(tokenClass: string, text: string): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = `k8s-tok-${tokenClass}`;
  span.textContent = text;
  return span;
}

function appendScalarValue(container: Node, rawValue: string): void {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    container.appendChild(document.createTextNode(rawValue));
    return;
  }

  // Split leading whitespace
  const leadingMatch = /^(\s*)(.*)$/.exec(rawValue);
  const leading = leadingMatch?.[1] ?? '';
  const body = leadingMatch?.[2] ?? rawValue;
  if (leading) {
    container.appendChild(document.createTextNode(leading));
  }

  // Inline comment (outside quotes)
  if (!body.startsWith('"') && !body.startsWith("'")) {
    const commentIdx = body.indexOf(' #');
    if (commentIdx >= 0) {
      const valPart = body.slice(0, commentIdx);
      const commentPart = body.slice(commentIdx);
      appendScalarValue(container, valPart);
      container.appendChild(makeToken('comment', commentPart));
      return;
    }
  }

  if (
    (body.startsWith('"') && body.endsWith('"')) ||
    (body.startsWith("'") && body.endsWith("'"))
  ) {
    container.appendChild(makeToken('str', body));
  } else if (/^(?:true|false)$/i.test(body)) {
    container.appendChild(makeToken('bool', body));
  } else if (/^(?:null|~)$/i.test(body)) {
    container.appendChild(makeToken('null', body));
  } else if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(body)) {
    container.appendChild(makeToken('num', body));
  } else if (body === '|' || body === '>' || body === '|-' || body === '>-' || body === '{}' || body === '[]') {
    container.appendChild(makeToken('punct', body));
  } else {
    container.appendChild(makeToken('str', body));
  }
}

function renderYamlLine(line: string): DocumentFragment {
  const frag = document.createDocumentFragment();

  if (/^\s*#/.test(line)) {
    frag.appendChild(makeToken('comment', line));
    return frag;
  }

  if (/^\s*(?:---|\.\.\.)\s*$/.test(line)) {
    frag.appendChild(makeToken('punct', line));
    return frag;
  }

  const keyValMatch = /^(\s*(?:-\s+)?)([A-Za-z0-9_./@*-]+|"[^"]+"|'[^']+')(:)(.*)$/.exec(line);
  if (keyValMatch) {
    const prefix = keyValMatch[1] ?? '';
    const keyText = keyValMatch[2] ?? '';
    const colon = keyValMatch[3] ?? ':';
    const rest = keyValMatch[4] ?? '';

    if (prefix) {
      const dashIdx = prefix.indexOf('-');
      if (dashIdx >= 0) {
        if (dashIdx > 0) frag.appendChild(document.createTextNode(prefix.slice(0, dashIdx)));
        frag.appendChild(makeToken('punct', '-'));
        frag.appendChild(document.createTextNode(prefix.slice(dashIdx + 1)));
      } else {
        frag.appendChild(document.createTextNode(prefix));
      }
    }

    frag.appendChild(makeToken('key', keyText));
    frag.appendChild(makeToken('punct', colon));
    if (rest) {
      appendScalarValue(frag, rest);
    }
    return frag;
  }

  const listItemMatch = /^(\s*)(-)(\s+)(.*)$/.exec(line);
  if (listItemMatch) {
    if (listItemMatch[1]) frag.appendChild(document.createTextNode(listItemMatch[1]));
    frag.appendChild(makeToken('punct', listItemMatch[2] ?? '-'));
    frag.appendChild(document.createTextNode(listItemMatch[3] ?? ' '));
    appendScalarValue(frag, listItemMatch[4] ?? '');
    return frag;
  }

  appendScalarValue(frag, line);
  return frag;
}

const JSON_TOKEN_RE =
  /("(?:\\.|[^"\\])*")(\s*:)?|(\b(?:true|false)\b)|(\bnull\b)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}[\],:])/g;

function renderJsonLine(line: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  let lastIndex = 0;
  JSON_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = JSON_TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      frag.appendChild(document.createTextNode(line.slice(lastIndex, match.index)));
    }

    if (match[1] !== undefined) {
      if (match[2] !== undefined) {
        frag.appendChild(makeToken('key', match[1]));
        const wsColon = match[2];
        const colonIdx = wsColon.indexOf(':');
        if (colonIdx > 0) {
          frag.appendChild(document.createTextNode(wsColon.slice(0, colonIdx)));
        }
        frag.appendChild(makeToken('punct', ':'));
      } else {
        frag.appendChild(makeToken('str', match[1]));
      }
    } else if (match[3] !== undefined) {
      frag.appendChild(makeToken('bool', match[3]));
    } else if (match[4] !== undefined) {
      frag.appendChild(makeToken('null', match[4]));
    } else if (match[5] !== undefined) {
      frag.appendChild(makeToken('num', match[5]));
    } else if (match[6] !== undefined) {
      frag.appendChild(makeToken('punct', match[6]));
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < line.length) {
    frag.appendChild(document.createTextNode(line.slice(lastIndex)));
  }

  return frag;
}

export interface HighlightCodeOptions {
  code: string;
  format: HighlightFormat;
  wrap?: boolean;
  showLineNumbers?: boolean;
}

/**
 * Safe DOM-node YAML/JSON syntax highlighter (zero `innerHTML`).
 */
export function renderHighlightedCode(options: HighlightCodeOptions): HTMLDivElement {
  const { code, format, wrap = false, showLineNumbers = true } = options;
  const lines = code === '' ? [''] : code.split('\n');

  const container = h('div', {
    className: wrap ? 'k8s-code-viewer k8s-code-pane is-wrap' : 'k8s-code-viewer k8s-code-pane',
    dir: 'ltr',
    dataset: { format },
  });

  const frag = document.createDocumentFragment();
  for (let i = 0; i < lines.length; i += 1) {
    const lineText = lines[i] ?? '';
    const row = document.createElement('div');
    row.className = 'k8s-code-line';

    if (showLineNumbers) {
      const ln = document.createElement('span');
      ln.className = 'k8s-code-ln';
      ln.textContent = String(i + 1);
      row.appendChild(ln);
    }

    const codeCell = document.createElement('span');
    codeCell.className = 'k8s-code-text';
    if (lineText.length === 0) {
      codeCell.textContent = ' ';
    } else {
      codeCell.appendChild(format === 'json' ? renderJsonLine(lineText) : renderYamlLine(lineText));
    }
    row.appendChild(codeCell);
    frag.appendChild(row);
  }

  container.appendChild(frag);
  return container;
}
