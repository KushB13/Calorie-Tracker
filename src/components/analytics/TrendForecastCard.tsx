import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, TrendingUp } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE, computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import {
  generateTrendForecast,
  GEMINI_MODEL,
  isIntelligenceGeminiConfigured,
  type TrendForecast,
} from '@/services/aiService';

/**
 * Intelligence Add-On C: AI Weight Trend & Plateau Forecaster Card (docs/design.md).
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
    <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 text-[#A882F6]" />
          </div>
          <div className="min-w-0">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9E9E9E]">
              AI Trend &amp; Plateau Forecast
            </div>
            <div className="text-[14.5px] font-semibold text-white truncate">
              {forecast ? forecast.headline : 'Projecting trend trajectory...'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadForecast(true)}
          disabled={loading}
          aria-label="Refresh Trend Forecast"
          className="w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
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

          <p className="text-[12.5px] text-[#CFCFCF] leading-relaxed">{forecast.forecastNote}</p>

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] text-[11.5px]">
            <span className="text-[#E5E5E5]">{forecast.recommendation}</span>
            {isIntelligenceGeminiConfigured && (
              <span className="text-[9.5px] font-mono-telemetry text-[#7A7A7A] shrink-0">
                {GEMINI_MODEL}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
};
