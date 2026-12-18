import { Directive, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';

/** Distance (px) the content is moved to the side by the hint. */
const HINT_DISTANCE = 64;

/** Duration (ms) of the whole movement: to the side and back. */
const HINT_DURATION = 1200;

/** Pause (ms) before the hint starts, so the visitor first sees the page. */
const HINT_DELAY = 700;

/**
 * Shows once that a horizontally scrollable element can be scrolled: when the content is ready, the element
 * scrolls a little to the right and glides back. The hint is skipped when everything fits, when the visitor
 * prefers reduced motion, and it stops as soon as the visitor scrolls or touches the element.
 */
@Directive({
  selector: '[appScrollHint]',
  host: {
    '(pointerdown)': 'cancel()',
    '(wheel)': 'cancel()',
    '(touchstart)': 'cancel()',
  },
})
export class ScrollHint implements OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Set to true when the content is ready (for example after the recipes were loaded). */
  readonly appScrollHint = input(false);

  /** True after the hint was started once. */
  private started = false;
  private timer = 0;
  private frame = 0;

  constructor() {
    effect(() => {
      if (this.appScrollHint() && !this.started) this.schedule();
    });
  }

  /** Starts the hint after a short pause, once. */
  private schedule(): void {
    this.started = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.timer = window.setTimeout(() => this.play(), HINT_DELAY);
  }

  /** Moves the content to the right and back with a smooth curve, if there is something to scroll. */
  private play(): void {
    const distance = Math.min(HINT_DISTANCE, this.element.scrollWidth - this.element.clientWidth);
    if (distance <= 0 || this.element.scrollLeft > 0) return;
    const begin = performance.now();
    const step = (now: number): void => {
      const progress = Math.min((now - begin) / HINT_DURATION, 1);
      this.element.scrollLeft = distance * Math.sin(Math.PI * progress);
      if (progress < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  /** Stops the hint, for example when the visitor scrolls by themselves. */
  protected cancel(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
  }

  /** Stops a hint that is still running when the page is left. */
  ngOnDestroy(): void {
    this.cancel();
  }
}
