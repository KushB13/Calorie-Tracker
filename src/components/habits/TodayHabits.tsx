import React, { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { HabitDot } from '@/components/habits/HabitDot';
import { HabitGrains } from '@/components/hub/HabitGrains';
import { habitToken } from '@/lib/habitColors';
import { HABIT_HEATMAP_DAYS } from '@/lib/habitEngine';
import { computeStreak, countText, inOrder, isDone } from '@/lib/ownHabits';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';
import { getLocalDateWindow } from '@/utils/date';
import { useTodayKey } from '@/utils/useTodayKey';

const OwnHabit: React.FC<{ habit: Habit; todayKey: string }> = ({ habit, todayKey }) => {
  const { current, unit } = useMemo(() => computeStreak(habit, todayKey), [habit, todayKey]);
  const days = useMemo(
    () => getLocalDateWindow(todayKey, HABIT_HEATMAP_DAYS).map((date) => ({ date, done: isDone(habit, date) })),
    [habit, todayKey]
  );
  return (
    <HabitGrains title={habit.name} color={habitToken(habit.color)} days={days}>
      <div className="mt-3 flex flex-col items-start gap-1.5">
        <HabitDot habit={habit} todayKey={todayKey} />
        {/* The line stays when there is no streak, so nothing jumps on a tap */}
        <span className="min-h-[1.5em] text-[0.875rem] text-ink-dim nums">
          {current > 0 && countText(current, unit)}
        </span>
      </div>
    </HabitGrains>
  );
};

/** The habits someone made, on Today, above the ones that fill themselves in. */
export const TodayHabits: React.FC<{ onOpenHabits?: () => void }> = ({ onOpenHabits }) => {
  const habits = useAppStore((s) => s.habits);
  const todayKey = useTodayKey();
  const list = useMemo(() => inOrder(habits), [habits]);
  if (list.length === 0) {
    return (
      <button type="button" onClick={onOpenHabits} className="mf-press mf-chip mb-6">
        <Plus className="w-4 h-4" aria-hidden="true" />
        Make your own habit
      </button>
    );
  }
  return (
    <div className="mb-7 grid grid-cols-3 big:grid-cols-1 gap-x-5 gap-y-6 max-[359px]:gap-x-3">
      {list.map((habit) => (
        <OwnHabit key={habit.id} habit={habit} todayKey={todayKey} />
      ))}
    </div>
  );
};
