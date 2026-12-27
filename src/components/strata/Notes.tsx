import React from 'react';
import { RefreshCw } from 'lucide-react';
import { StackingMark } from '@/components/ui/StackingLayers';
import { CoachMark } from '@/components/coach/CoachMark';

/** Heading of anything Coach wrote, with a way to ask again. */
export const CoachNote: React.FC<{
  title: string;
  loading?: boolean;
  onRefresh?: () => void;
  refreshLabel?: string;
  children?: React.ReactNode;
}> = ({ title, loading, onRefresh, refreshLabel = 'Refresh', children }) => (
  <section aria-label={title} className="space-y-3">
    <div className="flex items-start gap-3">
      <CoachMark className="w-6 h-6 shrink-0 mt-2" />
      <h3 className="flex-1 min-w-0 py-2 text-[1.0625rem] font-semibold leading-snug text-ink">{title}</h3>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          aria-label={refreshLabel}
          className="mf-press mf-chip mf-chip-icon disabled:opacity-50"
        >
          {loading ? <StackingMark /> : <RefreshCw className="w-4 h-4" aria-hidden="true" />}
        </button>
      )}
    </div>
    {children && <div className="space-y-3">{children}</div>}
  </section>
);

/** One horizontal level, for progress toward a goal. */
export const LevelBar: React.FC<{ pct: number; color: string; label?: string; className?: string }> = ({
  pct,
  color,
  label,
  className = 'h-2',
}) => {
  const value = Math.round(Math.min(100, Math.max(0, pct)));
  return (
    <div
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuenow={label ? value : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      className={`${className} w-full rounded-full bg-ink/12 overflow-hidden`}
    >
      <div
        className="mf-settle h-full rounded-full"
        style={{
          transform: `translateX(${value - 100}%)`,
          backgroundColor: color.startsWith('var(') ? color : `var(--color-${color})`,
        }}
      />
    </div>
  );
};
