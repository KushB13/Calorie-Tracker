import React from 'react';
import { dotColor } from '@/lib/habitColors';
import { HABIT_WEEK_DAYS, type HabitDay } from '@/lib/habitEngine';
import { formatShortDate } from '@/utils/date';

/** One habit: the last 30 days as grains (oldest first) with what goes below them. */
export const HabitGrains: React.FC<{
  title: string;
  /** Token name, such as `habit-weigh` */
  color: string;
  days: HabitDay[];
  children: React.ReactNode;
}> = ({ title, color, days, children }) => {
  const doneCount = days.filter((d) => d.done).length;
  return (
    <section aria-label={`${title} habit`} className="min-w-0">
      <h3 className="text-[0.9375rem] font-semibold text-ink truncate">{title}</h3>
      <div
        role="img"
        aria-label={`${title}: ${doneCount} of ${days.length} days in the last 30 days`}
        className="mt-3 grid grid-cols-6 gap-[5px]"
      >
        {days.map((day) => (
          <span
            key={day.date}
            title={formatShortDate(day.date)}
            className="block aspect-square rounded-full bg-ink/12"
            style={{ backgroundColor: dotColor(color, day.done ? 1 : (day.share ?? 0)) }}
          />
        ))}
      </div>
      {children}
    </section>
  );
};

/** How many of the last 7 days were done, out of the days to aim for */
export const WeekCount: React.FC<{ count: number; goal?: number }> = ({ count, goal = HABIT_WEEK_DAYS }) => (
  <div className="mt-3 text-[0.875rem] text-ink-dim nums whitespace-nowrap">
    <span className="font-bold text-ink">
      {count}/{goal}
    </span>{' '}
    this week
  </div>
);
