import { h } from './dom.ts';

export interface SplitViewOptions {
  initialRatio?: number;
  minPrimaryPx?: number;
  minSecondaryPx?: number;
  minRatio?: number;
  maxRatio?: number;
  ariaLabel?: string;
  onRatioChange?: (ratio: number) => void;
}

export class SplitView {
  public readonly element: HTMLDivElement;
  public readonly primaryPane: HTMLDivElement;
  public readonly secondaryPane: HTMLDivElement;
  public readonly divider: HTMLDivElement;

  private ratio: number;
  private readonly minPrimaryPx: number;
  private readonly minSecondaryPx: number;
  private readonly minRatio: number;
  private readonly maxRatio: number;
  private readonly onRatioChange?: (ratio: number) => void;
  private dragging = false;

  private readonly handlePointerMoveBound: (event: PointerEvent) => void;
  private readonly handlePointerUpBound: () => void;

  constructor(options: SplitViewOptions = {}) {
    this.minPrimaryPx = options.minPrimaryPx ?? 180;
    this.minSecondaryPx = options.minSecondaryPx ?? 240;
    this.minRatio = options.minRatio ?? 0.18;
    this.maxRatio = options.maxRatio ?? 0.72;
    this.onRatioChange = options.onRatioChange;
    this.ratio = this.clampRatio(options.initialRatio ?? 0.3, 0);

    this.primaryPane = h('section', {
      className: 'k8s-split-primary',
      attrs: { 'aria-label': 'Explorer' },
    }) as HTMLDivElement;

    this.secondaryPane = h('section', {
      className: 'k8s-split-secondary',
      attrs: { 'aria-label': 'Inspector' },
    }) as HTMLDivElement;

    this.divider = h('div', {
      className: 'k8s-split-divider',
      role: 'separator',
      tabIndex: 0,
      attrs: {
        'aria-orientation': 'vertical',
        'aria-label': options.ariaLabel ?? 'Resize explorer and inspector panes',
        'aria-valuemin': Math.round(this.minRatio * 100),
        'aria-valuemax': Math.round(this.maxRatio * 100),
        'aria-valuenow': Math.round(this.ratio * 100),
      },
      onPointerDown: (event) => this.startDrag(event),
      onKeyDown: (event) => this.handleKeyDown(event),
    });

    this.element = h(
      'div',
      {
        className: 'k8s-split-view',
        dataset: { activePane: 'primary' },
      },
      this.primaryPane,
      this.divider,
      this.secondaryPane
    );

    this.handlePointerMoveBound = (event: PointerEvent) => this.onPointerMove(event);
    this.handlePointerUpBound = () => this.stopDrag();

    this.applyRatio();
  }

  public getRatio(): number {
    return this.ratio;
  }

  public setRatio(nextRatio: number): void {
    const width = this.element.getBoundingClientRect().width;
    const clamped = this.clampRatio(nextRatio, width);
    if (clamped === this.ratio) return;
    this.ratio = clamped;
    this.applyRatio();
    this.onRatioChange?.(this.ratio);
  }

  public setActivePane(pane: 'primary' | 'secondary'): void {
    this.element.dataset.activePane = pane;
  }

  public getActivePane(): 'primary' | 'secondary' {
    return this.element.dataset.activePane === 'secondary' ? 'secondary' : 'primary';
  }

  public dispose(): void {
    this.stopDrag();
  }

  private clampRatio(candidate: number, containerWidth: number): number {
    let min = this.minRatio;
    let max = this.maxRatio;

    if (containerWidth > 0) {
      const minByPx = this.minPrimaryPx / containerWidth;
      const maxByPx = 1 - this.minSecondaryPx / containerWidth;
      if (minByPx < maxByPx) {
        min = Math.max(min, minByPx);
        max = Math.min(max, maxByPx);
      }
    }

    if (min > max) {
      return this.minRatio;
    }

    return Math.round(Math.max(min, Math.min(max, candidate)) * 1000) / 1000;
  }

  private applyRatio(): void {
    const pct = (this.ratio * 100).toFixed(2);
    this.element.style.setProperty('--k8s-split-primary', `${pct}%`);
    this.divider.setAttribute('aria-valuenow', String(Math.round(this.ratio * 100)));
  }

  private startDrag(event: PointerEvent): void {
    event.preventDefault();
    this.dragging = true;
    this.element.classList.add('is-dragging');
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    window.addEventListener('pointercancel', this.handlePointerUpBound);
  }

  private onPointerMove(event: PointerEvent): void {
    if (!this.dragging) return;
    const rect = this.element.getBoundingClientRect();
    if (rect.width <= 0) return;

    const isRtl = document.documentElement.dir === 'rtl';
    const rawOffset = isRtl ? rect.right - event.clientX : event.clientX - rect.left;
    this.setRatio(rawOffset / rect.width);
  }

  private stopDrag(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.element.classList.remove('is-dragging');
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('pointercancel', this.handlePointerUpBound);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const step = event.shiftKey ? 0.08 : 0.02;
    const isRtl = document.documentElement.dir === 'rtl';
    const shrinkKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
    const growKey = isRtl ? 'ArrowLeft' : 'ArrowRight';

    if (event.key === shrinkKey) {
      event.preventDefault();
      this.setRatio(this.ratio - step);
    } else if (event.key === growKey) {
      event.preventDefault();
      this.setRatio(this.ratio + step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      this.setRatio(this.minRatio);
    } else if (event.key === 'End') {
      event.preventDefault();
      this.setRatio(this.maxRatio);
    }
  }
}
