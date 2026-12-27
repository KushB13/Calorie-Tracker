import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { CoachNote } from '@/components/strata/Notes';
import { Row, Rows } from '@/components/strata/Rows';
import { useAppStore } from '@/store/useAppStore';
import { computeAdaptiveTDEE, computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import {
  generateTrendForecast,
  type TrendForecast,
} from '@/services/aiService';

/**
 * Weight Trend & Plateau Forecaster Card (docs/design.md).
 * Exclusively uses GEMINI_INTELLIGENCE_API_KEY and caches once per local YYYY-MM-DD.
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

  const stallChance =
    forecast?.plateauRisk === 'Elevated' ? 'High' : forecast?.plateauRisk === 'Watch' ? 'Medium' : 'Low';

  return (
    <CoachNote
      title={forecast ? forecast.headline : 'Looking at where you are heading'}
      loading={loading}
      onRefresh={() => void loadForecast(true)}
      refreshLabel="Refresh forecast"
    >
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
          <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{forecast.forecastNote}</p>
          <Rows>
            <Row title="Reaching your goal" value={forecast.etaLabel} />
            <Row title="Chance of stalling" value={stallChance} />
          </Rows>
          <p className="text-[0.9375rem] font-semibold text-ink leading-snug">{forecast.recommendation}</p>
        </>
      )}
    </CoachNote>
  );
};
