import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { aimOn, amountOn } from '@/lib/ownHabits';
import { useAppStore } from '@/store/useAppStore';
import type { Habit } from '@/types';
import { formatShortDate } from '@/utils/date';

export const MOST_AMOUNT = 99999;

/** The exact number for one day of a habit with a goal. */
export const HabitAmount: React.FC<{ habit: Habit; day: string; todayKey: string; onDone: () => void }> = ({
  habit,
  day,
  todayKey,
  onDone,
}) => {
  const setHabitAmount = useAppStore((s) => s.setHabitAmount);
  const [amount, setAmount] = useState(() => amountOn(habit, day));
  const { goal } = aimOn(habit, day);
  if (!goal) return null;
  const save = (next: number) => {
    setHabitAmount(habit.id, day, next);
    onDone();
  };
  return (
    <form
      className="space-y-5"
      // The browser would refuse amounts between two steps, such as 12.5 with a step of 5
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save(amount);
      }}
    >
      <p className="text-[1rem] text-ink-soft nums">
        {day === todayKey ? 'Today' : formatShortDate(day)}. Goal: {goal.target} {goal.unit}
      </p>
      <NumericKeypadStepper
        label={goal.unit[0].toUpperCase() + goal.unit.slice(1)}
        value={amount}
        step={goal.step}
        max={MOST_AMOUNT}
        decimals={2}
        onChange={setAmount}
      />
      <div className="flex gap-2.5 big:flex-col">
        <button type="submit" className="mf-press mf-btn-white flex-1 min-h-[52px]">
          Save
        </button>
        <button type="button" onClick={() => save(goal.target)} className="mf-press mf-chip min-h-[52px]">
          Goal reached
        </button>
      </div>
    </form>
  );
};

/** The same in its own sheet, for Today. At the end of the page, so no layer of ground covers it. */
export const HabitAmountSheet: React.FC<{ habit: Habit | undefined; todayKey: string; onClose: () => void }> = ({
  habit,
  todayKey,
  onClose,
}) => {
  // Drawn to text in some tests, where there is no page to put it on
  if (typeof document === 'undefined') return null;
  return createPortal(
    <BottomSheetModal open={habit !== undefined} onClose={onClose} title={habit?.name}>
      {habit && <HabitAmount habit={habit} day={todayKey} todayKey={todayKey} onDone={onClose} />}
    </BottomSheetModal>,
    document.body
  );
};
