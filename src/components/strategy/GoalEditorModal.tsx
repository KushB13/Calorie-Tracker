import React, { useState } from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { reconcileSafeMacroTargets } from '@/lib/adaptiveEngine';
import { CHECKIN_DAYS } from '@/lib/strategyEngine';
import { useAppStore } from '@/store/useAppStore';
import { displayWeightValue, parseWeightInputToKg } from '@/utils/units';
import type { PrimaryGoal } from '@/types';

export interface GoalEditorModalProps {
  open: boolean;
  mode: 'new' | 'edit';
  onClose: () => void;
}

/** The one set of goal names, used wherever a goal is shown or chosen. */
export const GOAL_OPTIONS: { id: PrimaryGoal; label: string }[] = [
  { id: 'fat_loss', label: 'Lose weight' },
  { id: 'maintenance', label: 'Stay where I am' },
  { id: 'muscle_gain', label: 'Gain weight' },
  { id: 'body_recomp', label: 'Lose fat, keep muscle' },
  { id: 'athletic', label: 'Perform better' },
];

function getRateBounds(goal: PrimaryGoal): { min: number; max: number; step: number; fallback: number } {
  if (goal === 'fat_loss') return { min: 0.2, max: 1.0, step: 0.05, fallback: 0.5 };
  if (goal === 'muscle_gain') return { min: 0.1, max: 0.5, step: 0.05, fallback: 0.25 };
  return { min: 0.1, max: 0.3, step: 0.05, fallback: 0.15 };
}

export const GoalEditorModal: React.FC<GoalEditorModalProps> = ({ open, mode, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const unitSystem = userDoc.profile.unitSystem;
  const unitLabel = unitSystem === 'imperial' ? 'lb' : 'kg';

  const initialGoal = userDoc.activePlan.goal;
  const initialGoalWeightKg = userDoc.profile.goalWeightKg || userDoc.profile.currentWeightKg;
  const initialAbsRate = Math.abs(userDoc.activePlan.weeklyRatePctBW || 0.5);
  const initialCheckInDay = userDoc.activePlan.checkInDay || 'Monday';

  const [goal, setGoal] = useState<PrimaryGoal>(initialGoal);
  const [goalWeightKg, setGoalWeightKg] = useState<number>(initialGoalWeightKg);
  const [weeklyRateAbs, setWeeklyRateAbs] = useState<number>(initialAbsRate);
  const [checkInDay, setCheckInDay] = useState<string>(initialCheckInDay);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevMode, setPrevMode] = useState(mode);

  // Sync local drafts when modal opens or mode switches (avoid LL-009 stale state)
  if ((open && !prevOpen) || (open && mode !== prevMode)) {
    const nextBounds = getRateBounds(initialGoal);
    const clampedRate = Math.max(nextBounds.min, Math.min(nextBounds.max, initialAbsRate || nextBounds.fallback));
    setGoal(initialGoal);
    setGoalWeightKg(initialGoalWeightKg);
    setWeeklyRateAbs(clampedRate);
    setCheckInDay(initialCheckInDay);
  }
  if (open !== prevOpen) setPrevOpen(open);
  if (mode !== prevMode) setPrevMode(mode);

  const showWeightAndPace = goal === 'fat_loss' || goal === 'muscle_gain' || goal === 'body_recomp';
  const rateBounds = getRateBounds(goal);
  const dispGoalWeight = displayWeightValue(goalWeightKg, unitSystem, 1);

  const handleSelectGoal = (nextGoal: PrimaryGoal) => {
    setGoal(nextGoal);
    const bounds = getRateBounds(nextGoal);
    setWeeklyRateAbs((cur) => Math.max(bounds.min, Math.min(bounds.max, cur || bounds.fallback)));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const signedRate =
      goal === 'fat_loss' || goal === 'body_recomp'
        ? -weeklyRateAbs
        : goal === 'muscle_gain'
          ? weeklyRateAbs
          : 0;

    const goalChanged = goal !== userDoc.activePlan.goal;
    const baseTDEE = userDoc.currentTDEE || userDoc.activePlan.initialTDEE || 2200;
    const dailyDeltaKcal = Math.round(((signedRate / 100) * userDoc.profile.currentWeightKg * 7700) / 7);
    const desiredCalories =
      mode === 'new' || goalChanged
        ? baseTDEE + dailyDeltaKcal
        : userDoc.macroTargets.calories;

    const nextDoc = {
      ...userDoc,
      profile: {
        ...userDoc.profile,
        startingWeightKg:
          mode === 'new' ? userDoc.profile.currentWeightKg : userDoc.profile.startingWeightKg,
        goalWeightKg: showWeightAndPace ? goalWeightKg : undefined,
      },
      activePlan: {
        ...userDoc.activePlan,
        goal,
        weeklyRatePctBW: Math.round(signedRate * 100) / 100,
        checkInDay,
      },
    };

    const { macroTargets } = reconcileSafeMacroTargets(nextDoc, {
      calories: desiredCalories,
    });

    saveUserDocument({
      ...nextDoc,
      macroTargets,
    });
    onClose();
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={mode === 'new' ? 'New goal' : 'Edit goal'}
      subtitle={
        mode === 'new'
          ? 'Your targets are worked out again from today'
          : 'Change your goal weight, pace or check-in day'
      }
    >
      <form onSubmit={handleSave} className="space-y-7">
        <div className="space-y-2">
          <div className="text-[0.9375rem] font-semibold text-ink">
            I want to
          </div>
          <div className="flex flex-wrap gap-2">
            {GOAL_OPTIONS.map((opt) => {
              const active = goal === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectGoal(opt.id)}
                  aria-pressed={active}
                  className="mf-press mf-chip"
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {showWeightAndPace && (
          <>
            <div>
              <HorizontalRulerDial
                compact
                label="Target weight"
                value={dispGoalWeight}
                onChange={(nextDisp) => setGoalWeightKg(parseWeightInputToKg(nextDisp, unitSystem))}
                min={unitSystem === 'imperial' ? 80 : 35}
                max={unitSystem === 'imperial' ? 400 : 185}
                step={unitSystem === 'imperial' ? 0.5 : 0.2}
                unit={unitLabel}
                accentColor="var(--color-carbs)"
              />
            </div>

            <div>
              <HorizontalRulerDial
                compact
                label="Pace, in % of your weight a week"
                value={weeklyRateAbs}
                onChange={setWeeklyRateAbs}
                min={rateBounds.min}
                max={rateBounds.max}
                step={rateBounds.step}
                unit="%"
                accentColor="var(--color-trend)"
              />
            </div>
          </>
        )}

        <div className="space-y-2">
          <div className="text-[0.9375rem] font-semibold text-ink">
            Check in every week on
          </div>
          <div className="grid grid-cols-7 big:grid-cols-4 gap-1">
            {CHECKIN_DAYS.map((day) => {
              const active = checkInDay.toLowerCase() === day.toLowerCase();
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setCheckInDay(day)}
                  aria-pressed={active}
                  className="mf-press mf-chip !px-0"
                >
                  {day.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>

        <button type="submit" className="w-full min-h-[52px] mf-btn-white text-[1.0625rem] cursor-pointer">
          {mode === 'new' ? 'Start this goal' : 'Save changes'}
        </button>
      </form>
    </BottomSheetModal>
  );
};
