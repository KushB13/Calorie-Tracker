import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { ObsidianOptionIcon } from '@/components/ui/ObsidianIcons';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import { resolveDailyWaterTargetMl } from '@/lib/hydrationEngine';
import {
  generateBodyHealthScore,
  type BodyHealthReport,
} from '@/services/aiService';
import { getLocalDateWindow } from '@/utils/date';

/** The report (and copies cached before the redesign) carries raw hex, so colour by pillar here. */
const PILLAR_COLOR: Partial<Record<string, string>> = {
  nutrition: 'var(--color-calories)',
  micronutrients: 'var(--color-carbs)',
  metabolic: 'var(--color-trend)',
  strength: 'var(--color-protein)',
  recovery: 'var(--color-fat)',
};

export interface BodyHealthScoreCardProps {
  compact?: boolean;
}

/**
 * Intelligence Add-On A: Overall Body Health & Vitality Score Card (docs/design.md).
 * Exclusively uses VITE_GEMINI_INTELLIGENCE_API_KEY and caches once per local YYYY-MM-DD.
 */
export const BodyHealthScoreCard: React.FC<BodyHealthScoreCardProps> = ({ compact = false }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);

  const [report, setReport] = useState<BodyHealthReport | null>(null);
  const [loading, setLoading] = useState(false);

  const metrics = useMemo(() => {
    const days7 = getLocalDateWindow(selectedDate, 7);
    let loggedDays = 0;
    let calHitSum = 0;
    let proHitSum = 0;
    let stepsSum = 0;
    let waterSum = 0;

    for (const dk of days7) {
      const log = dailyLogs[dk];
      if (!log) continue;
      stepsSum += log.steps || 0;
      waterSum += log.waterMl || 0;
      if (log.dailyTotals.calories > 0) {
        loggedDays += 1;
        // Adherence-neutral: never punish eating above target symmetrically via Math.abs.
        // Credit intake up to target linearly, and keep a calm neutral floor above target.
        const calRatio = log.dailyTotals.calories / Math.max(1, userDoc.macroTargets.calories);
        const calScore =
          calRatio <= 1
            ? Math.max(0, calRatio)
            : Math.max(0.75, 1 - (calRatio - 1) * 0.4);
        const proRatio = Math.min(1, log.dailyTotals.proteinG / Math.max(1, userDoc.macroTargets.proteinG));
        calHitSum += calScore * 100;
        proHitSum += proRatio * 100;
      }
    }

    const nutritionAdherenceScore =
      loggedDays > 0
        ? Math.round((calHitSum / loggedDays) * 0.5 + (proHitSum / loggedDays) * 0.5)
        : 55;

    const microReport = computeMicronutrientReport({
      dailyLogs,
      dateKey: selectedDate,
      mode: '7day_avg',
      profile: userDoc.profile,
    });

    const adaptive = computeAdaptiveTDEE({
      userDoc,
      dailyLogs,
      biometrics,
      endDateKey: selectedDate,
      lookbackDays: 14,
    });

    const metabolicScore = Math.min(100, Math.max(40, Math.round(50 + adaptive.confidenceScore * 0.5)));

    const volume = computeWeeklyMuscleVolume(workouts, selectedDate);
    const weeklyHardSets = volume.reduce((acc, m) => acc + m.completedSets, 0);
    const inZoneCount = volume.filter(
      (m) => m.zone === 'mev_to_mav' || m.zone === 'mav_to_mrv'
    ).length;
    const strengthScore =
      weeklyHardSets > 0
        ? Math.min(100, Math.round(45 + (inZoneCount / Math.max(1, volume.length)) * 55))
        : 40;

    const avgSteps7d = Math.round(stepsSum / 7);
    const avgWaterMl7d = Math.round(waterSum / 7);
    const stepGoal = userDoc.expenditureModifiers.baselineSteps || 8000;
    const stepScore = Math.min(100, Math.round((avgSteps7d / Math.max(1, stepGoal)) * 100));
    const waterGoalMl = resolveDailyWaterTargetMl(userDoc);
    const waterScore = Math.min(100, Math.round((avgWaterMl7d / Math.max(1, waterGoalMl)) * 100));
    const recoveryScore = Math.round(stepScore * 0.55 + waterScore * 0.45);

    return {
      nutritionAdherenceScore,
      microCoveragePct: microReport.overallCoveragePct,
      metabolicScore,
      strengthScore,
      recoveryScore,
      avgSteps7d,
      avgWaterMl7d,
      weeklyHardSets,
      estimatedTDEE: adaptive.estimatedTDEE,
    };
  }, [userDoc, selectedDate, dailyLogs, biometrics, workouts]);

  const latestRef = React.useRef({
    goal: userDoc.activePlan.goal,
    strictNoMeatFishEggs: userDoc.profile.strictNoMeatFishEggs,
    metrics,
  });
  latestRef.current = {
    goal: userDoc.activePlan.goal,
    strictNoMeatFishEggs: userDoc.profile.strictNoMeatFishEggs,
    metrics,
  };

  const metricsSig = `${userDoc.uid}|${selectedDate}|${userDoc.activePlan.goal}|${metrics.nutritionAdherenceScore}|${metrics.microCoveragePct}|${metrics.metabolicScore}|${metrics.strengthScore}|${metrics.recoveryScore}|${metrics.avgSteps7d}|${metrics.avgWaterMl7d}|${metrics.weeklyHardSets}|${metrics.estimatedTDEE}`;

  const loadReport = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      const cur = latestRef.current;
      const res = await generateBodyHealthScore({
        uid: userDoc.uid,
        dateKey: selectedDate,
        goal: cur.goal,
        ...cur.metrics,
        strictNoMeatFishEggs: cur.strictNoMeatFishEggs,
        forceRefresh,
      });
      setReport(res);
      setLoading(false);
    },
    [userDoc.uid, selectedDate]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    const cur = latestRef.current;
    void generateBodyHealthScore({
      uid: userDoc.uid,
      dateKey: selectedDate,
      goal: cur.goal,
      ...cur.metrics,
      strictNoMeatFishEggs: cur.strictNoMeatFishEggs,
      forceRefresh: false,
    }).then((res) => {
      if (active) {
        setReport(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [metricsSig, userDoc.uid, selectedDate]);

  const livePillars = useMemo(
    () => [
      {
        key: 'nutrition' as const,
        label: 'Macro Alignment',
        score: Math.max(0, Math.min(100, Math.round(metrics.nutritionAdherenceScore))),
        color: 'var(--color-calories)',
        detail: '7-day calorie & protein consistency',
      },
      {
        key: 'micronutrients' as const,
        label: '84-Micro Density',
        score: Math.max(0, Math.min(100, Math.round(metrics.microCoveragePct))),
        color: 'var(--color-carbs)',
        detail: `${Math.round(metrics.microCoveragePct)}% overall DRI coverage`,
      },
      {
        key: 'metabolic' as const,
        label: 'Metabolic Trend',
        score: Math.max(0, Math.min(100, Math.round(metrics.metabolicScore))),
        color: 'var(--color-trend)',
        detail: `TDEE ${metrics.estimatedTDEE} kcal`,
      },
      {
        key: 'strength' as const,
        label: 'Strength & Volume',
        score: Math.max(0, Math.min(100, Math.round(metrics.strengthScore))),
        color: 'var(--color-protein)',
        detail: `${metrics.weeklyHardSets} hard sets/wk`,
      },
      {
        key: 'recovery' as const,
        label: 'Steps & Hydration',
        score: Math.max(0, Math.min(100, Math.round(metrics.recoveryScore))),
        color: 'var(--color-fat)',
        detail: `${metrics.avgSteps7d.toLocaleString()} steps • ${(metrics.avgWaterMl7d / 1000).toFixed(1)}L/d`,
      },
    ],
    [metrics]
  );

  const liveOverallScore = Math.round(
    livePillars[0].score * 0.25 +
      livePillars[1].score * 0.2 +
      livePillars[2].score * 0.2 +
      livePillars[3].score * 0.2 +
      livePillars[4].score * 0.15
  );

  const displayScore = report ? liveOverallScore : 70;
  const scoreColor =
    displayScore >= 82
      ? 'var(--color-carbs)'
      : displayScore >= 66
        ? 'var(--color-calories)'
        : displayScore >= 48
          ? 'var(--color-fat)'
          : 'var(--color-trend)';

  const scoreVal = Math.max(0, Math.min(100, report ? liveOverallScore : 0));
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - scoreVal / 100);

  return (
    <section className="obsidian-card p-4 space-y-3.5 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="vitality" />
          <h3 className="text-[16px] font-semibold text-ink leading-snug line-clamp-2 min-w-0">
            {report ? report.headline : 'Computing 5-pillar vitality...'}
          </h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {report && (
            <div
              className="relative w-12 h-12 flex items-center justify-center shrink-0"
              aria-label={`Vitality score ${scoreVal} out of 100`}
            >
              <svg width="48" height="48" viewBox="0 0 48 48" className="-rotate-90" aria-hidden="true">
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--color-canvas-alt)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="24"
                  cy="24"
                  r={ringRadius}
                  fill="none"
                  stroke={scoreColor}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span
                className="absolute text-[13.5px] nums font-bold"
                style={{ color: scoreColor }}
              >
                {scoreVal}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => void loadReport(true)}
            disabled={loading}
            aria-label="Refresh Body Health Score"
            className="mf-press w-9 h-9 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge flex items-center justify-center text-ink-soft hover:text-ink cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-carbs' : ''}`} />
          </button>
        </div>
      </div>

      {report && (
        <>
          {report.apiError && (
            <AiErrorBanner
              compact
              message={report.apiError}
              onRetry={() => void loadReport(true)}
              retrying={loading}
            />
          )}
          {!compact && (
            <p className="text-[14px] text-ink-soft leading-relaxed">{report.summary}</p>
          )}

          {/* 5 Visual Pillar Bars */}
          <div className="space-y-2.5 pt-0.5">
            {livePillars.map((p) => (
              <div key={p.key} className="space-y-1.5">
                <div className="flex items-baseline gap-2 text-[14px]">
                  <span className="text-ink font-medium shrink-0">{p.label}</span>
                  <span className="flex-1 min-w-0 truncate text-right nums text-[12.5px] text-ink-dim">
                    {!compact ? p.detail : ''}
                  </span>
                  <span className="nums font-semibold text-ink shrink-0 w-7 text-right">
                    {p.score}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                  <div
                    className="h-full rounded-full mf-bar-grow transition-all duration-300"
                    style={{ width: `${Math.max(4, p.score)}%`, backgroundColor: PILLAR_COLOR[p.key] ?? p.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          {!compact && (
            <>
              {/* Strength & Opportunity Cards */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="p-3.5 rounded-xl bg-canvas-alt border border-hairline">
                  <div className="flex items-center gap-1.5 text-[13px] text-ink font-semibold">
                    <span className="w-2 h-2 rounded-full bg-carbs" aria-hidden="true" />
                    Top Strength
                  </div>
                  <div className="text-[13.5px] text-ink-soft mt-1.5 leading-snug">
                    {report.topStrength}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-canvas-alt border border-hairline">
                  <div className="flex items-center gap-1.5 text-[13px] text-ink font-semibold">
                    <span className="w-2 h-2 rounded-full bg-fat" aria-hidden="true" />
                    Top Opportunity
                  </div>
                  <div className="text-[13.5px] text-ink-soft mt-1.5 leading-snug">
                    {report.topOpportunity}
                  </div>
                </div>
              </div>

              {/* 7-Day Action Habits */}
              {report.actionSteps.length > 0 && (
                <div className="p-3.5 rounded-xl bg-canvas-alt border border-hairline space-y-2.5">
                  <div className="text-[13px] text-ink font-semibold">7-Day Focus</div>
                  {report.actionSteps.map((step, i) => (
                    <div key={i} className="flex items-start gap-2.5 text-[13.5px] text-ink leading-snug">
                      <span className="nums text-[12px] text-calories font-bold mt-0.5">
                        {i + 1}.
                      </span>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
};
