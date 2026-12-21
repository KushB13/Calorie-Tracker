import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  GraduationCap,
  Minus,
  Plus,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import {
  InteractiveTelemetryChart,
  type TelemetryDataPoint,
} from '@/components/ui/InteractiveTelemetryChart';
import { DailyBriefingCard } from '@/components/hub/DailyBriefingCard';
import { BodyHealthScoreCard } from '@/components/analytics/BodyHealthScoreCard';
import { TrendForecastCard } from '@/components/analytics/TrendForecastCard';
import { ChartAveragingSheet } from '@/components/analytics/ChartAveragingSheet';
import { NutritionStackedChart } from '@/components/analytics/NutritionStackedChart';
import {
  computeEmaWeightSeries,
  computeExpenditureChanges,
  computeHistoricalTDEESeries,
} from '@/lib/adaptiveEngine';
import {
  aggregateTelemetrySeries,
  buildNutritionStackedBars,
  getAnalyticsWindowDays,
  type AnalyticsRangeKey,
  type AnalyticsSubScreen,
  type ChartAveraging,
} from '@/lib/analyticsEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { calculateEpleyE1RM } from '@/lib/fitnessEngine';
import { formatShortDate, getLocalDateWindow } from '@/utils/date';
import { displayWeightValue, formatVolume, weightUnitLabel } from '@/utils/units';

export interface AnalyticsScreenProps {
  onBack?: () => void;
  initialView?: AnalyticsSubScreen;
  onQuickLogFood?: () => void;
}

type RangeKey = AnalyticsRangeKey;

const SUB_SCREEN_TITLE: Record<AnalyticsSubScreen, string> = {
  weight_trend: 'WEIGHT TREND',
  expenditure: 'EXPENDITURE',
  nutrition: 'NUTRITION',
};

const AVG_CODE: Record<ChartAveraging, string> = {
  daily: 'D',
  weekly: 'W',
  monthly: 'M',
};

const MiniExpenditureSparkline: React.FC<{ values: number[] }> = ({ values }) => {
  if (values.length < 2) {
    return <div className="w-16 h-7 rounded bg-[#1B1B1B]" aria-hidden="true" />;
  }
  const w = 64;
  const h = 28;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * (w - 4) + 2,
    y: h - 4 - ((v - min) / span) * (h - 8),
  }));
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-16 h-7 shrink-0" aria-hidden="true">
      <path d={area} fill="#E87E5D" fillOpacity="0.22" />
      <path d={line} fill="none" stroke="#E87E5D" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
};

