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

const GOAL_OPTIONS: { id: PrimaryGoal; label: string }[] = [
  { id: 'fat_loss', label: 'Lose Weight' },
  { id: 'maintenance', label: 'Maintain' },
  { id: 'muscle_gain', label: 'Gain Weight' },
  { id: 'body_recomp', label: 'Body Recomp' },
  { id: 'athletic', label: 'Athletic' },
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
      title={mode === 'new' ? 'New Goal' : 'Edit Goal'}
      subtitle={
        mode === 'new'
          ? 'Set a fresh direction and recalculate safe targets'
          : 'Adjust target weight, pace, or weekly check-in day'
      }
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-2">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]">
            Primary Goal
          </div>
          <div className="grid grid-cols-2 gap-2">
            {GOAL_OPTIONS.map((opt) => {
              const active = goal === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectGoal(opt.id)}
                  className={`min-h-[40px] px-3 rounded-xl text-[13px] font-semibold border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#121212] border-white'
                      : 'bg-[#222222] border-[#343434] text-[#DCDCDC] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {showWeightAndPace && (
          <>
            <div className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
              <HorizontalRulerDial
                compact
                label="TARGET WEIGHT"
                value={dispGoalWeight}
                onChange={(nextDisp) => setGoalWeightKg(parseWeightInputToKg(nextDisp, unitSystem))}
                min={unitSystem === 'imperial' ? 80 : 35}
                max={unitSystem === 'imperial' ? 400 : 185}
                step={unitSystem === 'imperial' ? 0.5 : 0.2}
                unit={unitLabel}
                accentColor="#50B87F"
              />
            </div>

            <div className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
              <HorizontalRulerDial
                compact
                label="WEEKLY PACE (% BODY WEIGHT)"
                value={weeklyRateAbs}
                onChange={setWeeklyRateAbs}
                min={rateBounds.min}
                max={rateBounds.max}
                step={rateBounds.step}
                unit="% BW/wk"
                accentColor="#A882F6"
              />
            </div>
          </>
        )}

        <div className="space-y-2">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]">
            Weekly Check-In Day
          </div>
          <div className="grid grid-cols-7 gap-1">
            {CHECKIN_DAYS.map((day) => {
              const active = checkInDay.toLowerCase() === day.toLowerCase();
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setCheckInDay(day)}
                  className={`min-h-[36px] rounded-full text-[12.5px] font-semibold text-center cursor-pointer transition-colors ${
                    active
                      ? 'bg-white text-[#121212]'
                      : 'bg-[#222222] border border-[#343434] text-[#B0B0B0] hover:text-white'
                  }`}
                >
                  {day.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>

        <button type="submit" className="w-full h-11 mf-btn-white text-[14px] cursor-pointer">
          {mode === 'new' ? 'Save New Goal' : 'Save Goal Changes'}
        </button>
      </form>
    </BottomSheetModal>
  );
};
