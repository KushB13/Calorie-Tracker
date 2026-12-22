import React, { useMemo } from 'react';
import { filledBelow, smoothLine, type Point } from '@/lib/strataShapes';

/** A small trend drawn as a landscape: the line is the skyline and the ground below is filled. */
export const Ridge: React.FC<{
  values: number[];
  /** Token name, such as `trend` */
  color: string;
  className?: string;
}> = ({ values, color, className = 'w-24 h-10' }) => {
  const points = useMemo<Point[]>(() => {
    if (values.length === 0) return [];
    const min = Math.min(...values);
    const span = Math.max(...values) - min || 1;
    const y = (v: number) => 24 - ((v - min) / span) * 18;
    if (values.length === 1) return [[0, 16], [100, 16]];
    return values.map((v, i) => [(i / (values.length - 1)) * 100, y(v)] as const);
  }, [values]);

  if (points.length === 0) return <span className={className} />;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      className={`${className} block rounded-[8px] overflow-hidden`}
    >
      <path d={filledBelow(points, 40)} fill={`var(--color-${color})`} fillOpacity="0.35" />
      <path
        d={smoothLine(points)}
        fill="none"
        stroke={`var(--color-${color})`}
        strokeWidth="2.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};
