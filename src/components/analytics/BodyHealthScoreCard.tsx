import { getStepGoal } from '@/lib/stepGoal';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { CoachNote, LevelBar } from '@/components/strata/Notes';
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
export interface BodyHealthScoreCardProps {
  compact?: boolean;
}

/**
 * Intelligence Add-On A: Overall Body Health & Vitality Score Card (docs/design.md).
 * Exclusively uses GEMINI_INTELLIGENCE_API_KEY and caches once per local YYYY-MM-DD.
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
    const stepGoal = getStepGoal(userDoc.expenditureModifiers);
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
        label: 'Eating to target',
        score: Math.max(0, Math.min(100, Math.round(metrics.nutritionAdherenceScore))),
        color: 'var(--color-calories)',
        detail: 'Calories and protein over 7 days',
      },
      {
        key: 'micronutrients' as const,
        label: 'Vitamins and minerals',
        score: Math.max(0, Math.min(100, Math.round(metrics.microCoveragePct))),
        color: 'var(--color-carbs)',
        detail: `${Math.round(metrics.microCoveragePct)}% of daily needs`,
      },
      {
        key: 'metabolic' as const,
        label: 'Weight and burn',
        score: Math.max(0, Math.min(100, Math.round(metrics.metabolicScore))),
        color: 'var(--color-expenditure)',
        detail: `Burning about ${metrics.estimatedTDEE} calories a day`,
      },
      {
        key: 'strength' as const,
        label: 'Strength',
        score: Math.max(0, Math.min(100, Math.round(metrics.strengthScore))),
        color: 'var(--color-strength)',
        detail: `${metrics.weeklyHardSets} hard sets this week`,
      },
      {
        key: 'recovery' as const,
        label: 'Steps and water',
        score: Math.max(0, Math.min(100, Math.round(metrics.recoveryScore))),
        color: 'var(--color-water)',
        detail: `${metrics.avgSteps7d.toLocaleString()} steps and ${(metrics.avgWaterMl7d / 1000).toFixed(1)}L of water a day`,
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

  const score = Math.max(0, Math.min(100, liveOverallScore));

  return (
    <CoachNote
      title={report ? report.headline : 'Adding up your last 7 days'}
      loading={loading}
      onRefresh={() => void loadReport(true)}
      refreshLabel="Refresh overall score"
    >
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
          <div aria-label={`Overall score ${score} out of 100`} className="flex items-baseline gap-2">
            <span className="mf-hero nums text-[clamp(56px,3.5rem,18.6667*var(--frame-vw))]">{score}</span>
            <span className="text-[1rem] text-ink-dim">of 100</span>
          </div>
          {!compact && <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{report.summary}</p>}
          <div className="space-y-4 pt-1">
            {livePillars.map((p) => (
              <div key={p.key}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[0.9375rem] font-semibold text-ink">{p.label}</span>
                  <span className="text-[1rem] font-bold nums text-ink">{p.score}</span>
                </div>
                <LevelBar pct={p.score} color={p.color} label={p.label} className="mt-1.5 h-2.5" />
                {!compact && <p className="mt-1.5 text-[0.875rem] text-ink-dim nums">{p.detail}</p>}
              </div>
            ))}
          </div>
          {!compact && (
            <>
              <dl className="pt-2 space-y-3 text-[0.9375rem] leading-snug">
                <div>
                  <dt className="font-semibold text-ink">Going well</dt>
                  <dd className="mt-0.5 text-ink-soft">{report.topStrength}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-ink">Biggest win left</dt>
                  <dd className="mt-0.5 text-ink-soft">{report.topOpportunity}</dd>
                </div>
              </dl>
              {report.actionSteps.length > 0 && (
                <div className="pt-1 text-[0.9375rem] leading-snug">
                  <div className="font-semibold text-ink">This week</div>
                  <ul className="mt-1.5 space-y-1.5 list-disc pl-5 text-ink-soft marker:text-ink-faint">
                    {report.actionSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </>
      )}
    </CoachNote>
  );
};
