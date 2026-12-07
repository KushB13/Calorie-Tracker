import React, { useMemo, useState } from 'react';
import {
  Activity,
  Award,
  Barcode,
  Camera,
  Dumbbell,
  Flame,
  Footprints,
  Plus,
  Scale,
  Sparkles,
  Utensils,
  Zap,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { MacroRing } from '@/components/ui/MacroRing';
import { SegmentedProgressBar } from '@/components/ui/SegmentedProgressBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import {
  InteractiveTelemetryChart,
  type TelemetryDataPoint,
} from '@/components/ui/InteractiveTelemetryChart';
import {
  computeAdaptiveTDEE,
  computeEmaWeightSeries,
  getTargetMacrosForDate,
} from '@/lib/adaptiveEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import {
  formatHourLabel,
  formatShortDate,
  getDayOfWeekIndex,
  getLocalDateWindow,
} from '@/utils/date';
import { displayWeightValue, formatVolume, formatWeight, weightUnitLabel } from '@/utils/units';
import type { QuickActionType } from '@/components/layout/QuickActionDock';

export interface HubScreenProps {
  onQuickAction: (action: QuickActionType) => void;
}

export const HubScreen: React.FC<HubScreenProps> = ({ onQuickAction }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const setActiveTab = useAppStore((s) => s.setActiveTab);

  const [balanceMode, setBalanceMode] = useState<'targets' | 'expenditure'>('targets');

  const unitSystem = userDoc.profile.unitSystem;
  const todayLog = dailyLogs[selectedDate];
  const todayWorkouts = useMemo(
    () => Object.values(workouts).filter((w) => w.date === selectedDate),
    [workouts, selectedDate]
  );

  const scheduledSplit = userDoc.activePlan.splitDays.find(
    (d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate)
  );
  const isTrainingDay = Boolean(scheduledSplit || todayWorkouts.length > 0);
  const targets = getTargetMacrosForDate(userDoc, isTrainingDay);

  const totals = todayLog?.dailyTotals || {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };

  // Priority micronutrient status pills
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

  // Weekly hard sets completion meter
  const weeklyVolume = useMemo(
    () => computeWeeklyMuscleVolume(workouts, selectedDate),
    [workouts, selectedDate]
  );
  const weeklyHardSets = useMemo(
    () => Math.round(weeklyVolume.reduce((sum, m) => sum + m.completedSets, 0)),
    [weeklyVolume]
  );
  const weeklyHardSetsTarget = Math.max(24, userDoc.profile.weeklyLiftingDays * 16);

  // Adaptive TDEE & EMA Trend Weight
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

  const emaSeries = useMemo(
    () => computeEmaWeightSeries(biometrics, selectedDate, 30),
    [biometrics, selectedDate]
  );
  const latestEma = emaSeries[emaSeries.length - 1];

  // Energy Balance 14-day / 30-day chart points
  const energyBalanceChartData: TelemetryDataPoint[] = useMemo(() => {
    const keys = getLocalDateWindow(selectedDate, balanceMode === 'expenditure' ? 14 : 7);
    return keys.map((d) => {
      const log = dailyLogs[d];
      const intake = log?.dailyTotals.calories || null;
      return {
        date: d,
        label: formatShortDate(d),
        primary: balanceMode === 'expenditure' ? adaptive.estimatedTDEE : targets.calories,
        barValue: intake,
      };
    });
  }, [adaptive.estimatedTDEE, balanceMode, dailyLogs, selectedDate, targets.calories]);

  // Weight sparkline chart
  const weightChartData: TelemetryDataPoint[] = useMemo(
    () =>
      emaSeries.slice(-14).map((pt) => ({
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

  // Unified Chronological Activity Feed
  const timelineEvents = useMemo(() => {
    const events: {
      id: string;
      timeLabel: string;
      sortOrder: number;
      type: 'meal' | 'quick_add' | 'workout' | 'cardio' | 'biometric';
      title: string;
      subtitle: string;
      metric: string;
      accent: string;
      onClick: () => void;
    }[] = [];

    const bio = biometrics[selectedDate];
    if (bio?.scaleWeightKg) {
      events.push({
        id: `bio_${bio.date}`,
        timeLabel: '7 AM',
        sortOrder: 7,
        type: 'biometric',
        title: 'Morning Scale Weigh-In',
        subtitle: bio.emaTrendWeightKg
          ? `EMA Trend: ${formatWeight(bio.emaTrendWeightKg, unitSystem)}`
          : 'Biometric telemetry recorded',
        metric: formatWeight(bio.scaleWeightKg, unitSystem),
        accent: '#A78BFA',
        onClick: () => onQuickAction('log_weight'),
      });
    }

    for (const m of todayLog?.meals || []) {
      events.push({
        id: m.id,
        timeLabel: formatHourLabel(m.loggedHour),
        sortOrder: m.loggedHour + 0.1,
        type: 'meal',
        title: m.name,
        subtitle: `${m.servingLabel} • P ${Math.round(m.proteinG)}g • C ${Math.round(m.carbsG)}g • F ${Math.round(m.fatG)}g`,
        metric: `${m.calories} kcal`,
        accent: '#00D2FF',
        onClick: () => setActiveTab('nutrition'),
      });
    }

    for (const qa of todayLog?.quickAdds || []) {
      events.push({
        id: qa.id,
        timeLabel: formatHourLabel(qa.loggedHour),
        sortOrder: qa.loggedHour + 0.2,
        type: 'quick_add',
        title: qa.label || 'Quick-Add Macros',
        subtitle: `P ${qa.proteinG}g • C ${qa.carbsG}g • F ${qa.fatG}g`,
        metric: `${qa.calories} kcal`,
        accent: '#10B981',
        onClick: () => setActiveTab('nutrition'),
      });
    }

    for (const w of todayWorkouts) {
      events.push({
        id: w.id,
        timeLabel: 'Session',
        sortOrder: 17.5,
        type: 'workout',
        title: w.splitDayName,
        subtitle: `${w.exercises.length} exercises • ${w.hardSetsCount} hard sets • ${w.durationMinutes}m`,
        metric: formatVolume(w.totalVolumeKg, unitSystem),
        accent: '#818CF8',
        onClick: () => setActiveTab('fitness'),
      });
    }

    for (const c of todayLog?.cardioSessions || []) {
      events.push({
        id: c.id,
        timeLabel: 'Cardio',
        sortOrder: 18.5,
        type: 'cardio',
        title: c.label,
        subtitle: `${c.durationMinutes} min • MET ${c.metValue} (${c.intensity})`,
        metric: `~${c.estimatedCaloriesBurned} kcal`,
        accent: '#14B8A6',
        onClick: () => setActiveTab('fitness'),
      });
    }

    return events.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [biometrics, onQuickAction, selectedDate, setActiveTab, todayLog, todayWorkouts, unitSystem]);

  const stepTarget = userDoc.expenditureModifiers.baselineSteps || 8500;
  const stepsToday = todayLog?.steps || 0;
  const cardioMinsToday = (todayLog?.cardioSessions || []).reduce(
    (sum, c) => sum + c.durationMinutes,
    0
  );

  // Customizable Shortcuts Bar
  const shortcuts = userDoc.shortcutsConfig;

  return (
    <div className="space-y-4">
      {/* Customizable Shortcuts Toolbar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {shortcuts.showAiText && (
          <button
            type="button"
            onClick={() => onQuickAction('ai_text_log')}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0E1014] hover:bg-[#161920] border border-white/[0.08] text-[12px] text-[#E5E7EB] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>AI Log</span>
          </button>
        )}
        {shortcuts.showBarcode && (
          <button
            type="button"
            onClick={() => onQuickAction('scan_barcode')}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0E1014] hover:bg-[#161920] border border-white/[0.08] text-[12px] text-[#E5E7EB] cursor-pointer"
          >
            <Barcode className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Barcode</span>
          </button>
        )}
        {shortcuts.showAiPhoto && (
          <button
            type="button"
            onClick={() => onQuickAction('ai_meal_photo')}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0E1014] hover:bg-[#161920] border border-white/[0.08] text-[12px] text-[#E5E7EB] cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Meal Photo</span>
          </button>
        )}
        {shortcuts.showQuickAdd && (
          <button
            type="button"
            onClick={() => onQuickAction('quick_add')}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0E1014] hover:bg-[#161920] border border-white/[0.08] text-[12px] text-[#E5E7EB] cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 text-[#00D2FF]" />
            <span>Quick Add</span>
          </button>
        )}
        {shortcuts.showWorkout && (
          <button
            type="button"
            onClick={() => onQuickAction('start_workout_coach')}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0E1014] hover:bg-[#161920] border border-white/[0.08] text-[12px] text-[#E5E7EB] cursor-pointer"
          >
            <Dumbbell className="w-3.5 h-3.5 text-[#818CF8]" />
            <span>Start Workout</span>
          </button>
        )}
        {shortcuts.showWeight && (
          <button
            type="button"
            onClick={() => onQuickAction('log_weight')}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0E1014] hover:bg-[#161920] border border-white/[0.08] text-[12px] text-[#E5E7EB] cursor-pointer"
          >
            <Scale className="w-3.5 h-3.5 text-[#FBBF24]" />
            <span>Weigh-In</span>
          </button>
        )}
      </div>

      {/* Post-Workout Fueling Status Banner (Cross-Domain Coupling) */}
      {todayWorkouts.length > 0 && (
        <div className="obsidian-card px-4 py-3 border-[#10B981]/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 flex items-center justify-center text-[#10B981]">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[13px] font-semibold text-[#F9FAFB]">
                Post-Workout Fueling Active ({todayWorkouts[0].splitDayName})
              </div>
              <div className="text-[12px] text-[#8E95A2] tabular-telemetry">
                Protein logged: {Math.round(totals.proteinG)}g / {targets.proteinG}g • Target ~35g
                protein + 50g carbs to replenish glycogen
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onQuickAction('search_usda')}
            className="px-3 py-1.5 rounded-lg bg-[#10B981]/15 hover:bg-[#10B981]/25 text-[#10B981] text-[12px] font-medium cursor-pointer"
          >
            Log Recovery Meal
          </button>
        </div>
      )}

      {/* DUAL-WING DAILY PULSE CARDS (Side-by-side on Desktop, Stacked on Mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Wing 1: Nutrition Pulse Card */}
        <TelemetryCard
          microLabel="NUTRITION PULSE"
          title="Daily Energy & Macros"
          rightSlot={
            <button
              type="button"
              onClick={() => setActiveTab('nutrition')}
              className="text-[12px] font-medium text-[#00D2FF] hover:underline cursor-pointer"
            >
              Open Log
            </button>
          }
        >
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="flex flex-col items-center shrink-0">
              <MacroRing
                value={totals.calories}
                target={targets.calories}
                size={140}
                strokeWidth={11}
                color="#00D2FF"
                label="kcal left"
                unit="kcal"
              />
              <div className="mt-2 text-[11px] font-mono-telemetry text-[#8E95A2]">
                {totals.calories.toLocaleString()} / {targets.calories.toLocaleString()} kcal
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              <SegmentedProgressBar
                label="Protein"
                value={totals.proteinG}
                target={targets.proteinG}
                color="#10B981"
              />
              <SegmentedProgressBar
                label="Carbs"
                value={totals.carbsG}
                target={targets.carbsG}
                color="#F59E0B"
              />
              <SegmentedProgressBar
                label="Fat"
                value={totals.fatG}
                target={targets.fatG}
                color="#F43F5E"
              />
            </div>
          </div>

          {/* Priority Micronutrient Status Pills */}
          <div className="mt-4 pt-3.5 border-t border-white/[0.06]">
            <div className="flex items-center justify-between mb-2">
              <span className="type-micro-label">PRIORITY MICRONUTRIENTS (84 TRACKED)</span>
              <span className="text-[11px] font-mono-telemetry text-[#10B981]">
                {microReport.overallCoveragePct}% DRI Avg
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {priorityMicroRows.map((row) => (
                <button
                  key={row.definition.key}
                  type="button"
                  onClick={() => setActiveTab('nutrition')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#161920] hover:bg-[#1F232D] border border-white/[0.06] text-[11px] tabular-telemetry cursor-pointer"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        row.percentOfDri >= 80
                          ? '#10B981'
                          : row.percentOfDri >= 45
                            ? '#F59E0B'
                            : '#64748B',
                    }}
                  />
                  <span className="text-[#E5E7EB]">{row.definition.shortName}</span>
                  <span className="font-mono-telemetry text-[#8E95A2]">{row.percentOfDri}%</span>
                </button>
              ))}
            </div>
          </div>
        </TelemetryCard>

        {/* Wing 2: Fitness & Movement Pulse Card */}
        <TelemetryCard
          microLabel="FITNESS & MOVEMENT PULSE"
          title={
            todayWorkouts.length > 0
              ? `Completed: ${todayWorkouts[0].splitDayName}`
              : scheduledSplit
                ? `Scheduled: ${scheduledSplit.name}`
                : 'Active Recovery / Light Cardio'
          }
          rightSlot={
            <button
              type="button"
              onClick={() => setActiveTab('fitness')}
              className="text-[12px] font-medium text-[#818CF8] hover:underline cursor-pointer"
            >
              Fitness Hub
            </button>
          }
        >
          {/* Workout CTA Box */}
          <div className="p-3.5 rounded-xl bg-[#161920] border border-white/[0.06] flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              {todayWorkouts.length > 0 ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-[#F9FAFB]">
                      {formatVolume(todayWorkouts[0].totalVolumeKg, unitSystem)} Total Volume
                    </span>
                    {todayWorkouts[0].prsHit.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBBF24]/15 text-[#FBBF24] text-[10px] font-mono-telemetry">
                        <Award className="w-3 h-3" />
                        {todayWorkouts[0].prsHit.length} PR
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-[#8E95A2] mt-0.5 tabular-telemetry">
                    {todayWorkouts[0].hardSetsCount} hard sets • {todayWorkouts[0].durationMinutes}{' '}
                    min
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[14px] font-semibold text-[#F9FAFB] truncate">
                    {scheduledSplit ? scheduledSplit.focus : 'Zone 2 Walk, Cycling, or Mobility'}
                  </div>
                  <div className="text-[12px] text-[#8E95A2] mt-0.5">
                    {scheduledSplit
                      ? `${scheduledSplit.targetExerciseIds.length} exercises • ~${scheduledSplit.estimatedMinutes} min`
                      : 'Keep NEAT steady to support adaptive expenditure'}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                onQuickAction(scheduledSplit ? 'start_workout_coach' : 'log_cardio')
              }
              className="shrink-0 h-10 px-4 rounded-xl bg-[#818CF8] hover:bg-[#939DFA] text-[#050507] font-semibold text-[13px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {scheduledSplit ? <Dumbbell className="w-4 h-4" /> : <Footprints className="w-4 h-4" />}
              <span>{todayWorkouts.length > 0 ? 'Log Another' : scheduledSplit ? 'Start Workout' : 'Log Cardio'}</span>
            </button>
          </div>

          {/* Steps & Cardio Ring + Weekly Hard Sets Meter */}
          <div className="flex items-center gap-4">
            <MacroRing
              value={stepsToday}
              target={stepTarget}
              size={92}
              strokeWidth={8}
              color="#14B8A6"
              label="steps"
              showRemaining={false}
            />
            <div className="flex-1 space-y-3 min-w-0">
              <div className="flex items-center justify-between text-[12px] tabular-telemetry">
                <span className="text-[#8E95A2]">Steps & Cardio</span>
                <span className="font-mono-telemetry text-[#14B8A6]">
                  {stepsToday.toLocaleString()} steps • {cardioMinsToday}m cardio
                </span>
              </div>
              <SegmentedProgressBar
                label="Weekly Hard Sets"
                value={weeklyHardSets}
                target={weeklyHardSetsTarget}
                unit=" sets"
                color="#818CF8"
                compact
              />
            </div>
          </div>
        </TelemetryCard>
      </div>

      {/* CROSS-DOMAIN SYNTHESIS STRIP */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Interactive Energy Balance Widget (2 cols on desktop) */}
        <TelemetryCard
          className="lg:col-span-2"
          microLabel="CROSS-DOMAIN ENERGY BALANCE"
          title={
            balanceMode === 'targets'
              ? 'Intake vs. Daily Target (7-Day)'
              : 'Intake vs. Adaptive TDEE (14-Day)'
          }
          rightSlot={
            <SegmentedControl
              size="sm"
              value={balanceMode}
              onChange={setBalanceMode}
              options={[
                { value: 'targets', label: 'Targets' },
                { value: 'expenditure', label: 'Expenditure' },
              ]}
            />
          }
        >
          <div className="grid grid-cols-3 gap-2 mb-3">
            <div className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.05]">
              <div className="type-micro-label">ADAPTIVE TDEE</div>
              <div className="text-[16px] font-bold font-mono-telemetry text-[#A78BFA] mt-0.5">
                {adaptive.estimatedTDEE.toLocaleString()} kcal
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.05]">
              <div className="type-micro-label">AVG INTAKE</div>
              <div className="text-[16px] font-bold font-mono-telemetry text-[#00D2FF] mt-0.5">
                {adaptive.avgLoggedCalories > 0
                  ? `${adaptive.avgLoggedCalories.toLocaleString()} kcal`
                  : '—'}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.05]">
              <div className="type-micro-label">CONFIDENCE</div>
              <div className="text-[16px] font-bold font-mono-telemetry text-[#10B981] mt-0.5">
                {adaptive.confidenceScore}%
              </div>
            </div>
          </div>

          <InteractiveTelemetryChart
            data={energyBalanceChartData}
            height={175}
            mode="combo"
            primaryColor="#A78BFA"
            barColor="#00D2FF"
            primaryLabel={balanceMode === 'expenditure' ? 'TDEE' : 'Target'}
            barLabel="Intake"
            unit=" kcal"
            showScatterDots={false}
          />
        </TelemetryCard>

        {/* EMA Trend Weight vs Raw Scale Weight */}
        <TelemetryCard
          microLabel="BIOMETRIC TREND"
          title="EMA Trend Weight"
          rightSlot={
            <button
              type="button"
              onClick={() => onQuickAction('log_weight')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#161920] hover:bg-[#1F232D] text-[11px] text-[#E5E7EB] cursor-pointer"
            >
              <Plus className="w-3 h-3 text-[#00D2FF]" />
              Weigh-In
            </button>
          }
        >
          <div className="flex items-baseline justify-between mb-3">
            <div>
              <div className="text-[26px] font-bold font-mono-telemetry text-[#F9FAFB]">
                {latestEma
                  ? formatWeight(latestEma.emaTrendWeightKg, unitSystem)
                  : formatWeight(userDoc.profile.currentWeightKg, unitSystem)}
              </div>
              <div className="type-subtext tabular-telemetry">
                Scale:{' '}
                {biometrics[selectedDate]?.scaleWeightKg
                  ? formatWeight(biometrics[selectedDate].scaleWeightKg!, unitSystem)
                  : latestEma?.scaleWeightKg
                    ? formatWeight(latestEma.scaleWeightKg, unitSystem)
                    : 'Not logged today'}
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-[#A78BFA]/15 text-[#A78BFA] text-[11px] font-mono-telemetry">
              α = 0.13
            </span>
          </div>

          <InteractiveTelemetryChart
            data={weightChartData}
            height={155}
            mode="line"
            primaryColor="#A78BFA"
            secondaryColor="#00D2FF"
            primaryLabel="EMA"
            secondaryLabel="Scale"
            unit={` ${weightUnitLabel(unitSystem)}`}
            showScatterDots
          />
        </TelemetryCard>
      </div>

      {/* UNIFIED CHRONOLOGICAL ACTIVITY FEED */}
      <TelemetryCard
        microLabel="UNIFIED TELEMETRY TIMELINE"
        title={`Activity Feed • ${formatShortDate(selectedDate)}`}
        rightSlot={
          <span className="text-[11px] font-mono-telemetry text-[#8E95A2]">
            {timelineEvents.length} entries
          </span>
        }
      >
        {timelineEvents.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <Activity className="w-6 h-6 text-[#6B7280] mx-auto" />
            <p className="type-subtext">
              No meals, workouts, or weigh-ins logged for {formatShortDate(selectedDate)} yet.
            </p>
            <button
              type="button"
              onClick={() => onQuickAction('search_usda')}
              className="mt-2 px-4 py-2 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.08] text-[12px] font-medium text-[#00D2FF] cursor-pointer"
            >
              Log First Entry
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {timelineEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={ev.onClick}
                className="w-full py-2.5 px-1.5 -mx-1.5 rounded-lg hover:bg-[#161920]/70 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-12 text-[11px] font-mono-telemetry text-[#6B7280] shrink-0">
                    {ev.timeLabel}
                  </span>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: ev.accent }}
                  />
                  <div className="min-w-0">
                    <div className="type-row-title truncate">{ev.title}</div>
                    <div className="type-subtext truncate">{ev.subtitle}</div>
                  </div>
                </div>
                <div className="text-[12px] font-mono-telemetry font-semibold text-[#F3F4F6] shrink-0 flex items-center gap-1.5">
                  {ev.type === 'meal' && <Utensils className="w-3 h-3 text-[#00D2FF]" />}
                  {ev.type === 'workout' && <Dumbbell className="w-3 h-3 text-[#818CF8]" />}
                  <span>{ev.metric}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </TelemetryCard>
    </div>
  );
};
