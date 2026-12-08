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
  }, [userDoc.uid, selectedDate]);

  const riskColor =
    forecast?.plateauRisk === 'Elevated'
      ? '#A882F6'
      : forecast?.plateauRisk === 'Watch'
        ? '#F8D053'
        : '#50B87F';

  return (
    <section className="obsidian-card p-4 space-y-3 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="trend_forecast" />
          <div className="min-w-0">
            <div className="type-micro-label">Trend &amp; Plateau Forecast</div>
            <h3 className="text-[15.5px] font-semibold text-white leading-snug truncate mt-0.5">
              {forecast ? forecast.headline : 'Projecting trend trajectory...'}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadForecast(true)}
          disabled={loading}
          aria-label="Refresh Trend Forecast"
          className="mf-press w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#A882F6]' : ''}`} />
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
          <div className="flex items-center gap-2 flex-wrap font-mono-telemetry text-[11px]">
            <span className="px-2.5 py-1 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-white font-semibold">
              ETA: {forecast.etaLabel}
            </span>
            <span
              className="px-2.5 py-1 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] font-semibold"
              style={{ color: riskColor }}
            >
              Plateau Risk: {forecast.plateauRisk}
            </span>
          </div>

          <p className="text-[13px] text-[#D0D0D0] leading-relaxed">{forecast.forecastNote}</p>

          <div className="px-3 py-2 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#A882F6] shrink-0" aria-hidden="true" />
            <span className="text-[12px] font-medium text-[#EFEFEF] leading-snug">
              {forecast.recommendation}
            </span>
          </div>
        </>
      )}
    </section>
  );
};
