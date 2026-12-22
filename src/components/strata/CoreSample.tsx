import React from 'react';
import { splitIntoChannels } from '@/lib/strataEngine';

/** A food as a small core cut from the day: you can see what it is made of before reading it. */
export const CoreSample: React.FC<{
  item: { calories: number; proteinG: number; carbsG: number; fatG: number };
  size?: number;
}> = ({ item, size = 40 }) => {
  const channels = splitIntoChannels([item]);
  const total = channels.reduce((s, c) => s + c.kcal, 0) || 1;
  let top = 0;
  const layers = channels.map((c, i) => {
    top += c.kcal;
    return { ...c, y: 40 - (top / total) * 40, i };
  });
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      className="shrink-0 rounded-[11px] bg-ink/12"
    >
      {layers.reverse().map((l) => (
        <path
          key={l.channel}
          d={
            l === layers[0]
              ? 'M0 0H40V44H0Z'
              : `M0 ${l.y.toFixed(1)}q10 ${l.i % 2 ? -5 : 5} 20 0t20 0V44H0Z`
          }
          fill={`var(--color-${l.channel})`}
        />
      ))}
    </svg>
  );
};
