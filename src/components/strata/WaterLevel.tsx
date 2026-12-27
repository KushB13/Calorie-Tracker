import React from 'react';
import { STRATA_WIDTH, crestPoints, filledBelow } from '@/lib/strataShapes';

/** Water that rises to `pct` of the box it is given. */
export const WaterLevel: React.FC<{ pct: number }> = ({ pct }) => (
  <svg
    aria-hidden="true"
    viewBox={`0 0 ${STRATA_WIDTH} 100`}
    preserveAspectRatio="none"
    className="absolute inset-0 w-full h-full"
  >
    <path
      d={filledBelow(crestPoints(1.1, 0.7), 130)}
      className="mf-settle"
      fill="var(--color-water)"
      style={{ transform: `translateY(${(96 - Math.min(100, pct) * 0.9).toFixed(1)}px)` }}
    />
  </svg>
);
