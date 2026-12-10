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
 * MacroFactor-style rounded pill switcher (#262626 track, pure white #FFFFFF active thumb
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
  return (
    <div
      role="tablist"
      className={[
        'inline-flex items-center p-1 rounded-full bg-[#262626] border border-[#343434]',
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
              'relative flex items-center justify-center gap-1 rounded-full font-medium transition-all duration-150 cursor-pointer whitespace-nowrap',
              fullWidth ? 'flex-1' : '',
              size === 'sm' ? 'px-3 py-1.5 min-h-[36px] text-[13px]' : 'px-4 py-2 text-[13px]',
              active
                ? 'bg-[#FFFFFF] text-[#121212] font-semibold shadow-sm'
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
