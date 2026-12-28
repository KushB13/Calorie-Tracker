import React, { useCallback, useMemo, useRef, useState } from 'react';
import { scrollToTop } from '@/components/layout/useScreenScroll';
import { ChevronRight, SlidersHorizontal } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { TabHeader } from '@/components/layout/ScreenHeader';
import type { QuickActionType } from '@/components/layout/QuickActionDock';
import { Ground, type GroundTone } from '@/components/strata/Ground';
import { LevelBar } from '@/components/strata/Notes';
import { WaterLevel } from '@/components/strata/WaterLevel';
import { FoldRow, Row, Rows } from '@/components/strata/Rows';
import { Ridge } from '@/components/strata/Ridge';
import { StrataStream } from '@/components/strata/StrataStream';
import { FOOD_BANDS, LIFT_BANDS, buildDayStream, buildLiftStream } from '@/components/strata/dayStream';
import { GapCloserModal } from '@/components/nutrition/GapCloserModal';
import { EnergyBalanceDetail } from '@/components/hub/EnergyBalanceDetail';
import { useShownDay } from '@/components/hub/useDayLanding';
import { MacroFigures } from '@/components/hub/MacroFigures';
import { DueHabits } from '@/components/habits/DueHabits';
import { TodayHabits } from '@/components/habits/TodayHabits';
import { HabitGrains, WeekCount } from '@/components/hub/HabitGrains';
import { MacroSplitDetail, StepsDetail, TapeDetail } from '@/components/hub/DashboardInsightCards';
import { TodayFace } from '@/components/hub/TodayFace';
import { NextLayerSheet } from '@/components/hub/NextLayerSheet';
import { CountUp } from '@/components/ui/CountUp';
import { getStepGoal } from '@/lib/stepGoal';
import { computeHabitSummaries, weighInGoal } from '@/lib/habitEngine';
import {
  computeAdaptiveTDEE,
  computeEmaWeightSeries,
  computeHistoricalTDEESeries,
  getTargetMacrosForDate,
} from '@/lib/adaptiveEngine';
import type { AnalyticsSubScreen } from '@/lib/analyticsEngine';
import {
  compute7DayStepsSummary,
  computeCloserLookMacros,
  computeTapeMeasurementsSummary,
  resolveDashboardConfig,
} from '@/lib/dashboardConfig';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import { getHydrationStepMl, resolveDailyWaterTargetMl } from '@/lib/hydrationEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { copyLayerItems, getNextSlot, logMealLabel, suggestNextLayer } from '@/lib/nextLayerEngine';
import {
  formatShortDate,
  getDayOfWeekIndex,
  getLocalDateWindow,
  parseLocalDateKey,
  toLocalDateKey,
} from '@/utils/date';
import { displayWeightValue, formatVolume, formatWater, weightUnitLabel } from '@/utils/units';
import type { InsightCardId, PrimaryFocusWidgetId } from '@/types';

export interface HubScreenProps {
  onQuickAction: (action: QuickActionType) => void;
  onOpenAnalytics: (view?: AnalyticsSubScreen) => void;
  onOpenProfile: () => void;
  onOpenCustomize?: () => void;
  onOpenHabits?: () => void;
}

// Ground gets darker going down; with every section on, one lighter seam shows before bedrock
const WEEK_TONES: GroundTone[] = ['surface-1', 'canvas-alt', 'canvas', 'canvas-alt'];

const whole = (n: number) => Math.round(n).toLocaleString('en-US');

