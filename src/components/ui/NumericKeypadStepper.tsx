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

/** A number you can type or step with the round buttons on either side. */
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
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-[0.875rem] text-ink-dim">
          {label}
        </label>
      )}
      <div
        className={`inline-flex items-center rounded-full bg-ink/10 p-1 ${compact ? 'h-11' : 'min-h-[52px]'}`}
      >
        <button
          type="button"
          onClick={() => onChange(clamp(value - step))}
          aria-label={`Decrease ${label || 'value'}`}
          className={`mf-press ${compact ? 'w-9' : 'w-11'} h-full rounded-full flex items-center justify-center bg-ink/12 text-ink hover:bg-ink/20 cursor-pointer shrink-0`}
        >
          <Minus className="w-[18px] h-[18px]" />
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
            className={`w-full bg-transparent text-center nums font-bold text-ink focus:outline-none focus:shadow-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
              compact ? 'text-[0.9375rem]' : 'text-[1.125rem]'
            }`}
          />
          {unit && <span className="text-[0.875rem] text-ink-dim pr-2 shrink-0 max-[359px]:hidden big:hidden">{unit}</span>}
        </div>

        <button
          type="button"
          onClick={() => onChange(clamp(value + step))}
          aria-label={`Increase ${label || 'value'}`}
          className={`mf-press ${compact ? 'w-9' : 'w-11'} h-full rounded-full flex items-center justify-center bg-ink/12 text-ink hover:bg-ink/20 cursor-pointer shrink-0`}
        >
          <Plus className="w-[18px] h-[18px]" />
        </button>
      </div>
    </div>
  );
};
