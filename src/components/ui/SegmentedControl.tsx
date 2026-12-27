import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useTextSize } from '@/components/ui/useTextSize';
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
 * Pill switcher with a sliding thumb, used for Consumed/Remaining, Pounds/Kilograms, 1W..All.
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
    // The words can change width without the control changing, as when the font arrives (LL-053)
    ro.observe(listRef.current);
    btnRefs.current.forEach((btn) => btn && ro.observe(btn));
    return () => ro.disconnect();
  }, [activeIdx, options.length]);

  // Large text puts the options on more than one line, where a sliding thumb has no straight path
  const { large } = useTextSize();
  const showSlidingThumb = !large && thumb !== null && thumb.width > 0;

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
        'relative inline-flex items-center p-1 rounded-full bg-shade/35 big:flex-wrap big:rounded-[24px]',
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {showSlidingThumb && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-ink transition-transform duration-[240ms]"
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
              size === 'sm' ? 'px-3 py-1.5 text-[0.875rem]' : 'px-4 py-2 text-[0.875rem]',
              active
                ? showSlidingThumb
                  ? 'text-on-ink font-semibold'
                  : 'bg-ink text-on-ink font-semibold'
                : 'text-ink-dim hover:text-ink',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span>{opt.label}</span>
            {opt.badge && (
              <span
                className={`text-[0.75rem] nums px-1.5 rounded-full ${
                  active ? 'bg-shade/10 text-on-ink' : 'bg-ink/10 text-ink-dim'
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
