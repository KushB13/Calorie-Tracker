import React from 'react';
import { Check } from 'lucide-react';
import { habitColor } from '@/components/habits/habitLook';
import { isDone } from '@/lib/ownHabits';
import { buzz } from '@/lib/feel';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';

/** The one tap that matters: fills today, or takes it back. */
export const HabitDot: React.FC<{ habit: Habit; todayKey: string }> = ({ habit, todayKey }) => {
  const setHabitDay = useAppStore((s) => s.setHabitDay);
  const done = isDone(habit, todayKey);
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={`${habit.name}, done today`}
      onClick={() => {
        if (!done) buzz('light');
        setHabitDay(habit.id, todayKey, !done);
      }}
      className="mf-press relative w-[52px] h-[52px] shrink-0 rounded-full border-2 overflow-hidden flex items-center justify-center cursor-pointer"
      style={{ borderColor: habitColor(habit.color) }}
    >
      {done && (
        <span
          aria-hidden="true"
          className="mf-solidify absolute inset-0"
          style={{ backgroundColor: habitColor(habit.color) }}
        />
      )}
      <Check
        aria-hidden="true"
        strokeWidth={3}
        className={`relative w-6 h-6 ${done ? 'text-on-ink' : 'text-ink-faint'}`}
      />
    </button>
  );
};
