import { useLayoutEffect, useRef } from 'react';

/**
 * Screens share one page scroll. A new screen starts at its top, and going back to a tab from a
 * deeper screen returns to where it was left (LL-037).
 */
export function useScreenScroll(screenKey: string): void {
  const previousKey = useRef(screenKey);
  const leftTab = useRef({ key: '', y: 0 });
  const y = useRef(0);

  useLayoutEffect(() => {
    if (previousKey.current !== screenKey) {
      const wasDeeper = previousKey.current.startsWith('drill_');
      if (!wasDeeper) leftTab.current = { key: previousKey.current, y: y.current };
      y.current = wasDeeper && leftTab.current.key === screenKey ? leftTab.current.y : 0;
      window.scrollTo(0, y.current);
      previousKey.current = screenKey;
    }
    const remember = () => {
      y.current = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [screenKey]);
}

/** Glides to the top, or jumps there when the person prefers less motion. */
export function scrollToTop(): void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
}
