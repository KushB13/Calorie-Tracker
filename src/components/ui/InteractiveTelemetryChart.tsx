import React, { useMemo, useRef, useState } from 'react';

export interface TelemetryDataPoint {
  date: string;
  label: string;
  primary?: number | null;
  secondary?: number | null;
  bandLow?: number | null;
  bandHigh?: number | null;
  barValue?: number | null;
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
  showConfidenceBand?: boolean;
  referenceLine?: number;
  referenceLabel?: string;
  emptyMessage?: string;
}

/**
 * Generates a smooth monotone-like cubic Bezier SVG path through valid points.
 */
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

/**
 * Custom responsive SVG telemetry chart with cubic-bezier trend curves,
 * raw scatter dots, shaded confidence bands, and pointer/touch scrubbing crosshair.
 */
export const InteractiveTelemetryChart: React.FC<InteractiveTelemetryChartProps> = ({
  data,
  height = 210,
  primaryColor = '#A78BFA',
  secondaryColor = '#00D2FF',
  barColor = '#818CF8',
  primaryLabel = 'Trend',
  secondaryLabel = 'Raw',
  barLabel = 'Volume',
  unit = '',
  secondaryUnit,
  mode = 'line',
  showScatterDots = true,
  showConfidenceBand = false,
  referenceLine,
  referenceLabel,
  emptyMessage = 'Log telemetry entries to reveal longitudinal trends.',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const width = 640;
  const pad = { top: 20, right: 18, bottom: 28, left: 48 };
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

    const effectiveVals = mode === 'bar' ? barValues : values;
    if (effectiveVals.length === 0) {
      return null;
    }

    let minVal = Math.min(...effectiveVals);
    let maxVal = Math.max(...effectiveVals);
    if (mode === 'bar') {
      minVal = Math.min(0, minVal);
    }
    const span = maxVal - minVal || Math.max(1, Math.abs(maxVal) * 0.1 || 10);
    const yMin = mode === 'bar' ? Math.min(0, minVal) : minVal - span * 0.14;
    const yMax = maxVal + span * 0.14;

    const barMax = barValues.length > 0 ? Math.max(...barValues, 1) * 1.15 : 1;

    const xAt = (idx: number) =>
      data.length <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (data.length - 1)) * plotW;
    const yAt = (v: number) => pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
    const yBarAt = (v: number) => pad.top + plotH - (v / barMax) * (plotH * 0.65);

    const primaryPts = data
      .map((d, idx) =>
        typeof d.primary === 'number' && Number.isFinite(d.primary)
          ? { idx, x: xAt(idx), y: yAt(d.primary), val: d.primary }
          : null
      )
      .filter((p): p is { idx: number; x: number; y: number; val: number } => p !== null);

    const secondaryPts = data
      .map((d, idx) =>
        typeof d.secondary === 'number' && Number.isFinite(d.secondary)
          ? { idx, x: xAt(idx), y: yAt(d.secondary), val: d.secondary }
          : null
      )
      .filter((p): p is { idx: number; x: number; y: number; val: number } => p !== null);

    // Confidence band polygon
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

    const ticks = [0, 0.33, 0.66, 1].map((t) => {
      const val = yMin + (yMax - yMin) * t;
      return { val, y: yAt(val) };
    });

    return {
      yMin,
      yMax,
      xAt,
      yAt,
      yBarAt,
      primaryPts,
      secondaryPts,
      primaryPath: buildSmoothPath(primaryPts),
      bandPath,
      ticks,
    };
  }, [data, mode, plotH, plotW, pad.left, pad.top, referenceLine, showConfidenceBand]);

  if (!computed || data.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl bg-[#161920]/60 border border-white/[0.05] text-center px-4"
        style={{ height }}
      >
        <span className="type-subtext">{emptyMessage}</span>
      </div>
    );
  }

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || data.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const ratio = Math.max(0, Math.min(1, (relX - pad.left) / plotW));
    const idx = Math.round(ratio * (data.length - 1));
    setActiveIndex(idx);
  };

  const activePoint = activeIndex !== null ? data[activeIndex] : null;
  const activeX = activeIndex !== null ? computed.xAt(activeIndex) : 0;
  const barWidth = Math.max(4, Math.min(18, (plotW / Math.max(1, data.length)) * 0.56));

  return (
    <div className="relative w-full select-none">
      {/* Live Floating Scrub Readout Pill */}
      {activePoint && (
        <div
          className="pointer-events-none absolute -top-2 z-10 px-2.5 py-1.5 rounded-lg obsidian-glass border border-white/10 shadow-lg flex items-center gap-3 text-[11px] tabular-telemetry whitespace-nowrap"
          style={{
            left: `clamp(8px, calc(${(activeX / width) * 100}% - 72px), calc(100% - 176px))`,
          }}
        >
          <span className="font-mono-telemetry text-[#8E95A2]">{activePoint.label}</span>
          {typeof activePoint.primary === 'number' && (
            <span className="font-semibold" style={{ color: primaryColor }}>
              {primaryLabel}: {activePoint.primary.toLocaleString(undefined, { maximumFractionDigits: 1 })}
              {unit}
            </span>
          )}
          {typeof activePoint.secondary === 'number' && (
            <span className="font-semibold" style={{ color: secondaryColor }}>
              {secondaryLabel}:{' '}
              {activePoint.secondary.toLocaleString(undefined, { maximumFractionDigits: 1 })}
              {secondaryUnit ?? unit}
            </span>
          )}
          {typeof activePoint.barValue === 'number' && (
            <span className="font-semibold" style={{ color: barColor }}>
              {barLabel}: {Math.round(activePoint.barValue).toLocaleString()}
              {secondaryUnit ?? unit}
            </span>
          )}
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto touch-pan-y cursor-crosshair overflow-visible"
        onMouseMove={(e) => handlePointer(e.clientX)}
        onMouseLeave={() => setActiveIndex(null)}
        onTouchStart={(e) => {
          if (e.touches[0]) handlePointer(e.touches[0].clientX);
        }}
        onTouchMove={(e) => {
          if (e.touches[0]) handlePointer(e.touches[0].clientX);
        }}
        onTouchEnd={() => setActiveIndex(null)}
        role="img"
        aria-label={`${primaryLabel} telemetry chart`}
      >
        <defs>
          <linearGradient id={`grad-${primaryLabel.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines & Y Labels */}
        {computed.ticks.map((t, i) => (
          <g key={i}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={t.y}
              y2={t.y}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 4"
            />
            <text
              x={pad.left - 8}
              y={t.y + 3.5}
              textAnchor="end"
              fill="#6B7280"
              fontSize="10"
              fontFamily="var(--font-mono)"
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
              stroke="#00D2FF"
              strokeOpacity="0.45"
              strokeDasharray="5 5"
            />
            {referenceLabel && (
              <text
                x={width - pad.right - 2}
                y={computed.yAt(referenceLine) - 5}
                textAnchor="end"
                fill="#00D2FF"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                {referenceLabel}
              </text>
            )}
          </g>
        )}

        {/* Shaded Confidence Band */}
        {computed.bandPath && (
          <path d={computed.bandPath} fill={primaryColor} fillOpacity="0.12" stroke="none" />
        )}

        {/* Bar Series (for bar or combo modes) */}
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
                fillOpacity={isActive ? 0.9 : mode === 'combo' ? 0.35 : 0.72}
              />
            );
          })}

        {/* Area Fill Under Primary Trend Curve */}
        {mode !== 'bar' && computed.primaryPts.length >= 2 && (
          <path
            d={`${computed.primaryPath} L ${computed.primaryPts[computed.primaryPts.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${computed.primaryPts[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`}
            fill={`url(#grad-${primaryLabel.replace(/\W/g, '')})`}
          />
        )}

        {/* Primary Cubic-Bezier Trend Line */}
        {mode !== 'bar' && computed.primaryPath && (
          <path
            d={computed.primaryPath}
            fill="none"
            stroke={primaryColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Secondary Raw Scatter Dots */}
        {mode !== 'bar' &&
          showScatterDots &&
          computed.secondaryPts.map((pt) => (
            <circle
              key={`dot-${pt.idx}`}
              cx={pt.x}
              cy={pt.y}
              r={activeIndex === pt.idx ? 4.5 : 2.8}
              fill={secondaryColor}
              fillOpacity={activeIndex === pt.idx ? 1 : 0.7}
              stroke="#0E1014"
              strokeWidth="1.2"
            />
          ))}

        {/* Vertical Scrub Crosshair */}
        {activeIndex !== null && (
          <g>
            <line
              x1={activeX}
              x2={activeX}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="rgba(255,255,255,0.28)"
              strokeDasharray="2 3"
            />
            {typeof data[activeIndex]?.primary === 'number' && (
              <circle
                cx={activeX}
                cy={computed.yAt(data[activeIndex].primary!)}
                r={5}
                fill={primaryColor}
                stroke="#050507"
                strokeWidth={2}
              />
            )}
          </g>
        )}

        {/* X Axis Date Labels (First, Middle, Last) */}
        {[0, Math.floor((data.length - 1) / 2), data.length - 1]
          .filter((v, i, arr) => arr.indexOf(v) === i && data[v])
          .map((idx) => (
            <text
              key={`x-${idx}`}
              x={computed.xAt(idx)}
              y={height - 6}
              textAnchor={idx === 0 ? 'start' : idx === data.length - 1 ? 'end' : 'middle'}
              fill="#6B7280"
              fontSize="10"
              fontFamily="var(--font-mono)"
            >
              {data[idx].label}
            </text>
          ))}
      </svg>
    </div>
  );
};
