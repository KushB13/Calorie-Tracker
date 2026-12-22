import React from 'react';
import type { StrataLayer } from '@/lib/strataEngine';

const WIDTH = 430;
/** Room above the band for the crest of the top wave */
const CREST = 4;

const crest = Array.from({ length: 15 }, (_, i) => {
  const y = Math.sin(i * 0.62 + 2.2) * 1.8 + Math.sin(i * 1.3 + 4.4) * 0.9;
  return `${((i * WIDTH) / 14).toFixed(1)} ${y.toFixed(2)}`;
}).join(' L');

/**
 * The day pressed into a thin band. Every layer is the same wave filled down to the bottom, drawn
 * from the top layer to the lowest, so growing one only moves the ones above it.
 */
export const DayStrata: React.FC<{
  layers: StrataLayer[];
  targetKcal: number;
  height?: number;
}> = ({ layers, targetKcal, height = 44 }) => {
  const eaten = layers.length ? layers[layers.length - 1].topKcal : 0;
  const scale = (height - CREST) / Math.max(1, targetKcal, eaten);

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${WIDTH} ${height}`}
      preserveAspectRatio="none"
      className="block w-full"
      style={{ height }}
    >
      <g className="mf-strata-rise">
        {[...layers].reverse().map((layer) => (
          <path
            key={layer.key}
            d={`M${crest} V${height * 2} H0 Z`}
            fill={`var(--color-${layer.channel})`}
            style={{
              transform: `translateY(${(height - layer.topKcal * scale).toFixed(2)}px)`,
              transition: 'transform var(--dur-data) var(--ease-data-flow)',
            }}
          />
        ))}
      </g>
    </svg>
  );
};
