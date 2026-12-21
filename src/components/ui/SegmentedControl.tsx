import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { computeNextTabIndex } from '@/utils/a11y';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  badge?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

/**
 * MacroFactor-style rounded pill switcher (#262626 track, sliding pure white #FFFFFF active thumb
 * with crisp #121212 text) used for Consumed/Remaining, Pounds/Kilograms, 1W..All.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  fullWidth = false,
  className = '',
}: SegmentedControlProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);

  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );

  useLayoutEffect(() => {
    const measure = () => {
      const btn = btnRefs.current[activeIdx];
      const container = listRef.current;
      if (!btn || !container) return;
      setThumb({ left: btn.offsetLeft, width: btn.offsetWidth });
    };
    measure();
    if (typeof ResizeObserver === 'undefined' || !listRef.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(listRef.current);
    return () => ro.disconnect();
  }, [activeIdx, options.length]);

  const showSlidingThumb = thumb !== null && thumb.width > 0;

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const nextIdx = computeNextTabIndex(idx, options.length, e.key);
    if (nextIdx === null) return;
    e.preventDefault();
    const nextOpt = options[nextIdx];
    if (nextOpt) {
      onChange(nextOpt.value);
      btnRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      className={[
        'relative inline-flex items-center p-1 rounded-full bg-[#262626] border border-[#343434]',
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {showSlidingThumb && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-[#FFFFFF] shadow-sm transition-[transform,width] duration-[220ms]"
          style={{
            transform: `translate3d(${thumb.left}px, 0, 0)`,
            width: thumb.width,
            transitionTimingFunction: 'var(--ease-out-snappy)',
          }}
        />
      )}
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => onChange(opt.value)}
            className={[
              'relative z-10 flex items-center justify-center gap-1 rounded-full font-medium transition-colors duration-[180ms] cursor-pointer whitespace-nowrap min-h-[36px]',
              fullWidth ? 'flex-1' : '',
              size === 'sm' ? 'px-3 py-1.5 text-[13px]' : 'px-4 py-2 text-[13px]',
              active
                ? showSlidingThumb
                  ? 'text-[#121212] font-semibold'
                  : 'bg-[#FFFFFF] text-[#121212] font-semibold shadow-sm'
                : 'text-[#B0B0B0] hover:text-[#FFFFFF]',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span>{opt.label}</span>
            {opt.badge && (
              <span
                className={`text-[12px] tabular-telemetry px-1.5 rounded-full ${
                  active ? 'bg-black/10 text-[#121212]' : 'bg-white/10 text-[#B0B0B0]'
                }`}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
