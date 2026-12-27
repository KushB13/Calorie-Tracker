import React, { useRef } from 'react';
import { computeNextTabIndex } from '@/utils/a11y';

interface Option {
  value: string;
  label: string;
}

/** Any number of answers. "None" clears the others, and picking another clears "None". */
export const MultiChips: React.FC<{
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
}> = ({ label, options, value, onChange }) => (
  <div className="flex flex-wrap gap-2.5" role="group" aria-label={label}>
    {options.map((opt) => {
      const selected = value.includes(opt.value);
      const toggle = () => {
        if (selected) onChange(value.filter((x) => x !== opt.value));
        else if (opt.value === 'none') onChange(['none']);
        else onChange([...value.filter((x) => x !== 'none'), opt.value]);
      };
      return (
        <button
          key={opt.value}
          type="button"
          aria-pressed={selected}
          onClick={toggle}
          className="mf-press mf-chip min-h-12 px-5 !text-[1rem]"
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

/** One answer out of many short ones, where a layer for each would be too long to scan. */
export const SingleChips: React.FC<{
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}> = ({ label, options, value, onChange }) => {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = options.findIndex((o) => o.value === value);
  return (
    <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={label}>
      {options.map((opt, i) => (
        <button
          key={opt.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === chosen}
          tabIndex={i === chosen || (chosen < 0 && i === 0) ? 0 : -1}
          onKeyDown={(e) => {
            const next = computeNextTabIndex(i, options.length, e.key);
            if (next === null) return;
            e.preventDefault();
            onChange(options[next].value);
            refs.current[next]?.focus();
          }}
          onClick={() => onChange(opt.value)}
          className="mf-press mf-chip min-h-12 px-5 !text-[1rem]"
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};
