import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { HeartPulse, RefreshCw, Sparkles } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import {
  generateBodyHealthScore,
  GEMINI_MODEL,
  isIntelligenceGeminiConfigured,
  type BodyHealthReport,
} from '@/services/aiService';
import { getLocalDateWindow } from '@/utils/date';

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
        const calDiffPct =
          Math.abs(log.dailyTotals.calories - userDoc.macroTargets.calories) /
          Math.max(1, userDoc.macroTargets.calories);
        const proRatio = Math.min(1, log.dailyTotals.proteinG / Math.max(1, userDoc.macroTargets.proteinG));
        calHitSum += Math.max(0, 1 - calDiffPct * 2.2) * 100;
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
    const waterScore = Math.min(100, Math.round((avgWaterMl7d / 2500) * 100));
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
  }, [userDoc.uid, selectedDate]);

  const scoreColor =
    (report?.overallScore ?? 70) >= 82
      ? '#50B87F'
      : (report?.overallScore ?? 70) >= 66
        ? '#5B9DF9'
        : (report?.overallScore ?? 70) >= 48
          ? '#F8D053'
          : '#A882F6';

  return (
    <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
            <HeartPulse className="w-4 h-4" style={{ color: scoreColor }} />
          </div>
          <div className="min-w-0">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9E9E9E]">
              Overall Body Health &amp; Vitality
            </div>
            <div className="text-[15px] font-semibold text-white truncate">
              {report ? report.headline : 'Computing 5-pillar body health...'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {report && (
            <div
              className="px-2.5 py-1 rounded-full bg-[#1B1B1B] border font-mono-telemetry text-[12px] font-bold"
              style={{ borderColor: scoreColor, color: scoreColor }}
            >
              {report.overallScore}/100
            </div>
          )}
          <button
            type="button"
            onClick={() => void loadReport(true)}
            disabled={loading}
            aria-label="Refresh Body Health Score"
            className="w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#50B87F]' : ''}`} />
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
          <p className="text-[12.5px] text-[#CFCFCF] leading-relaxed">{report.summary}</p>

          {/* 5 Pillar Bars */}
          <div className="space-y-2 pt-1">
            {report.pillars.map((p) => (
              <div key={p.key} className="space-y-1">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-[#E5E5E5] font-medium">{p.label}</span>
                  <span className="font-mono-telemetry text-[#9E9E9E]">
                    {!compact && <span className="mr-2 text-[10.5px]">{p.detail}</span>}
                    <span className="font-semibold text-white">{p.score}</span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1B1B1B] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(4, p.score)}%`, backgroundColor: p.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          {!compact && (
            <>
              {/* Strength & Opportunity Pills */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="p-2.5 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E]">
                  <div className="text-[9.5px] uppercase tracking-wider text-[#50B87F] font-semibold">
                    Top Strength
                  </div>
                  <div className="text-[11.5px] text-white mt-0.5 leading-snug">
                    {report.topStrength}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E]">
                  <div className="text-[9.5px] uppercase tracking-wider text-[#F8D053] font-semibold">
                    Top Opportunity
                  </div>
                  <div className="text-[11.5px] text-white mt-0.5 leading-snug">
                    {report.topOpportunity}
                  </div>
                </div>
              </div>

              {/* 7-Day Action Habits */}
              {report.actionSteps.length > 0 && (
                <div className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9E9E9E] inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[#A882F6]" />
                      7-Day Health Upgrades
                    </span>
                    {isIntelligenceGeminiConfigured && (
                      <span className="text-[9.5px] font-mono-telemetry text-[#7A7A7A]">
                        {GEMINI_MODEL}
                      </span>
                    )}
                  </div>
                  {report.actionSteps.map((step, i) => (
                    <div key={i} className="flex items-start gap-2 text-[12px] text-[#E5E5E5]">
                      <span className="font-mono-telemetry text-[10.5px] text-[#5B9DF9] font-bold mt-0.5">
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
    </div>
  );
};
