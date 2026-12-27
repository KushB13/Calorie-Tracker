import { useSyncExternalStore } from 'react';
import { onTextSizeChange, textSize } from '@/lib/textSize';

/** For drawings that place words themselves: is the text large, and how much bigger than usual. */
export const useTextSize = () => useSyncExternalStore(onTextSizeChange, textSize, textSize);

/** Charts scale with their box, so their axis words need their own size. */
export function useAxisScale(): number {
  const { large, textScale } = useTextSize();
  return large ? 1.6 : Math.min(1.6, Math.max(1, textScale));
}
