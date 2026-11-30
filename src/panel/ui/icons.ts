const SVG_NS = 'http://www.w3.org/2000/svg';

export type IconName =
  | 'kubernetes'
  | 'chevron-right'
  | 'chevron-down'
  | 'cluster'
  | 'namespace'
  | 'node'
  | 'workload'
  | 'deployment'
  | 'pod'
  | 'service'
  | 'network'
  | 'storage'
  | 'config'
  | 'secret'
  | 'crd'
  | 'helm'
  | 'helm-repo'
  | 'status-ready'
  | 'status-progressing'
  | 'status-warning'
  | 'status-error'
  | 'status-unknown'
  | 'refresh'
  | 'collapse'
  | 'copy'
  | 'more'
  | 'terminal'
  | 'port-forward'
  | 'search'
  | 'settings'
  | 'close'
  | 'check'
  | 'info'
  | 'lock'
  | 'unlock'
  | 'spinner'
  | 'file'
  | 'diff'
  | 'arrow-left'
  | 'logs'
  | 'events'
  | 'watch'
  | 'book'
  | 'download'
  | 'wrap'
  | 'play'
  | 'stop'
  | 'table'
  | 'trash'
  | 'plus'
  | 'edit'
  | 'upload'
  | 'scale'
  | 'sliders'
  | 'zap'
  | 'external-link'
  | 'dashboard';

interface IconShape {
  viewBox?: string;
  mode?: 'stroke' | 'fill';
  paths: string[];
}

