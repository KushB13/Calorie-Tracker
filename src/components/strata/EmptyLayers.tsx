import React from 'react';
import { STRATA_WIDTH, crestPoints, filledBelow, smoothLine } from '@/lib/strataShapes';

const HEIGHT = 200;

/** Nothing logged yet: dotted outlines where the layers will go. Fills the box it is put in. */
export const EmptyLayers: React.FC<{ layers?: number }> = ({ layers = 3 }) => (
  <svg
    aria-hidden="true"
    data-testid="empty-layers"
    viewBox={`0 0 ${STRATA_WIDTH} ${HEIGHT}`}
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-0 w-full h-full"
  >
    {Array.from({ length: layers }, (_, i) => {
      const crest = crestPoints(1.7 + i * 1.9, 1).map(
        ([x, y]) => [x, y + 20 + (i / layers) * (HEIGHT - 20)] as const
      );
      return (
        <g key={i}>
          <path d={filledBelow(crest, HEIGHT)} fill="var(--color-ink)" fillOpacity="0.035" />
          <path
            d={smoothLine(crest)}
            fill="none"
            stroke="var(--color-ink-dim)"
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      );
    })}
  </svg>
);
