import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Check, RefreshCw, Sparkles } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import type { MuscleVolumeLandmark } from '@/lib/fitnessEngine';
import {
  generateReadinessAssessment,
  GEMINI_MODEL,
  isIntelligenceGeminiConfigured,
  type ReadinessAssessment,
} from '@/services/aiService';
import { getLocalDateWindow } from '@/utils/date';

export interface ReadinessCoachCardProps {
  weeklyVolume: MuscleVolumeLandmark[];
}

/**
 * Feature #4: Auto-Regulation & Deload Readiness Coach Card (strictly docs/design.md).
 * Exclusively uses VITE_GEMINI_INTELLIGENCE_API_KEY and calm semantic badges (NEVER red shame).
 */
export const ReadinessCoachCard: React.FC<ReadinessCoachCardProps> = ({ weeklyVolume }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const [assessment, setAssessment] = useState<ReadinessAssessment | null>(null);
  const [loading, setLoading] = useState(false);
  const [deloadApplied, setDeloadApplied] = useState(false);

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

  const readinessCacheKey = `obsidian_readiness_${userDoc.uid}_${selectedDate}_${metrics.weeklyHardSets}_${metrics.recentWorkoutCount7d}_${userDoc.macroTargets.calories}_${userDoc.activePlan.goal}`;

  const latestRef = React.useRef({
    estimatedTDEE: adaptive.estimatedTDEE,
    targetCalories: userDoc.macroTargets.calories,
    goal: userDoc.activePlan.goal,
    metrics,
  });
  latestRef.current = {
    estimatedTDEE: adaptive.estimatedTDEE,
    targetCalories: userDoc.macroTargets.calories,
    goal: userDoc.activePlan.goal,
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
    const trimmedDays = userDoc.activePlan.splitDays.map((day) => ({
      ...day,
      focus: day.focus.includes('Deload') ? day.focus : `${day.focus} • Deload (3–4 RIR)`,
      targetExerciseIds: day.targetExerciseIds.slice(0, Math.max(3, day.targetExerciseIds.length - 1)),
      estimatedMinutes: Math.max(30, Math.round(day.estimatedMinutes * 0.75)),
    }));
    saveUserDocument({
      ...userDoc,
      activePlan: {
        ...userDoc.activePlan,
        splitName: userDoc.activePlan.splitName.includes('Deload')
          ? userDoc.activePlan.splitName
          : `${userDoc.activePlan.splitName} (Deload Week)`,
        splitDays: trimmedDays,
      },
    });
    setDeloadApplied(true);
  };

  const accent =
    assessment?.status === 'deload'
      ? '#A882F6'
      : assessment?.status === 'push'
        ? '#50B87F'
        : '#5B9DF9';

  const statusLabel =
    assessment?.status === 'deload'
      ? 'DELOAD READY'
      : assessment?.status === 'push'
        ? 'PUSH OVERLOAD'
        : 'STEADY ZONE';

  return (
    <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" style={{ color: accent }} />
          </div>
          <div className="min-w-0">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9E9E9E]">
              Auto-Regulation &amp; Readiness
            </div>
            <div className="text-[14.5px] font-semibold text-white truncate">
              {assessment ? assessment.headline : 'Evaluating recovery load...'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {assessment && (
            <span
              className="px-2.5 py-1 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[11px] font-mono-telemetry font-bold"
              style={{ color: accent }}
            >
              {assessment.readinessScore}/100
            </span>
          )}
          <button
            type="button"
            onClick={() => void runAssessment(true)}
            disabled={loading}
            aria-label="Refresh Readiness Assessment"
            className="w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#A882F6]' : ''}`} />
          </button>
        </div>
      </div>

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
          <p className="text-[12.5px] text-[#CFCFCF] leading-relaxed">{assessment.guidance}</p>

          <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className="px-2.5 py-0.5 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[10px] font-mono-telemetry font-semibold"
                style={{ color: accent }}
              >
                {statusLabel}
              </span>
              <span className="text-[11px] font-mono-telemetry text-[#8A8A8A]">
                {metrics.weeklyHardSets} sets/7d •{' '}
                {assessment.deficitDepthKcal > 0
                  ? `-${assessment.deficitDepthKcal} kcal/d`
                  : 'Maintenance/Surplus'}
              </span>
            </div>

            {assessment.status === 'deload' && (
              <button
                type="button"
                onClick={handleApplyDeload}
                disabled={deloadApplied}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  deloadApplied
                    ? 'bg-[#50B87F] text-[#121212]'
                    : 'bg-white text-[#121212] hover:opacity-90'
                }`}
              >
                {deloadApplied ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Deload Active</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Apply Deload Week</span>
                  </>
                )}
              </button>
            )}
          </div>

          {isIntelligenceGeminiConfigured && (
            <div className="text-[10px] font-mono-telemetry text-[#7A7A7A]">
              {GEMINI_MODEL} • Auto-regulation active
            </div>
          )}
        </>
      )}
    </div>
  );
};