const ICON_SHAPES: Record<IconName, IconShape> = {
  kubernetes: {
    viewBox: '0 0 24 24',
    mode: 'fill',
    paths: [
      'M12 4.2A7.8 7.8 0 1 1 11.99 4.2ZM12 6.5A5.5 5.5 0 1 0 12.01 6.5ZM12 9.4A2.6 2.6 0 1 1 11.99 9.4ZM12 11.05A0.95 0.95 0 1 0 12.01 11.05ZM12.75 9.7L12.75 6.3L11.25 6.3L11.25 9.7ZM12.85 4.4L13.05 1.1L10.95 1.1L11.15 4.4ZM14.27 11.16L16.93 9.04L15.99 7.86L13.33 9.98ZM18.47 7.92L21.17 6.02L19.87 4.38L17.41 6.60ZM14.07 13.24L17.39 14.00L17.73 12.54L14.41 11.78ZM19.22 14.52L22.40 15.45L22.86 13.41L19.60 12.86ZM12.32 14.40L13.79 17.47L15.15 16.81L13.68 13.74ZM14.53 19.22L15.78 22.28L17.68 21.36L16.07 18.48ZM11.68 14.40L10.21 17.47L8.85 16.81L10.32 13.74ZM9.47 19.22L8.22 22.28L6.32 21.36L7.93 18.48ZM9.93 13.24L6.61 14.00L6.27 12.54L9.59 11.78ZM4.78 14.52L1.60 15.45L1.14 13.41L4.40 12.86ZM9.73 11.16L7.07 9.04L8.01 7.86L10.67 9.98ZM5.53 7.92L2.83 6.02L4.13 4.38L6.59 6.60Z',
    ],
  },
  'chevron-right': {
    paths: ['M6 3.5L10.5 8L6 12.5'],
  },
  'chevron-down': {
    paths: ['M3.5 6L8 10.5L12.5 6'],
  },
  cluster: {
    paths: ['M8 1.75L13.5 4.9V11.1L8 14.25L2.5 11.1V4.9L8 1.75Z', 'M8 5.2V10.8', 'M5.5 6.8L10.5 9.2', 'M10.5 6.8L5.5 9.2'],
  },
  namespace: {
    paths: ['M2.5 4A1.5 1.5 0 0 1 4 2.5H12A1.5 1.5 0 0 1 13.5 4V12A1.5 1.5 0 0 1 12 13.5H4A1.5 1.5 0 0 1 2.5 12Z', 'M2.5 6H13.5'],
  },
  node: {
    paths: ['M2.5 3.5H13.5V6.8H2.5Z', 'M2.5 9.2H13.5V12.5H2.5Z', 'M4.75 5.15H4.76', 'M4.75 10.85H4.76'],
  },
  workload: {
    paths: ['M8 2L13.5 5L8 8L2.5 5Z', 'M2.5 8L8 11L13.5 8', 'M2.5 11L8 14L13.5 11'],
  },
  deployment: {
    paths: ['M3 3H7.2V7.2H3Z', 'M8.8 3H13V7.2H8.8Z', 'M3 8.8H7.2V13H3Z', 'M8.8 8.8H13V13H8.8Z'],
  },
  pod: {
    paths: ['M8 2L13 4.8V11.2L8 14L3 11.2V4.8Z', 'M8 8V14', 'M8 8L13 4.8', 'M8 8L3 4.8'],
  },
  service: {
    paths: ['M8 2.5A2 2 0 1 1 8 6.5A2 2 0 1 1 8 2.5Z', 'M3.5 10A1.75 1.75 0 1 1 3.5 13.5A1.75 1.75 0 1 1 3.5 10Z', 'M12.5 10A1.75 1.75 0 1 1 12.5 13.5A1.75 1.75 0 1 1 12.5 10Z', 'M6.8 6.1L4.5 10.2', 'M9.2 6.1L11.5 10.2'],
  },
  network: {
    paths: ['M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z', 'M2 8H14', 'M8 2C9.8 4 9.8 12 8 14', 'M8 2C6.2 4 6.2 12 8 14'],
  },
  storage: {
    paths: ['M3 4.5C3 3.4 5.2 2.5 8 2.5C10.8 2.5 13 3.4 13 4.5V11.5C13 12.6 10.8 13.5 8 13.5C5.2 13.5 3 12.6 3 11.5Z', 'M3 4.5C3 5.6 5.2 6.5 8 6.5C10.8 6.5 13 5.6 13 4.5', 'M3 8C3 9.1 5.2 10 8 10C10.8 10 13 9.1 13 8'],
  },
  config: {
    paths: ['M3 4H13', 'M3 8H13', 'M3 12H13', 'M5.5 2.75V5.25', 'M10.5 6.75V9.25', 'M7 10.75V13.25'],
  },
  secret: {
    paths: ['M5.5 6.5A3 3 0 1 1 9.5 9.3L13.5 13.3M11.2 11L12.6 9.6M9.7 9.5L11.1 8.1'],
  },
  crd: {
    paths: ['M5.5 4L2.5 8L5.5 12', 'M10.5 4L13.5 8L10.5 12', 'M9 3L7 13'],
  },
  helm: {
    paths: ['M8 2.2A5.8 5.8 0 1 0 8 13.8A5.8 5.8 0 1 0 8 2.2Z', 'M8 5.5A2.5 2.5 0 1 0 8 10.5A2.5 2.5 0 1 0 8 5.5Z', 'M8 1V5.5', 'M8 10.5V15', 'M1 8H5.5', 'M10.5 8H15'],
  },
  'helm-repo': {
    paths: ['M2.5 3.5H13.5V12.5H2.5Z', 'M5.5 3.5V12.5', 'M8 6.5H11.5', 'M8 9.5H11.5'],
  },
  'status-ready': {
    paths: ['M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z', 'M5.4 8.2L7.1 9.9L10.8 6.2'],
  },
  'status-progressing': {
    paths: ['M8 2A6 6 0 1 0 14 8', 'M8 4.8V8L10.2 9.4'],
  },
  'status-warning': {
    paths: ['M8 2.2L14 13H2Z', 'M8 6V9.2', 'M8 11.2H8.01'],
  },
  'status-error': {
    paths: ['M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z', 'M5.7 5.7L10.3 10.3', 'M10.3 5.7L5.7 10.3'],
  },
  'status-unknown': {
    paths: ['M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z', 'M6.4 6.3C6.6 5.4 7.3 5 8.1 5C9 5 9.6 5.6 9.6 6.4C9.6 7.4 8 7.7 8 8.8', 'M8 11.1H8.01'],
  },
  refresh: {
    paths: ['M13 8A5 5 0 1 1 11.5 4.4', 'M13 2.5V5.5H10'],
  },
  collapse: {
    paths: ['M3 4H13', 'M5 8L8 5.5L11 8', 'M5 12.5L8 10L11 12.5'],
  },
  copy: {
    paths: ['M5.5 5.5H12.5V12.5H5.5Z', 'M3.5 10.5V3.5H10.5'],
  },
  more: {
    mode: 'fill',
    paths: ['M4 8A1.1 1.1 0 1 1 1.8 8A1.1 1.1 0 1 1 4 8ZM9.1 8A1.1 1.1 0 1 1 6.9 8A1.1 1.1 0 1 1 9.1 8ZM14.2 8A1.1 1.1 0 1 1 12 8A1.1 1.1 0 1 1 14.2 8Z'],
  },
  terminal: {
    paths: ['M2.5 3.5H13.5V12.5H2.5Z', 'M5 6.5L7 8L5 9.5', 'M8.5 9.5H11'],
  },
  'port-forward': {
    paths: ['M3 5.5H12.5', 'M10 3L12.5 5.5L10 8', 'M13 10.5H3.5', 'M6 8L3.5 10.5L6 13'],
  },
  search: {
    paths: ['M7 2.5A4.5 4.5 0 1 0 7 11.5A4.5 4.5 0 1 0 7 2.5Z', 'M10.4 10.4L13.5 13.5'],
  },
  settings: {
    paths: ['M8 5.5A2.5 2.5 0 1 0 8 10.5A2.5 2.5 0 1 0 8 5.5Z', 'M8 2V3.6', 'M8 12.4V14', 'M2 8H3.6', 'M12.4 8H14', 'M3.8 3.8L4.9 4.9', 'M11.1 11.1L12.2 12.2', 'M12.2 3.8L11.1 4.9', 'M4.9 11.1L3.8 12.2'],
  },
  close: {
    paths: ['M4 4L12 12', 'M12 4L4 12'],
  },
  check: {
    paths: ['M3.5 8.5L6.5 11.5L12.5 4.5'],
  },
  info: {
    paths: ['M8 2A6 6 0 1 0 8 14A6 6 0 1 0 8 2Z', 'M8 7.2V11', 'M8 5.1H8.01'],
  },
  lock: {
    paths: ['M4 7.5H12V13H4Z', 'M5.5 7.5V5.5A2.5 2.5 0 0 1 10.5 5.5V7.5'],
  },
  unlock: {
    paths: ['M4 7.5H12V13H4Z', 'M5.5 7.5V5.5A2.5 2.5 0 0 1 10.2 4.3'],
  },
  spinner: {
    paths: ['M8 2A6 6 0 0 1 14 8'],
  },
  file: {
    paths: ['M4 2.5H9.5L12.5 5.5V13.5H4Z', 'M9.5 2.5V5.5H12.5'],
  },
  diff: {
    paths: ['M3 3H13V13H3Z', 'M8 3V13', 'M5.5 6.5V9.5', 'M4 8H7', 'M9.5 8H12'],
  },
  'arrow-left': {
    paths: ['M12.5 8H3.5', 'M7 4.5L3.5 8L7 11.5'],
  },
  logs: {
    paths: ['M3 3.5H13', 'M3 6.5H11', 'M3 9.5H13', 'M3 12.5H9'],
  },
  events: {
    paths: ['M2 8H4.5L6.5 3.5L9.5 12.5L11.5 8H14'],
  },
  watch: {
    paths: ['M1.8 8C3.2 5 5.4 3.5 8 3.5C10.6 3.5 12.8 5 14.2 8C12.8 11 10.6 12.5 8 12.5C5.4 12.5 3.2 11 1.8 8Z', 'M8 6A2 2 0 1 0 8 10A2 2 0 1 0 8 6Z'],
  },
  book: {
    paths: ['M3 3H7.5C8.5 3 9 3.5 9 4.5V13C9 12.2 8.4 11.8 7.5 11.8H3Z', 'M13 3H8.5C7.5 3 7 3.5 7 4.5V13C7 12.2 7.6 11.8 8.5 11.8H13Z'],
  },
  download: {
    paths: ['M8 2.5V10', 'M5 7.5L8 10.5L11 7.5', 'M3 13H13'],
  },
  wrap: {
    paths: ['M2.5 4.5H13.5', 'M2.5 8H11A2 2 0 0 1 11 12H8.5', 'M10 10.5L8.5 12L10 13.5', 'M2.5 11.5H6'],
  },
  play: {
    paths: ['M5 3.5L12.5 8L5 12.5Z'],
  },
  stop: {
    paths: ['M4.5 4.5H11.5V11.5H4.5Z'],
  },
  table: {
    paths: ['M2.5 3.5H13.5V12.5H2.5Z', 'M2.5 6.5H13.5', 'M6.5 6.5V12.5', 'M10 6.5V12.5'],
  },
  trash: {
    paths: ['M3.5 4.5H12.5', 'M6 4.5V3H10V4.5', 'M5 4.5V13H11V4.5', 'M7 7V11', 'M9 7V11'],
  },
  plus: {
    paths: ['M8 3V13', 'M3 8H13'],
  },
  edit: {
    paths: ['M11.2 2.8L13.2 4.8L5.5 12.5L3 13L3.5 10.5L11.2 2.8Z'],
  },
  upload: {
    paths: ['M8 10.5V3', 'M5 5.5L8 2.5L11 5.5', 'M3 13H13'],
  },
  scale: {
    paths: ['M3 6.5V3H6.5', 'M3 3L7 7', 'M13 9.5V13H9.5', 'M13 13L9 9'],
  },
  sliders: {
    paths: ['M3 4.5H13', 'M3 8H13', 'M3 11.5H13', 'M6 3V6', 'M10.5 6.5V9.5', 'M5 10V13'],
  },
  zap: {
    paths: ['M9 2L3.5 9H8L7 14L12.5 7H8L9 2Z'],
  },
  'external-link': {
    paths: ['M9.5 2.5H13.5V6.5', 'M7 9L13.5 2.5', 'M12.5 9V12.5A1 1 0 0 1 11.5 13.5H3.5A1 1 0 0 1 2.5 12.5V4.5A1 1 0 0 1 3.5 3.5H7'],
  },
  dashboard: {
    paths: ['M2.5 3.5H7.2V7.2H2.5Z', 'M8.8 3.5H13.5V9.2H8.8Z', 'M2.5 8.8H7.2V12.5H2.5Z', 'M8.8 10.8H13.5V12.5H8.8Z'],
  },
};

export function createIcon(name: IconName, className = '', size = 16): SVGSVGElement {
  const shape = ICON_SHAPES[name];
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', shape.viewBox ?? '0 0 16 16');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', className ? `k8s-icon ${className}` : 'k8s-icon');

  const mode = shape.mode ?? 'stroke';
  for (const d of shape.paths) {
    const pathEl = document.createElementNS(SVG_NS, 'path');
    pathEl.setAttribute('d', d);
    if (mode === 'fill') {
      pathEl.setAttribute('fill', 'currentColor');
    } else {
      pathEl.setAttribute('fill', 'none');
      pathEl.setAttribute('stroke', 'currentColor');
      pathEl.setAttribute('stroke-width', '1.4');
      pathEl.setAttribute('stroke-linecap', 'round');
      pathEl.setAttribute('stroke-linejoin', 'round');
    }
    svg.appendChild(pathEl);
  }

  return svg;
}
