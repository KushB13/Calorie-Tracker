import React from 'react';
import { ChevronRight } from 'lucide-react';
import { habitIcon } from '@/components/habits/habitLook';
import { Rows } from '@/components/strata/Rows';
import { habitColor } from '@/lib/habitColors';
import type { Habit } from '@/types';
import { formatShortDate } from '@/utils/date';

/** Habits put away, each a tap from its history and from coming back. */
export const HabitArchive: React.FC<{ list: Habit[]; onOpen: (id: string) => void }> = ({ list, onOpen }) =>
  list.length === 0 ? (
    <p className="text-[1rem] text-ink-soft">Nothing here now.</p>
  ) : (
    <Rows>
      {list.map((habit) => {
        const Icon = habitIcon(habit.icon);
        const since = habit.pauses?.at(-1)?.from;
        return (
          <button
            key={habit.id}
            type="button"
            onClick={() => onOpen(habit.id)}
            className="mf-press w-full min-h-[64px] py-2.5 flex items-center gap-3 text-left cursor-pointer"
          >
            <Icon className="w-6 h-6 shrink-0" style={{ color: habitColor(habit.color) }} aria-hidden="true" />
            <span className="flex-1 min-w-0">
              <span className="block text-[1rem] font-semibold text-ink leading-snug [overflow-wrap:anywhere]">
                {habit.name}
              </span>
              {since && <span className="block mt-0.5 text-[0.875rem] text-ink-dim">Since {formatShortDate(since)}</span>}
            </span>
            <ChevronRight className="w-5 h-5 shrink-0 text-ink-faint" aria-hidden="true" />
          </button>
        );
      })}
    </Rows>
  );
