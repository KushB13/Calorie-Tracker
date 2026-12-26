import { useEffect, useState } from 'react';
import { MOTION_MS } from '@/lib/motion';
import { prefersReducedMotion } from '@/utils/a11y';

/** Keeps something mounted just long enough to animate away after `open` turns false. */
export function useExitPresence(open: boolean): boolean {
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open) {
      setPresent(true);
      return;
    }
    const id = window.setTimeout(() => setPresent(false), prefersReducedMotion() ? 0 : MOTION_MS.sheetExit);
    return () => window.clearTimeout(id);
  }, [open]);
  return open || present;
}
