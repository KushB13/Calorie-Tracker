import React, { useMemo, useState } from 'react';
import {
  Award,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { CoachButton } from '@/components/coach/CoachButton';
import { useAppStore } from '@/store/useAppStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import {
  InteractiveTelemetryChart,
  type TelemetryDataPoint,
} from '@/components/ui/InteractiveTelemetryChart';
import { DailyBriefingCard } from '@/components/hub/DailyBriefingCard';
import { BodyHealthScoreCard } from '@/components/analytics/BodyHealthScoreCard';
import { GapCloserModal } from '@/components/nutrition/GapCloserModal';
import { HabitHeatmapCard } from '@/components/hub/HabitHeatmapCard';
import {
  CloserLookMacrosCard,
  Steps7DayCard,
  TapeMeasurementsCard,
} from '@/components/hub/DashboardInsightCards';
import { computeHabitSummaries } from '@/lib/habitEngine';
import {
  computeAdaptiveTDEE,
  computeEmaWeightSeries,
  computeHistoricalTDEESeries,
  getTargetMacrosForDate,
} from '@/lib/adaptiveEngine';
import {
  compute7DayStepsSummary,
  computeCloserLookMacros,
  computeTapeMeasurementsSummary,
  resolveDashboardConfig,
} from '@/lib/dashboardConfig';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import {
  formatHourLabel,
  formatShortDate,
  formatWeekdayShort,
  getDayOfWeekIndex,
  getLocalDateWindow,
  parseLocalDateKey,
  toLocalDateKey,
} from '@/utils/date';
import { displayWeightValue, formatVolume, formatWeight, weightUnitLabel } from '@/utils/units';
import type { QuickActionType } from '@/components/layout/QuickActionDock';
import type { InsightCardId, NutritionBarId, PrimaryFocusWidgetId } from '@/types';
import type { AnalyticsSubScreen } from '@/lib/analyticsEngine';

export interface HubScreenProps {
  onQuickAction: (action: QuickActionType) => void;
  onOpenAnalytics: (view?: AnalyticsSubScreen) => void;
  onOpenProfile: () => void;
  onOpenCustomize?: () => void;
}

/** Mini sparkline with hollow circle nodes for Insights cards */
const MiniInsightSparkline: React.FC<{
  values: number[];
  color: string;
  showBand?: boolean;
  bandLow?: number[];
  bandHigh?: number[];
}> = ({ values, color, showBand = false, bandLow, bandHigh }) => {
  if (values.length === 0) {
    return <div className="h-11 flex items-center text-[12px] text-ink-dim">No data yet</div>;
  }
  const w = 148;
  const h = 44;
  const padX = 6;
  const padY = 8;
  const hasRealBand =
    showBand &&
    Array.isArray(bandLow) &&
    Array.isArray(bandHigh) &&
    bandLow.length === values.length &&
    bandHigh.length === values.length &&
    values.length >= 2;
  const scaleValues = hasRealBand ? [...values, ...bandLow, ...bandHigh] : values;
  const min = Math.min(...scaleValues);
  const max = Math.max(...scaleValues);
  const span = max - min || 1;
  const xAt = (i: number) =>
    values.length === 1 ? w / 2 : padX + (i / (values.length - 1)) * (w - padX * 2);
  const yAt = (v: number) => padY + (h - padY * 2) - ((v - min) / span) * (h - padY * 2);
  const pts = values.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const bandPath = hasRealBand
    ? (() => {
        const upper = bandHigh.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`);
        const lower = bandLow
          .map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`)
          .reverse();
        return `M ${upper.join(' L ')} L ${lower.join(' L ')} Z`;
      })()
    : '';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11 overflow-visible" aria-hidden="true">
      {bandPath && <path d={bandPath} fill={color} fillOpacity="0.22" stroke="none" />}
      <path d={path} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle
          key={i}
          cx={p.x}
          cy={p.y}
          r={3.1}
          fill="var(--color-surface-1)"
          stroke={color}
          strokeWidth="2"
        />
      ))}
    </svg>
  );
};

/**
 * DASHBOARD screen:
 * - Wide extended display "DASHBOARD" header + circular sliders/settings button
 * - 7-day x 4-row vertical bar "Weekly Nutrition" matrix with crisp white selected-day box
 * - Centered pure-white pill "Consumed | Remaining" switcher + 3-page carousel dots
 * - Lower dark "Insights & Analytics" ("See All") 2-column mini-chart cards + Energy Balance + Activity Feed
 */
