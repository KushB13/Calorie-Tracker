import React, { useMemo } from 'react';
import {
  Barcode,
  Check,
  Camera,
  Dumbbell,
  FileText,
  Flame,
  Footprints,
  Play,
  Scale,
  Search,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { habitColor } from '@/lib/habitColors';
import { activeHabits, addStep, amountOn, amountText, isDone } from '@/lib/ownHabits';
import { tapHabit } from '@/components/habits/HabitDot';
import { useAppStore } from '@/store/useAppStore';
import type { ShortcutsConfig } from '@/types';
import { useTodayKey } from '@/utils/useTodayKey';

export type QuickActionType =
  | 'scan_barcode'
  | 'ai_meal_photo'
  | 'ai_text_log'
  | 'label_scan'
  | 'recipe_import'
  | 'search_usda'
  | 'quick_add'
  | 'quick_edit_day'
  | 'start_workout_coach'
  | 'solo_workout'
  | 'log_cardio'
  | 'search_exercises'
  | 'log_weight';

export interface QuickActionDockProps {
  open: boolean;
  onClose: () => void;
  onSelectAction: (action: QuickActionType) => void;
}

interface DockAction {
  id: QuickActionType;
  label: string;
  icon: React.ElementType;
  configKey?: keyof ShortcutsConfig;
}

const ActionGroup: React.FC<{
  title: string;
  actions: DockAction[];
  onPick: (id: QuickActionType) => void;
}> = ({ title, actions, onPick }) => (
  <section aria-label={title}>
    <h3 className="mb-2.5 text-[0.9375rem] font-medium text-ink-dim">{title}</h3>
    <div className="grid grid-cols-2 big:grid-cols-1 gap-2">
      {actions.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => onPick(a.id)}
          className="mf-press min-h-[56px] px-3.5 max-[359px]:px-2.5 rounded-[16px] bg-ink/8 hover:bg-ink/13 text-left flex items-center gap-3 max-[359px]:gap-2 cursor-pointer"
        >
          <a.icon className="w-5 h-5 shrink-0 text-ink" aria-hidden="true" />
          <span className="min-w-0 text-[0.9375rem] font-semibold text-ink leading-tight">{a.label}</span>
        </button>
      ))}
    </div>
  </section>
);

/** Their habits, ticked off right here. The menu stays open, so several can be done in a row. */
const HabitGroup: React.FC = () => {
  const habits = useAppStore((s) => s.habits);
  const todayKey = useTodayKey();
  const list = useMemo(() => activeHabits(habits), [habits]);
  if (list.length === 0) return null;
  return (
    <section aria-label="Habits today">
      <h3 className="mb-2.5 text-[0.9375rem] font-medium text-ink-dim">Habits today</h3>
      <div className="grid grid-cols-2 big:grid-cols-1 gap-2">
        {list.map((habit) => {
          const done = isDone(habit, todayKey);
          const { goal } = habit;
          return (
            <button
              key={habit.id}
              type="button"
              aria-pressed={goal ? undefined : done}
              onClick={() => tapHabit(habit, todayKey)}
              className="mf-press min-h-[56px] py-2 px-3.5 max-[359px]:px-2.5 rounded-[16px] bg-ink/8 hover:bg-ink/13 text-left flex items-center gap-3 max-[359px]:gap-2 cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center"
                style={{ borderColor: habitColor(habit.color), backgroundColor: done ? habitColor(habit.color) : undefined }}
              >
                {done && <Check className="w-4 h-4 text-on-ink" strokeWidth={3} />}
              </span>
              <span className="min-w-0 text-[0.9375rem] font-semibold text-ink leading-tight [overflow-wrap:anywhere]">
                {habit.name}
                {goal && (
                  <span className="block mt-0.5 text-[0.8125rem] font-medium text-ink-dim nums">
                    {amountText(amountOn(habit, todayKey), goal)}
                    <span className="sr-only">. Add {addStep(goal)}</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export const QuickActionDock: React.FC<QuickActionDockProps> = ({
  open,
  onClose,
  onSelectAction,
}) => {
  const shortcuts = useAppStore((s) => s.userDoc?.shortcutsConfig);

  const isEnabled = (key?: keyof ShortcutsConfig): boolean => {
    if (!key || !shortcuts) return true;
    return shortcuts[key] !== false;
  };

  const allNutritionActions: DockAction[] = [
    { id: 'search_usda', label: 'Search foods', icon: Search },
    { id: 'scan_barcode', label: 'Scan barcode', icon: Barcode, configKey: 'showBarcode' },
    { id: 'ai_text_log', label: 'Describe a meal', icon: Sparkles, configKey: 'showAiText' },
    { id: 'ai_meal_photo', label: 'Photo of a meal', icon: Camera, configKey: 'showAiPhoto' },
    { id: 'label_scan', label: 'Scan a label', icon: FileText, configKey: 'showAiPhoto' },
    { id: 'recipe_import', label: 'Recipes', icon: UtensilsCrossed },
    { id: 'quick_add', label: 'Quick add', icon: Zap, configKey: 'showQuickAdd' },
    { id: 'quick_edit_day', label: 'Estimate the day', icon: Flame, configKey: 'showQuickAdd' },
  ];

  const allTrainingActions: DockAction[] = [
    { id: 'start_workout_coach', label: 'Start workout', icon: Play, configKey: 'showWorkout' },
    { id: 'solo_workout', label: 'Empty workout', icon: Dumbbell, configKey: 'showWorkout' },
    { id: 'log_cardio', label: 'Cardio and steps', icon: Footprints, configKey: 'showCardio' },
    { id: 'log_weight', label: 'Weigh in', icon: Scale, configKey: 'showWeight' },
  ];

  const nutritionActions = allNutritionActions.filter((a) => isEnabled(a.configKey));
  const trainingActions = allTrainingActions.filter((a) => isEnabled(a.configKey));

  const trigger = (action: QuickActionType) => {
    onClose();
    onSelectAction(action);
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Log something"
    >
      <div className="space-y-6">
        <ActionGroup title="Food" actions={nutritionActions} onPick={trigger} />
        {trainingActions.length > 0 && (
          <ActionGroup title="Training and body" actions={trainingActions} onPick={trigger} />
        )}
        <HabitGroup />
      </div>
    </BottomSheetModal>
  );
};
