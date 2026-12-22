import React, { useMemo, useRef, useState } from 'react';
import { computeNextChartIndex } from '@/utils/a11y';
import type { NutritionStackedPoint } from '@/lib/analyticsEngine';

export interface NutritionStackedChartProps {
  data: NutritionStackedPoint[];
  height?: number;
}

/**
 * 30-day stacked vertical bar chart (docs/design.md §8 NUTRITION):
 * bottom-to-top Carbs -> Fat -> Protein -> Quick-Add.
 */
export const NutritionStackedChart: React.FC<NutritionStackedChartProps> = ({
  data,
  height = 210,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const width = 400;
  const AXIS_FONT = 14.5;
  const pad = { top: 20, right: 52, bottom: 30, left: 12 };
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
    const hAt = (kcal: number) => (kcal / yMax) * plotH;
    const hasAny = totals.some((v) => v > 0);
    return { yMax, ticks, xAt, hAt, hasAny };
  }, [data, plotH, plotW, pad.left, pad.top]);

  if (data.length === 0 || !computed.hasAny) {
    return (
      <div
        className="flex items-center justify-center rounded-xl bg-canvas border border-hairline text-center px-4"
        style={{ height }}
      >
        <span className="text-[13px] text-ink-dim">
          Log meals to view stacked nutrition energy breakdown.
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
  const barWidth = Math.max(4.5, Math.min(20, (plotW / Math.max(1, data.length)) * 0.62));

  return (
    <div className="relative w-full select-none">
      {activePoint && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute -top-2 z-10 max-w-[calc(100%-12px)] px-2.5 py-1.5 rounded-lg bg-surface-inset/95 border border-edge-strong shadow-lg flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] nums"
          style={
            activeX < width / 2
              ? { left: '6px' }
              : { right: '6px' }
          }
        >
          <span className="text-ink-dim">{activePoint.label}</span>
          <span className="text-ink font-semibold">{activePoint.totalKcal} kcal</span>
          <span className="text-carbs">C {activePoint.carbsKcal}</span>
          <span className="text-fat">F {activePoint.fatKcal}</span>
          <span className="text-protein">P {activePoint.proteinKcal}</span>
          {activePoint.quickAddKcal > 0 && (
            <span className="text-calories">QA {activePoint.quickAddKcal}</span>
          )}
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
              style={{ fontVariantNumeric: 'tabular-nums lining-nums' }}
            >
              {t.val >= 1000 ? `${(t.val / 1000).toFixed(1)}k` : t.val}
            </text>
          </g>
        ))}

        {data.map((d, idx) => {
          const cx = computed.xAt(idx);
          const baseline = pad.top + plotH;
          const hCarbs = computed.hAt(d.carbsKcal);
          const hFat = computed.hAt(d.fatKcal);
          const hProt = computed.hAt(d.proteinKcal);
          const hQuick = computed.hAt(d.quickAddKcal);

          const yCarbs = baseline - hCarbs;
          const yFat = yCarbs - hFat;
          const yProt = yFat - hProt;
          const yQuick = yProt - hQuick;
          const opacity = activeIndex === null || activeIndex === idx ? 0.92 : 0.45;

          return (
            <g key={`${d.date}-${idx}`} opacity={opacity}>
              {hCarbs > 0 && (
                <rect x={cx - barWidth / 2} y={yCarbs} width={barWidth} height={hCarbs} fill="var(--color-carbs)" />
              )}
              {hFat > 0 && (
                <rect x={cx - barWidth / 2} y={yFat} width={barWidth} height={hFat} fill="var(--color-fat)" />
              )}
              {hProt > 0 && (
                <rect x={cx - barWidth / 2} y={yProt} width={barWidth} height={hProt} fill="var(--color-protein)" />
              )}
              {hQuick > 0 && (
                <rect x={cx - barWidth / 2} y={yQuick} width={barWidth} height={hQuick} fill="var(--color-calories)" />
              )}
            </g>
          );
        })}

        {[0, Math.floor((data.length - 1) / 3), Math.floor(((data.length - 1) * 2) / 3), data.length - 1]
          .filter((v, i, arr) => arr.indexOf(v) === i && data[v])
          .map((idx) => (
            <text
              key={`nx-${idx}`}
              x={computed.xAt(idx)}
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
