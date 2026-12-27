import React from 'react';
import { STRATA_WIDTH, crestPoints, smoothLine } from '@/lib/strataShapes';

/**
 * A record: one gold vein through a layer. It sits behind what is on the layer and takes no taps.
 * With `draw` it runs in from the left once.
 */
export const GoldVein: React.FC<{ seed?: number; draw?: boolean; delayMs?: number }> = ({
  seed = 1,
  draw = false,
  delayMs = 0,
}) => (
  <svg
    aria-hidden="true"
    data-vein={draw ? 'draw' : 'still'}
    viewBox={`0 0 ${STRATA_WIDTH} 12`}
    preserveAspectRatio="none"
    className={`pointer-events-none absolute inset-x-0 top-0 w-full h-3 origin-left ${
      draw ? 'mf-pour [--from:0px] [--spread:0]' : ''
    }`}
    style={{ '--stagger': `${delayMs}ms` } as React.CSSProperties}
  >
    <path
      d={smoothLine(crestPoints(seed, 0.35).map(([x, y]) => [x, y + 6] as const))}
      fill="none"
      stroke="var(--color-pr)"
      strokeWidth="3.5"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);
