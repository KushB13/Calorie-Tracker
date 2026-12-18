import React from 'react';
import { HABIT_WEEK_DAYS, type HabitSummary } from '@/lib/habitEngine';
import { formatShortDate } from '@/utils/date';

export interface HabitHeatmapCardProps {
  title: string;
  /** CSS colour for completed days, e.g. `var(--color-habit-weigh)`. */
  color: string;
  summary: HabitSummary;
  className?: string;
}

/**
 * HabitHeatmapCard (docs/design.md §6.6): matte card with a 10-column × 3-row
 * grid of the last 30 days (oldest top-left, newest bottom-right) and a weekly total.
 */
export const HabitHeatmapCard: React.FC<HabitHeatmapCardProps> = ({
  title,
  color,
  summary,
  className = '',
}) => {
  const doneCount = summary.days.filter((d) => d.done).length;

  return (
    <section
      aria-label={`${title} habit`}
      className={`p-3.5 rounded-2xl bg-[var(--bg-surface-1)] border border-[var(--border-hairline)] flex flex-col gap-3 ${className}`}
    >
      <div>
        <h3 className="text-[15.5px] font-semibold text-white leading-tight">{title}</h3>
        <div className="text-[12px] text-[#B0B0B0]">Last 30 Days</div>
      </div>

      <div
        role="img"
        aria-label={`${title}: ${doneCount} of ${summary.days.length} days in the last 30 days`}
        className="grid grid-cols-10 gap-[5px] w-fit"
      >
        {summary.days.map((day) => (
          <span
            key={day.date}
            title={formatShortDate(day.date)}
            className="block w-2 h-2 rounded-[2px]"
            style={{ backgroundColor: day.done ? color : '#2E2E2E' }}
          />
        ))}
      </div>

      <div className="text-[13px] font-medium text-white tabular-telemetry">
        {summary.weekCount}/{HABIT_WEEK_DAYS} this week
      </div>
    </section>
  );
};
