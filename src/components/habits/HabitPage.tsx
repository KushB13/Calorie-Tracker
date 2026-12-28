import React from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { dotColor, habitToken } from '@/lib/habitColors';
import { aimOn, computeStreak, countText, doneInPeriod, isDone, isPlanned, monthDays, repeatLabel, shareOn, shiftMonth, amountOn, amountText } from '@/lib/ownHabits';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';
import { parseLocalDateKey } from '@/utils/date';

const Fact: React.FC<{ name: string; children: React.ReactNode }> = ({ name, children }) => (
  <div className="min-w-0">
    <dt className="text-[0.875rem] text-ink-dim">{name}</dt>
    <dd className="mt-0.5 text-[1.0625rem] font-bold text-ink nums">{children}</dd>
  </div>
);

/** One habit: its streaks, and a month at a time where any past day can be fixed. */
export const HabitPage: React.FC<{
  habit: Habit;
  todayKey: string;
  /** The month being looked at. Kept outside, so it is still there after typing a day's number. */
  month: string;
  onMonth: (month: string) => void;
  onAmount: (day: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}> = ({ habit, todayKey, month, onMonth, onAmount, onEdit, onDelete }) => {
  const setHabitAmount = useAppStore((s) => s.setHabitAmount);
  const thisMonth = todayKey.slice(0, 7);
  const streak = computeStreak(habit, todayKey);
  const { unit } = streak;
  const total = Object.keys(habit.done).filter((day) => day <= todayKey && isDone(habit, day)).length;
  const monthName = parseLocalDateKey(`${month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const { repeat } = habit;

  return (
    <div className="space-y-6">
      <p className="text-[1rem] text-ink-soft">
        {repeatLabel(repeat)}
        {habit.goal && `, ${habit.goal.target} ${habit.goal.unit}`}
        {repeat.kind === 'times' && (
          <span className="nums">
            . {doneInPeriod(habit, repeat.per, todayKey)} so far this {repeat.per}
          </span>
        )}
      </p>
      <dl className="grid grid-cols-3 big:grid-cols-1 gap-4">
        <Fact name="Streak now">{countText(streak.current, unit)}</Fact>
        <Fact name="Best streak">{countText(streak.best, unit)}</Fact>
        <Fact name="Days done">{total}</Fact>
      </dl>

      <section aria-label="Days">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Month before"
            onClick={() => onMonth(shiftMonth(month, -1))}
            className="mf-press mf-chip mf-chip-icon"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 aria-live="polite" className="text-[1rem] font-semibold text-ink text-center">{monthName}</h3>
          <button
            type="button"
            aria-label="Month after"
            disabled={month >= thisMonth}
            onClick={() => onMonth(shiftMonth(month, 1))}
            className="mf-press mf-chip mf-chip-icon disabled:opacity-25 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        <div aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1 text-center text-[0.8125rem] text-ink-dim">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1">
          {monthDays(month).map((day, i) => {
            if (!day) return <span key={`gap-${i}`} />;
            const done = isDone(habit, day);
            const future = day > todayKey;
            const aim = aimOn(habit, day);
            const { goal } = aim;
            const rest = aim.repeat.kind === 'weekdays' && !isPlanned(aim.repeat, day);
            const date = parseLocalDateKey(day);
            return (
              <button
                key={day}
                type="button"
                disabled={future}
                aria-pressed={goal ? undefined : done}
                aria-current={day === todayKey ? 'date' : undefined}
                aria-label={
                  date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) +
                  (goal && !future ? `, ${amountText(amountOn(habit, day), goal)}` : '')
                }
                onClick={() => (goal ? onAmount(day) : setHabitAmount(habit.id, day, done ? 0 : 1))}
                className={`mf-press aspect-square max-w-[52px] w-full mx-auto rounded-full flex items-center justify-center text-[0.9375rem] big:text-[0.75rem] font-semibold nums ${
                  done
                    ? 'text-on-ink cursor-pointer'
                    : future
                      ? 'text-ink-faint opacity-60 cursor-not-allowed'
                      : `text-ink cursor-pointer ${rest ? 'bg-ink/4' : 'bg-ink/12'}`
                } ${day === todayKey ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface-1' : ''}`}
                style={{ backgroundColor: future ? undefined : dotColor(habitToken(habit.color), shareOn(habit, day)) }}
              >
                {date.getDate()}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[0.875rem] text-ink-dim">{habit.goal ? 'Tap a day to change its number.' : 'Tap a day to fill it or clear it.'}</p>
      </section>

      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={onEdit} className="mf-press mf-chip">
          <Pencil className="w-4 h-4" aria-hidden="true" />
          Change habit
        </button>
        <button type="button" onClick={onDelete} className="mf-press mf-chip">
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          Delete
        </button>
      </div>
    </div>
  );
};
