import React, { useId, useMemo, useRef, useState } from 'react';
import { useAxisScale } from '@/components/ui/useTextSize';
import { EmptyLayers } from '@/components/strata/EmptyLayers';
import { between } from '@/lib/strataShapes';
import { computeNextChartIndex } from '@/utils/a11y';

export interface TelemetryDataPoint {
  date: string;
  label: string;
  primary?: number | null;
  secondary?: number | null;
  bandLow?: number | null;
  bandHigh?: number | null;
  barValue?: number | null;
  isHolding?: boolean;
}

export interface InteractiveTelemetryChartProps {
  data: TelemetryDataPoint[];
  height?: number;
  primaryColor?: string;
  secondaryColor?: string;
  barColor?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  barLabel?: string;
  unit?: string;
  secondaryUnit?: string;
  mode?: 'line' | 'bar' | 'combo';
  showScatterDots?: boolean;
  secondaryAsLine?: boolean;
  yAxisRight?: boolean;
  showConfidenceBand?: boolean;
  referenceLine?: number;
  referenceLabel?: string;
  emptyMessage?: string;
  yAxisPaddingMode?: 'auto' | 'wide';
  secondaryDashed?: boolean;
  hidePrimaryLine?: boolean;
  barsSharePrimaryScale?: boolean;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** Rock under the skyline, top to bottom: one solid seam, then two quieter ones. */
const ROCK = [
  { from: 0, to: 26, opacity: 1 },
  { from: 26, to: 64, opacity: 0.55 },
  { from: 64, to: 400, opacity: 0.28 },
];

/** A trend you can drag a finger along. Runs to the left edge of the screen; values sit on the right. */
export const InteractiveTelemetryChart: React.FC<InteractiveTelemetryChartProps> = ({
  data,
  height = 200,
  primaryColor = 'var(--color-trend)',
  secondaryColor = 'var(--color-scale-raw)',
  barColor = 'var(--color-calories)',
  primaryLabel = 'Trend',
  secondaryLabel = 'Scale',
  barLabel = 'Volume',
  unit = '',
  secondaryUnit,
  mode = 'line',
  showScatterDots = false,
  secondaryAsLine = false,
  yAxisRight = true,
  showConfidenceBand = false,
  referenceLine,
  referenceLabel,
  emptyMessage = 'Nothing to draw yet. It fills in as you log.',
  yAxisPaddingMode = 'auto',
  secondaryDashed = false,
  hidePrimaryLine = false,
  barsSharePrimaryScale = false,
}) => {
  const clipId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const width = 400;
  // viewBox renders at ~330–390px on a mobile frame, so 14.5 viewBox units ≈ 12px+ on screen
  // (docs/design.md 12px anti-squint floor).
  const axisScale = useAxisScale();
  const AXIS_FONT = 14.5 * axisScale;
  const pad = yAxisRight
    ? { top: 20, right: 54 * axisScale, bottom: 30 * axisScale, left: mode === 'line' ? 0 : 20 }
    : { top: 20, right: 0, bottom: 30 * axisScale, left: 54 * axisScale };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const computed = useMemo(() => {
    const values: number[] = [];
    const barValues: number[] = [];
    for (const d of data) {
      if (typeof d.primary === 'number' && Number.isFinite(d.primary)) values.push(d.primary);
      if (typeof d.secondary === 'number' && Number.isFinite(d.secondary)) values.push(d.secondary);
      if (showConfidenceBand && typeof d.bandLow === 'number') values.push(d.bandLow);
      if (showConfidenceBand && typeof d.bandHigh === 'number') values.push(d.bandHigh);
      if (typeof d.barValue === 'number' && Number.isFinite(d.barValue)) barValues.push(d.barValue);
    }
    if (typeof referenceLine === 'number' && Number.isFinite(referenceLine)) {
      values.push(referenceLine);
    }

    const effectiveVals =
      mode === 'bar'
        ? barValues
        : barsSharePrimaryScale
          ? [...values, ...barValues]
          : values;
    if (effectiveVals.length === 0) return null;

    let minVal = Math.min(...effectiveVals);
    let maxVal = Math.max(...effectiveVals);
    if (mode === 'bar' || barsSharePrimaryScale) minVal = Math.min(0, minVal);

    const span = maxVal - minVal || Math.max(1, Math.abs(maxVal) * 0.08 || 5);
    const padAmount =
      yAxisPaddingMode === 'wide' ? Math.max(span * 0.45, Math.abs(maxVal) * 0.04) : span * 0.16;
    const yMin = mode === 'bar' || barsSharePrimaryScale ? Math.min(0, minVal) : minVal - padAmount;
    const yMax = maxVal + padAmount;
    const barMax = barValues.length > 0 ? Math.max(...barValues, 1) * 1.15 : 1;

    const xAt = (idx: number) =>
      data.length <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (data.length - 1)) * plotW;
    const yAt = (v: number) => pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
    const yBarAt = (v: number) =>
      barsSharePrimaryScale ? yAt(v) : pad.top + plotH - (v / barMax) * (plotH * 0.62);

    const primaryPts = data
      .map((d, idx) =>
        typeof d.primary === 'number' && Number.isFinite(d.primary)
          ? { idx, x: xAt(idx), y: yAt(d.primary), val: d.primary, isHolding: d.isHolding === true }
          : null
      )
      .filter(
        (p): p is { idx: number; x: number; y: number; val: number; isHolding: boolean } =>
          p !== null
      );

    const secondaryPts = data
      .map((d, idx) =>
        typeof d.secondary === 'number' && Number.isFinite(d.secondary)
          ? { idx, x: xAt(idx), y: yAt(d.secondary), val: d.secondary }
          : null
      )
      .filter((p): p is { idx: number; x: number; y: number; val: number } => p !== null);

    let bandPath = '';
    if (showConfidenceBand) {
      const upper: string[] = [];
      const lower: string[] = [];
      data.forEach((d, idx) => {
        if (typeof d.bandHigh === 'number' && typeof d.bandLow === 'number') {
          const x = xAt(idx).toFixed(1);
          upper.push(`${x},${yAt(d.bandHigh).toFixed(1)}`);
          lower.unshift(`${x},${yAt(d.bandLow).toFixed(1)}`);
        }
      });
      if (upper.length >= 2) {
        bandPath = `M ${upper.join(' L ')} L ${lower.join(' L ')} Z`;
      }
    }

    const ticks = [0, 0.5, 1].map((t) => {
      const val = yMin + (yMax - yMin) * t;
      return { val, y: yAt(val) };
    });

    return {
      xAt,
      yAt,
      yBarAt,
      primaryPts,
      secondaryPts,
      primaryPath: buildSmoothPath(primaryPts),
      secondaryPath: buildSmoothPath(secondaryPts),
      bandPath,
      ticks,
    };
  }, [data, mode, plotH, plotW, pad.left, pad.top, referenceLine, showConfidenceBand, yAxisPaddingMode, barsSharePrimaryScale]);