export const HubScreen: React.FC<HubScreenProps> = ({
  onQuickAction,
  onOpenAnalytics,
  onOpenProfile,
  onOpenCustomize,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const [displayModeOverride, setDisplayModeOverride] = useState<'consumed' | 'remaining' | null>(
    null
  );
  const [heroPage, setHeroPage] = useState<number>(0);
  const [energyMode, setEnergyMode] = useState<'targets' | 'expenditure'>('targets');
  const [gapCloserOpen, setGapCloserOpen] = useState(false);

  const dashboardConfig = useMemo(
    () => resolveDashboardConfig(userDoc.dashboardConfig),
    [userDoc.dashboardConfig]
  );
  const visiblePrimaryWidgets = useMemo(
    () => dashboardConfig.primaryFocus.filter((w) => w.visible),
    [dashboardConfig.primaryFocus]
  );
  const safeHeroIdx = Math.min(heroPage, Math.max(0, visiblePrimaryWidgets.length - 1));
  const activePrimaryId: PrimaryFocusWidgetId =
    visiblePrimaryWidgets[safeHeroIdx]?.id ?? 'weekly_nutrition';

  const unitSystem = userDoc.profile.unitSystem;
  const todayKey = toLocalDateKey();
  const weekKeys = useMemo(() => getLocalDateWindow(todayKey, 7), [todayKey]);
  const todayEyebrow = useMemo(
    () =>
      parseLocalDateKey(todayKey)
        .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }),
    [todayKey]
  );
  const habits = useMemo(
    () => computeHabitSummaries({ dailyLogs, biometrics, workouts }, todayKey),
    [dailyLogs, biometrics, workouts, todayKey]
  );

  const selectedLog = dailyLogs[selectedDate];
  const todayWorkouts = useMemo(
    () => Object.values(workouts).filter((w) => w.date === selectedDate),
    [workouts, selectedDate]
  );

  const scheduledSplit = userDoc.activePlan.splitDays.find(
    (d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate)
  );
  const isTrainingDay = Boolean(scheduledSplit || todayWorkouts.length > 0);
  const targets = getTargetMacrosForDate(userDoc, isTrainingDay);

  const totals = selectedLog?.dailyTotals || {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };

  // Adaptive TDEE + real historical TDEE + EMA 7-day sparklines
  const adaptive = useMemo(
    () =>
      computeAdaptiveTDEE({
        userDoc,
        dailyLogs,
        biometrics,
        endDateKey: selectedDate,
        lookbackDays: 14,
      }),
    [userDoc, dailyLogs, biometrics, selectedDate]
  );

  const historicalTdee = useMemo(
    () =>
      computeHistoricalTDEESeries({
        userDoc,
        dailyLogs,
        biometrics,
        endDateKey: selectedDate,
        windowDays: 14,
      }),
    [userDoc, dailyLogs, biometrics, selectedDate]
  );

  const emaSeries = useMemo(
    () => computeEmaWeightSeries(biometrics, selectedDate, 7),
    [biometrics, selectedDate]
  );
  const latestEma = emaSeries[emaSeries.length - 1];
  const weightSparkValues = emaSeries.map((p) => displayWeightValue(p.emaTrendWeightKg, unitSystem, 1));
  const expenditureSparkSlice = useMemo(() => historicalTdee.slice(-7), [historicalTdee]);
  const expenditureSparkValues = useMemo(
    () => expenditureSparkSlice.map((p) => p.estimatedTDEE),
    [expenditureSparkSlice]
  );
  const expenditureSparkLow = useMemo(
    () => expenditureSparkSlice.map((p) => p.fluxLow),
    [expenditureSparkSlice]
  );
  const expenditureSparkHigh = useMemo(
    () => expenditureSparkSlice.map((p) => p.fluxHigh),
    [expenditureSparkSlice]
  );

  const stepsSummary = useMemo(
    () =>
      compute7DayStepsSummary(
        dailyLogs,
        selectedDate,
        userDoc.expenditureModifiers.baselineSteps || 8000
      ),
    [dailyLogs, selectedDate, userDoc.expenditureModifiers.baselineSteps]
  );
  const closerLookRows = useMemo(
    () => computeCloserLookMacros(dailyLogs, selectedDate, 4),
    [dailyLogs, selectedDate]
  );
  const tapeSummary = useMemo(
    () => computeTapeMeasurementsSummary(biometrics, unitSystem),
    [biometrics, unitSystem]
  );

  const energyBalance = useMemo(() => {
    const window14 = getLocalDateWindow(selectedDate, 14);
    const workoutDateSet = new Set(Object.values(workouts).map((w) => w.date));
    const tdeeByDate = new Map(historicalTdee.map((p) => [p.date, p.estimatedTDEE]));
    let loggedDays = 0;
    let intakeSum = 0;
    let baselineSum = 0;

    const points: TelemetryDataPoint[] = window14.map((d) => {
      const log = dailyLogs[d];
      const consumed = log
        ? typeof log.dayQuickEstimateKcal === 'number'
          ? log.dayQuickEstimateKcal
          : log.dailyTotals.calories
        : 0;
      const dayIsTraining =
        workoutDateSet.has(d) ||
        userDoc.activePlan.splitDays.some((s) => s.dayOfWeek === getDayOfWeekIndex(d));
      const dayBaseline =
        energyMode === 'targets'
          ? getTargetMacrosForDate(userDoc, dayIsTraining).calories
          : (tdeeByDate.get(d) ?? adaptive.estimatedTDEE);

      if (consumed > 0) {
        loggedDays += 1;
        intakeSum += consumed;
        baselineSum += dayBaseline;
      }

      return {
        date: d,
        label: formatShortDate(d),
        barValue: consumed > 0 ? Math.round(consumed) : null,
        secondary: Math.round(dayBaseline),
      };
    });

    const avgIntake = loggedDays > 0 ? Math.round(intakeSum / loggedDays) : 0;
    const avgBaseline =
      loggedDays > 0
        ? Math.round(baselineSum / loggedDays)
        : energyMode === 'targets'
          ? targets.calories
          : adaptive.estimatedTDEE;
    const avgDelta = loggedDays > 0 ? avgIntake - avgBaseline : 0;

    return { points, loggedDays, avgIntake, avgBaseline, avgDelta };
  }, [
    selectedDate,
    dailyLogs,
    workouts,
    userDoc,
    energyMode,
    historicalTdee,
    adaptive.estimatedTDEE,
    targets.calories,
  ]);

  // Micronutrients & Weekly Volume
  const microReport = useMemo(
    () =>
      computeMicronutrientReport({
        dailyLogs,
        dateKey: selectedDate,
        mode: 'daily',
        profile: userDoc.profile,
      }),
    [dailyLogs, selectedDate, userDoc.profile]
  );
  const priorityMicroRows = useMemo(() => {
    const flat = microReport.categories.flatMap((c) => c.rows);
    return userDoc.priorityMicronutrients
      .map((k) => flat.find((r) => r.definition.key === k))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .slice(0, 5);
  }, [microReport, userDoc.priorityMicronutrients]);

  const weeklyVolume = useMemo(
    () => computeWeeklyMuscleVolume(workouts, selectedDate),
    [workouts, selectedDate]
  );
  const weeklyHardSets = Math.round(weeklyVolume.reduce((s, m) => s + m.completedSets, 0));
  const weeklyHardSetsTarget = Math.max(24, userDoc.profile.weeklyLiftingDays * 16);

  // 4-row vertical bar channels ordered & toggled by dashboardConfig
  const channelMap: Record<
    NutritionBarId,
    {
      key: NutritionBarId;
      color: string;
      value: number;
      target: number;
      short: string;
      isCal: boolean;
    }
  > = {
    calories: {
      key: 'calories',
      color: 'var(--color-calories)',
      value: totals.calories,
      target: targets.calories,
      short: '',
      isCal: true,
    },
    protein: {
      key: 'protein',
      color: 'var(--color-protein)',
      value: Math.round(totals.proteinG),
      target: targets.proteinG,
      short: 'P',
      isCal: false,
    },
    fat: {
      key: 'fat',
      color: 'var(--color-fat)',
      value: Math.round(totals.fatG),
      target: targets.fatG,
      short: 'F',
      isCal: false,
    },
    carbs: {
      key: 'carbs',
      color: 'var(--color-carbs)',
      value: Math.round(totals.carbsG),
      target: targets.carbsG,
      short: 'C',
      isCal: false,
    },
  };
  const visibleNutritionBars = dashboardConfig.nutritionBars.filter((b) => b.visible);
  const effectiveDisplayMode: 'consumed' | 'remaining' =
    displayModeOverride ??
    (visibleNutritionBars.length > 0 && visibleNutritionBars.every((b) => b.mode === 'remaining')
      ? 'remaining'
      : 'consumed');
  const channels = visibleNutritionBars.map((pref) => ({
    ...channelMap[pref.id],
    mode: displayModeOverride ?? pref.mode,
  }));

  // Unified Chronological Activity Feed
  const timelineEvents = useMemo(() => {
    const list: { id: string; time: string; sort: number; title: string; sub: string; metric: string; color: string; onClick: () => void }[] = [];
    const bio = biometrics[selectedDate];
    if (bio?.scaleWeightKg) {
      list.push({
        id: `bio_${bio.date}`,
        time: '7 AM',
        sort: 7,
        title: 'Scale Weigh-In',
        sub: bio.emaTrendWeightKg ? `Trend ${formatWeight(bio.emaTrendWeightKg, unitSystem)}` : 'Logged',
        metric: formatWeight(bio.scaleWeightKg, unitSystem),
        color: 'var(--color-trend)',
        onClick: () => onQuickAction('log_weight'),
      });
    }
    for (const m of selectedLog?.meals || []) {
      list.push({
        id: m.id,
        time: formatHourLabel(m.loggedHour),
        sort: m.loggedHour + 0.1,
        title: m.name,
        sub: `${m.servingLabel} • ${Math.round(m.proteinG)}P ${Math.round(m.fatG)}F ${Math.round(m.carbsG)}C`,
        metric: `${m.calories} kcal`,
        color: 'var(--color-calories)',
        onClick: () => setActiveTab('nutrition'),
      });
    }
    for (const w of todayWorkouts) {
      const ts = w.completedAt || w.startedAt || 0;
      const d = ts > 0 ? new Date(ts) : null;
      const hour = d ? d.getHours() : 17;
      const minute = d ? d.getMinutes() : 30;
      list.push({
        id: w.id,
        time: d ? formatHourLabel(hour) : 'Lift',
        sort: hour + minute / 60,
        title: w.splitDayName,
        sub: `${w.hardSetsCount} hard sets • ${w.durationMinutes} min`,
        metric: formatVolume(w.totalVolumeKg, unitSystem),
        color: 'var(--color-trend)',
        onClick: () => setActiveTab('fitness'),
      });
    }
    return list.sort((a, b) => a.sort - b.sort);
  }, [biometrics, onQuickAction, selectedDate, selectedLog, setActiveTab, todayWorkouts, unitSystem]);

  return (
    <div className="min-h-dvh flex flex-col">
      {/* UPPER MATTE CHARCOAL DASHBOARD HERO */}
      <div className="bg-canvas px-4 pt-5 pb-5">
        <header className="flex items-center justify-between min-h-[54px] gap-2 mb-4">
          <div>
            <div className="text-[12px] font-semibold text-ink-dim nums">
              {todayEyebrow}
            </div>
            <h1 className="mf-display-title text-[27px] leading-tight">Dashboard</h1>
          </div>
          <div className="flex items-center gap-2">
            {onOpenCustomize && (
              <button
                type="button"
                onClick={onOpenCustomize}
                aria-label="Customize Dashboard"
                className="mf-press w-9 h-9 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge flex items-center justify-center text-ink cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Open Profile & Preferences"
              className="mf-press w-9 h-9 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge flex items-center justify-center text-ink font-semibold text-[13px] cursor-pointer"
            >
              {(userDoc.profile.displayName || 'A').charAt(0).toUpperCase()}
            </button>
            <CoachButton />
          </div>
        </header>

        {/* HERO: "Weekly Nutrition" 7-Day Vertical Bar Matrix */}
        {activePrimaryId === 'weekly_nutrition' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[19px] font-bold text-ink">Weekly Nutrition</h2>
              <span className="text-[12px] nums text-ink-dim">
                {formatShortDate(selectedDate)}
              </span>
            </div>

            {channels.length === 0 ? (
              <div className="p-4 rounded-2xl bg-surface-inset border border-edge text-[13px] text-ink-dim">
                All nutrition bars are hidden. Open Customize Dashboard to re-enable them.
              </div>
            ) : (
              <div className="flex items-stretch gap-2.5">
                {/* 7-Day Vertical Progress Bar Matrix */}
                <div className="flex-1 grid grid-cols-7 gap-0.5">
                  {weekKeys.map((dateKey) => {
                    const active = dateKey === selectedDate;
                    const log = dailyLogs[dateKey];
                    const dayTotals = log?.dailyTotals || {
                      calories: 0,
                      proteinG: 0,
                      carbsG: 0,
                      fatG: 0,
                      fiberG: 0,
                    };
                    const dayHasWorkout =
                      userDoc.activePlan.splitDays.some(
                        (d) => d.dayOfWeek === getDayOfWeekIndex(dateKey)
                      ) || Object.values(workouts).some((w) => w.date === dateKey);
                    const dayTargets = getTargetMacrosForDate(userDoc, dayHasWorkout);

                    const dayBarMap: Record<NutritionBarId, { color: string; ratio: number }> = {
                      calories: {
                        color: 'var(--color-calories)',
                        ratio: dayTotals.calories / Math.max(1, dayTargets.calories),
                      },
                      protein: {
                        color: 'var(--color-protein)',
                        ratio: dayTotals.proteinG / Math.max(1, dayTargets.proteinG),
                      },
                      fat: {
                        color: 'var(--color-fat)',
                        ratio: dayTotals.fatG / Math.max(1, dayTargets.fatG),
                      },
                      carbs: {
                        color: 'var(--color-carbs)',
                        ratio: dayTotals.carbsG / Math.max(1, dayTargets.carbsG),
                      },
                    };
                    const dayBars = visibleNutritionBars.map((pref) => dayBarMap[pref.id]);

                    return (
                      <button
                        key={dateKey}
                        type="button"
                        aria-pressed={active}
                        aria-label={parseLocalDateKey(dateKey).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                        })}
                        onClick={() => setSelectedDate(dateKey)}
                        className={`flex flex-col items-center py-2 px-1 rounded-[12px] transition-all cursor-pointer ${
                          active
                            ? 'border-[1.5px] border-ink bg-surface-1/60'
                            : 'border-[1.5px] border-transparent hover:bg-surface-1/30'
                        }`}
                      >
                        <div className="flex flex-col gap-2.5 w-full items-center">
                          {dayBars.map((bar, bi) => {
                            const fillPct = Math.min(100, Math.max(0, Math.round(bar.ratio * 78)));
                            const hitTarget = bar.ratio >= 0.98;
                            return (
                              <div
                                key={bi}
                                className="relative w-[18px] h-[36px] rounded-[3px] bg-surface-2 overflow-hidden flex items-end justify-center"
                              >
                                <div
                                  className="w-[7px] rounded-t-[2px] transition-all duration-300"
                                  style={{
                                    height: `${fillPct}%`,
                                    backgroundColor: bar.color,
                                  }}
                                />
                                {/* Horizontal Target Tick Line at ~78% trough height (bars extend cleanly above) */}
                                <div
                                  className="absolute bottom-[78%] inset-x-[3px] h-[2px] rounded-full z-10 pointer-events-none"
                                  style={{
                                    backgroundColor: hitTarget ? 'var(--color-ink)' : 'var(--color-ink-dim)',
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>
                        <span
                          className={`text-[12px] mt-2 font-medium ${
                            active ? 'text-ink font-semibold' : 'text-ink-faint'
                          }`}
                        >
                          {formatWeekdayShort(dateKey).slice(0, 1)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right-Side Aligned Numeric Telemetry Column */}
                <div className="w-[82px] shrink-0 flex flex-col justify-between py-2 pb-7 text-left nums">
                  {channels.map((ch) => {
                    const shown =
                      ch.mode === 'consumed'
                        ? ch.value
                        : Math.max(0, ch.target - ch.value);
                    const isOver = ch.mode === 'remaining' && ch.value > ch.target;
                    return (
                      <div key={ch.key} className="leading-tight">
                        <div className="flex items-center gap-1 text-[16px] font-semibold text-ink">
                          <span>
                            {isOver ? `+${ch.value - ch.target}` : shown}
                            {ch.short ? ` ${ch.short}` : ''}
                          </span>
                          {ch.isCal && <Flame className="w-3.5 h-3.5 text-ink fill-ink/10" />}
                        </div>
                        <div className="text-[12px] text-ink-faint">
                          {ch.mode === 'consumed'
                            ? `of ${ch.target}`
                            : isOver
                              ? `above ${ch.target}`
                              : `left of ${ch.target}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Centered Pure-White Pill "Consumed | Remaining" Toggle */}
            <div className="flex justify-center pt-1">
              <SegmentedControl
                value={effectiveDisplayMode}
                onChange={setDisplayModeOverride}
                options={[
                  { value: 'consumed', label: 'Consumed' },
                  { value: 'remaining', label: 'Remaining' },
                ]}
              />
            </div>
          </div>
        )}

        {/* HERO: Fitness & Strength Daily Pulse */}
        {activePrimaryId === 'training_pulse' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-ink">Training &amp; Movement</h2>
              <span className="text-[12px] nums text-trend">
                {weeklyHardSets}/{weeklyHardSetsTarget} sets/wk
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-surface-inset border border-edge space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[12px] text-ink-dim">
                    {todayWorkouts.length > 0 ? 'Completed today' : "Today's split"}
                  </div>
                  <div className="text-[17px] font-bold text-ink mt-0.5">
                    {todayWorkouts.length > 0
                      ? todayWorkouts[0].splitDayName
                      : scheduledSplit
                        ? scheduledSplit.name
                        : 'Active Recovery / Steps'}
                  </div>
                  <div className="text-[12.5px] text-ink-dim mt-0.5">
                    {todayWorkouts.length > 0
                      ? `${formatVolume(todayWorkouts[0].totalVolumeKg, unitSystem)} • ${todayWorkouts[0].hardSetsCount} hard sets`
                      : scheduledSplit
                        ? scheduledSplit.focus
                        : 'Keep daily steps & Zone 2 cardio steady'}
                  </div>
                </div>
                {todayWorkouts[0]?.prsHit.length > 0 && (
                  <span className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-full bg-fat/15 border border-fat/35 text-fat text-[12px] font-semibold nums">
                    <Award className="w-3.5 h-3.5" /> {todayWorkouts[0].prsHit.length} PR
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onQuickAction('start_workout_coach')}
                  className="h-10 mf-btn-white text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Dumbbell className="w-4 h-4" />
                  <span>{todayWorkouts.length > 0 ? 'New Session' : 'Start Workout'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAction('log_cardio')}
                  className="h-10 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Footprints className="w-4 h-4 text-carbs" />
                  <span>{(selectedLog?.steps || 0).toLocaleString()} steps</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* HERO: Priority 84-Micronutrient Pulse */}
        {activePrimaryId === 'micronutrients' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[19px] font-bold text-ink">84 Micronutrients</h2>
              <span className="text-[13px] nums font-semibold text-carbs">
                {microReport.overallCoveragePct}% DRI Avg
              </span>
            </div>
            <div className="space-y-2.5">
              {priorityMicroRows.map((row) => (
                <div key={row.definition.key} className="space-y-1">
                  <div className="flex justify-between text-[12.5px] nums">
                    <span className="text-ink">{row.definition.name}</span>
                    <span className="nums text-ink-dim">
                      {row.intake} / {row.target} {row.definition.unit} ({row.percentOfDri}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, row.percentOfDri)}%`,
                        backgroundColor: row.percentOfDri >= 80 ? 'var(--color-carbs)' : 'var(--color-calories)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* LOWER DEEP DARK SECTION: Carousel Dots + Insights & Analytics + Activity Feed */}
      <div className="flex-1 bg-deep border-t border-hairline px-4 pt-3 pb-6 space-y-5">
        {/* Carousel Page Indicator Dots matching enabled primaryFocus widgets */}
        {visiblePrimaryWidgets.length > 1 && (
          <div className="flex items-center justify-center">
            {visiblePrimaryWidgets.map((widget, idx) => (
              <button
                key={widget.id}
                type="button"
                onClick={() => setHeroPage(idx)}
                aria-label={`Dashboard view ${idx + 1}`}
                aria-current={safeHeroIdx === idx ? 'true' : undefined}
                className="w-9 h-9 -my-2 flex items-center justify-center cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full transition-colors ${
                    safeHeroIdx === idx ? 'bg-ink' : 'bg-edge-strong'
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        {/* Habits (docs/design.md §8 Dashboard Lower Stage): 30-day heatmaps from logged data */}
        <div className="space-y-3">
          <h2 className="px-0.5 text-[18px] font-bold tracking-[-0.015em] text-ink">Habits</h2>
          <div className="grid grid-cols-2 gap-3">
            <HabitHeatmapCard
              title="Weigh-In"
              color="var(--color-habit-weigh)"
              summary={habits.weighIn}
            />
            <HabitHeatmapCard
              title="Food Logging"
              color="var(--color-calories)"
              summary={habits.foodLogging}
            />
            <HabitHeatmapCard
              title="Training"
              color="var(--color-strength)"
              summary={habits.training}
              className="col-span-2"
            />
          </div>
        </div>

        {/* Daily Cross-Domain Overview (Intelligence Key, cached per day) */}
        <DailyBriefingCard />

        <BodyHealthScoreCard compact />

        {/* Insights & Analytics Header + Close Gaps + See All */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-[18px] font-bold tracking-[-0.015em] text-ink whitespace-nowrap">Insights &amp; Analytics</h2>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setGapCloserOpen(true)}
                className="px-3.5 py-1.5 min-h-[36px] whitespace-nowrap rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Close Gaps</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAnalytics('weight_trend')}
                className="min-h-[36px] px-1 whitespace-nowrap text-[14px] font-medium text-ink underline underline-offset-4 cursor-pointer"
              >
                See All
              </button>
            </div>
          </div>

          {/* Configurable Insights & Analytics Cards (mini cards paired in 2-col grids) */}
          {(() => {
            const MINI_IDS = new Set<InsightCardId>([
              'expenditure',
              'weight_trend',
              'strength_split',
              'micros_84',
            ]);

            const renderMiniCard = (id: InsightCardId) => {
              if (id === 'expenditure') {
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onOpenAnalytics('expenditure')}
                    className="p-3.5 rounded-2xl bg-surface-1 hover:bg-surface-2 border border-hairline text-left flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="text-[15.5px] font-medium text-ink">Expenditure</div>
                      <div className="text-[12px] text-ink-dim">Last 7 Days</div>
                    </div>
                    <MiniInsightSparkline
                      values={expenditureSparkValues}
                      bandLow={expenditureSparkLow}
                      bandHigh={expenditureSparkHigh}
                      color="var(--color-expenditure)"
                      showBand
                    />
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[16px] font-bold nums text-ink">
                        {adaptive.estimatedTDEE}{' '}
                        <span className="text-[12px] font-normal text-ink-dim">kcal</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-ink-faint" />
                    </div>
                  </button>
                );
              }
              if (id === 'weight_trend') {
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onOpenAnalytics('weight_trend')}
                    className="p-3.5 rounded-2xl bg-surface-1 hover:bg-surface-2 border border-hairline text-left flex flex-col justify-between gap-2.5 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="text-[15.5px] font-medium text-ink">Weight Trend</div>
                      <div className="text-[12px] text-ink-dim">Last 7 Days</div>
                    </div>
                    <MiniInsightSparkline values={weightSparkValues} color="var(--color-trend)" />
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[16px] font-bold nums text-ink">
                        {latestEma
                          ? displayWeightValue(latestEma.emaTrendWeightKg, unitSystem, 1)
                          : displayWeightValue(userDoc.profile.currentWeightKg, unitSystem, 1)}{' '}
                        <span className="text-[12px] font-normal text-ink-dim">
                          {weightUnitLabel(unitSystem)}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-ink-faint" />
                    </div>
                  </button>
                );
              }
              if (id === 'strength_split') {
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab('fitness')}
                    className="p-3.5 rounded-2xl bg-surface-1 hover:bg-surface-2 border border-hairline text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="text-[15px] font-medium text-ink">Strength Split</div>
                      <div className="text-[12px] text-ink-dim truncate">
                        {scheduledSplit ? scheduledSplit.name : 'Recovery Day'}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[15px] font-bold nums text-trend">
                        {weeklyHardSets}{' '}
                        <span className="text-[12px] font-normal text-ink-dim">sets/wk</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-ink-faint" />
                    </div>
                  </button>
                );
              }
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab('nutrition')}
                  className="p-3.5 rounded-2xl bg-surface-1 hover:bg-surface-2 border border-hairline text-left flex flex-col justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div>
                    <div className="text-[15px] font-medium text-ink">84 Micros</div>
                    <div className="text-[12px] text-ink-dim">DRI Coverage</div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[15px] font-bold nums text-carbs">
                      {microReport.overallCoveragePct}%{' '}
                      <span className="text-[12px] font-normal text-ink-dim">today</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-ink-faint" />
                  </div>
                </button>
              );
            };

            const renderFullCard = (id: InsightCardId) => {
              if (id === 'steps_7d') {
                return (
                  <Steps7DayCard
                    key={id}
                    days={stepsSummary.days}
                    averageSteps={stepsSummary.averageSteps}
                    stepGoal={stepsSummary.stepGoal}
                    onLogSteps={() => onQuickAction('log_cardio')}
                  />
                );
              }
              if (id === 'macro_split') {
                return <CloserLookMacrosCard key={id} rows={closerLookRows} />;
              }
              if (id === 'tape_measurements') {
                return (
                  <TapeMeasurementsCard
                    key={id}
                    groups={tapeSummary.groups}
                    latestDate={tapeSummary.latestDate}
                    onLogMeasurement={() => onQuickAction('log_weight')}
                  />
                );
              }
              return (
                <div
                  key={id}
                  className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <div className="text-[15.5px] font-semibold text-ink">Energy Balance</div>
                      <div className="text-[12px] text-ink-dim">
                        14-Day Intake vs. {energyMode === 'targets' ? 'Daily Target' : 'Expenditure'}
                      </div>
                    </div>
                    <SegmentedControl
                      size="sm"
                      value={energyMode}
                      onChange={setEnergyMode}
                      options={[
                        { value: 'targets', label: 'Targets' },
                        { value: 'expenditure', label: 'Expenditure' },
                      ]}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="px-2.5 py-2 rounded-xl bg-surface-inset border border-hairline">
                      <div className="text-[12px] text-ink-faint">Avg Intake</div>
                      <div className="text-[14px] font-bold nums text-calories">
                        {energyBalance.avgIntake > 0 ? `${energyBalance.avgIntake}` : '—'}{' '}
                        <span className="text-[12px] font-normal text-ink-faint">kcal</span>
                      </div>
                    </div>
                    <div className="px-2.5 py-2 rounded-xl bg-surface-inset border border-hairline">
                      <div className="text-[12px] text-ink-faint">
                        {energyMode === 'targets' ? 'Avg Target' : 'Est. TDEE'}
                      </div>
                      <div className="text-[14px] font-bold nums text-expenditure">
                        {energyBalance.avgBaseline}{' '}
                        <span className="text-[12px] font-normal text-ink-faint">kcal</span>
                      </div>
                    </div>
                    <div className="px-2.5 py-2 rounded-xl bg-surface-inset border border-hairline">
                      <div className="text-[12px] text-ink-faint">Net Delta</div>
                      <div className="text-[14px] font-bold nums text-ink">
                        {energyBalance.loggedDays > 0
                          ? `${energyBalance.avgDelta > 0 ? '+' : ''}${energyBalance.avgDelta}`
                          : '—'}{' '}
                        <span className="text-[12px] font-normal text-ink-faint">kcal</span>
                      </div>
                    </div>
                  </div>

                  <InteractiveTelemetryChart
                    data={energyBalance.points}
                    height={154}
                    mode="combo"
                    barColor="var(--color-calories)"
                    secondaryColor="var(--color-expenditure)"
                    barLabel="Intake"
                    secondaryLabel={energyMode === 'targets' ? 'Target' : 'TDEE'}
                    unit=" kcal"
                    secondaryAsLine
                    secondaryDashed
                    barsSharePrimaryScale
                    hidePrimaryLine
                    yAxisRight
                    emptyMessage="Log meals to track your 14-day energy balance."
                  />
                </div>
              );
            };

            const blocks: React.ReactNode[] = [];
            let miniBatch: InsightCardId[] = [];
            const flushMini = (keySuffix: number) => {
              if (miniBatch.length > 0) {
                blocks.push(
                  <div key={`mini_group_${keySuffix}`} className="grid grid-cols-2 gap-3">
                    {miniBatch.map((id) => renderMiniCard(id))}
                  </div>
                );
                miniBatch = [];
              }
            };

            const enabledInsights = dashboardConfig.insights.filter((c) => c.visible);
            enabledInsights.forEach((item, idx) => {
              if (MINI_IDS.has(item.id)) {
                miniBatch.push(item.id);
              } else {
                flushMini(idx);
                blocks.push(renderFullCard(item.id));
              }
            });
            flushMini(enabledInsights.length);

            if (blocks.length === 0) {
              return (
                <div className="p-4 rounded-2xl bg-surface-1 border border-hairline text-[13px] text-ink-dim">
                  All insight cards are hidden. Tap the sliders icon above to customize your Dashboard.
                </div>
              );
            }
            return blocks;
          })()}

          {/* Post-Workout Fueling Status Card (visible whenever a workout is logged today) */}
          {todayWorkouts.length > 0 && (() => {
            const proteinPct = Math.min(
              100,
              Math.round((totals.proteinG / Math.max(1, targets.proteinG)) * 100)
            );
            const carbsPct = Math.min(
              100,
              Math.round((totals.carbsG / Math.max(1, targets.carbsG)) * 100)
            );
            const proteinLeft = Math.max(0, Math.round(targets.proteinG - totals.proteinG));
            const carbsLeft = Math.max(0, Math.round(targets.carbsG - totals.carbsG));
            const sessionVolumeKg = todayWorkouts.reduce((acc, w) => acc + w.totalVolumeKg, 0);

            return (
              <div className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-surface-inset border border-edge flex items-center justify-center shrink-0">
                      <Dumbbell className="w-4 h-4 text-trend" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-semibold text-ink truncate">
                        Post-Workout Fueling Status
                      </div>
                      <div className="text-[12px] text-ink-dim truncate">
                        {todayWorkouts[0].splitDayName} • {formatVolume(sessionVolumeKg, unitSystem)} lifted
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onQuickAction('search_usda')}
                    className="px-3 py-1.5 min-h-[36px] rounded-full bg-ink text-on-ink text-[13px] font-semibold shrink-0 cursor-pointer hover:bg-ink-soft transition-colors"
                  >
                    + Refuel
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-ink">Protein</span>
                      <span className="nums text-protein">
                        {Math.round(totals.proteinG)}/{targets.proteinG}g
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-protein transition-all duration-300"
                        style={{ width: `${proteinPct}%` }}
                      />
                    </div>
                    <div className="text-[12px] text-ink-faint">
                      {proteinLeft > 0 ? `${proteinLeft}g left for MPS` : 'Protein target met'}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-ink">Glycogen Carbs</span>
                      <span className="nums text-carbs">
                        {Math.round(totals.carbsG)}/{targets.carbsG}g
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-carbs transition-all duration-300"
                        style={{ width: `${carbsPct}%` }}
                      />
                    </div>
                    <div className="text-[12px] text-ink-faint">
                      {carbsLeft > 0 ? `${carbsLeft}g left for refill` : 'Glycogen target met'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Today's Unified Activity Feed */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-[16px] font-semibold text-ink">
              Timeline • {formatShortDate(selectedDate)}
            </h3>
            <button
              type="button"
              onClick={() => onQuickAction('log_weight')}
              className="min-h-[36px] px-3.5 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink whitespace-nowrap cursor-pointer"
            >
              + Weigh-In
            </button>
          </div>

          <div className="rounded-2xl bg-surface-1 border border-hairline divide-y divide-hairline">
            {timelineEvents.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-ink-faint">
                No entries logged for {formatShortDate(selectedDate)} yet.
              </div>
            ) : (
              timelineEvents.slice(0, 8).map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={ev.onClick}
                  className="w-full px-3.5 py-3 hover:bg-surface-1 transition-colors flex items-center justify-between gap-2.5 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-11 text-[12px] nums text-ink-faint shrink-0">
                      {ev.time}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: ev.color }}
                    />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-ink truncate">{ev.title}</div>
                      <div className="text-[12px] text-ink-faint truncate">{ev.sub}</div>
                    </div>
                  </div>
                  <span className="text-[12.5px] nums font-semibold text-ink shrink-0">
                    {ev.metric}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      <GapCloserModal open={gapCloserOpen} onClose={() => setGapCloserOpen(false)} />
    </div>
  );
};
