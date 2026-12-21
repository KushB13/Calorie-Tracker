import React, { useEffect, useState } from 'react';

export interface ClearableNumberInputProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'type' | 'value' | 'onChange' | 'min' | 'max'
  > {
  value: number;
  onValueChange: (next: number) => void;
  min?: number;
  max?: number;
  emptyFallback?: number;
  integer?: boolean;
}

/**
 * Pure helper for parsing a clearable numeric text draft into a clamped number on blur.
 */
export function parseClearableNumberDraft(
  draft: string,
  options: { min?: number; max?: number; emptyFallback?: number; integer?: boolean } = {}
): number {
  const { min, max, emptyFallback = min ?? 0, integer = false } = options;
  const trimmed = draft.trim();
  const parsed = integer ? parseInt(trimmed, 10) : parseFloat(trimmed);
  let next = trimmed === '' || !Number.isFinite(parsed) ? emptyFallback : parsed;
  if (typeof min === 'number') next = Math.max(min, next);
  if (typeof max === 'number') next = Math.min(max, next);
  return next;
}

/**
 * Controlled number input that keeps a local text draft while focused so mobile users
 * can backspace/clear the field completely before typing a new number (clamps on blur).
 */
export const ClearableNumberInput: React.FC<ClearableNumberInputProps> = ({
  value,
  onValueChange,
  min,
  max,
  emptyFallback,
  integer = false,
  onFocus,
  onBlur,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(Number.isFinite(value) ? String(value) : '');

  useEffect(() => {
    if (!focused) {
      setDraft(Number.isFinite(value) ? String(value) : '');
    }
  }, [value, focused]);

  return (
    <input
      {...rest}
      type="number"
      min={min}
      max={max}
      value={focused ? draft : Number.isFinite(value) ? value : ''}
      onFocus={(e) => {
        setFocused(true);
        setDraft(Number.isFinite(value) ? String(value) : '');
        onFocus?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '' || raw === '-' || raw === '.') return;
        const parsed = integer ? parseInt(raw, 10) : parseFloat(raw);
        if (Number.isFinite(parsed)) {
          let next = parsed;
          if (typeof min === 'number' && next < min) return;
          if (typeof max === 'number') next = Math.min(max, next);
          onValueChange(next);
        }
      }}
      onBlur={(e) => {
        setFocused(false);
        const next = parseClearableNumberDraft(draft, { min, max, emptyFallback, integer });
        onValueChange(next);
        setDraft(String(next));
        onBlur?.(e);
      }}
    />
  );
};
