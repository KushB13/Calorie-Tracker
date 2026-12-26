import { prefersReducedMotion } from '@/utils/a11y';

/** The times and curve in tokens.css, for motion that has to run in code. A test keeps them equal. */
export const MOTION_MS = { ui: 240, sheet: 420, sheetExit: 200, data: 700 } as const;
export const EASE_DATA_FLOW = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** What a number shows part-way from one value to the next. */
export function countAt(from: number, to: number, elapsedMs: number): number {
  const p = Math.min(1, Math.max(0, elapsedMs) / MOTION_MS.data);
  return p === 1 ? to : Math.round(from + (to - from) * (1 - (1 - p) ** 4));
}

type Box = Pick<DOMRect, 'left' | 'top' | 'width'>;

export function openFrames(from: Box, to: Box): Keyframe[] {
  const scale = to.width > 0 ? Math.min(1, from.width / to.width) : 1;
  return [
    {
      transformOrigin: '0 0',
      transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`,
      opacity: 0,
    },
    { transformOrigin: '0 0', transform: 'none', opacity: 1 },
  ];
}

/**
 * Open, the fifth move: `el` grows out of the place that was tapped. It holds nothing once it
 * ends (LL-002). Reversing the animation it returns closes `el` back into that place.
 */
export function openFrom(el: HTMLElement, origin: Box): Animation | null {
  if (prefersReducedMotion() || typeof el.animate !== 'function') return null;
  return el.animate(openFrames(origin, el.getBoundingClientRect()), {
    duration: MOTION_MS.sheet,
    easing: EASE_DATA_FLOW,
  });
}
