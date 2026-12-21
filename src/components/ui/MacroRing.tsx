import React from 'react';

export interface MacroRingProps {
  value: number;
  target: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  unit?: string;
  showRemaining?: boolean;
  className?: string;
}

/**
 * Animated circular SVG telemetry ring with adherence-neutral overflow.
 * When value > target, the excess arc renders in calm muted slate-cyan (#475569 / #334155)
 * with neutral "+value" telemetry — never red warning colors.
 */
export const MacroRing: React.FC<MacroRingProps> = ({
  value,
  target,
  size = 136,
  strokeWidth = 10,
  color = 'var(--color-calories)',
  label = 'Remaining',
  unit = 'kcal',
  showRemaining = true,
  className = '',
}) => {
  const safeTarget = Math.max(1, target);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const baseRatio = Math.min(1, Math.max(0, value / safeTarget));
  const overflowRatio = value > safeTarget ? Math.min(1, (value - safeTarget) / safeTarget) : 0;

  const baseOffset = circumference * (1 - baseRatio);
  const overflowOffset = circumference * (1 - overflowRatio);

  const delta = Math.round(target - value);
  const isOver = value > target;
  const centerPrimary = showRemaining
    ? isOver
      ? `+${Math.abs(delta).toLocaleString()}`
      : Math.max(0, delta).toLocaleString()
    : Math.round(value).toLocaleString();

  const centerSub = showRemaining ? (isOver ? `above ${unit}` : label) : label;

  const labelClass =
    size >= 130
      ? 'text-[12px] tracking-[0.06em]'
      : size >= 96
        ? 'text-[12px] tracking-[0.04em]'
        : '';

  const ariaSummary = `${label}: ${Math.round(value)} of ${Math.round(target)} ${unit}${
    isOver ? ` (+${Math.abs(delta)} above ${unit})` : showRemaining ? ` (${Math.max(0, delta)} remaining)` : ''
  }`;

  return (
    <div
      role="img"
      aria-label={ariaSummary}
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        {/* Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
        />

        {/* Primary Progress Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={baseOffset}
          style={{
            transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)',
            filter: `drop-shadow(0 0 6px ${color}33)`,
          }}
        />

        {/* Adherence-Neutral Overflow Arc (Calm Slate, never red) */}
        {overflowRatio > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#525252"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={overflowOffset}
            style={{
              transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        )}
      </svg>

      <div
        className="absolute inset-0 flex flex-col items-center justify-center text-center"
        style={{ padding: strokeWidth + 4 }}
      >
        <span
          className={`font-bold tracking-tight tabular-telemetry leading-none ${
            size >= 130 ? 'text-[26px]' : size >= 92 ? 'text-[17px]' : 'text-[14px]'
          } ${isOver ? 'text-[#B0B0B0]' : 'text-white'}`}
        >
          {centerPrimary}
        </span>
        {size >= 96 && (
          <span
            className={`mt-1 font-semibold uppercase text-[#B0B0B0] leading-none max-w-full truncate ${labelClass}`}
          >
            {centerSub}
          </span>
        )}
      </div>
    </div>
  );
};
