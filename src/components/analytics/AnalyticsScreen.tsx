import React, { useMemo, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import {
  InteractiveTelemetryChart,
  type TelemetryDataPoint,
} from '@/components/ui/InteractiveTelemetryChart';
import { computeAdaptiveTDEE, computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { calculateEpleyE1RM } from '@/lib/fitnessEngine';
import { formatShortDate, getLocalDateWindow } from '@/utils/date';
import { displayWeightValue, formatVolume, weightUnitLabel } from '@/utils/units';

export const AnalyticsScreen: React.FC = () => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);

  const [range, setRange] = useState<'30d' | '90d' | 'all'>('30d');
  const unitSystem = userDoc.profile.unitSystem;
  const unitLbl = weightUnitLabel(unitSystem);

  const daysCount = range === '30d' ? 30 : range === '90d' ? 90 : 120;
  const dateKeys = useMemo(() => getLocalDateWindow(selectedDate, daysCount), [selectedDate, daysCount]);

  // Average Calories, Average Protein, Adaptive TDEE, Total Training Volume KPIs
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

    const dateSet = new Set(dateKeys);
    const rangeWorkouts = Object.values(workouts).filter((w) => dateSet.has(w.date));
    const totalVolumeKg = rangeWorkouts.reduce((s, w) => s + w.totalVolumeKg, 0);

    const adaptive = computeAdaptiveTDEE({
      userDoc,
      dailyLogs,
      biometrics,
      endDateKey: selectedDate,
      lookbackDays: 14,
    });

    return {
      avgCalories,
      avgProtein,
      totalVolumeKg,
      workoutsCount: rangeWorkouts.length,
      estimatedTDEE: adaptive.estimatedTDEE,
    };
  }, [biometrics, dailyLogs, dateKeys, selectedDate, userDoc, workouts]);

  // 1. Scale vs EMA Trend Weight Chart
  const weightData: TelemetryDataPoint[] = useMemo(() => {
    const series = computeEmaWeightSeries(biometrics, selectedDate, daysCount);
    return series.map((pt) => {
      const ema = displayWeightValue(pt.emaTrendWeightKg, unitSystem, 1);
      return {
        date: pt.date,
        label: formatShortDate(pt.date),
        primary: ema,
        secondary:
          typeof pt.scaleWeightKg === 'number'
            ? displayWeightValue(pt.scaleWeightKg, unitSystem, 1)
            : null,
        bandLow: Math.round((ema - 0.6) * 10) / 10,
        bandHigh: Math.round((ema + 0.6) * 10) / 10,
      };
    });
  }, [biometrics, daysCount, selectedDate, unitSystem]);

  // 2. Expenditure vs Training Volume Combo Chart
  const expVolumeData: TelemetryDataPoint[] = useMemo(() => {
    const volByDate: Record<string, number> = {};
    for (const w of Object.values(workouts)) {
      volByDate[w.date] = (volByDate[w.date] || 0) + w.totalVolumeKg;
    }
    const keys = dateKeys.slice(-Math.min(dateKeys.length, 21));
    return keys.map((d) => {
      const volKg = volByDate[d] || 0;
      return {
        date: d,
        label: formatShortDate(d),
        primary: summaryStats.estimatedTDEE,
        barValue: volKg > 0 ? Math.round(displayWeightValue(volKg, unitSystem, 0)) : 0,
      };
    });
  }, [dateKeys, summaryStats.estimatedTDEE, unitSystem, workouts]);

  // 3. Strength e1RM Curves (Selectable Exercise)
  const loggedExerciseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of Object.values(workouts)) {
      for (const ex of w.exercises) {
        map.set(ex.exerciseId, ex.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [workouts]);

  const [selectedLiftId, setSelectedLiftId] = useState<string>(
    () => loggedExerciseOptions[0]?.id || 'barbell_bench_press'
  );

  const e1rmData: TelemetryDataPoint[] = useMemo(() => {
    const liftId = loggedExerciseOptions.some((o) => o.id === selectedLiftId)
      ? selectedLiftId
      : loggedExerciseOptions[0]?.id;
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
          secondary: displayWeightValue(Math.max(...working.map((s) => s.weightKg)), unitSystem, 1),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [loggedExerciseOptions, selectedLiftId, unitSystem, workouts]);

  // 4. 84-Micronutrient DRI Coverage Over Time
  const microTrendData: TelemetryDataPoint[] = useMemo(() => {
    const keys = dateKeys.slice(-14);
    return keys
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

  return (
    <div className="space-y-4">
      {/* Header + Range Control + Summary KPIs */}
      <TelemetryCard
        microLabel="LONGITUDINAL ANALYTICS"
        title="Nutrition, Body Composition & Strength Telemetry"
        rightSlot={
          <SegmentedControl
            size="sm"
            value={range}
            onChange={setRange}
            options={[
              { value: '30d', label: '30D' },
              { value: '90d', label: '90D' },
              { value: 'all', label: 'All' },
            ]}
          />
        }
      >
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.06]">
            <div className="type-micro-label">AVG CALORIES</div>
            <div className="text-[20px] font-bold font-mono-telemetry text-[#00D2FF] mt-1">
              {summaryStats.avgCalories.toLocaleString()} kcal
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.06]">
            <div className="type-micro-label">AVG PROTEIN</div>
            <div className="text-[20px] font-bold font-mono-telemetry text-[#10B981] mt-1">
              {summaryStats.avgProtein} g/day
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.06]">
            <div className="type-micro-label">ADAPTIVE TDEE</div>
            <div className="text-[20px] font-bold font-mono-telemetry text-[#A78BFA] mt-1">
              {summaryStats.estimatedTDEE.toLocaleString()} kcal
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.06]">
            <div className="type-micro-label">LIFTING VOLUME</div>
            <div className="text-[20px] font-bold font-mono-telemetry text-[#818CF8] mt-1">
              {formatVolume(summaryStats.totalVolumeKg, unitSystem)}
            </div>
            <div className="text-[11px] text-[#6B7280] font-mono-telemetry">
              {summaryStats.workoutsCount} sessions
            </div>
          </div>
        </div>
      </TelemetryCard>

      {/* 2-Column Interactive Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TelemetryCard
          microLabel="SCRUB TO INSPECT"
          title="Scale Weight vs. EMA Trend Weight"
          rightSlot={<span className="text-[11px] font-mono-telemetry text-[#A78BFA]">α = 0.13</span>}
        >
          <InteractiveTelemetryChart
            data={weightData}
            height={215}
            mode="line"
            primaryColor="#A78BFA"
            secondaryColor="#00D2FF"
            primaryLabel="EMA Trend"
            secondaryLabel="Scale"
            unit={` ${unitLbl}`}
            showScatterDots
            showConfidenceBand
          />
        </TelemetryCard>

        <TelemetryCard
          microLabel="CROSS-DOMAIN TELEMETRY"
          title="Adaptive Expenditure vs. Training Volume"
        >
          <InteractiveTelemetryChart
            data={expVolumeData}
            height={215}
            mode="combo"
            primaryColor="#A78BFA"
            barColor="#818CF8"
            primaryLabel="TDEE"
            barLabel="Volume"
            unit=" kcal"
            secondaryUnit={` ${unitLbl}`}
            showScatterDots={false}
          />
        </TelemetryCard>

        <TelemetryCard
          microLabel="EPLEY e1RM PROGRESSION"
          title="Strength Curve"
          rightSlot={
            loggedExerciseOptions.length > 0 ? (
              <select
                value={selectedLiftId}
                onChange={(e) => setSelectedLiftId(e.target.value)}
                className="h-8 px-2.5 rounded-lg bg-[#161920] border border-white/[0.08] text-[12px] text-[#F3F4F6] max-w-[180px]"
              >
                {loggedExerciseOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            ) : undefined
          }
        >
          <InteractiveTelemetryChart
            data={e1rmData}
            height={215}
            mode="line"
            primaryColor="#FBBF24"
            secondaryColor="#818CF8"
            primaryLabel="e1RM"
            secondaryLabel="Top Set"
            unit={` ${unitLbl}`}
            showScatterDots
            emptyMessage="Log workouts to chart Epley e1RM progression."
          />
        </TelemetryCard>

        <TelemetryCard
          microLabel="84-MICRONUTRIENT DENSITY"
          title="Daily DRI Coverage Score (%)"
        >
          <InteractiveTelemetryChart
            data={microTrendData}
            height={215}
            mode="bar"
            primaryColor="#10B981"
            barColor="#10B981"
            primaryLabel="DRI Score"
            barLabel="DRI Coverage"
            unit="%"
            referenceLine={80}
            referenceLabel="80% Target"
            emptyMessage="Log whole foods to track 84-micronutrient density trends."
          />
        </TelemetryCard>
      </div>
    </div>
  );
};
