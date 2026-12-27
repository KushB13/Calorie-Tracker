import React, { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { CoachNote, LevelBar } from '@/components/strata/Notes';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import {
  applyDeloadToPlan,
  isPlanInDeload,
  type MuscleVolumeLandmark,
} from '@/lib/fitnessEngine';
import {
  generateReadinessAssessment,
  hashString,
  type ReadinessAssessment,
} from '@/services/aiService';
import { describePersonForAi } from '@/lib/personForAi';
import { getLocalDateWindow } from '@/utils/date';
import type { UserDocument } from '@/types';

export interface ReadinessCoachCardProps {
  weeklyVolume: MuscleVolumeLandmark[];
}

/**
 * Feature #4: Auto-Regulation & Deload Readiness Coach Card (strictly docs/design.md).
 * Exclusively uses GEMINI_INTELLIGENCE_API_KEY and calm semantic badges (NEVER red shame).
 */
export const ReadinessCoachCard: React.FC<ReadinessCoachCardProps> = ({ weeklyVolume }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const preDeloadKey = `obsidian_pre_deload_${userDoc.uid}`;
  const deloadActive = isPlanInDeload(userDoc.activePlan);

  const [assessment, setAssessment] = useState<ReadinessAssessment | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasPreDeloadBackup, setHasPreDeloadBackup] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(window.sessionStorage.getItem(preDeloadKey));
    } catch {
      return false;
    }
  });

  const adaptive = useMemo(
    () =>
      computeAdaptiveTDEE({
        userDoc,
        dailyLogs,
        biometrics,
        endDateKey: selectedDate,
        lookbackDays: 14,
      }),
    [userDoc, dailyLogs, biometrics, selectedDate]
  );

  const metrics = useMemo(() => {
    const window7 = new Set(getLocalDateWindow(selectedDate, 7));
    const recentWorkoutCount7d = Object.values(workouts).filter((w) => window7.has(w.date)).length;
    const weeklyHardSets = weeklyVolume.reduce((acc, m) => acc + m.completedSets, 0);
    const overMavMuscles = weeklyVolume
      .filter((m) => m.zone === 'mav_to_mrv' || m.zone === 'above_mrv')
      .map((m) => m.label);
    const underMevMuscles = weeklyVolume
      .filter((m) => m.zone === 'below_mev')
      .map((m) => m.label);
    return { recentWorkoutCount7d, weeklyHardSets, overMavMuscles, underMevMuscles };
  }, [selectedDate, workouts, weeklyVolume]);

  const person = useMemo(() => describePersonForAi(userDoc), [userDoc]);
  const readinessCacheKey = `obsidian_readiness_${userDoc.uid}_${selectedDate}_${metrics.weeklyHardSets}_${metrics.recentWorkoutCount7d}_${userDoc.macroTargets.calories}_${userDoc.activePlan.goal}_${hashString(person)}`;

  const latestRef = React.useRef({
    estimatedTDEE: adaptive.estimatedTDEE,
    targetCalories: userDoc.macroTargets.calories,
    goal: userDoc.activePlan.goal,
    person,
    metrics,
  });
  latestRef.current = {
    estimatedTDEE: adaptive.estimatedTDEE,
    targetCalories: userDoc.macroTargets.calories,
    goal: userDoc.activePlan.goal,
    person,
    metrics,
  };

  const runAssessment = async (forceRefresh = false) => {
    if (!forceRefresh && typeof window !== 'undefined') {
      try {
        const cached = window.sessionStorage.getItem(readinessCacheKey);
        if (cached) {
          const parsed = JSON.parse(cached) as ReadinessAssessment;
          if (parsed && parsed.usedGemini && typeof parsed.readinessScore === 'number' && parsed.headline) {
            setAssessment(parsed);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    setLoading(true);
    const cur = latestRef.current;
    const res = await generateReadinessAssessment({
      estimatedTDEE: cur.estimatedTDEE,
      targetCalories: cur.targetCalories,
      weeklyHardSets: cur.metrics.weeklyHardSets,
      recentWorkoutCount7d: cur.metrics.recentWorkoutCount7d,
      overMavMuscles: cur.metrics.overMavMuscles,
      underMevMuscles: cur.metrics.underMevMuscles,
      goal: cur.goal,
      person: cur.person,
    });
    setAssessment(res);
    if (res.usedGemini && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(readinessCacheKey, JSON.stringify(res));
      } catch {
        // ignore storage errors
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    if (typeof window !== 'undefined') {
      try {
        const cached = window.sessionStorage.getItem(readinessCacheKey);
        if (cached) {
          const parsed = JSON.parse(cached) as ReadinessAssessment;
          if (parsed && parsed.usedGemini && typeof parsed.readinessScore === 'number' && parsed.headline) {
            setAssessment(parsed);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    setLoading(true);
    const cur = latestRef.current;
    void generateReadinessAssessment({
      estimatedTDEE: cur.estimatedTDEE,
      targetCalories: cur.targetCalories,
      weeklyHardSets: cur.metrics.weeklyHardSets,
      recentWorkoutCount7d: cur.metrics.recentWorkoutCount7d,
      overMavMuscles: cur.metrics.overMavMuscles,
      underMevMuscles: cur.metrics.underMevMuscles,
      goal: cur.goal,
      person: cur.person,
    }).then((res) => {
      if (active) {
        setAssessment(res);
        setLoading(false);
        if (res.usedGemini && typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(readinessCacheKey, JSON.stringify(res));
          } catch {
            // ignore storage errors
          }
        }
      }
    });
    return () => {
      active = false;
    };
  }, [readinessCacheKey]);

  const handleApplyDeload = () => {
    if (deloadActive) return;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(preDeloadKey, JSON.stringify(userDoc.activePlan));
        setHasPreDeloadBackup(true);
      } catch {
        // ignore storage errors
      }
    }
    saveUserDocument({
      ...userDoc,
      activePlan: applyDeloadToPlan(userDoc.activePlan),
    });
  };

  const handleUndoDeload = () => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(preDeloadKey);
      if (!raw) return;
      const previousPlan = JSON.parse(raw) as UserDocument['activePlan'];
      window.sessionStorage.removeItem(preDeloadKey);
      setHasPreDeloadBackup(false);
      saveUserDocument({
        ...userDoc,
        activePlan: previousPlan,
      });
    } catch {
      // ignore parse/storage errors
    }
  };

  const readinessScore = Math.max(0, Math.min(100, assessment?.readinessScore ?? 0));

  return (
    <CoachNote
      title={assessment ? assessment.headline : 'Checking how recovered you are'}
      loading={loading}
      onRefresh={() => void runAssessment(true)}
      refreshLabel="Refresh recovery check"
    >
      {assessment && (
        <>
          {assessment.apiError && (
            <AiErrorBanner
              compact
              message={assessment.apiError}
              onRetry={() => void runAssessment(true)}
              retrying={loading}
            />
          )}
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[0.9375rem] font-semibold text-ink">Recovery</span>
              <span className="text-[1.375rem] font-extrabold nums text-ink">{readinessScore} of 100</span>
            </div>
            <LevelBar pct={readinessScore} color="strength" label="Recovery" className="mt-2 h-3" />
            <p className="mt-2 text-[0.875rem] text-ink-dim nums">
              {metrics.weeklyHardSets} hard sets in 7 days,{' '}
              {assessment.deficitDepthKcal > 0
                ? `eating ${assessment.deficitDepthKcal} calories a day below burn`
                : 'eating enough to recover'}
            </p>
          </div>

          <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{assessment.guidance}</p>

          {(assessment.status === 'deload' || deloadActive) && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyDeload}
                disabled={deloadActive}
                aria-pressed={deloadActive}
                className="mf-press mf-chip disabled:cursor-default"
              >
                {deloadActive && <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
                {deloadActive ? 'Lighter week is on' : 'Take a lighter week'}
              </button>
              {deloadActive && hasPreDeloadBackup && (
                <button type="button" onClick={handleUndoDeload} className="mf-press mf-chip">
                  Undo
                </button>
              )}
            </div>
          )}
        </>
      )}
    </CoachNote>
  );
};
