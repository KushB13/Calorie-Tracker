import React from 'react';
import { Check, Plus } from 'lucide-react';
import { habitIcon } from '@/components/habits/habitLook';
import { Rows } from '@/components/strata/Rows';
import { habitSummary, type HabitChoice } from '@/lib/coachHabits';
import { habitColor } from '@/lib/habitColors';
import { useAppStore } from '@/store/useAppStore';
import type { CoachMessage } from '@/store/useCoachStore';

/** Answers to something Coach asked about a habit */
export const CoachChoices: React.FC<{ choices: HabitChoice[]; onChoose: (choice: HabitChoice) => void }> = ({
  choices,
  onChoose,
}) => (
  <div className="flex flex-wrap gap-2.5">
    {choices.map((choice) => (
      <button
        key={`${choice.group}_${choice.label}`}
        type="button"
        onClick={() => onChoose(choice)}
        className="mf-press mf-chip min-h-11 max-w-full !whitespace-normal text-left [overflow-wrap:anywhere]"
      >
        {choice.label}
      </button>
    ))}
  </div>
);

/** Habits Coach suggests. A tap adds one, and another tap takes it out again. */
export const CoachHabitIdeas: React.FC<{
  ideas: NonNullable<CoachMessage['ideas']>;
  onIdea: (index: number, added: boolean) => void;
}> = ({ ideas, onIdea }) => {
  const habits = useAppStore((s) => s.habits);
  return (
    <Rows>
      {ideas.map(({ idea, undo }, i) => {
        const Icon = habitIcon(idea.icon);
        // It may have been deleted on the Habits screen since
        const added = undo?.some((u) => u.after && u.after.id in habits) ?? false;
        return (
          <button
            key={idea.name}
            type="button"
            aria-pressed={added}
            onClick={() => onIdea(i, added)}
            className="mf-press w-full min-h-[64px] py-2.5 flex items-center gap-3 text-left cursor-pointer"
          >
            <Icon className="w-6 h-6 shrink-0" style={{ color: habitColor(idea.color) }} aria-hidden="true" />
            <span className="flex-1 min-w-0">
              <span className="block text-[1rem] font-semibold text-ink leading-snug [overflow-wrap:anywhere]">{idea.name}</span>
              <span className="block mt-0.5 text-[0.875rem] text-ink-dim nums">{habitSummary(idea)}</span>
            </span>
            <span
              aria-hidden="true"
              className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${added ? 'text-on-ink' : 'bg-surface-3 text-ink'}`}
              style={added ? { backgroundColor: habitColor(idea.color) } : undefined}
            >
              {added ? <Check className="w-5 h-5 stroke-[2.6]" /> : <Plus className="w-5 h-5" />}
            </span>
          </button>
        );
      })}
    </Rows>
  );
};
