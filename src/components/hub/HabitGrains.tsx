import React from 'react';
import { HABIT_WEEK_DAYS, type HabitSummary } from '@/lib/habitEngine';
import { formatShortDate } from '@/utils/date';

/** One habit: the last 30 days as grains (oldest first) and how many of the last 7 were done. */
export const HabitGrains: React.FC<{
  title: string;
  /** Token name, such as `habit-weigh` */
  color: string;
  summary: HabitSummary;
  /** Days to aim for in a week */
  goal?: number;
}> = ({ title, color, summary, goal = HABIT_WEEK_DAYS }) => {
  const doneCount = summary.days.filter((d) => d.done).length;
  return (
    <section aria-label={`${title} habit`} className="min-w-0">
      <h3 className="text-[0.9375rem] font-semibold text-ink truncate">{title}</h3>
      <div
        role="img"
        aria-label={`${title}: ${doneCount} of ${summary.days.length} days in the last 30 days`}
        className="mt-3 grid grid-cols-6 gap-[5px]"
      >
        {summary.days.map((day) => (
          <span
            key={day.date}
            title={formatShortDate(day.date)}
            className={`block aspect-square rounded-full ${day.done ? '' : 'bg-ink/12'}`}
            style={day.done ? { backgroundColor: `var(--color-${color})` } : undefined}
          />
        ))}
      </div>
      <div className="mt-3 text-[0.875rem] text-ink-dim nums whitespace-nowrap">
        <span className="font-bold text-ink">
          {summary.weekCount}/{goal}
        </span>{' '}
        this week
      </div>
    </section>
  );
};
