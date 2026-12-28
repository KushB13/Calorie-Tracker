import React from 'react';
import { Archive, ArchiveRestore, ChevronLeft, ChevronRight, NotebookPen, Pencil, Trash2 } from 'lucide-react';
import { dotColor, habitToken } from '@/lib/habitColors';
import { aimOn, computeStreak, countText, doneInPeriod, isArchived, isDone, isPlanned, monthDays, repeatLabel, shareOn, shiftMonth, amountOn, amountText } from '@/lib/ownHabits';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';
import { formatClock, formatShortDate, parseLocalDateKey } from '@/utils/date';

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
  onNote: (day: string) => void;
  onEdit: () => void;
  onArchive: (archived: boolean) => void;
  onDelete: () => void;
}> = ({ habit, todayKey, month, onMonth, onAmount, onNote, onEdit, onArchive, onDelete }) => {
  const setHabitAmount = useAppStore((s) => s.setHabitAmount);
  const thisMonth = todayKey.slice(0, 7);
  const streak = computeStreak(habit, todayKey);
  const { unit } = streak;
  const total = Object.keys(habit.done).filter((day) => day <= todayKey && isDone(habit, day)).length;
  const monthName = parseLocalDateKey(`${month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const { repeat } = habit;
  const archived = isArchived(habit);
  const noteDays = Object.keys(habit.notes ?? {}).filter((day) => day.startsWith(month)).sort().reverse();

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
      {habit.reminders && (
        <p className="!mt-1 text-[0.9375rem] text-ink-dim nums">
          Reminder in the app at {habit.reminders.map(formatClock).join(', ')}
        </p>
      )}
      {archived && (
        <p className="text-[0.9375rem] text-ink-soft">Archived. Your streak waits, and carries on when you bring it back.</p>
      )}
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
            const noted = habit.notes?.[day] !== undefined;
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
                  (goal && !future ? `, ${amountText(amountOn(habit, day), goal)}` : '') +
                  (noted ? ', has a note' : '')
                }
                onClick={() => (goal ? onAmount(day) : setHabitAmount(habit.id, day, done ? 0 : 1))}
                className={`mf-press relative aspect-square max-w-[52px] w-full mx-auto rounded-full flex items-center justify-center text-[0.9375rem] big:text-[0.75rem] font-semibold nums ${
                  done
                    ? 'text-on-ink cursor-pointer'
                    : future
                      ? 'text-ink-faint opacity-60 cursor-not-allowed'
                      : `text-ink cursor-pointer ${rest ? 'bg-ink/4' : 'bg-ink/12'}`
                } ${day === todayKey ? 'ring-2 ring-ink ring-offset-2 ring-offset-surface-1' : ''}`}
                style={{ backgroundColor: future ? undefined : dotColor(habitToken(habit.color), shareOn(habit, day)) }}
              >
                {date.getDate()}
                {noted && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-[12%] left-1/2 -translate-x-1/2 w-3 h-[3px] rounded-full bg-current"
                  />
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[0.875rem] text-ink-dim">{habit.goal ? 'Tap a day to change its number.' : 'Tap a day to fill it or clear it.'}</p>
      </section>

      <section aria-label="Notes">
        <h3 className="text-[1rem] font-semibold text-ink">Notes</h3>
        {noteDays.length > 0 && (
          <ul className="mt-2 divide-y divide-ink/10">
            {noteDays.map((day) => (
              <li key={day}>
                <button
                  type="button"
                  onClick={() => onNote(day)}
                  className="mf-press w-full min-h-[52px] py-2.5 text-left cursor-pointer"
                >
                  <span className="block text-[0.875rem] text-ink-dim">{formatShortDate(day)}</span>
                  <span className="block mt-0.5 text-[1rem] text-ink leading-[1.45] whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {habit.notes?.[day]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => onNote(month === thisMonth ? todayKey : `${month}-01`)}
          className="mf-press mf-chip mt-3"
        >
          <NotebookPen className="w-4 h-4" aria-hidden="true" />
          Add a note
        </button>
      </section>

      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={onEdit} className="mf-press mf-chip">
          <Pencil className="w-4 h-4" aria-hidden="true" />
          Change habit
        </button>
        <button type="button" onClick={() => onArchive(!archived)} className="mf-press mf-chip">
          {archived ? (
            <ArchiveRestore className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Archive className="w-4 h-4" aria-hidden="true" />
          )}
          {archived ? 'Bring back' : 'Archive'}
        </button>
        <button type="button" onClick={onDelete} className="mf-press mf-chip">
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          Delete
        </button>
      </div>
    </div>
  );
};
