import React, { useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Rows } from '@/components/strata/Rows';
import { habitColor } from '@/lib/habitColors';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';

/** Moves habits up and down. The same order is used on Today and in the + menu. */
export const HabitOrder: React.FC<{ list: Habit[] }> = ({ list }) => {
  const moveHabit = useAppStore((s) => s.moveHabit);
  const [said, setSaid] = useState('');
  return (
    <>
      <p role="status" className="sr-only">{said}</p>
      <Rows>
        {list.map((habit, i) => (
          <div key={habit.id} className="min-h-[64px] py-2.5 flex items-center gap-3">
            <span
              aria-hidden="true"
              className="w-1.5 h-9 rounded-full shrink-0"
              style={{ backgroundColor: habitColor(habit.color) }}
            />
            <span className="flex-1 min-w-0 text-[1rem] font-semibold text-ink leading-snug [overflow-wrap:anywhere]">
              {habit.name}
            </span>
            {([-1, 1] as const).map((by) => {
              const stuck = by === -1 ? i === 0 : i === list.length - 1;
              return (
                <button
                  key={by}
                  type="button"
                  // Not `disabled`: at the end of the list the keyboard would lose its place
                  aria-disabled={stuck}
                  aria-label={`Move ${habit.name} ${by === -1 ? 'up' : 'down'}`}
                  onClick={(e) => {
                    if (stuck) return;
                    const button = e.currentTarget;
                    moveHabit(habit.id, by);
                    setSaid(`${habit.name}, ${i + by + 1} of ${list.length}`);
                    // Moving the row can drop the focus
                    requestAnimationFrame(() => button.focus());
                  }}
                  className={`mf-press w-11 h-11 shrink-0 inline-flex items-center justify-center text-ink ${
                    stuck ? 'opacity-25 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  {by === -1 ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
                </button>
              );
            })}
          </div>
        ))}
      </Rows>
    </>
  );
};
