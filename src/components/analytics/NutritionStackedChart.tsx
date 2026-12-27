import React, { useId, useMemo, useRef, useState } from 'react';
import { useAxisScale } from '@/components/ui/useTextSize';
import { between, type Point } from '@/lib/strataShapes';
import { computeNextChartIndex } from '@/utils/a11y';
import type { NutritionStackedPoint } from '@/lib/analyticsEngine';

export interface NutritionStackedChartProps {
  data: NutritionStackedPoint[];
  height?: number;
}

/** What you ate over time, as one run of layers: carbs at the bottom, then fat, protein and quick adds. */
export const NutritionStackedChart: React.FC<NutritionStackedChartProps> = ({
  data,
  height = 210,
}) => {
  const clipId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const width = 400;
  const axisScale = useAxisScale();
  const AXIS_FONT = 14.5 * axisScale;
  const pad = { top: 20, right: 54 * axisScale, bottom: 30 * axisScale, left: 0 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const computed = useMemo(() => {
    const totals = data.map(
      (d) => d.carbsKcal + d.fatKcal + d.proteinKcal + d.quickAddKcal
    );
    const maxStack = Math.max(...totals, 100);
    const yMax = Math.ceil((maxStack * 1.15) / 100) * 100;
    const ticks = [0, 0.5, 1].map((t) => {
      const val = Math.round(yMax * t);
      return { val, y: pad.top + plotH - t * plotH };
    });
    const xAt = (idx: number) =>
      data.length <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (data.length - 1)) * plotW;
    // Each layer stands on the one below; a day without food is a dip to the ground
    const values = {
      carbs: data.map((d) => d.carbsKcal),
      fat: data.map((d) => d.fatKcal),
      protein: data.map((d) => d.proteinKcal),
      calories: data.map((d) => d.quickAddKcal),
    };
    const base = data.map(() => 0);
    const crest = (): Point[] => {
      const pts = base.map((kcal, i) => [xAt(i), pad.top + plotH - (kcal / yMax) * plotH] as const);
      return pts.length === 1 ? [[pad.left, pts[0][1]], [pad.left + plotW, pts[0][1]]] : pts;
    };
    const layers = Object.entries(values).map(([id, kcals]) => {
      const bottom = crest();
      kcals.forEach((k, i) => (base[i] += k));
      return { id, d: between(crest(), bottom) };
    });
    const hasAny = totals.some((v) => v > 0);
    return { ticks, xAt, layers, hasAny };
  }, [data, plotH, plotW, pad.left, pad.top]);

  if (data.length === 0 || !computed.hasAny) {
    return (
      <div
        className="flex items-center justify-center text-center px-8"
        style={{ height }}
      >
        <span className="text-[0.9375rem] text-ink-dim">
          Log a meal and it shows up here.
        </span>
      </div>
    );
  }

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || data.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (relX - pad.left) / plotW));
    setActiveIndex(Math.round(ratio * (data.length - 1)));
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    const next = computeNextChartIndex(activeIndex, data.length, e.key);
    if (next === null) return;
    e.preventDefault();
    setActiveIndex(next === 'clear' ? null : next);
  };

  const activePoint = activeIndex !== null ? data[activeIndex] : null;
  const activeX = activeIndex !== null ? computed.xAt(activeIndex) : 0;

  return (
    <div className="relative w-full select-none">
      {activePoint && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute -top-2 z-10 max-w-[calc(100%-12px)] px-3 py-2 rounded-[12px] bg-ink text-on-ink flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[0.875rem] nums"
          style={
            activeX < width / 2
              ? { left: '6px' }
              : { right: '6px' }
          }
        >
          <span className="text-on-ink-dim">{activePoint.label}</span>
          <span className="font-bold">{activePoint.totalKcal} calories</span>
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        tabIndex={0}
        className="w-full h-auto touch-pan-y cursor-crosshair overflow-visible focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/40 rounded-lg"
        onPointerDown={(e) => handlePointer(e.clientX)}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons > 0) handlePointer(e.clientX);
        }}
        onPointerLeave={() => setActiveIndex(null)}
        onPointerCancel={() => setActiveIndex(null)}
        onBlur={() => setActiveIndex(null)}
        onKeyDown={handleKeyDown}
        role="img"
        aria-label="Nutrition stacked bars chart"
      >
        {computed.ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={t.y}
              y2={t.y}
              stroke="var(--color-hairline)"
              strokeDasharray="2 3"
            />
            <text
              x={width - pad.right + 7}
              y={t.y + 5}
              textAnchor="start"
              fill="var(--color-ink-dim)"
              fontSize={AXIS_FONT}
              fontWeight="500"
              fontFamily="var(--font-sans)"
              style={{ fontVariantNumeric: 'lining-nums' }}
            >
              {t.val >= 1000 ? `${(t.val / 1000).toFixed(1)}k` : t.val}
            </text>
          </g>
        ))}

        <clipPath id={clipId}>
          <rect x="0" y="0" width={width} height={pad.top + plotH} />
        </clipPath>
        <g clipPath={`url(#${clipId})`}>
          {computed.layers.map((layer) => (
            <path key={layer.id} d={layer.d} fill={`var(--color-${layer.id})`} />
          ))}
        </g>
        {activeIndex !== null && (
          <line
            x1={activeX}
            x2={activeX}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="var(--color-ink)"
            strokeWidth="2"
          />
        )}

        {[0, Math.floor((data.length - 1) / 3), Math.floor(((data.length - 1) * 2) / 3), data.length - 1]
          .filter((v, i, arr) => arr.indexOf(v) === i && data[v])
          // Large words only have room for the first and last day
          .filter((v) => axisScale === 1 || v === 0 || v === data.length - 1)
          .map((idx) => (
            <text
              key={`nx-${idx}`}
              x={idx === 0 ? 20 : computed.xAt(idx)}
              y={height - 6}
              textAnchor={idx === 0 ? 'start' : idx === data.length - 1 ? 'end' : 'middle'}
              fill="var(--color-ink-dim)"
              fontSize={AXIS_FONT}
              fontWeight="500"
              fontFamily="var(--font-sans)"
            >
              {data[idx].label}
            </text>
          ))}
      </svg>
    </div>
  );
};
