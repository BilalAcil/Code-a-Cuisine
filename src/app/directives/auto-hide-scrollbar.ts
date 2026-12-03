import { DestroyRef, Directive, ElementRef, afterNextRender, inject, signal } from '@angular/core';

/** How long the scrollbar stays visible after the last mouse move or scroll (ms). */
const VISIBLE_MS = 2000;

/** Content that is only a few pixels too high does not count as "needs scrolling" (px). */
const MIN_OVERFLOW = 8;

/**
 * Shows the scrollbar of a scrollable element only while it is needed and in use:
 * - The element only scrolls (class `scrollbar-needed`) when its content is clearly higher than the
 *   element. Otherwise there is no scrolling and no scrollbar.
 * - The scrollbar is only visible (class `scrollbar-visible`) while the mouse moves over the element
 *   or while it is scrolled, and it hides again after a short time.
 * The styles that belong to these classes are in the component that uses the directive.
 */
@Directive({
  selector: '[appAutoHideScrollbar]',
  host: {
    '[class.scrollbar-visible]': 'visible()',
    '[class.scrollbar-needed]': 'needed()',
    '(mouseenter)': 'show()',
    '(mousemove)': 'show()',
    '(scroll)': 'show()',
  },
})
export class AutoHideScrollbar {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Whether the scrollbar is visible. */
  protected readonly visible = signal(false);

  /** Whether the content is higher than the element, so it has to scroll. */
  protected readonly needed = signal(false);

  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => clearTimeout(this.timer));

    // Measure after the first render and whenever the content or the window size changes.
    afterNextRender(() => {
      this.measure();
      const mutations = new MutationObserver(() => this.measure());
      mutations.observe(this.element, { childList: true, subtree: true, characterData: true });
      const sizes = new ResizeObserver(() => this.measure());
      sizes.observe(this.element);
      destroyRef.onDestroy(() => {
        mutations.disconnect();
        sizes.disconnect();
      });
    });
  }

  /** Checks whether the content needs scrolling. */
  private measure(): void {
    this.needed.set(this.element.scrollHeight - this.element.clientHeight > MIN_OVERFLOW);
  }

  /** Shows the scrollbar and starts the timer that hides it again (only when there is something to scroll). */
  protected show(): void {
    if (!this.needed()) return;
    this.visible.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.visible.set(false), VISIBLE_MS);
  }
}