export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({
  onBack,
  initialView = 'weight_trend',
  onQuickLogFood,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);

  const [prevInitialView, setPrevInitialView] = useState<AnalyticsSubScreen>(initialView);
  const [subScreen, setSubScreen] = useState<AnalyticsSubScreen>(initialView);
  if (initialView !== prevInitialView) {
    setPrevInitialView(initialView);
    setSubScreen(initialView);
  }
  const [range, setRange] = useState<RangeKey>('1m');
  const [averaging, setAveraging] = useState<ChartAveraging>('daily');
  const [averagingSheetOpen, setAveragingSheetOpen] = useState(false);
  const [yAxisMode, setYAxisMode] = useState<'auto' | 'wide'>('auto');
  const [showInfoTip, setShowInfoTip] = useState(false);

  const unitSystem = userDoc.profile.unitSystem;
  const unitLbl = weightUnitLabel(unitSystem);

  const winDays = getAnalyticsWindowDays(range);
  const dateKeys = useMemo(
    () => getLocalDateWindow(selectedDate, winDays),
    [selectedDate, winDays]
  );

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
  const aggregatedWeightData = useMemo(
    () => aggregateTelemetrySeries(weightData, averaging),
    [weightData, averaging]
  );

  const averageWeightDisp = useMemo(() => {
    if (emaSeries.length === 0)
      return displayWeightValue(userDoc.profile.currentWeightKg, unitSystem, 1);
    const avgKg = emaSeries.reduce((s, p) => s + p.emaTrendWeightKg, 0) / emaSeries.length;
    return displayWeightValue(avgKg, unitSystem, 1);
  }, [emaSeries, unitSystem, userDoc.profile.currentWeightKg]);

  const diffWeightDisp = useMemo(() => {
    if (emaSeries.length < 2) return 0;
    const first = displayWeightValue(emaSeries[0].emaTrendWeightKg, unitSystem, 1);
    const last = displayWeightValue(emaSeries[emaSeries.length - 1].emaTrendWeightKg, unitSystem, 1);
    return Math.round((last - first) * 10) / 10;
  }, [emaSeries, unitSystem]);

  // Real Historical Daily TDEE Series + Expenditure Changes
  const historicalTdee = useMemo(
    () =>
      computeHistoricalTDEESeries({
        userDoc,
        dailyLogs,
        biometrics,
        endDateKey: selectedDate,
        windowDays: winDays,
      }),
    [biometrics, dailyLogs, selectedDate, userDoc, winDays]
  );

  const tdeeTelemetryData: TelemetryDataPoint[] = useMemo(
    () =>
      historicalTdee.map((pt) => ({
        date: pt.date,
        label: formatShortDate(pt.date),
        primary: pt.estimatedTDEE,
        bandLow: pt.fluxLow,
        bandHigh: pt.fluxHigh,
        isHolding: pt.status === 'holding',
      })),
    [historicalTdee]
  );
  const aggregatedTdeeData = useMemo(
    () => aggregateTelemetrySeries(tdeeTelemetryData, averaging),
    [tdeeTelemetryData, averaging]
  );

  const expenditureChanges = useMemo(
    () => computeExpenditureChanges(historicalTdee),
    [historicalTdee]
  );

  const avgTdee = useMemo(() => {
    if (historicalTdee.length === 0) return userDoc.currentTDEE;
    return Math.round(
      historicalTdee.reduce((s, p) => s + p.estimatedTDEE, 0) / historicalTdee.length
    );
  }, [historicalTdee, userDoc.currentTDEE]);

  const diffTdee = useMemo(() => {
    if (historicalTdee.length < 2) return 0;
    return (
      historicalTdee[historicalTdee.length - 1].estimatedTDEE - historicalTdee[0].estimatedTDEE
    );
  }, [historicalTdee]);

  // Nutrition 30d Stacked Bars
  const stackedNutrition = useMemo(
    () => buildNutritionStackedBars(dailyLogs, dateKeys, averaging),
    [dailyLogs, dateKeys, averaging]
  );

  // Summary Stats (Avg Calories, Avg Protein, Total Volume)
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
    const avgCarbs =
      logged.length > 0
        ? Math.round(logged.reduce((s, l) => s + l.dailyTotals.carbsG, 0) / logged.length)
        : 0;
    const avgFat =
      logged.length > 0
        ? Math.round(logged.reduce((s, l) => s + l.dailyTotals.fatG, 0) / logged.length)
        : 0;
    const dateSet = new Set(dateKeys);
    const totalVolumeKg = Object.values(workouts)
      .filter((w) => dateSet.has(w.date))
      .reduce((s, w) => s + w.totalVolumeKg, 0);

    return { avgCalories, avgProtein, avgCarbs, avgFat, loggedCount: logged.length, totalVolumeKg };
  }, [dailyLogs, dateKeys, workouts]);

  // Expenditure vs Volume using REAL historical TDEE points
  const expVolumeData: TelemetryDataPoint[] = useMemo(() => {
    const volByDate: Record<string, number> = {};
    for (const w of Object.values(workouts)) {
      volByDate[w.date] = (volByDate[w.date] || 0) + w.totalVolumeKg;
    }
    return historicalTdee.slice(-14).map((pt) => ({
      date: pt.date,
      label: formatShortDate(pt.date),
      primary: pt.estimatedTDEE,
      barValue: volByDate[pt.date] ? Math.round(displayWeightValue(volByDate[pt.date], unitSystem, 0)) : 0,
    }));
  }, [historicalTdee, unitSystem, workouts]);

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

  const firstLabel =
    dateKeys.length > 0 ? formatShortDate(dateKeys[0]) : formatShortDate(selectedDate);
  const lastLabel = formatShortDate(selectedDate);
  const latestTdee =
    historicalTdee[historicalTdee.length - 1]?.estimatedTDEE ?? userDoc.currentTDEE;

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Upper Matte Charcoal Hero Stage (#181818) */}
      <div className="bg-[var(--bg-canvas)] px-4 pt-5 pb-5 space-y-4">
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Dashboard"
            className="w-10 h-10 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="mf-display-title text-[17px]">{SUB_SCREEN_TITLE[subScreen]}</h1>
          {subScreen === 'weight_trend' && (
            <button
              type="button"
              onClick={() => setYAxisMode((m) => (m === 'auto' ? 'wide' : 'auto'))}
              aria-label="Toggle Y-axis bounds"
              aria-pressed={yAxisMode === 'wide'}
              className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                yAxisMode === 'wide'
                  ? 'bg-white text-[#121212]'
                  : 'bg-[#2B2B2B] hover:bg-[#343434] text-white'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}
          {subScreen === 'expenditure' && (
            <button
              type="button"
              onClick={() => setShowInfoTip((v) => !v)}
              aria-label="About Expenditure"
              className="w-10 h-10 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
            >
              <GraduationCap className="w-4 h-4" />
            </button>
          )}
          {subScreen === 'nutrition' && (
            <button
              type="button"
              onClick={onQuickLogFood}
              aria-label="Log food"
              className="w-10 h-10 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-white cursor-pointer transition-colors shrink-0"
            >
              <Plus className="w-5 h-5" />
            </button>
          )}
        </header>

        <SegmentedControl<AnalyticsSubScreen>
          fullWidth
          size="sm"
          value={subScreen}
          onChange={(next) => {
            setSubScreen(next);
            setShowInfoTip(false);
          }}
          options={[
            { value: 'weight_trend', label: 'Weight Trend' },
            { value: 'expenditure', label: 'Expenditure' },
            { value: 'nutrition', label: 'Nutrition' },
          ]}
        />

        {showInfoTip && subScreen === 'expenditure' && (
          <div className="p-3.5 rounded-xl bg-[#163360] text-[12.5px] text-white leading-relaxed">
            Expenditure estimates your true daily burn from logged intake and smoothed EMA weight
            trend. The shaded Flux Range narrows as logging consistency increases.
          </div>
        )}

        {/* Sub-screen Hero Metrics & Chart */}
        {subScreen === 'weight_trend' && (
          <>
            <div className="px-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[13px] text-[#B0B0B0]">Average</div>
                  <div className="text-[28px] font-bold tabular-telemetry text-white leading-tight mt-0.5">
                    {averageWeightDisp}{' '}
                    <span className="text-[15px] font-normal text-[#B0B0B0]">{unitLbl}</span>
                  </div>
                </div>
                <div>
                  <div className="text-[13px] text-[#B0B0B0]">Difference</div>
                  <div className="text-[28px] font-bold tabular-telemetry text-white leading-tight mt-0.5">
                    {diffWeightDisp > 0 ? `+${diffWeightDisp}` : diffWeightDisp}{' '}
                    <span className="text-[15px] font-normal text-[#B0B0B0]">{unitLbl}</span>
                  </div>
                </div>
              </div>
              <div className="text-[13px] text-[#B0B0B0] mt-1">
                {firstLabel} – {lastLabel}
              </div>
            </div>

            <InteractiveTelemetryChart
              data={aggregatedWeightData}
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
              yAxisPaddingMode={yAxisMode}
            />
          </>
        )}

        {subScreen === 'expenditure' && (
          <>
            <div className="flex flex-wrap items-center gap-4 px-1 text-[12.5px] text-[#DCDCDC]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-2.5 rounded-sm bg-[#E87E5D]/25 border border-[#E87E5D]/50" />
                <span>Flux Range</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-[#E87E5D] bg-[#1B1B1B]" />
                <span>Updating</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 border border-[#E87E5D] bg-[#1B1B1B]" />
                <span>Holding</span>
              </span>
            </div>

            <div className="px-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[13px] text-[#B0B0B0]">Average</div>
                  <div className="text-[28px] font-bold tabular-telemetry text-white leading-tight mt-0.5">
                    {avgTdee.toLocaleString()}{' '}
                    <span className="text-[15px] font-normal text-[#B0B0B0]">kcal</span>
                  </div>
                </div>
                <div>
                  <div className="text-[13px] text-[#B0B0B0]">Difference</div>
                  <div className="text-[28px] font-bold tabular-telemetry text-white leading-tight mt-0.5">
                    {diffTdee > 0 ? `+${diffTdee}` : diffTdee}{' '}
                    <span className="text-[15px] font-normal text-[#B0B0B0]">kcal</span>
                  </div>
                </div>
              </div>
              <div className="text-[13px] text-[#B0B0B0] mt-1">
                {firstLabel} – {lastLabel}
              </div>
            </div>

            <InteractiveTelemetryChart
              data={aggregatedTdeeData}
              height={210}
              mode="line"
              primaryColor="#E87E5D"
              primaryLabel="Expenditure"
              unit=" kcal"
              hollowNodes
              showConfidenceBand
              yAxisRight
            />
          </>
        )}

        {subScreen === 'nutrition' && (
          <>
            <div className="flex flex-wrap items-center gap-4 px-1 text-[12.5px] text-[#DCDCDC]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#5B9DF9]" />
                <span>Calories</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F5805B]" />
                <span>Protein</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#F8D053]" />
                <span>Fat</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#50B87F]" />
                <span>Carbs</span>
              </span>
            </div>

            <div className="px-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[13px] text-[#B0B0B0]">Average Calories</div>
                  <div className="text-[28px] font-bold tabular-telemetry text-white leading-tight mt-0.5">
                    {summaryStats.avgCalories.toLocaleString()}{' '}
                    <span className="text-[15px] font-normal text-[#B0B0B0]">kcal</span>
                  </div>
                </div>
                <div>
                  <div className="text-[13px] text-[#B0B0B0]">Average Protein</div>
                  <div className="text-[28px] font-bold tabular-telemetry text-white leading-tight mt-0.5">
                    {summaryStats.avgProtein}{' '}
                    <span className="text-[15px] font-normal text-[#B0B0B0]">g</span>
                  </div>
                </div>
              </div>
              <div className="text-[13px] text-[#B0B0B0] mt-1">
                {firstLabel} – {lastLabel}
              </div>
            </div>

            <NutritionStackedChart data={stackedNutrition} height={210} />
          </>
        )}

        {/* Shared Footer: Range Selector + Chart Averaging Trigger */}
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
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
          <button
            type="button"
            onClick={() => setAveragingSheetOpen(true)}
            aria-label="Chart averaging"
            className="mf-press h-9 px-3 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-bold text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>{AVG_CODE[averaging]}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#B0B0B0]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Lower Deep Dark Section (#121212) */}
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-4 pb-6 space-y-4">
        {subScreen === 'weight_trend' && (
          <>
            <div className="py-3 px-4 rounded-xl bg-[#222222] border border-[#2A2A2A] flex items-center justify-center gap-6 text-[13px] text-white">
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

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
                <div className="text-[12px] text-[#B0B0B0]">Average Calories</div>
                <div className="text-[20px] font-bold tabular-telemetry text-[#5B9DF9] mt-1">
                  {summaryStats.avgCalories.toLocaleString()} kcal
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
                <div className="text-[12px] text-[#B0B0B0]">Average Protein</div>
                <div className="text-[20px] font-bold tabular-telemetry text-[#F5805B] mt-1">
                  {summaryStats.avgProtein} g/day
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[15px] font-semibold text-white">Expenditure vs. Volume</div>
                  <div className="text-[12px] text-[#B0B0B0]">
                    TDEE {latestTdee.toLocaleString()} kcal •{' '}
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

            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[15px] font-semibold text-white">Strength e1RM Curve</div>
                {loggedExercises.length > 0 && (
                  <select
                    value={selectedLiftId}
                    onChange={(e) => setSelectedLiftId(e.target.value)}
                    aria-label="Select exercise"
                    className="h-9 px-2.5 rounded-lg bg-[#2A2A2A] border border-[#343434] text-[12px] text-white max-w-[165px]"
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

            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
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
          </>
        )}

        {subScreen === 'expenditure' && (
          <>
            <h2 className="text-[19px] font-bold text-white px-0.5 pt-1">Insights &amp; Data</h2>
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
              <div className="text-[16px] font-semibold text-white">Expenditure Changes</div>
              <div className="divide-y divide-[#2A2A2A]">
                {expenditureChanges.map((row) => (
                  <div
                    key={row.label}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MiniExpenditureSparkline values={row.sparkValues} />
                      <div className="min-w-0">
                        <div className="text-[14px] font-semibold text-white">{row.label}</div>
                        <div className="text-[13px] text-[#B0B0B0] inline-flex items-center gap-1 capitalize">
                          {row.direction === 'increase' && (
                            <TrendingUp className="w-3.5 h-3.5 text-[#E87E5D]" aria-hidden="true" />
                          )}
                          {row.direction === 'decrease' && (
                            <TrendingDown className="w-3.5 h-3.5 text-[#E87E5D]" aria-hidden="true" />
                          )}
                          {row.direction === 'steady' && (
                            <Minus className="w-3.5 h-3.5 text-[#B0B0B0]" aria-hidden="true" />
                          )}
                          <span>{row.direction}</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-[14px] font-bold tabular-telemetry text-white shrink-0">
                      {row.deltaKcal > 0 ? `+${row.deltaKcal}` : row.deltaKcal} kcal
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <TrendForecastCard />
          </>
        )}

        {subScreen === 'nutrition' && (
          <>
            <h2 className="text-[19px] font-bold text-white px-0.5 pt-1">Insights &amp; Data</h2>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
                <div className="text-[12px] text-[#B0B0B0]">Avg Protein</div>
                <div className="text-[18px] font-bold tabular-telemetry text-[#F5805B] mt-0.5">
                  {summaryStats.avgProtein} g
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
                <div className="text-[12px] text-[#B0B0B0]">Avg Fat</div>
                <div className="text-[18px] font-bold tabular-telemetry text-[#F8D053] mt-0.5">
                  {summaryStats.avgFat} g
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
                <div className="text-[12px] text-[#B0B0B0]">Avg Carbs</div>
                <div className="text-[18px] font-bold tabular-telemetry text-[#50B87F] mt-0.5">
                  {summaryStats.avgCarbs} g
                </div>
              </div>
            </div>

            <DailyBriefingCard compact />

            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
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
          </>
        )}
      </div>

      <ChartAveragingSheet
        open={averagingSheetOpen}
        value={averaging}
        onSelect={setAveraging}
        onClose={() => setAveragingSheetOpen(false)}
      />
    </div>
  );
};
