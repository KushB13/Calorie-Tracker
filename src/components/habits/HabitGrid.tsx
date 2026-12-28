import React, { useMemo } from 'react';
import { dotColor, habitToken } from '@/lib/habitColors';
import { aimOn, gridWeeks, isDone, isPlanned, shareOn } from '@/lib/ownHabits';
import type { Habit } from '@/types';

const WEEKS = 18;

/** The last months as dots: a column for each week, Monday at the top, this week on the right. */
export const HabitGrid: React.FC<{ habit: Habit; todayKey: string }> = ({ habit, todayKey }) => {
  const weeks = useMemo(() => gridWeeks(todayKey, WEEKS), [todayKey]);
  const past = weeks.flat().filter((day) => day <= todayKey);
  const doneCount = past.filter((day) => isDone(habit, day)).length;
  return (
    <div
      role="img"
      aria-label={`${habit.name}: done on ${doneCount} of the last ${past.length} days`}
      className="flex gap-[4px]"
    >
      {weeks.map((week) => (
        <span key={week[0]} className="flex-1 min-w-0 grid gap-[4px]">
          {week.map((day) => {
            const { repeat } = aimOn(habit, day);
            const quiet = repeat.kind === 'weekdays' && !isPlanned(repeat, day);
            return (
              <span
                key={day}
                className={`block aspect-square rounded-full ${
                  day > todayKey ? '' : quiet ? 'bg-ink/5' : 'bg-ink/12'
                }`}
                style={day <= todayKey ? { backgroundColor: dotColor(habitToken(habit.color), shareOn(habit, day)) } : undefined}
              />
            );
          })}
        </span>
      ))}
    </div>
  );
};
