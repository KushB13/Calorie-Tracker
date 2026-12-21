// ============================================================================
// ACCESSIBILITY, REDUCED-MOTION & KEYBOARD NAVIGATION UTILITIES
// ============================================================================

export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Checks whether the user prefers reduced motion via media query.
 * Safe in SSR / non-DOM environments.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Returns visible, interactive focusable elements inside a container in DOM order.
 */
export function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    const style =
      typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
        ? window.getComputedStyle(el)
        : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    return true;
  });
}

/**
 * Computes the next focus index inside a modal/sheet focus trap when Tab / Shift+Tab wraps.
 */
export function computeNextFocusIndex(
  currentIndex: number,
  total: number,
  shiftKey: boolean
): number {
  if (total <= 0) return -1;
  if (shiftKey) {
    return currentIndex <= 0 ? total - 1 : currentIndex - 1;
  }
  return currentIndex < 0 || currentIndex >= total - 1 ? 0 : currentIndex + 1;
}

/**
 * Computes the next tab index for horizontal roving keyboard navigation (ArrowLeft/Right, Home, End).
 * Returns null if the key is not handled.
 */
export function computeNextTabIndex(
  currentIndex: number,
  total: number,
  key: string
): number | null {
  if (total <= 0) return null;
  if (key === 'ArrowRight') {
    return (currentIndex + 1) % total;
  }
  if (key === 'ArrowLeft') {
    return (currentIndex - 1 + total) % total;
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return total - 1;
  }
  return null;
}

/**
 * Computes the next scrubbed point index on a chart for keyboard navigation.
 * Returns a number index, 'clear' for Escape, or null if the key is not handled.
 */
export function computeNextChartIndex(
  currentIndex: number | null,
  total: number,
  key: string
): number | 'clear' | null {
  if (key === 'Escape') return 'clear';
  if (total <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return total - 1;
  if (key === 'ArrowRight') {
    if (currentIndex === null) return total - 1;
    return Math.min(total - 1, currentIndex + 1);
  }
  if (key === 'ArrowLeft') {
    if (currentIndex === null) return total - 1;
    return Math.max(0, currentIndex - 1);
  }
  return null;
}
