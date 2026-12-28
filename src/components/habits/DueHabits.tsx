import React, { useEffect, useMemo, useRef, useState } from 'react';
import { HabitAmountSheet } from '@/components/habits/HabitAmount';
import { HabitCount, HabitDot } from '@/components/habits/HabitDot';
import { activeHabits, dueSince } from '@/lib/ownHabits';
import { useAppStore } from '@/store/useAppStore';
import { formatClock } from '@/utils/date';
import { useClock } from '@/utils/useClock';
import { useTodayKey } from '@/utils/useTodayKey';

const SHOWN = 3;
/** A row stays a moment after its tap, so the dot is seen filling and a slip can be taken back */
const LINGER_MS = 1500;

/** Habits whose time has come, at the very top of Today until they are done. */
export const DueHabits: React.FC<{ onOpenHabits?: () => void }> = ({ onOpenHabits }) => {
  const habits = useAppStore((s) => s.habits);
  const todayKey = useTodayKey();
  const now = useClock();
  const [amountOf, setAmountOf] = useState<string | null>(null);
  /** When each one on screen became due. Those just done stay in here for a moment. */
  const [kept, setKept] = useState<Record<string, string>>({});
  const ref = useRef<HTMLElement>(null);

  const due = useMemo(() => {
    const found: Record<string, string> = {};
    for (const habit of Object.values(habits)) {
      const since = dueSince(habit, todayKey, now);
      if (since) found[habit.id] = since;
    }
    return found;
  }, [habits, todayKey, now]);

  useEffect(() => {
    setKept((k) => ({ ...k, ...due }));
    const timer = window.setTimeout(() => {
      const hadFocus = ref.current?.contains(document.activeElement);
      setKept(due);
      // The button that was pressed may be gone, and the keyboard's place with it
      if (hadFocus) {
        window.requestAnimationFrame(() => {
          if (document.activeElement === document.body) ref.current?.querySelector('button')?.focus();
        });
      }
    }, LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [due]);

  const list = activeHabits(habits).filter((h) => h.id in due || h.id in kept);
  const more = list.length - SHOWN;
  return (
    <>
      {list.length > 0 && (
        <section ref={ref} aria-label="Due now" className="px-5 pt-3 pb-2">
          <ul className="space-y-2.5">
            {list.slice(0, SHOWN).map((habit) => {
              const openAmount = () => setAmountOf(habit.id);
              return (
                <li key={habit.id} className="flex items-center gap-3">
                  <HabitDot habit={habit} todayKey={todayKey} onAmount={openAmount} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[1.0625rem] font-semibold text-ink leading-snug [overflow-wrap:anywhere]">
                      {habit.name}
                    </p>
                    <p className="mt-0.5 text-[0.875rem] text-ink-dim nums">
                      Due since {formatClock(due[habit.id] ?? kept[habit.id])}
                    </p>
                  </div>
                  <HabitCount habit={habit} todayKey={todayKey} onAmount={openAmount} />
                </li>
              );
            })}
          </ul>
          {more > 0 && (
            <button type="button" onClick={onOpenHabits} className="mf-press mf-chip mt-3">
              {more} more due
            </button>
          )}
        </section>
      )}
      <HabitAmountSheet
        habit={amountOf ? habits[amountOf] : undefined}
        todayKey={todayKey}
        onClose={() => setAmountOf(null)}
      />
    </>
  );
};
