import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { ObsidianOptionIcon } from '@/components/ui/ObsidianIcons';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE, computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import {
  generateTrendForecast,
  type TrendForecast,
} from '@/services/aiService';

/**
 * Weight Trend & Plateau Forecaster Card (docs/design.md).
 * Exclusively uses VITE_GEMINI_INTELLIGENCE_API_KEY and caches once per local YYYY-MM-DD.
 */
export const TrendForecastCard: React.FC = () => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);

  const [forecast, setForecast] = useState<TrendForecast | null>(null);
  const [loading, setLoading] = useState(false);

  const trendStats = useMemo(() => {
    const ema = computeEmaWeightSeries(biometrics, selectedDate, 30);
    const latest = ema[ema.length - 1]?.emaTrendWeightKg ?? userDoc.profile.currentWeightKg;
    const first = ema[0]?.emaTrendWeightKg ?? latest;
    const adaptive = computeAdaptiveTDEE({
      userDoc,
      dailyLogs,
      biometrics,
      endDateKey: selectedDate,
      lookbackDays: 14,
    });
    return {
      currentTrendKg: latest,
      trendDelta30dKg: latest - first,
      estimatedTDEE: adaptive.estimatedTDEE,
      confidenceScore: adaptive.confidenceScore,
    };
  }, [userDoc, selectedDate, dailyLogs, biometrics]);

  const latestRef = React.useRef({ userDoc, trendStats });
  latestRef.current = { userDoc, trendStats };

  const loadForecast = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      const { userDoc: doc, trendStats: stats } = latestRef.current;
      const res = await generateTrendForecast({
        uid: doc.uid,
        dateKey: selectedDate,
        goal: doc.activePlan.goal,
        currentTrendKg: stats.currentTrendKg,
        goalWeightKg: doc.profile.goalWeightKg,
        trendDelta30dKg: stats.trendDelta30dKg,
        estimatedTDEE: stats.estimatedTDEE,
        targetCalories: doc.macroTargets.calories,
        confidenceScore: stats.confidenceScore,
        unitSystem: doc.profile.unitSystem,
        forceRefresh,
      });
      setForecast(res);
      setLoading(false);
    },
    [selectedDate]
  );

  const forecastSig = `${userDoc.uid}|${selectedDate}|${userDoc.activePlan.goal}|${trendStats.currentTrendKg.toFixed(2)}|${userDoc.profile.goalWeightKg ?? ''}|${trendStats.trendDelta30dKg.toFixed(2)}|${trendStats.estimatedTDEE}|${userDoc.macroTargets.calories}|${trendStats.confidenceScore}|${userDoc.profile.unitSystem}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    const { userDoc: doc, trendStats: stats } = latestRef.current;
    void generateTrendForecast({
      uid: doc.uid,
      dateKey: selectedDate,
      goal: doc.activePlan.goal,
      currentTrendKg: stats.currentTrendKg,
      goalWeightKg: doc.profile.goalWeightKg,
      trendDelta30dKg: stats.trendDelta30dKg,
      estimatedTDEE: stats.estimatedTDEE,
      targetCalories: doc.macroTargets.calories,
      confidenceScore: stats.confidenceScore,
      unitSystem: doc.profile.unitSystem,
      forceRefresh: false,
    }).then((res) => {
      if (active) {
        setForecast(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [forecastSig, selectedDate]);

  const riskColor =
    forecast?.plateauRisk === 'Elevated'
      ? '#A882F6'
      : forecast?.plateauRisk === 'Watch'
        ? '#F8D053'
        : '#50B87F';

  const riskPct =
    forecast?.plateauRisk === 'Elevated' ? 85 : forecast?.plateauRisk === 'Watch' ? 55 : 22;

  return (
    <section className="obsidian-card p-4 space-y-3.5 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="trend_forecast" />
          <h3 className="text-[16px] font-semibold text-white leading-snug line-clamp-2 min-w-0">
            {forecast ? forecast.headline : 'Projecting trend trajectory...'}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => void loadForecast(true)}
          disabled={loading}
          aria-label="Refresh Trend Forecast"
          className="mf-press w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#DCDCDC] hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#A882F6]' : ''}`} />
        </button>
      </div>

      {forecast && (
        <>
          {forecast.apiError && (
            <AiErrorBanner
              compact
              message={forecast.apiError}
              onRetry={() => void loadForecast(true)}
              retrying={loading}
            />
          )}

          {/* 2-Column Visual Stat Strip */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-1">
              <div className="text-[12px] text-[#B0B0B0] font-medium">Goal ETA</div>
              <div className="text-[16px] tabular-telemetry font-bold text-white truncate">
                {forecast.etaLabel}
              </div>
              <div className="h-1.5 rounded-full bg-[#262626] overflow-hidden pt-0">
                <div
                  className="h-full rounded-full bg-[#5B9DF9] mf-bar-grow"
                  style={{ width: `${Math.max(20, Math.min(100, trendStats.confidenceScore))}%` }}
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-1">
              <div className="text-[12px] text-[#B0B0B0] font-medium">Plateau Risk</div>
              <div
                className="text-[16px] tabular-telemetry font-bold"
                style={{ color: riskColor }}
              >
                {forecast.plateauRisk}
              </div>
              <div className="h-1.5 rounded-full bg-[#262626] overflow-hidden">
                <div
                  className="h-full rounded-full mf-bar-grow transition-all duration-300"
                  style={{ width: `${riskPct}%`, backgroundColor: riskColor }}
                />
              </div>
            </div>
          </div>

          <p className="text-[14px] text-[#DCDCDC] leading-relaxed">{forecast.forecastNote}</p>

          <div className="px-3.5 py-2.5 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#A882F6] shrink-0" aria-hidden="true" />
            <span className="text-[13.5px] font-medium text-[#F5F5F5] leading-snug">
              {forecast.recommendation}
            </span>
          </div>
        </>
      )}
    </section>
  );
};
