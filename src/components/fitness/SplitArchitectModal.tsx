import React, { useMemo, useState } from 'react';
import { StackingMark } from '@/components/ui/StackingLayers';
import { Crest } from '@/components/strata/Ground';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { useAppStore } from '@/store/useAppStore';
import { EXERCISE_LIBRARY } from '@/data/exercises';
import { resolveExerciseById } from '@/lib/fitnessEngine';
import {
  generateDynamicSplitPlan,
  type DynamicSplitResult,
} from '@/services/aiService';
import type { PlanReason, SplitDayPlan } from '@/types';

export interface SplitArchitectModalProps {
  open: boolean;
  onClose: () => void;
}

interface PreviousPlan {
  splitName: string;
  splitDays: SplitDayPlan[];
  trainingReasons?: PlanReason[];
  weeklyLiftingDays: number;
}

const FOCUS_OPTIONS = [
  'Balanced',
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Quads',
  'Glutes & Hams',
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Builds a training plan from days, time, focus and equipment. Every exercise it uses exists in the library. */
export const SplitArchitectModal: React.FC<SplitArchitectModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const customExercises = useAppStore((s) => s.customExercises);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const undoKey = `obsidian_split_undo_${userDoc.uid}`;

  const [daysPerWeek, setDaysPerWeek] = useState<number>(
    Math.max(2, Math.min(6, userDoc.profile.weeklyLiftingDays || 4))
  );
  const [sessionMinutes, setSessionMinutes] = useState<number>(
    Math.max(30, Math.min(90, userDoc.activePlan.splitDays[0]?.estimatedMinutes || 60))
  );
  const [focusMuscles, setFocusMuscles] = useState<string[]>(['Balanced']);
  const [injuryNotes, setInjuryNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [proposal, setProposal] = useState<DynamicSplitResult | null>(null);
  const [previousPlan, setPreviousPlan] = useState<PreviousPlan | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(undoKey);
      return raw ? (JSON.parse(raw) as PreviousPlan) : null;
    } catch {
      return null;
    }
  });
  const [applied, setApplied] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDaysPerWeek(Math.max(2, Math.min(6, userDoc.profile.weeklyLiftingDays || 4)));
      setSessionMinutes(
        Math.max(30, Math.min(90, userDoc.activePlan.splitDays[0]?.estimatedMinutes || 60))
      );
      setApplied(false);
      if (typeof window !== 'undefined') {
        try {
          const raw = window.sessionStorage.getItem(undoKey);
          setPreviousPlan(
            raw
              ? (JSON.parse(raw) as PreviousPlan)
              : null
          );
        } catch {
          // ignore storage errors
        }
      }
    }
  }

  const activeGym = useMemo(
    () =>
      userDoc.gymProfiles.find((g) => g.id === userDoc.activeGymProfileId) ||
      userDoc.gymProfiles[0],
    [userDoc.activeGymProfileId, userDoc.gymProfiles]
  );

  const allExercises = useMemo(
    // Automatic plans keep to the checked exercises and their own ones
    () => [...Object.values(customExercises).filter((e) => !e.fromBigList), ...EXERCISE_LIBRARY],
    [customExercises]
  );

  const toggleFocus = (item: string) => {
    if (item === 'Balanced') {
      setFocusMuscles(['Balanced']);
      return;
    }
    setFocusMuscles((prev) => {
      const withoutBalanced = prev.filter((x) => x !== 'Balanced');
      const exists = withoutBalanced.includes(item);
      const next = exists
        ? withoutBalanced.filter((x) => x !== item)
        : [...withoutBalanced, item].slice(0, 3);
      return next.length === 0 ? ['Balanced'] : next;
    });
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setApplied(false);
    const res = await generateDynamicSplitPlan({
      goal: userDoc.activePlan.goal,
      daysPerWeek,
      sessionMinutes,
      focusMuscles: focusMuscles.filter((m) => m !== 'Balanced'),
      injuryNotes,
      gymEquipment: activeGym?.equipment || ['bodyweight', 'dumbbells', 'barbell_rack'],
      availableExercises: allExercises,
      userDoc,
    });
    setProposal(res);
    setGenerating(false);
  };

  const handleApply = () => {
    if (!proposal) return;
    const backup = {
      splitName: userDoc.activePlan.splitName,
      splitDays: userDoc.activePlan.splitDays,
      trainingReasons: userDoc.activePlan.trainingReasons,
      weeklyLiftingDays: userDoc.profile.weeklyLiftingDays,
    };
    setPreviousPlan(backup);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(undoKey, JSON.stringify(backup));
      } catch {
        // ignore storage errors
      }
    }
    saveUserDocument({
      ...userDoc,
      profile: {
        ...userDoc.profile,
        weeklyLiftingDays: proposal.splitDays.length,
      },
      activePlan: {
        ...userDoc.activePlan,
        splitName: proposal.splitName,
        splitDays: proposal.splitDays,
        // The reasons belonged to the plan this one replaces
        trainingReasons: undefined,
      },
    });
    setApplied(true);
  };

  const handleUndo = () => {
    if (!previousPlan) return;
    saveUserDocument({
      ...userDoc,
      profile: {
        ...userDoc.profile,
        weeklyLiftingDays: previousPlan.weeklyLiftingDays,
      },
      activePlan: {
        ...userDoc.activePlan,
        splitName: previousPlan.splitName,
        splitDays: previousPlan.splitDays,
        trainingReasons: previousPlan.trainingReasons,
      },
    });
    setApplied(false);
    setPreviousPlan(null);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(undoKey);
      } catch {
        // ignore storage errors
      }
    }
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Build a training plan"
      subtitle={`Uses what you have at ${activeGym?.name || 'your gym'}`}
    >
      <div className="space-y-7">
        <HorizontalRulerDial
          compact
          label="Training days a week"
          value={daysPerWeek}
          onChange={setDaysPerWeek}
          min={2}
          max={6}
          step={1}
          unit="days"
          accentColor="var(--color-strength)"
        />
        <HorizontalRulerDial
          compact
          label="Time for each session"
          value={sessionMinutes}
          onChange={setSessionMinutes}
          min={30}
          max={90}
          step={5}
          unit="min"
          accentColor="var(--color-strength)"
        />

        <div>
          <h3 className="text-[1rem] font-semibold text-ink mb-2.5">Focus on, up to three</h3>
          <div className="flex flex-wrap gap-2">
            {FOCUS_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                aria-pressed={focusMuscles.includes(opt)}
                onClick={() => toggleFocus(opt)}
                className="mf-press mf-chip"
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="split-injury-notes" className="block mb-1.5 text-[0.875rem] text-ink-dim">
            Anything to avoid?
          </label>
          <input
            id="split-injury-notes"
            type="text"
            placeholder="Sore shoulder, no heavy squats"
            value={injuryNotes}
            onChange={(e) => setInjuryNotes(e.target.value)}
            className="mf-field w-full"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={generating}
          className={`mf-press w-full min-h-[52px] ${proposal && !generating ? 'mf-chip' : 'mf-btn-white'}`}
        >
          {generating && <StackingMark className="w-4 mr-2 align-middle" />}
            {generating ? 'Building your plan' : proposal ? 'Build another' : 'Build my plan'}
        </button>

        {proposal && (
          <section aria-label="Your new plan" className="mf-settle-in">
            {proposal.apiError && (
              <div className="mb-4">
                <AiErrorBanner
                  compact
                  message={proposal.apiError}
                  onRetry={() => void handleGenerate()}
                  retrying={generating}
                />
              </div>
            )}
            <h3 className="mf-bed-title">{proposal.splitName}</h3>
            <p className="mt-1.5 text-[0.9375rem] text-ink-soft leading-[1.45]">{proposal.rationale}</p>

            <div className="mt-3 -mx-5">
              {proposal.splitDays.map((day, i) => (
                <div key={day.id} className="pb-5">
                  <div className={`relative mt-4 px-5 pt-1 pb-3 text-on-ink ${i % 2 ? 'bg-strength-alt' : 'bg-strength'}`}>
                    <Crest tone={i % 2 ? 'strength-alt' : 'strength'} seed={i * 1.9 + 0.4} height={14} />
                    <div className="flex items-baseline justify-between gap-3">
                      <h4 className="text-[1.0625rem] font-bold leading-snug">{day.name}</h4>
                      <span className="text-[0.875rem] font-semibold nums shrink-0">
                        {(day.dayOfWeek !== undefined && WEEKDAY_NAMES[day.dayOfWeek]) || 'Any day'},{' '}
                        {day.estimatedMinutes} min
                      </span>
                    </div>
                  </div>
                  <p className="px-5 pt-2.5 text-[0.9375rem] text-ink-soft leading-[1.45]">
                    {day.targetExerciseIds
                      .map((id) => resolveExerciseById(id, customExercises)?.name || id)
                      .join(', ')}
                  </p>
                </div>
              ))}
            </div>

            {applied ? (
              <div className="flex items-center justify-between gap-3">
                <span role="status" className="text-[0.9375rem] font-semibold text-ink">
                  This is your plan now
                </span>
                <button type="button" onClick={handleUndo} className="mf-press mf-chip">
                  Undo
                </button>
              </div>
            ) : (
              <button type="button" onClick={handleApply} className="mf-press mf-btn-white w-full min-h-[52px]">
                Use this plan
              </button>
            )}
          </section>
        )}
      </div>
    </BottomSheetModal>
  );
};
