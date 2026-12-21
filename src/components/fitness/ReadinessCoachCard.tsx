import React, { useEffect, useMemo, useState } from 'react';
import { Check, RefreshCw, RotateCcw } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { ObsidianOptionIcon } from '@/components/ui/ObsidianIcons';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import {
  applyDeloadToPlan,
  isPlanInDeload,
  type MuscleVolumeLandmark,
} from '@/lib/fitnessEngine';
import {
  generateReadinessAssessment,
  type ReadinessAssessment,
} from '@/services/aiService';
import { getLocalDateWindow } from '@/utils/date';
import type { UserDocument } from '@/types';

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

  const accent =
    assessment?.status === 'deload'
      ? '#A882F6'
      : assessment?.status === 'push'
        ? '#50B87F'
        : '#5B9DF9';

  const statusLabel =
    assessment?.status === 'deload'
      ? 'Deload Ready'
      : assessment?.status === 'push'
        ? 'Push Overload'
        : 'Steady Zone';

  const readinessScore = Math.max(0, Math.min(100, assessment?.readinessScore ?? 0));

  return (
    <section className="obsidian-card p-4 space-y-3.5 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="readiness" />
          <h3 className="text-[16px] font-semibold text-white leading-snug line-clamp-2 min-w-0">
            {assessment ? assessment.headline : 'Evaluating recovery load...'}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => void runAssessment(true)}
          disabled={loading}
          aria-label="Refresh Readiness Assessment"
          className="mf-press w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#DCDCDC] hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#5B9DF9]' : ''}`} />
        </button>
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

          {/* Horizontal 0-100 Readiness Gauge Bar */}
          <div className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13.5px] font-semibold" style={{ color: accent }}>
                {statusLabel}
              </span>
              <span className="text-[16px] tabular-telemetry font-bold text-white">
                {readinessScore}
                <span className="text-[12px] font-normal text-[#8E8E8E]">/100</span>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#262626] overflow-hidden">
              <div
                className="h-full rounded-full mf-bar-grow transition-all duration-300"
                style={{ width: `${Math.max(6, readinessScore)}%`, backgroundColor: accent }}
              />
            </div>
            <div className="flex items-center justify-between text-[12.5px] tabular-telemetry text-[#B0B0B0]">
              <span>{metrics.weeklyHardSets} hard sets / 7d</span>
              <span>
                {assessment.deficitDepthKcal > 0
                  ? `-${assessment.deficitDepthKcal} kcal/d`
                  : 'Maintenance / Surplus'}
              </span>
            </div>
          </div>

          <p className="text-[14px] text-[#DCDCDC] leading-relaxed">{assessment.guidance}</p>

          {(assessment.status === 'deload' || deloadActive) && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyDeload}
                disabled={deloadActive}
                className={`mf-press flex-1 h-11 rounded-full text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-default ${
                  deloadActive
                    ? 'bg-[#50B87F] text-[#121212]'
                    : 'bg-white text-[#121212] hover:opacity-90'
                }`}
              >
                {deloadActive ? (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Deload Week Active</span>
                  </>
                ) : (
                  <span>Apply Deload Week</span>
                )}
              </button>
              {deloadActive && hasPreDeloadBackup && (
                <button
                  type="button"
                  onClick={handleUndoDeload}
                  className="mf-press h-11 px-4 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Undo</span>
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};