/** Today: the day as a rock face, then the week, the body and the numbers further down. */
export const HubScreen: React.FC<HubScreenProps> = ({
  onQuickAction,
  onOpenAnalytics,
  onOpenProfile,
  onOpenCustomize,
  onOpenHabits,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const addMealEntry = useAppStore((s) => s.addMealEntry);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);
  const showToast = useToastStore((s) => s.showToast);

  const [heroFlipped, setHeroFlipped] = useState(false);
  const [suggestionOpen, setSuggestionOpen] = useState(false);
  const [gapCloserOpen, setGapCloserOpen] = useState(false);

  const config = useMemo(() => resolveDashboardConfig(userDoc.dashboardConfig), [userDoc.dashboardConfig]);

  const unitSystem = userDoc.profile.unitSystem;
  const todayKey = toLocalDateKey();
  const isToday = selectedDate === todayKey;
  const hour = new Date().getHours();
  // Changes made under a sheet play once it has slid away
  const log = useShownDay(selectedDate);
  const solidIds = useRef<ReadonlySet<string>>(new Set());

  const isTrainingDate = useMemo(() => {
    const done = new Set(Object.values(workouts).map((w) => w.date));
    const planned = new Set(userDoc.activePlan.splitDays.map((d) => d.dayOfWeek));
    return (key: string) => done.has(key) || planned.has(getDayOfWeekIndex(key));
  }, [workouts, userDoc.activePlan.splitDays]);
  const targets = getTargetMacrosForDate(userDoc, isTrainingDate(selectedDate));

  // The day
  const totals = log?.dailyTotals;
  const eaten = {
    calories: Math.round(log?.dayQuickEstimateKcal ?? totals?.calories ?? 0),
    protein: Math.round(totals?.proteinG ?? 0),
    fat: Math.round(totals?.fatG ?? 0),
    carbs: Math.round(totals?.carbsG ?? 0),
  };
  const goal = {
    calories: targets.calories,
    protein: targets.proteinG,
    fat: targets.fatG,
    carbs: targets.carbsG,
  };
  const bars = config.nutritionBars.filter((b) => b.visible);
  const heroBar = bars.find((b) => b.id === 'calories') ?? bars[0];
  const heroShowsLeft = heroBar ? (heroBar.mode === 'remaining') !== heroFlipped : false;
  const heroLeft = heroBar ? goal[heroBar.id] - eaten[heroBar.id] : 0;
  const heroNoun = heroBar?.id === 'calories' ? 'calories' : `grams of ${heroBar?.id}`;
  const wordFor = (left: number) => (!heroShowsLeft ? 'eaten' : left < 0 ? 'above target' : 'left');
  const when = isToday ? 'today' : `on ${formatShortDate(selectedDate)}`;

  const suggestion = useMemo(
    () =>
      isToday
        ? suggestNextLayer({
            dailyLogs: { ...dailyLogs, [todayKey]: log } as typeof dailyLogs,
            dateKey: todayKey,
            hour,
            remaining: {
              calories: targets.calories - eaten.calories,
              proteinG: targets.proteinG - eaten.protein,
            },
            allergies: userDoc.profile.allergies,
            customRecipes,
            mealsPerDay: userDoc.onboardingAnswers?.mealsPerDay,
            challenge: userDoc.onboardingAnswers?.primaryChallenge,
          })
        : null,
    [
      isToday,
      dailyLogs,
      log,
      todayKey,
      hour,
      targets.calories,
      targets.proteinG,
      eaten.calories,
      eaten.protein,
      userDoc.profile.allergies,
      customRecipes,
    ]
  );
  const nextSlot = getNextSlot(log?.meals ?? [], hour);

  const openSuggestion = useCallback(() => setSuggestionOpen(true), []);
  const addSuggestion = () => {
    if (!suggestion) return;
    const items = copyLayerItems(suggestion);
    solidIds.current = new Set(items.map((item) => item.id));
    items.forEach((item) => addMealEntry(todayKey, item));
    setSuggestionOpen(false);
    showToast(`${suggestion.title} added`);
  };

  // The week
  const week = useMemo(
    () => buildDayStream(getLocalDateWindow(todayKey, 7), dailyLogs, (key) =>
      getTargetMacrosForDate(userDoc, isTrainingDate(key)).calories
    ),
    [dailyLogs, isTrainingDate, todayKey, userDoc]
  );
  const loggedWeek = week.map((d) => d.values.reduce((s, v) => s + v, 0)).filter((v) => v > 0);
  const weekAverage = loggedWeek.length
    ? loggedWeek.reduce((s, v) => s + v, 0) / loggedWeek.length
    : 0;

  const liftWeek = useMemo(
    () => buildLiftStream(getLocalDateWindow(todayKey, 7), workouts, unitSystem),
    [todayKey, workouts, unitSystem]
  );
  const weekKeys = new Set(liftWeek.map((d) => d.key));
  const liftedWeekKg = Object.values(workouts)
    .filter((w) => weekKeys.has(w.date))
    .reduce((s, w) => s + w.totalVolumeKg, 0);
  const liftedDays = liftWeek.filter((d) => d.values[0] > 0).length;

  const habits = useMemo(
    () => computeHabitSummaries({ dailyLogs, biometrics, workouts }, todayKey),
    [dailyLogs, biometrics, workouts, todayKey]
  );

  // Body and training
  const session = userDoc.activePlan.splitDays.find((d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate));
  const doneToday = Object.values(workouts).filter((w) => w.date === selectedDate);
  const scale = biometrics[selectedDate]?.scaleWeightKg;
  const waterMl = log?.waterMl ?? 0;
  const waterTargetMl = resolveDailyWaterTargetMl(userDoc);
  const waterStep = getHydrationStepMl(unitSystem);

  // The numbers
  const adaptive = useMemo(
    () => computeAdaptiveTDEE({ userDoc, dailyLogs, biometrics, endDateKey: selectedDate, lookbackDays: 14 }),
    [userDoc, dailyLogs, biometrics, selectedDate]
  );
  const tdeeSeries = useMemo(
    () => computeHistoricalTDEESeries({ userDoc, dailyLogs, biometrics, endDateKey: selectedDate, windowDays: 14 }),
    [userDoc, dailyLogs, biometrics, selectedDate]
  );
  const burnRidge = useMemo(() => tdeeSeries.slice(-7).map((p) => p.estimatedTDEE), [tdeeSeries]);
  const trend = useMemo(() => computeEmaWeightSeries(biometrics, selectedDate, 7), [biometrics, selectedDate]);
  const weightRidge = useMemo(() => trend.map((p) => p.emaTrendWeightKg), [trend]);
  const trendKg = weightRidge[weightRidge.length - 1] ?? userDoc.profile.currentWeightKg;
  const steps = useMemo(
    () => compute7DayStepsSummary(dailyLogs, selectedDate, getStepGoal(userDoc.expenditureModifiers)),
    [dailyLogs, selectedDate, userDoc.expenditureModifiers]
  );
  const macroRows = useMemo(() => computeCloserLookMacros(dailyLogs, selectedDate, 4), [dailyLogs, selectedDate]);
  const tape = useMemo(() => computeTapeMeasurementsSummary(biometrics, unitSystem), [biometrics, unitSystem]);
  const micros = useMemo(
    () => computeMicronutrientReport({ dailyLogs, dateKey: selectedDate, mode: 'daily', profile: userDoc.profile }),
    [dailyLogs, selectedDate, userDoc.profile]
  );
  const pinnedMicros = useMemo(() => {
    const all = micros.categories.flatMap((c) => c.rows);
    return userDoc.priorityMicronutrients
      .map((k) => all.find((r) => r.definition.key === k))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .slice(0, 5);
  }, [micros, userDoc.priorityMicronutrients]);
  const weeklySets = useMemo(
    () => Math.round(computeWeeklyMuscleVolume(workouts, selectedDate).reduce((s, m) => s + m.completedSets, 0)),
    [workouts, selectedDate]
  );

  const numbers: Record<InsightCardId, () => React.ReactNode> = {
    weight_trend: () => (
      <Row
        title="Weight trend"
        graphic={<Ridge values={weightRidge} color="trend" />}
        value={`${displayWeightValue(trendKg, unitSystem, 1)} ${weightUnitLabel(unitSystem)}`}
        onClick={() => onOpenAnalytics('weight_trend')}
      />
    ),
    expenditure: () => (
      <Row
        title="Daily burn"
        graphic={<Ridge values={burnRidge} color="expenditure" />}
        value={whole(adaptive.estimatedTDEE)}
        onClick={() => onOpenAnalytics('expenditure')}
      />
    ),
    strength_split: () => (
      <Row
        title="Strength"
        detail="Hard sets this week"
        value={weeklySets}
        onClick={() => setActiveTab('fitness')}
      />
    ),
    steps_7d: () => (
      <FoldRow title="Steps" detail="Average a day this week" value={whole(steps.averageSteps)}>
        <StepsDetail days={steps.days} stepGoal={steps.stepGoal} onLogSteps={() => onQuickAction('log_cardio')} />
      </FoldRow>
    ),
    macro_split: () => (
      <FoldRow title="Macro split" detail="Protein, fat and carbs by day">
        <MacroSplitDetail rows={macroRows} />
      </FoldRow>
    ),
    tape_measurements: () => (
      <FoldRow
        title="Measurements"
        detail={tape.latestDate ? `Updated ${formatShortDate(tape.latestDate)}` : 'None yet'}
      >
        <TapeDetail groups={tape.groups} onLogMeasurement={() => onQuickAction('log_weight')} />
      </FoldRow>
    ),
    energy_balance: () => (
      <FoldRow title="Energy balance" detail="Eaten against burned, 14 days">
        <EnergyBalanceDetail
          dailyLogs={dailyLogs}
          userDoc={userDoc}
          endDateKey={selectedDate}
          isTrainingDate={isTrainingDate}
          tdeeSeries={tdeeSeries}
          currentTdee={adaptive.estimatedTDEE}
        />
      </FoldRow>
    ),
    micros_84: () => (
      <Row
        title="Vitamins and minerals"
        detail="Average of 84 daily needs"
        value={`${micros.overallCoveragePct}%`}
        onClick={() => setActiveTab('nutrition')}
      />
    ),
  };
  const sections = config.primaryFocus.filter((w) => w.visible);
  const selectDay = (key: string) => {
    setSelectedDate(key);
    scrollToTop();
  };
  const weekSections: Record<PrimaryFocusWidgetId, (tone: GroundTone) => React.ReactNode> = {
    weekly_nutrition: (tone) => (
      <Ground
        tone={tone}
        seed={2.1}
        title="Food this week"
        subtitle={weekAverage > 0 ? `${whole(weekAverage)} calories on an average day` : 'Log a meal to start the week'}
        bleed
      >
        <StrataStream
          label="Calories by day"
          bands={FOOD_BANDS}
          days={week}
          selectedKey={selectedDate}
          onSelect={selectDay}
        />
      </Ground>
    ),
    training_pulse: (tone) => (
      <Ground
        tone={tone}
        seed={4.3}
        title="Training this week"
        subtitle={
          liftedWeekKg > 0
            ? `${formatVolume(liftedWeekKg, unitSystem)} lifted over ${liftedDays} ${liftedDays === 1 ? 'day' : 'days'}`
            : 'Your first workout starts this layer'
        }
        action={
          <button type="button" onClick={() => setActiveTab('fitness')} className="mf-press mf-chip">
            Open
          </button>
        }
        bleed
      >
        <StrataStream label="Weight lifted by day" bands={LIFT_BANDS} days={liftWeek} height={110} />
      </Ground>
    ),
    micronutrients: (tone) => (
      <Ground
        tone={tone}
        seed={1.1}
        title="Vitamins and minerals"
        subtitle={`${micros.overallCoveragePct}% of what you need ${when}`}
        action={
          <button type="button" onClick={() => setActiveTab('nutrition')} className="mf-press mf-chip">
            See all 84
          </button>
        }
      >
        <div className="space-y-4">
          {pinnedMicros.map((row) => (
            <div key={row.definition.key}>
              <div className="flex justify-between gap-3 text-[0.9375rem] nums">
                <span className="font-semibold text-ink">{row.definition.name}</span>
                <span className="text-ink-dim">
                  {row.intake} of {row.target} {row.definition.unit}
                </span>
              </div>
              <LevelBar pct={row.percentOfDri} color="carbs" label={row.definition.name} className="mt-2 h-2.5" />
            </div>
          ))}
        </div>
      </Ground>
    ),
  };
  const visibleNumbers = config.insights.filter((c) => c.visible);

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      {/* The day fills the first screen, down to the top of the bottom bar */}
      <div className="flex flex-col" style={{ minHeight: 'calc(100dvh - 94px)' }}>
        <TabHeader title={parseLocalDateKey(selectedDate).toLocaleDateString('en-US', { weekday: 'long' })}>
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Open profile and preferences"
            className="mf-press mf-chip mf-chip-icon"
          >
            {(userDoc.profile.displayName || 'A').charAt(0).toUpperCase()}
          </button>
        </TabHeader>
        {isToday && <DueHabits onOpenHabits={onOpenHabits} />}

        {heroBar && (
          <div className="px-5 pt-3 flex items-end justify-between gap-3">
            <button
              type="button"
              onClick={() => setHeroFlipped((v) => !v)}
              aria-label={`${whole(heroShowsLeft ? Math.abs(heroLeft) : eaten[heroBar.id])} ${heroNoun} ${wordFor(heroLeft)} ${when}. Tap to switch between left and eaten`}
              className="text-left cursor-pointer"
            >
              <CountUp value={heroShowsLeft ? heroLeft : eaten[heroBar.id]}>
                {(shown) => (
                  <>
                    <span className="mf-hero nums block text-[clamp(84px,5.25rem,28*var(--frame-vw))] max-[359px]:text-[clamp(64px,4rem,21.3333*var(--frame-vw))]">
                      {whole(Math.abs(shown))}
                    </span>
                    <span className="block mt-2 text-[1.0625rem] text-ink-dim">
                      {heroNoun} {wordFor(shown)} {when}
                    </span>
                  </>
                )}
              </CountUp>
            </button>
            {!isToday && (
              <button type="button" onClick={() => setSelectedDate(todayKey)} className="mf-press mf-chip mb-0.5">
                Today
              </button>
            )}
          </div>
        )}

        <TodayFace
          key={selectedDate}
          dateKey={selectedDate}
          log={log}
          targetKcal={targets.calories}
          suggestion={suggestion}
          solidIds={solidIds}
          onOpenSuggestion={openSuggestion}
        />

        <Ground tone="surface-2" seed={0.6} label="Macros" className="!pt-3 !pb-7">
          <MacroFigures
            figures={bars
              .filter((b) => b.id !== heroBar?.id)
              .map((b) => ({ id: b.id, eaten: eaten[b.id], goal: goal[b.id], mode: b.mode }))}
          />
          <button
            type="button"
            onClick={() => onQuickAction('search_usda')}
            className="mt-5 w-full min-h-[52px] mf-btn-white text-[1.0625rem] cursor-pointer"
          >
            {isToday ? logMealLabel(nextSlot) : 'Log food'}
          </button>
        </Ground>
      </div>

      {sections.map(({ id }, i) => (
        <React.Fragment key={id}>{weekSections[id](WEEK_TONES[i])}</React.Fragment>
      ))}

      <Ground
        tone={WEEK_TONES[sections.length]}
        seed={3.4}
        title={isToday ? 'Also today' : 'Also that day'}
      >
        <Rows>
          <Row
            title={doneToday[0]?.splitDayName ?? session?.name ?? 'Rest day'}
            detail={
              doneToday.length > 0
                ? `Done, ${formatVolume(doneToday[0].totalVolumeKg, unitSystem)} lifted`
                : (session?.focus ?? 'No session planned')
            }
            action={
              <button
                type="button"
                onClick={() => onQuickAction('start_workout_coach')}
                className="mf-press mf-chip"
              >
                {doneToday.length > 0 ? 'Train again' : 'Start'}
              </button>
            }
          />
          <Row
            title="Weight"
            detail={
              typeof scale === 'number'
                ? `${displayWeightValue(scale, unitSystem, 1)} ${weightUnitLabel(unitSystem)} on the scale`
                : 'Not weighed in yet'
            }
            action={
              <button type="button" onClick={() => onQuickAction('log_weight')} className="mf-press mf-chip">
                Weigh in
              </button>
            }
          />
          <Row
            title="Water"
            detail={
              <CountUp value={waterMl}>
                {(ml) => `${formatWater(ml, unitSystem)} of ${formatWater(waterTargetMl, unitSystem)}`}
              </CountUp>
            }
            graphic={
              <span className="relative block w-11 h-11 rounded-[14px] overflow-hidden bg-ink/10">
                <WaterLevel pct={(waterMl / Math.max(1, waterTargetMl)) * 100} />
              </span>
            }
            action={
              <button
                type="button"
                onClick={() => updateWaterMl(selectedDate, waterStep)}
                className="mf-press mf-chip"
              >
                Add {formatWater(waterStep, unitSystem)}
              </button>
            }
          />
        </Rows>

        <h2 className="mf-bed-title mt-7 mb-2">
          <button
            type="button"
            onClick={onOpenHabits}
            className="mf-press w-full min-h-11 flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            Habits
            <ChevronRight className="w-5 h-5 shrink-0 text-ink-faint" aria-hidden="true" />
          </button>
        </h2>
        <TodayHabits onOpenHabits={onOpenHabits} />
        <div className="grid grid-cols-3 big:grid-cols-1 gap-5 max-[359px]:gap-3">
          <HabitGrains title="Weigh-in" color="habit-weigh" days={habits.weighIn.days}>
            <WeekCount count={habits.weighIn.weekCount} goal={weighInGoal(userDoc.onboardingAnswers?.weighInFrequency)} />
          </HabitGrains>
          <HabitGrains title="Food log" color="calories" days={habits.foodLogging.days}>
            <WeekCount count={habits.foodLogging.weekCount} />
          </HabitGrains>
          <HabitGrains title="Training" color="strength" days={habits.training.days}>
            <WeekCount count={habits.training.weekCount} />
          </HabitGrains>
        </div>
      </Ground>

      <Ground
        tone="deep"
        seed={5}
        last
        title="Your numbers"
        action={
          <>
            {onOpenCustomize && (
              <button
                type="button"
                onClick={onOpenCustomize}
                aria-label="Customize Today"
                className="mf-press mf-chip mf-chip-icon"
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" />
              </button>
            )}
            <button type="button" onClick={() => onOpenAnalytics('weight_trend')} className="mf-press mf-chip">
              See trends
            </button>
          </>
        }
      >
        {visibleNumbers.length === 0 ? (
          <p className="text-[0.9375rem] text-ink-dim">
            Everything here is hidden. Tap the sliders to choose what to show.
          </p>
        ) : (
          <Rows>
            {visibleNumbers.map((c) => (
              <React.Fragment key={c.id}>{numbers[c.id]()}</React.Fragment>
            ))}
          </Rows>
        )}
      </Ground>

      <NextLayerSheet
        open={suggestionOpen}
        layer={suggestion}
        remainingAfter={targets.calories - eaten.calories - (suggestion?.calories ?? 0)}
        onClose={() => setSuggestionOpen(false)}
        onAdd={addSuggestion}
        onMore={() => {
          setSuggestionOpen(false);
          setGapCloserOpen(true);
        }}
      />
      <GapCloserModal open={gapCloserOpen} onClose={() => setGapCloserOpen(false)} />
    </div>
  );
};