  if (!computed || data.length === 0) {
    return (
      <div className="relative flex flex-col" style={{ minHeight: height }}>
        <p className="type-subtext px-5 pt-2 pb-4">{emptyMessage}</p>
        <div className="relative flex-1 min-h-24">
          <EmptyLayers />
        </div>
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

  const skyline = (depth: number) => computed.primaryPts.map((p) => [p.x, p.y + depth] as const);
  const activePoint = activeIndex !== null ? data[activeIndex] : null;
  const activeX = activeIndex !== null ? computed.xAt(activeIndex) : 0;
  const barWidth = Math.max(5, Math.min(14, (plotW / Math.max(1, data.length)) * 0.52));

  return (
    <div className="relative w-full select-none">
      {activePoint && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute -top-2 z-10 px-2.5 py-1.5 rounded-[12px] bg-ink text-on-ink flex items-center gap-2.5 text-[0.875rem] nums whitespace-nowrap"
          style={{
            left: `clamp(6px, calc(${(activeX / width) * 100}% - 68px), calc(100% - 172px))`,
          }}
        >
          <span className="text-on-ink-dim">{activePoint.label}</span>
          {typeof activePoint.primary === 'number' && (
            <span className="font-bold">
              {activePoint.primary.toLocaleString(undefined, { maximumFractionDigits: 1 })}
              {unit}
            </span>
          )}
          {typeof activePoint.secondary === 'number' && (
            <span className="font-medium">
              {secondaryLabel}:{' '}
              {activePoint.secondary.toLocaleString(undefined, { maximumFractionDigits: 1 })}
              {secondaryUnit ?? unit}
            </span>
          )}
          {typeof activePoint.barValue === 'number' && activePoint.barValue > 0 && (
            <span className="font-medium">
              {barLabel}: {Math.round(activePoint.barValue).toLocaleString()}
              {secondaryUnit ?? unit}
            </span>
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
        aria-label={`${primaryLabel} chart`}
      >
        <clipPath id={clipId}>
          <rect x="0" y="0" width={width} height={pad.top + plotH} />
        </clipPath>

        {/* Horizontal Gridlines & Y Labels */}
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
              x={yAxisRight ? width - pad.right + 7 : pad.left - 8}
              y={t.y + 5}
              textAnchor={yAxisRight ? 'start' : 'end'}
              fill="var(--color-ink-dim)"
              fontSize={AXIS_FONT}
              fontWeight="500"
              fontFamily="var(--font-sans)"
              style={{ fontVariantNumeric: 'lining-nums' }}
            >
              {Math.abs(t.val) >= 10000
                ? `${(t.val / 1000).toFixed(1)}k`
                : Math.abs(t.val) >= 100
                  ? Math.round(t.val).toLocaleString()
                  : Number.isInteger(t.val)
                    ? t.val
                    : t.val.toFixed(1)}
            </text>
          </g>
        ))}

        {/* Reference Target Line */}
        {typeof referenceLine === 'number' && Number.isFinite(referenceLine) && (
          <g>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={computed.yAt(referenceLine)}
              y2={computed.yAt(referenceLine)}
              stroke="var(--color-calories)"
              strokeOpacity="0.5"
              strokeDasharray="4 4"
            />
            {referenceLabel && (
              <text
                x={width - pad.right - 2}
                y={computed.yAt(referenceLine) - 4}
                textAnchor="end"
                fill="var(--color-calories)"
                fontSize={AXIS_FONT}
                fontWeight="600"
                fontFamily="var(--font-sans)"
                style={{ fontVariantNumeric: 'lining-nums' }}
              >
                {referenceLabel}
              </text>
            )}
          </g>
        )}

        {/* Bar Series */}
        {(mode === 'bar' || mode === 'combo') &&
          data.map((d, idx) => {
            if (typeof d.barValue !== 'number' || d.barValue <= 0) return null;
            const cx = computed.xAt(idx);
            const yTop = mode === 'bar' ? computed.yAt(d.barValue) : computed.yBarAt(d.barValue);
            const h = Math.max(2, pad.top + plotH - yTop);
            const isActive = activeIndex === idx;
            return (
              <rect
                key={`bar-${idx}`}
                x={cx - barWidth / 2}
                y={yTop}
                width={barWidth}
                height={h}
                rx={3}
                fill={barColor}
                fillOpacity={isActive ? 0.98 : barsSharePrimaryScale ? 0.88 : mode === 'combo' ? 0.42 : 0.85}
              />
            );
          })}

        {/* The trend as a landscape: the values are the skyline, the rock below is layered */}
        {mode !== 'bar' && !hidePrimaryLine && computed.primaryPts.length > 0 && (
          <g className="mf-rise">
            {mode === 'line' &&
              ROCK.map(({ from, to, opacity }) => (
                <path
                  key={from}
                  d={between(skyline(from), skyline(to))}
                  clipPath={`url(#${clipId})`}
                  fill={primaryColor}
                  fillOpacity={opacity}
                />
              ))}
            <path
              d={computed.primaryPath}
              fill="none"
              stroke={primaryColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {computed.primaryPts
              .filter((pt, idx) => pt.idx === activeIndex || idx === computed.primaryPts.length - 1)
              .map((pt) => (
                <circle
                  key={`node-${pt.idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="6"
                  fill="var(--color-ink)"
                  stroke="var(--color-canvas)"
                  strokeWidth="3"
                />
              ))}
          </g>
        )}

        {/* Secondary Raw Scale Line (deep purple curve behind Trend Weight or dashed Expenditure target) */}
        {mode !== 'bar' && secondaryAsLine && computed.secondaryPath && (
          <path
            d={computed.secondaryPath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2"
            strokeDasharray={secondaryDashed ? '4 4' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.9"
          />
        )}

        {/* How sure the estimate is: the real value sits somewhere in this lighter band */}
        {computed.bandPath && <path d={computed.bandPath} fill="var(--color-ink)" fillOpacity="0.2" />}

        {/* Optional Secondary Scatter Dots */}
        {mode !== 'bar' &&
          showScatterDots &&
          !secondaryAsLine &&
          computed.secondaryPts.map((pt) => (
            <circle
              key={`dot-${pt.idx}`}
              cx={pt.x}
              cy={pt.y}
              r={activeIndex === pt.idx ? 4 : 2.5}
              fill={secondaryColor}
              fillOpacity={0.85}
            />
          ))}

        {/* Scrub Crosshair */}
        {activeIndex !== null && (
          <line
            x1={activeX}
            x2={activeX}
            y1={pad.top}
            y2={pad.top + plotH}
            stroke="var(--color-ink-faint)"
            strokeDasharray="2 3"
          />
        )}

        {/* X Axis Date Labels */}
        {[0, Math.floor((data.length - 1) / 3), Math.floor(((data.length - 1) * 2) / 3), data.length - 1]
          .filter((v, i, arr) => arr.indexOf(v) === i && data[v])
          // Large words only have room for the first and last day
          .filter((v) => axisScale === 1 || v === 0 || v === data.length - 1)
          .map((idx) => (
            <text
              key={`x-${idx}`}
              x={idx === 0 && yAxisRight ? 20 : computed.xAt(idx)}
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
