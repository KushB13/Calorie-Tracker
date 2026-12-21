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
  const inputId = React.useId();
  const [isFocused, setIsFocused] = React.useState(false);
  const [draft, setDraft] = React.useState(Number.isNaN(value) ? '' : String(value));

  React.useEffect(() => {
    if (!isFocused) {
      setDraft(Number.isNaN(value) ? '' : String(value));
    }
  }, [value, isFocused]);

  const clamp = (n: number) => {
    const clamped = Math.min(max, Math.max(min, n));
    const factor = Math.pow(10, decimals);
    return Math.round(clamped * factor) / factor;
  };

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="type-micro-label">
          {label}
        </label>
      )}
      <div
        className={`inline-flex items-center rounded-xl bg-[#262626] border border-[#343434] overflow-hidden ${
          compact ? 'h-9' : 'h-11'
        }`}
      >
        <button
          type="button"
          onClick={() => onChange(clamp(value - step))}
          aria-label={`Decrease ${label || 'value'}`}
          className={`${
            compact ? 'w-9' : 'w-10'
          } h-full flex items-center justify-center text-[#B0B0B0] hover:text-white hover:bg-[#2B2B2B] active:bg-[#343434] transition-colors cursor-pointer shrink-0`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center justify-center flex-1 min-w-0 px-1">
          <input
            id={inputId}
            aria-label={label ? undefined : `Value${unit ? ` (${unit})` : ''}`}
            type="number"
            inputMode="decimal"
            step={step}
            min={min}
            max={max}
            value={isFocused ? draft : Number.isNaN(value) ? '' : value}
            onFocus={() => {
              setIsFocused(true);
              setDraft(Number.isNaN(value) ? '' : String(value));
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setDraft(raw);
              if (raw === '' || raw === '-' || raw === '.') return;
              const parsed = parseFloat(raw);
              if (!Number.isNaN(parsed)) {
                onChange(clamp(parsed));
              }
            }}
            onBlur={() => {
              setIsFocused(false);
              const parsed = parseFloat(draft);
              if (Number.isNaN(parsed)) {
                const fallback = clamp(min);
                onChange(fallback);
                setDraft(String(fallback));
              } else {
                const next = clamp(parsed);
                onChange(next);
                setDraft(String(next));
              }
            }}
            className={`w-full bg-transparent text-center tabular-telemetry font-semibold text-white focus:outline-none focus:shadow-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
              compact ? 'text-[13px]' : 'text-[15px]'
            }`}
          />
          {unit && <span className="text-[12px] text-[#B0B0B0] pr-1.5 shrink-0">{unit}</span>}
        </div>

        <button
          type="button"
          onClick={() => onChange(clamp(value + step))}
          aria-label={`Increase ${label || 'value'}`}
          className={`${
            compact ? 'w-9' : 'w-10'
          } h-full flex items-center justify-center text-[#B0B0B0] hover:text-white hover:bg-[#2B2B2B] active:bg-[#343434] transition-colors cursor-pointer shrink-0`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
