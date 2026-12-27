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

/** Settle, for things the page moves by itself: `el` starts `dy` away and comes to rest. */
export function settleFrom(el: HTMLElement, dy: number): void {
  if (!dy || prefersReducedMotion() || typeof el.animate !== 'function') return;
  // Added on top of a move that is still going, so a second change carries on from there
  el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
    duration: MOTION_MS.data,
    easing: EASE_DATA_FLOW,
    composite: 'add',
  });
}

/** A layer that was `before` high and is now `after` high gets thicker or thinner from its top edge. */
export function thickenFrom(el: HTMLElement, before: number, after: number): void {
  if (before === after || after <= 0 || prefersReducedMotion() || typeof el.animate !== 'function') return;
  const now = /matrix\([^,]+,[^,]+,[^,]+, ?([\d.]+)/.exec(getComputedStyle(el).transform);
  const from = (before * (now ? Number(now[1]) : 1)) / after;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(
    [
      { transformOrigin: '0 0', transform: `scaleY(${from})` },
      { transformOrigin: '0 0', transform: 'none' },
    ],
    { duration: MOTION_MS.data, easing: EASE_DATA_FLOW }
  );
}
