import React from 'react';

export interface SegmentedProgressBarProps {
  label: string;
  value: number;
  target: number;
  unit?: string;
  color: string;
  segments?: number;
  compact?: boolean;
  sublabel?: string;
}

/**
 * Multi-segment horizontal telemetry bar with adherence-neutral overflow handling.
 * Overflow renders in calm muted slate-cyan (#334155 / #475569) with neutral +delta telemetry.
 */
export const SegmentedProgressBar: React.FC<SegmentedProgressBarProps> = ({
  label,
  value,
  target,
  unit = 'g',
  color,
  segments = 4,
  compact = false,
  sublabel,
}) => {
  const safeTarget = Math.max(1, target);
  const rawPct = (value / safeTarget) * 100;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  const isOver = value > target;
  const overflowAmount = Math.round(value - target);
  const overflowBarPct = isOver ? Math.min(35, ((value - target) / safeTarget) * 100) : 0;

  return (
    <div className="w-full">
      <div className={`flex items-baseline justify-between gap-2 ${compact ? 'mb-1' : 'mb-1.5'}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
          <span className="text-[13px] font-medium text-[#E5E7EB] truncate">{label}</span>
          {sublabel && <span className="text-[11px] text-[#6B7280] truncate">{sublabel}</span>}
        </div>
        <div className="flex items-baseline gap-1.5 shrink-0 tabular-telemetry">
          <span className="text-[13px] font-semibold text-[#F3F4F6]">
            {Math.round(value).toLocaleString()}
          </span>
          <span className="text-[11px] text-[#6B7280]">
            / {Math.round(target).toLocaleString()}
            {unit}
          </span>
          {isOver && (
            <span className="text-[11px] font-mono-telemetry px-1.5 py-0.5 rounded-md bg-[#334155]/70 text-[#94A3B8] border border-[#475569]/60">
              +{overflowAmount}
              {unit}
            </span>
          )}
        </div>
      </div>

      {/* Segmented Track */}
      <div
        className={`relative w-full ${compact ? 'h-1.5' : 'h-2'} rounded-full bg-[#161920] overflow-hidden border border-white/[0.04]`}
      >
        {/* Base Fill */}
        <div
          className="h-full rounded-full transition-all duration-400"
          style={{
            width: `${isOver ? Math.max(65, 100 - overflowBarPct) : clampedPct}%`,
            backgroundColor: color,
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />

        {/* Adherence-Neutral Overflow Segment (#334155 / #475569) */}
        {isOver && (
          <div
            className="absolute top-0 right-0 h-full rounded-r-full transition-all duration-400"
            style={{
              width: `${overflowBarPct}%`,
              background: 'linear-gradient(90deg, #334155, #475569)',
            }}
          />
        )}

        {/* Crisp Segment Dividers */}
        {segments > 1 && (
          <div className="pointer-events-none absolute inset-0 flex justify-between">
            {Array.from({ length: segments - 1 }).map((_, idx) => (
              <div
                key={idx}
                className="h-full w-[1.5px] bg-[#0E1014]/85"
                style={{
                  marginLeft: idx === 0 ? `${100 / segments}%` : undefined,
                  position: 'absolute',
                  left: `${((idx + 1) / segments) * 100}%`,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
