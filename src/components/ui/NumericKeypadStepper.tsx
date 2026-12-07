import React from 'react';
import { Minus, Plus } from 'lucide-react';

export interface NumericKeypadStepperProps {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  label?: string;
  compact?: boolean;
  decimals?: number;
}

/**
 * Tactile weight/rep/serving stepper with - / + buttons and instant numeric entry.
 * Enforces tabular-nums so live stepping never causes horizontal layout jitter.
 */
export const NumericKeypadStepper: React.FC<NumericKeypadStepperProps> = ({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 99999,
  unit,
  label,
  compact = false,
  decimals = 1,
}) => {
  const clamp = (n: number) => {
    const clamped = Math.min(max, Math.max(min, n));
    const factor = Math.pow(10, decimals);
    return Math.round(clamped * factor) / factor;
  };

  return (
    <div className="flex flex-col gap-1">
      {label && <span className="type-micro-label">{label}</span>}
      <div
        className={`inline-flex items-center rounded-xl bg-[#161920] border border-white/[0.07] overflow-hidden ${
          compact ? 'h-9' : 'h-11'
        }`}
      >
        <button
          type="button"
          onClick={() => onChange(clamp(value - step))}
          aria-label={`Decrease ${label || 'value'}`}
          className={`${
            compact ? 'w-8' : 'w-10'
          } h-full flex items-center justify-center text-[#8E95A2] hover:text-white hover:bg-[#1F232D] active:bg-[#252A34] transition-colors cursor-pointer shrink-0`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center justify-center flex-1 min-w-0 px-1">
          <input
            type="number"
            inputMode="decimal"
            step={step}
            min={min}
            max={max}
            value={Number.isNaN(value) ? '' : value}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              if (Number.isNaN(parsed)) {
                onChange(min);
              } else {
                onChange(clamp(parsed));
              }
            }}
            className={`w-full bg-transparent text-center font-mono-telemetry font-semibold text-[#F9FAFB] focus:outline-none focus:shadow-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
              compact ? 'text-[13px]' : 'text-[15px]'
            }`}
          />
          {unit && <span className="text-[11px] text-[#6B7280] pr-1.5 shrink-0">{unit}</span>}
        </div>

        <button
          type="button"
          onClick={() => onChange(clamp(value + step))}
          aria-label={`Increase ${label || 'value'}`}
          className={`${
            compact ? 'w-8' : 'w-10'
          } h-full flex items-center justify-center text-[#8E95A2] hover:text-white hover:bg-[#1F232D] active:bg-[#252A34] transition-colors cursor-pointer shrink-0`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
