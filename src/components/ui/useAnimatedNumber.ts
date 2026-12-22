import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/utils/a11y';

/** Matches --dur-data in tokens.css */
const DATA_MS = 700;

/** Counts from the last value to the new one, so a change can be seen and not just read. */
export function useAnimatedNumber(value: number): number {
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    const set = (n: number) => {
      shownRef.current = n;
      setShown(n);
    };
    if (from === value) return;
    if (prefersReducedMotion()) {
      set(value);
      return;
    }
    const start = performance.now();
    let raf = window.requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, now - start) / DATA_MS);
      set(p === 1 ? value : Math.round(from + (value - from) * (1 - (1 - p) ** 4)));
      if (p < 1) raf = window.requestAnimationFrame(step);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [value]);

  return shown;
}
