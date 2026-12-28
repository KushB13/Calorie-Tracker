import React, { useEffect, useRef } from 'react';
import { Check, Plus } from 'lucide-react';
import { dotColor, habitColor, habitToken } from '@/lib/habitColors';
import { addStep, amountOn, amountText, isDone, shareOn } from '@/lib/ownHabits';
import { buzz } from '@/lib/feel';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';

const HOLD_MS = 450;
/** A finger that moves this far is scrolling, not holding */
const HOLD_SLOP_PX = 10;

/** What a tap on today does: fills it or takes it back, or adds one step toward the goal. */
export function tapHabit(habit: Habit, todayKey: string): void {
  const { addToHabitDay, setHabitAmount } = useAppStore.getState();
  const { goal } = habit;
  const done = isDone(habit, todayKey);
  if (goal) addToHabitDay(habit.id, todayKey, goal.step);
  else setHabitAmount(habit.id, todayKey, done ? 0 : 1);
  if (goal || !done) buzz('light');
}

/** The one tap that matters. With a goal it fills bit by bit, and holding it opens the exact number. */
export const HabitDot: React.FC<{ habit: Habit; todayKey: string; onAmount: () => void }> = ({
  habit,
  todayKey,
  onAmount,
}) => {
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const held = useRef(false);
  const letGo = () => {
    if (hold.current) window.clearTimeout(hold.current.timer);
    hold.current = null;
  };
  useEffect(() => letGo, []);

  const { goal } = habit;
  const share = shareOn(habit, todayKey);
  const done = share >= 1;
  const amount = amountOn(habit, todayKey);
  const Icon = goal && !done ? Plus : Check;
  return (
    <button
      type="button"
      aria-pressed={goal ? undefined : done}
      aria-label={
        goal ? `${habit.name}, ${amountText(amount, goal)} today. Add ${addStep(goal)}` : `${habit.name}, done today`
      }
      onPointerDown={(e) => {
        held.current = false;
        if (!goal || e.button !== 0) return;
        letGo();
        const timer = window.setTimeout(() => {
          hold.current = null;
          held.current = true;
          buzz('light');
          onAmount();
        }, HOLD_MS);
        hold.current = { timer, x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const from = hold.current;
        if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > HOLD_SLOP_PX) letGo();
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onPointerLeave={letGo}
      onContextMenu={goal ? (e) => e.preventDefault() : undefined}
      onClick={(e) => {
        // Letting go after a hold is not a tap. A key press (detail 0) always is.
        if (held.current && e.detail > 0) return;
        tapHabit(habit, todayKey);
      }}
      className="mf-press relative w-[52px] h-[52px] shrink-0 rounded-full border-2 overflow-hidden flex items-center justify-center cursor-pointer select-none [-webkit-touch-callout:none]"
      style={{ borderColor: habitColor(habit.color) }}
    >
      {goal ? (
        <span
          aria-hidden="true"
          className="mf-settle absolute inset-0 origin-bottom"
          // Paler until the goal is reached, so the plus stays easy to see on it
          style={{ backgroundColor: done ? habitColor(habit.color) : dotColor(habitToken(habit.color), 0.8), transform: `scaleY(${share})` }}
        />
      ) : (
        done && (
          <span
            aria-hidden="true"
            className="mf-solidify absolute inset-0"
            style={{ backgroundColor: habitColor(habit.color) }}
          />
        )
      )}
      <Icon
        aria-hidden="true"
        strokeWidth={3}
        className={`relative w-6 h-6 ${done ? 'text-on-ink' : goal ? 'text-ink' : 'text-ink-faint'}`}
      />
    </button>
  );
};

/** "3/8", under or beside the dot. The way to the exact number without holding. */
export const HabitCount: React.FC<{ habit: Habit; todayKey: string; onAmount: () => void }> = ({
  habit,
  todayKey,
  onAmount,
}) => {
  const { goal } = habit;
  if (!goal) return null;
  const amount = amountOn(habit, todayKey);
  return (
    <button
      type="button"
      onClick={onAmount}
      aria-label={`${habit.name}: change today's number, ${amountText(amount, goal)}`}
      className="mf-press min-h-11 min-w-11 text-center big:text-left text-[0.875rem] font-semibold text-ink nums underline decoration-ink/30 underline-offset-4 cursor-pointer"
    >
      {amount}/{goal.target}
    </button>
  );
};
