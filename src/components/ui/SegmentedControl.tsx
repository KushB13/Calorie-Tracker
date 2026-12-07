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
 * Dark pill switcher (#161920 track, #252A34 active thumb) for
 * Targets vs. Expenditure, 30D / 90D / All, and Daily vs. 7-Day Avg.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  fullWidth = false,
  className = '',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      className={[
        'inline-flex items-center p-1 rounded-xl bg-[#161920] border border-white/[0.06]',
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={[
              'relative flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-150 cursor-pointer whitespace-nowrap',
              fullWidth ? 'flex-1' : '',
              size === 'sm' ? 'px-2.5 py-1 text-[12px]' : 'px-3.5 py-1.5 text-[13px]',
              active
                ? 'bg-[#252A34] text-[#F9FAFB] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                : 'text-[#8E95A2] hover:text-[#E5E7EB]',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span>{opt.label}</span>
            {opt.badge && (
              <span className="text-[10px] font-mono-telemetry px-1.5 py-0.2 rounded-full bg-white/[0.06] text-[#94A3B8]">
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
