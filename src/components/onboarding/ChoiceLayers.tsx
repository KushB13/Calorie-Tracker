import React, { useRef } from 'react';
import { Crest, type GroundTone, type RowTone } from '@/components/strata/Ground';
import { computeNextTabIndex } from '@/utils/a11y';

const TONES: (GroundTone | RowTone)[] = ['surface-3', 'surface-2', 'surface-inset', 'surface-1', 'canvas-alt'];

const BG: Record<string, string> = {
  'surface-3': 'bg-surface-3',
  'surface-2': 'bg-surface-2',
  'surface-inset': 'bg-surface-inset',
  'surface-1': 'bg-surface-1',
  'canvas-alt': 'bg-canvas-alt',
};

/** One answer out of a few. Every answer is a layer of ground, and the chosen one turns white. */
export const ChoiceLayers: React.FC<{
  label: string;
  options: { value: string; label: string; description?: string }[];
  value: string;
  onChange: (value: string) => void;
}> = ({ label, options, value, onChange }) => {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const chosenIdx = options.findIndex((o) => o.value === value);

  return (
    <div role="radiogroup" aria-label={label} className="mt-10 flex-1 flex flex-col">
      {options.map((opt, i) => {
        const selected = opt.value === value;
        const tone = TONES[Math.min(i, TONES.length - 1)];
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (chosenIdx < 0 && i === 0) ? 0 : -1}
            onKeyDown={(e) => {
              const next = computeNextTabIndex(i, options.length, e.key);
              if (next === null) return;
              e.preventDefault();
              onChange(options[next].value);
              refs.current[next]?.focus();
            }}
            onClick={() => onChange(opt.value)}
            className={`relative block shrink-0 w-full min-h-[76px] px-5 pt-3 pb-5 text-left cursor-pointer transition-colors duration-[140ms] active:!transform-none ${
              selected ? 'bg-ink text-on-ink' : `${BG[tone]} text-ink`
            }`}
          >
            <Crest tone={selected ? 'ink' : tone} seed={i * 1.7 + 0.9} height={16} />
            <span className="block text-[1.1875rem] font-bold leading-snug tracking-[-0.01em]">{opt.label}</span>
            {opt.description && (
              <span className={`block mt-0.5 text-[0.9375rem] leading-snug ${selected ? 'text-on-ink-dim' : 'text-ink-dim'}`}>
                {opt.description}
              </span>
            )}
          </button>
        );
      })}
      <div aria-hidden="true" className="relative flex-1 min-h-32 bg-deep">
        <Crest tone="deep" seed={options.length * 1.7 + 0.9} height={16} />
      </div>
    </div>
  );
};
