import React, { useMemo, useState } from 'react';
import { CircleHelp, Plus, ZoomOut } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { MacroFigures } from '@/components/hub/MacroFigures';
import { DetailHeader } from '@/components/layout/ScreenHeader';
import { Ground } from '@/components/strata/Ground';
import { Ridge } from '@/components/strata/Ridge';
import { FoldRow, Row, Rows } from '@/components/strata/Rows';
import { MacroKey } from '@/components/strata/WeekPlan';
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
  computeAdaptiveTDEE,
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
  weight_trend: 'Weight trend',
  expenditure: 'Daily burn',
  nutrition: 'Food',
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
  // Same call as Today and Plan, so the number is the same on every screen (LL-035)
  const latestTdee = computeAdaptiveTDEE({
    userDoc,
    dailyLogs,
    biometrics,
    endDateKey: selectedDate,
    lookbackDays: 14,
  }).estimatedTDEE;

  const whole = (n: number) => Math.round(n).toLocaleString('en-US');
  const signed = (n: number, text: string) =>
    n === 0 ? 'No change' : `${n > 0 ? 'Up' : 'Down'} ${text}`;
  const latestWeight = displayWeightValue(
    emaSeries[emaSeries.length - 1]?.emaTrendWeightKg ?? userDoc.profile.currentWeightKg,
    unitSystem,
    1
  );
  const hero = {
    weight_trend: {
      number: String(latestWeight),
      unit: unitLbl,
      note: `${signed(diffWeightDisp, `${Math.abs(diffWeightDisp)} ${unitLbl}`)} since ${firstLabel}, average ${averageWeightDisp}`,
    },
    expenditure: {
      number: whole(latestTdee),
      unit: 'a day',
      note: `${signed(diffTdee, `${whole(Math.abs(diffTdee))} calories`)} since ${firstLabel}, average ${whole(avgTdee)}`,
    },
    nutrition: {
      number: whole(summaryStats.avgCalories),
      unit: 'a day',
      note: `Average calories since ${firstLabel}, ${summaryStats.loggedCount} days logged`,
    },
  }[subScreen];

  const nutrientChart = (
    <InteractiveTelemetryChart
      data={microTrendData}
      height={165}
      mode="bar"
      primaryColor="var(--color-carbs)"
      barColor="var(--color-carbs)"
      primaryLabel="Daily needs"
      barLabel="Covered"
      unit="%"
      referenceLine={80}
      referenceLabel="80%"
      yAxisRight
    />
  );

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <DetailHeader title={SUB_SCREEN_TITLE[subScreen]} onBack={() => onBack?.()} backLabel="Back">
        {subScreen === 'weight_trend' && (
          <button
            type="button"
            onClick={() => setYAxisMode((m) => (m === 'auto' ? 'wide' : 'auto'))}
            aria-label="Zoom the chart out"
            aria-pressed={yAxisMode === 'wide'}
            className="mf-press mf-chip mf-chip-icon"
          >
            <ZoomOut className="w-[18px] h-[18px]" />
          </button>
        )}
        {subScreen === 'expenditure' && (
          <button
            type="button"
            onClick={() => setShowInfoTip((v) => !v)}
            aria-label="About daily burn"
            aria-pressed={showInfoTip}
            className="mf-press mf-chip mf-chip-icon"
          >
            <CircleHelp className="w-[18px] h-[18px]" />
          </button>
        )}
        {subScreen === 'nutrition' && (
          <button
            type="button"
            onClick={onQuickLogFood}
            aria-label="Log food"
            className="mf-press mf-chip mf-chip-icon"
          >
            <Plus className="w-5 h-5" />
          </button>
        )}
      </DetailHeader>

      <div className="pb-9">
        <div className="px-5 pt-3">
          <SegmentedControl<AnalyticsSubScreen>
            fullWidth
            size="sm"
            value={subScreen}
            onChange={(next) => {
              setSubScreen(next);
              setShowInfoTip(false);
            }}
            options={[
              { value: 'weight_trend', label: 'Weight' },
              { value: 'expenditure', label: 'Burn' },
              { value: 'nutrition', label: 'Food' },
            ]}
          />
          <div className="mt-7 flex items-baseline gap-2.5">
            <span className="mf-hero nums text-[clamp(68px,4.25rem,22.6667*var(--frame-vw))] max-[359px]:text-[clamp(56px,3.5rem,18.6667*var(--frame-vw))]">{hero.number}</span>
            <span className="text-[1.125rem] text-ink-dim">{hero.unit}</span>
          </div>
          <p className="mt-2 text-[1rem] text-ink-dim nums leading-snug">{hero.note}</p>
          {showInfoTip && subScreen === 'expenditure' && (
            <p className="mt-4 text-[0.9375rem] text-ink-soft leading-[1.45] mf-settle-in">
              Your daily burn is worked out from what you eat and how your weight moves. The lighter
              band is how sure the number is: it gets thinner the more you log.
            </p>
          )}
        </div>

        <div key={subScreen} className="mt-4">
          {subScreen === 'weight_trend' && (
            <InteractiveTelemetryChart
              data={aggregatedWeightData}
              height={230}
              mode="line"
              primaryColor="var(--color-trend)"
              secondaryColor="var(--color-ink)"
              primaryLabel="Trend weight"
              secondaryLabel="Scale"
              unit={` ${unitLbl}`}
              secondaryAsLine
              yAxisRight
              yAxisPaddingMode={yAxisMode}
            />
          )}
          {subScreen === 'expenditure' && (
            <InteractiveTelemetryChart
              data={aggregatedTdeeData}
              height={230}
              mode="line"
              primaryColor="var(--color-expenditure)"
              primaryLabel="Daily burn"
              unit=" calories"
              showConfidenceBand
              yAxisRight
            />
          )}
          {subScreen === 'nutrition' && <NutritionStackedChart data={stackedNutrition} height={230} />}
        </div>

        <div className="px-5">
          <p className="mt-3 text-[0.875rem] text-ink-dim">
            {subScreen === 'weight_trend' && 'The rock is your trend. The thin line is the scale.'}
            {subScreen === 'expenditure' && 'The lighter band shows how sure the number is.'}
          </p>
          {subScreen === 'nutrition' && <MacroKey />}
          <div className="mt-5 flex items-center gap-2">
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
              aria-label={`Smooth the chart, now ${averaging}`}
              className="mf-press mf-chip px-3 min-h-11 capitalize"
            >
              {averaging}
            </button>
          </div>
        </div>
      </div>

      {subScreen === 'weight_trend' && (
        <>
          <Ground tone="surface-2" seed={1.2} label="Forecast">
            <TrendForecastCard />
          </Ground>
          <Ground tone="surface-1" seed={2.7} label="Today in short">
            <DailyBriefingCard />
          </Ground>
          <Ground tone="canvas-alt" seed={4} label="Overall score">
            <BodyHealthScoreCard />
          </Ground>
          <Ground tone="deep" seed={5.4} last title="More charts">
            <Rows>
              <FoldRow
                title="Strength"
                detail="Estimated best single, by lift"
                value={e1rmData.length ? `${e1rmData[e1rmData.length - 1].primary} ${unitLbl}` : undefined}
              >
                {loggedExercises.length > 0 && (
                  <select
                    value={selectedLiftId}
                    onChange={(e) => setSelectedLiftId(e.target.value)}
                    aria-label="Select exercise"
                    className="mf-field w-full mb-4"
                  >
                    {loggedExercises.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="-mx-5">
                  <InteractiveTelemetryChart
                    data={e1rmData}
                    height={190}
                    mode="line"
                    primaryColor="var(--color-strength)"
                    primaryLabel="Best single"
                    unit={` ${unitLbl}`}
                    yAxisRight
                    emptyMessage="Finish a workout and your best lift shows up here."
                  />
                </div>
              </FoldRow>
              <FoldRow
                title="Burn and lifting"
                detail="Daily burn over the weight you lifted"
                value={formatVolume(summaryStats.totalVolumeKg, unitSystem)}
              >
                <div className="-mx-5">
                  <InteractiveTelemetryChart
                    data={expVolumeData}
                    height={190}
                    mode="combo"
                    primaryColor="var(--color-expenditure)"
                    barColor="var(--color-strength)"
                    primaryLabel="Daily burn"
                    barLabel="Lifted"
                    unit=" calories"
                    secondaryUnit={` ${unitLbl}`}
                    yAxisRight
                  />
                </div>
              </FoldRow>
              <FoldRow title="Vitamins and minerals" detail="Share of daily needs, last 14 days">
                <div className="-mx-5">{nutrientChart}</div>
              </FoldRow>
            </Rows>
          </Ground>
        </>
      )}

      {subScreen === 'expenditure' && (
        <>
          <Ground tone="surface-2" seed={1.8} title="How it changed">
            <Rows>
              {expenditureChanges.map((row) => (
                <Row
                  key={row.label}
                  title={row.label}
                  detail={row.direction === 'steady' ? 'Steady' : row.direction === 'increase' ? 'Going up' : 'Going down'}
                  graphic={<Ridge values={row.sparkValues} color="expenditure" className="w-16 h-10" />}
                  value={row.deltaKcal > 0 ? `+${row.deltaKcal}` : `${row.deltaKcal}`.replace('-', '−')}
                />
              ))}
            </Rows>
          </Ground>
          <Ground tone="deep" seed={4.4} last label="Forecast">
            <TrendForecastCard />
          </Ground>
        </>
      )}

      {subScreen === 'nutrition' && (
        <>
          <Ground tone="surface-2" seed={0.7} title="Average day">
            <MacroFigures
              figures={[
                { id: 'protein', eaten: summaryStats.avgProtein, goal: userDoc.macroTargets.proteinG },
                { id: 'fat', eaten: summaryStats.avgFat, goal: userDoc.macroTargets.fatG },
                { id: 'carbs', eaten: summaryStats.avgCarbs, goal: userDoc.macroTargets.carbsG },
              ]}
            />
          </Ground>
          <Ground tone="surface-1" seed={3.1} label="Today in short">
            <DailyBriefingCard />
          </Ground>
          <Ground
            tone="deep"
            seed={5}
            last
            title="Vitamins and minerals"
            subtitle="Share of your daily needs, last 14 days"
            bleed
          >
            {nutrientChart}
          </Ground>
        </>
      )}

      <ChartAveragingSheet
        open={averagingSheetOpen}
        value={averaging}
        onSelect={setAveraging}
        onClose={() => setAveragingSheetOpen(false)}
      />
    </div>
  );
};
