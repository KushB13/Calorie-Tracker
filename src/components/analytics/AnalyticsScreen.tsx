import React, { useMemo, useState } from 'react';
import { ChevronLeft, GraduationCap } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import {
  InteractiveTelemetryChart,
  type TelemetryDataPoint,
} from '@/components/ui/InteractiveTelemetryChart';
import { DailyBriefingCard } from '@/components/hub/DailyBriefingCard';
import { BodyHealthScoreCard } from '@/components/analytics/BodyHealthScoreCard';
import { TrendForecastCard } from '@/components/analytics/TrendForecastCard';
import { computeAdaptiveTDEE, computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { calculateEpleyE1RM } from '@/lib/fitnessEngine';
import { formatShortDate, getLocalDateWindow } from '@/utils/date';
import { displayWeightValue, formatVolume, weightUnitLabel } from '@/utils/units';

export interface AnalyticsScreenProps {
  onBack?: () => void;
}

type RangeKey = '1w' | '1m' | '3m' | '6m' | '1y' | 'all';

/**
 * Exact MacroFactor Weight Trend & Insights Analytics screen (Screenshot 30):
 * - "< Weight Trend" header + graduation cap info button
 * - Average & Difference hero metrics + date range subtitle
 * - Purple hollow-node Trend Weight curve over raw Scale Weight spline (right Y-axis)
 * - "1W | 1M | 3M | 6M | 1Y | All" white-pill selector + Legend card
 * - "Insights & Data" longitudinal cards (Expenditure vs Volume, e1RM, 84 Micros)
 */
export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({ onBack }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);

  const [range, setRange] = useState<RangeKey>('1m');
  const [showInfoTip, setShowInfoTip] = useState(false);

  const unitSystem = userDoc.profile.unitSystem;
  const unitLbl = weightUnitLabel(unitSystem);

  const daysCount: Record<RangeKey, number> = {
    '1w': 7,
    '1m': 30,
    '3m': 90,
    '6m': 180,
    '1y': 365,
    all: 365,
  };
  const winDays = daysCount[range];
  const dateKeys = useMemo(() => getLocalDateWindow(selectedDate, Math.min(winDays, 120)), [selectedDate, winDays]);

  // Scale Weight + EMA Trend Weight Series
  const emaSeries = useMemo(
    () => computeEmaWeightSeries(biometrics, selectedDate, winDays),
    [biometrics, selectedDate, winDays]
  );

  const weightData: TelemetryDataPoint[] = useMemo(
    () =>
      emaSeries.map((pt) => ({
        date: pt.date,
        label: formatShortDate(pt.date),
        primary: displayWeightValue(pt.emaTrendWeightKg, unitSystem, 1),
        secondary:
          typeof pt.scaleWeightKg === 'number'
            ? displayWeightValue(pt.scaleWeightKg, unitSystem, 1)
            : null,
      })),
    [emaSeries, unitSystem]
  );

  const averageWeightDisp = useMemo(() => {
    if (emaSeries.length === 0) return displayWeightValue(userDoc.profile.currentWeightKg, unitSystem, 1);
    const avgKg = emaSeries.reduce((s, p) => s + p.emaTrendWeightKg, 0) / emaSeries.length;
    return displayWeightValue(avgKg, unitSystem, 1);
  }, [emaSeries, unitSystem, userDoc.profile.currentWeightKg]);

  const diffWeightDisp = useMemo(() => {
    if (emaSeries.length < 2) return 0;
    const first = displayWeightValue(emaSeries[0].emaTrendWeightKg, unitSystem, 1);
    const last = displayWeightValue(emaSeries[emaSeries.length - 1].emaTrendWeightKg, unitSystem, 1);
    return Math.round((last - first) * 10) / 10;
  }, [emaSeries, unitSystem]);

  // Summary Stats (Avg Calories, Avg Protein, TDEE, Volume)
  const summaryStats = useMemo(() => {
    const logged = dateKeys
      .map((d) => dailyLogs[d])
      .filter((l): l is NonNullable<typeof l> => Boolean(l && l.dailyTotals.calories > 0));
    const avgCalories =
      logged.length > 0
        ? Math.round(logged.reduce((s, l) => s + l.dailyTotals.calories, 0) / logged.length)
        : 0;
    const avgProtein =
      logged.length > 0
        ? Math.round(logged.reduce((s, l) => s + l.dailyTotals.proteinG, 0) / logged.length)
        : 0;
    const adaptive = computeAdaptiveTDEE({
      userDoc,
      dailyLogs,
      biometrics,
      endDateKey: selectedDate,
      lookbackDays: 14,
    });
    const dateSet = new Set(dateKeys);
    const totalVolumeKg = Object.values(workouts)
      .filter((w) => dateSet.has(w.date))
      .reduce((s, w) => s + w.totalVolumeKg, 0);

    return { avgCalories, avgProtein, estimatedTDEE: adaptive.estimatedTDEE, totalVolumeKg };
  }, [biometrics, dailyLogs, dateKeys, selectedDate, userDoc, workouts]);

  // Expenditure vs Volume
  const expVolumeData: TelemetryDataPoint[] = useMemo(() => {
    const volByDate: Record<string, number> = {};
    for (const w of Object.values(workouts)) {
      volByDate[w.date] = (volByDate[w.date] || 0) + w.totalVolumeKg;
    }
    return dateKeys.slice(-14).map((d) => ({
      date: d,
      label: formatShortDate(d),
      primary: summaryStats.estimatedTDEE,
      barValue: volByDate[d] ? Math.round(displayWeightValue(volByDate[d], unitSystem, 0)) : 0,
    }));
  }, [dateKeys, summaryStats.estimatedTDEE, unitSystem, workouts]);

  // Selectable Lift e1RM Curve
  const loggedExercises = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of Object.values(workouts)) {
      for (const ex of w.exercises) map.set(ex.exerciseId, ex.name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [workouts]);

  const [selectedLiftId, setSelectedLiftId] = useState(
    () => loggedExercises[0]?.id || 'barbell_bench_press'
  );

  const e1rmData: TelemetryDataPoint[] = useMemo(() => {
    const liftId = loggedExercises.some((o) => o.id === selectedLiftId)
      ? selectedLiftId
      : loggedExercises[0]?.id;
    if (!liftId) return [];
    return Object.values(workouts)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((w) => {
        const match = w.exercises.find((e) => e.exerciseId === liftId);
        if (!match) return null;
        const working = match.sets.filter((s) => s.completed && s.setType !== 'warmup');
        if (working.length === 0) return null;
        const bestE1 = Math.max(...working.map((s) => calculateEpleyE1RM(s.weightKg, s.reps)));
        return {
          date: w.date,
          label: formatShortDate(w.date),
          primary: displayWeightValue(bestE1, unitSystem, 1),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [loggedExercises, selectedLiftId, unitSystem, workouts]);

  // 84-Micronutrient Coverage Trend
  const microTrendData: TelemetryDataPoint[] = useMemo(() => {
    return dateKeys
      .slice(-14)
      .filter((d) => (dailyLogs[d]?.meals.length || 0) > 0)
      .map((d) => {
        const rep = computeMicronutrientReport({
          dailyLogs,
          dateKey: d,
          mode: 'daily',
          profile: userDoc.profile,
        });
        return {
          date: d,
          label: formatShortDate(d),
          primary: rep.overallCoveragePct,
          barValue: rep.overallCoveragePct,
        };
      });
  }, [dailyLogs, dateKeys, userDoc.profile]);

  const firstLabel = emaSeries[0] ? formatShortDate(emaSeries[0].date) : formatShortDate(selectedDate);
  const lastLabel = formatShortDate(selectedDate);

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Upper Matte Charcoal Weight Trend Hero (#1B1B1B — Screenshot 30) */}
      <div className="bg-[#1B1B1B] px-4 pt-5 pb-5 space-y-4">
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Dashboard"
            className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#363636] flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="mf-display-title text-[19px]">WEIGHT TREND</h1>
          <button
            type="button"
            onClick={() => setShowInfoTip((v) => !v)}
            aria-label="About EMA Trend Weight"
            className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#363636] flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <GraduationCap className="w-4 h-4" />
          </button>
        </header>

        {showInfoTip && (
          <div className="p-3.5 rounded-xl bg-[#163360] text-[12.5px] text-white leading-relaxed">
            Trend Weight uses an Exponential Moving Average (α = 0.13) to filter out daily sodium,
            glycogen, and hydration noise so your true body-weight trajectory stays crystal clear.
          </div>
        )}

        {/* Average & Difference Hero Metrics (Screenshot 30) */}
        <div className="px-1">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[13px] text-[#9E9E9E]">Average</div>
              <div className="text-[28px] font-bold font-mono-telemetry text-white leading-tight mt-0.5">
                {averageWeightDisp}{' '}
                <span className="text-[15px] font-normal text-[#BDBDBD]">{unitLbl}</span>
              </div>
            </div>
            <div>
              <div className="text-[13px] text-[#9E9E9E]">Difference</div>
              <div className="text-[28px] font-bold font-mono-telemetry text-white leading-tight mt-0.5">
                {diffWeightDisp > 0 ? `+${diffWeightDisp}` : diffWeightDisp}{' '}
                <span className="text-[15px] font-normal text-[#BDBDBD]">{unitLbl}</span>
              </div>
            </div>
          </div>
          <div className="text-[13px] text-[#BDBDBD] mt-1">
            {firstLabel} – {lastLabel}
          </div>
        </div>

        {/* MacroFactor Purple Hollow-Node Trend Line over Raw Scale Weight Spline */}
        <InteractiveTelemetryChart
          data={weightData}
          height={210}
          mode="line"
          primaryColor="#A882F6"
          secondaryColor="#5C3F99"
          primaryLabel="Trend Weight"
          secondaryLabel="Scale Weight"
          unit={` ${unitLbl}`}
          hollowNodes
          secondaryAsLine
          yAxisRight
        />

        {/* Exact MacroFactor 1W | 1M | 3M | 6M | 1Y | All White-Pill Selector */}
        <SegmentedControl<RangeKey>
          fullWidth
          size="sm"
          value={range}
          onChange={setRange}
          options={[
            { value: '1w', label: '1W' },
            { value: '1m', label: '1M' },
            { value: '3m', label: '3M' },
            { value: '6m', label: '6M' },
            { value: '1y', label: '1Y' },
            { value: 'all', label: 'All' },
          ]}
        />
      </div>

      {/* Lower Deep Dark Section (#121212): Legend Card + Insights & Data */}
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-4 pb-6 space-y-4">
        {/* Legend Pill Card (Screenshot 30) */}
        <div className="py-3 px-4 rounded-xl bg-[#222222] border border-[#2E2E2E] flex items-center justify-center gap-6 text-[13px] text-white">
          <span className="inline-flex items-center gap-2">
            <span className="w-4 h-[2px] bg-[#5C3F99] rounded-full" />
            <span>Scale Weight</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#A882F6] bg-[#222222]" />
            <span>Trend Weight</span>
          </span>
        </div>

        <h2 className="text-[19px] font-bold text-white px-0.5 pt-1">Insights &amp; Data</h2>

        <DailyBriefingCard compact />

        <TrendForecastCard />

        <BodyHealthScoreCard />

        {/* Average Calories & Protein Summary */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#2E2E2E]">
            <div className="text-[12px] text-[#9E9E9E]">Average Calories</div>
            <div className="text-[20px] font-bold font-mono-telemetry text-[#5B9DF9] mt-1">
              {summaryStats.avgCalories.toLocaleString()} kcal
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#2E2E2E]">
            <div className="text-[12px] text-[#9E9E9E]">Average Protein</div>
            <div className="text-[20px] font-bold font-mono-telemetry text-[#F5805B] mt-1">
              {summaryStats.avgProtein} g/day
            </div>
          </div>
        </div>

        {/* Expenditure vs Training Volume */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[15px] font-semibold text-white">Expenditure vs. Volume</div>
              <div className="text-[12px] text-[#9E9E9E]">
                TDEE {summaryStats.estimatedTDEE} kcal •{' '}
                {formatVolume(summaryStats.totalVolumeKg, unitSystem)}
              </div>
            </div>
          </div>
          <InteractiveTelemetryChart
            data={expVolumeData}
            height={175}
            mode="combo"
            primaryColor="#E87E5D"
            barColor="#A882F6"
            primaryLabel="TDEE"
            barLabel="Volume"
            unit=" kcal"
            secondaryUnit={` ${unitLbl}`}
            hollowNodes
            yAxisRight
          />
        </div>

        {/* Strength e1RM Progression Curve */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[15px] font-semibold text-white">Strength e1RM Curve</div>
            {loggedExercises.length > 0 && (
              <select
                value={selectedLiftId}
                onChange={(e) => setSelectedLiftId(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-[#2A2A2A] border border-[#383838] text-[12px] text-white max-w-[165px]"
              >
                {loggedExercises.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <InteractiveTelemetryChart
            data={e1rmData}
            height={170}
            mode="line"
            primaryColor="#F8D053"
            primaryLabel="e1RM"
            unit={` ${unitLbl}`}
            hollowNodes
            yAxisRight
            emptyMessage="Log workouts to chart Epley e1RM progression."
          />
        </div>

        {/* 84-Micronutrient DRI Coverage */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
          <div className="text-[15px] font-semibold text-white">
            84-Micronutrient DRI Coverage (%)
          </div>
          <InteractiveTelemetryChart
            data={microTrendData}
            height={165}
            mode="bar"
            primaryColor="#50B87F"
            barColor="#50B87F"
            primaryLabel="DRI"
            barLabel="Coverage"
            unit="%"
            referenceLine={80}
            referenceLabel="80% DRI"
            yAxisRight
          />
        </div>
      </div>
    </div>
  );
};
