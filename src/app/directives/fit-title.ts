import { afterNextRender, DestroyRef, Directive, ElementRef, inject } from '@angular/core';

/** Class that makes the title smaller when it does not fit on two lines. */
const SMALL_CLASS = 'recipe-detail__title--smaller';

/** The title may have at most this many lines. */
const MAX_LINES = 2;

/**
 * Keeps a title on at most two lines. When the title needs more lines in its normal size, it gets the class
 * `recipe-detail__title--smaller` (a smaller font, defined in the style of the page). If it is still too long,
 * the CSS ends it with "..." after the second line. The check runs again when the width of the surrounding
 * element changes (for example when the window is resized).
 */
@Directive({
  selector: '[appFitTitle]',
})
export class FitTitle {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.check();
      const parent = this.element.parentElement;
      if (!parent || typeof ResizeObserver === 'undefined') return;
      let width = parent.clientWidth;
      const observer = new ResizeObserver(() => {
        if (parent.clientWidth === width) return;
        width = parent.clientWidth;
        this.check();
      });
      observer.observe(parent);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Gives the title the smaller font when it needs more than two lines in its normal size. */
  private check(): void {
    this.element.classList.remove(SMALL_CLASS);
    if (this.countLines() > MAX_LINES) this.element.classList.add(SMALL_CLASS);
  }

  /**
   * Counts the lines of the text in the title (also the lines that the CSS cuts off).
   * @returns The number of lines.
   */
  private countLines(): number {
    const range = document.createRange();
    range.selectNodeContents(this.element);
    const tops = new Set(Array.from(range.getClientRects()).map((rect) => Math.round(rect.top)));
    return tops.size;
  }
}
