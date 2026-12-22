import React from 'react';
import type { StrataChannel } from '@/lib/strataEngine';
import { STRATA_WIDTH, crestPoints, filledBelow } from '@/lib/strataShapes';

const HEIGHT = 100;

/**
 * One meal or food cut out of the day: its macros as layers. It fills whatever box it is given,
 * so the parent sets the height.
 */
export const Seam: React.FC<{
  channels: { channel: StrataChannel; kcal: number }[];
  seed?: number;
  alt?: boolean;
  className?: string;
}> = ({ channels, seed = 0, alt = false, className = '' }) => {
  const total = channels.reduce((s, c) => s + c.kcal, 0) || 1;
  let top = 0;
  const layers = channels.map((c, i) => {
    top += c.kcal;
    return { ...c, y: 12 + (1 - top / total) * (HEIGHT - 12), seed: seed + i * 0.8 };
  });
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${STRATA_WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={`block w-full h-full ${className}`}
    >
      {layers.reverse().map((l) => (
        <path
          key={l.channel}
          d={filledBelow(crestPoints(l.seed, 1.3).map(([x, y]) => [x, y + l.y] as const), HEIGHT + 20)}
          fill={`var(--color-${l.channel}${alt ? '-alt' : ''})`}
        />
      ))}
    </svg>
  );
};
