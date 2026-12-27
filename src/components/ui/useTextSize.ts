import { useSyncExternalStore } from 'react';

/** Same line as the `big` variant in src/index.css */
const LARGE = '(width < 19rem)';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(LARGE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const isLarge = () => window.matchMedia(LARGE).matches;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/** For drawings that place words themselves: is the text large, and how much bigger than usual. */
export function useTextSize(): { large: boolean; textScale: number } {
  const large = useSyncExternalStore(subscribe, isLarge, () => false);
  const textScale = useSyncExternalStore(subscribe, rem, () => 16) / 16;
  return { large, textScale };
}

/** Charts scale with their box, so their axis words need their own size. */
export function useAxisScale(): number {
  const { large, textScale } = useTextSize();
  return large ? 1.6 : Math.min(1.6, Math.max(1, textScale));
}
