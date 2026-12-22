import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/utils/a11y';

/** Matches --dur-sheet-exit in tokens.css */
const EXIT_MS = 200;

/** Keeps something mounted just long enough to animate away after `open` turns false. */
export function useExitPresence(open: boolean): boolean {
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open) {
      setPresent(true);
      return;
    }
    const id = window.setTimeout(() => setPresent(false), prefersReducedMotion() ? 0 : EXIT_MS);
    return () => window.clearTimeout(id);
  }, [open]);
  return open || present;
}
