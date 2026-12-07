import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CalendarCheck,
  CheckSquare,
  Copy,
  Droplets,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { SegmentedProgressBar } from '@/components/ui/SegmentedProgressBar';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { MicronutrientPanel } from '@/components/nutrition/MicronutrientPanel';
import { FoodLoggerSheet, type LoggerTab } from '@/components/nutrition/FoodLoggerSheet';
import { WeeklyCheckInModal } from '@/components/nutrition/WeeklyCheckInModal';
import { computeAdaptiveTDEE, getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import { addDaysToLocalKey, formatHourLabel, getDayOfWeekIndex } from '@/utils/date';
import { formatWater } from '@/utils/units';
import type { ProgramMode } from '@/types';

export interface NutritionScreenProps {
  externalLoggerTab?: LoggerTab | null;
  onClearExternalLoggerTab?: () => void;
}

export const NutritionScreen: React.FC<NutritionScreenProps> = ({
  externalLoggerTab,
  onClearExternalLoggerTab,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const checkIns = useAppStore((s) => s.checkIns);
  const removeMealEntry = useAppStore((s) => s.removeMealEntry);
  const removeQuickAddEntry = useAppStore((s) => s.removeQuickAddEntry);
  const copyOrMoveMeals = useAppStore((s) => s.copyOrMoveMeals);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);
  const updateProgramMode = useAppStore((s) => s.updateProgramMode);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const [subView, setSubView] = useState<'log' | 'micros' | 'strategy'>('log');
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [loggerTab, setLoggerTab] = useState<LoggerTab>('search');
  const [checkInOpen, setCheckInOpen] = useState(false);

  // Multi-select state for copy/move across dates
  const [selectedMealIds, setSelectedMealIds] = useState<string[]>([]);
  const [targetTransferDate, setTargetTransferDate] = useState<string>(() =>
    addDaysToLocalKey(selectedDate, 1)
  );

  // Open logger immediately when triggered from QuickActionDock
  React.useEffect(() => {
    if (externalLoggerTab) {
      setLoggerTab(externalLoggerTab);
      setLoggerOpen(true);
      onClearExternalLoggerTab?.();
    }
  }, [externalLoggerTab, onClearExternalLoggerTab]);

  const todayLog = dailyLogs[selectedDate];
  const isTrainingDay = useMemo(() => {
    const hasSplit = userDoc.activePlan.splitDays.some(
      (d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate)
    );
    const hasWorkout = Object.values(workouts).some((w) => w.date === selectedDate);
    return hasSplit || hasWorkout;
  }, [selectedDate, userDoc.activePlan.splitDays, workouts]);

  const targets = getTargetMacrosForDate(userDoc, isTrainingDay);
  const totals = todayLog?.dailyTotals || {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };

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

  // Group meals by hour/slot cleanly
  const groupedMeals = useMemo(() => {
    const map = new Map<string, typeof meals>();
    const meals = [...(todayLog?.meals || [])].sort((a, b) => a.loggedHour - b.loggedHour);
    for (const m of meals) {
      const key = `${formatHourLabel(m.loggedHour)} • ${m.mealSlot.replace('_', ' ')}`;
      const list = map.get(key) || [];
      list.push(m);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [todayLog?.meals]);

  const toggleSelectMeal = (id: string) => {
    setSelectedMealIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleTransfer = (mode: 'copy' | 'move') => {
    copyOrMoveMeals(selectedDate, targetTransferDate, selectedMealIds, mode);
    setSelectedMealIds([]);
  };

  // Manual / Collaborative inline macro adjustment helper
  const updateManualMacro = (field: 'calories' | 'proteinG' | 'carbsG' | 'fatG', val: number) => {
    const next = { ...userDoc.macroTargets, [field]: Math.max(0, Math.round(val)) };
    if (field !== 'calories') {
      next.calories = Math.max(
        next.safetyFloorKcal || 1200,
        next.proteinG * 4 + next.carbsG * 4 + next.fatG * 9
      );
    }
    saveUserDocument({ ...userDoc, macroTargets: next });
  };

  return (
    <div className="space-y-4">
      {/* Top Nutrition Summary + Sub-view Switcher */}
      <TelemetryCard
        microLabel="NUTRITION WING"
        title={`Daily Intake • ${selectedDate}`}
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCheckInOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#A78BFA]/15 hover:bg-[#A78BFA]/25 border border-[#A78BFA]/35 text-[#A78BFA] text-[12px] font-medium cursor-pointer"
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>Check-In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoggerTab('search');
                setLoggerOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] text-[12px] font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Log Food</span>
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
          <SegmentedProgressBar
            label="Calories"
            value={totals.calories}
            target={targets.calories}
            unit=" kcal"
            color="#00D2FF"
            compact
          />
          <SegmentedProgressBar
            label="Protein"
            value={totals.proteinG}
            target={targets.proteinG}
            color="#10B981"
            compact
          />
          <SegmentedProgressBar
            label="Carbs"
            value={totals.carbsG}
            target={targets.carbsG}
            color="#F59E0B"
            compact
          />
          <SegmentedProgressBar
            label="Fat"
            value={totals.fatG}
            target={targets.fatG}
            color="#F43F5E"
            compact
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.06]">
          <SegmentedControl
            size="sm"
            value={subView}
            onChange={setSubView}
            options={[
              { value: 'log', label: 'Food Log' },
              { value: 'micros', label: '84 Micronutrients' },
              { value: 'strategy', label: 'TDEE & Mode' },
            ]}
          />

          {/* Hydration Quick-Add */}
          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-[#00D2FF]" />
            <span className="text-[12px] font-mono-telemetry text-[#E5E7EB]">
              {formatWater(todayLog?.waterMl || 0, userDoc.profile.unitSystem)}
            </span>
            <button
              type="button"
              onClick={() => updateWaterMl(selectedDate, 250)}
              className="px-2 py-1 rounded-lg bg-[#161920] hover:bg-[#1F232D] border border-white/[0.06] text-[11px] font-mono-telemetry text-[#00D2FF] cursor-pointer"
            >
              +250ml
            </button>
          </div>
        </div>
      </TelemetryCard>

      {/* SUB-VIEW 1: FOOD LOG TIMELINE */}
      {subView === 'log' && (
        <div className="space-y-3">
          {/* Quick Multi-Select Copy / Move Bar */}
          {selectedMealIds.length > 0 && (
            <div className="obsidian-card px-4 py-3 border-[#00D2FF]/40 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-[#F9FAFB] tabular-telemetry">
                {selectedMealIds.length} meal{selectedMealIds.length > 1 ? 's' : ''} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={targetTransferDate}
                  onChange={(e) => setTargetTransferDate(e.target.value)}
                  className="h-8 px-2.5 rounded-lg bg-[#161920] border border-white/[0.08] font-mono-telemetry text-[12px] text-[#F3F4F6]"
                />
                <button
                  type="button"
                  onClick={() => handleTransfer('copy')}
                  className="h-8 px-3 rounded-lg bg-[#161920] hover:bg-[#1F232D] text-[12px] text-[#00D2FF] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
                <button
                  type="button"
                  onClick={() => handleTransfer('move')}
                  className="h-8 px-3 rounded-lg bg-[#00D2FF] text-[#050507] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" /> Move
                </button>
              </div>
            </div>
          )}

          {todayLog?.dayQuickEstimateKcal && (
            <div className="obsidian-card px-4 py-3 flex items-center justify-between">
              <span className="text-[12px] text-[#94A3B8]">
                Whole-Day Quick Estimate active:{' '}
                <strong className="font-mono-telemetry text-[#F9FAFB]">
                  {todayLog.dayQuickEstimateKcal} kcal
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setLoggerTab('quick_add');
                  setLoggerOpen(true);
                }}
                className="text-[12px] text-[#00D2FF] cursor-pointer"
              >
                Edit
              </button>
            </div>
          )}

          {/* Grouped Hourly / Meal Timeline */}
          {groupedMeals.length === 0 && (todayLog?.quickAdds.length || 0) === 0 ? (
            <TelemetryCard className="text-center py-10">
              <p className="type-subtext mb-3">
                No foods logged on {selectedDate}. Search USDA lab foods, scan a barcode, or use AI
                text/photo logging.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLoggerTab('search');
                    setLoggerOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00D2FF] text-[#050507] text-[13px] font-semibold cursor-pointer"
                >
                  Search Foods
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoggerTab('ai_text');
                    setLoggerOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#161920] border border-white/[0.08] text-[#E5E7EB] text-[13px] cursor-pointer"
                >
                  AI Natural-Language Log
                </button>
              </div>
            </TelemetryCard>
          ) : (
            <>
              {groupedMeals.map(([groupLabel, items]) => {
                const groupKcal = items.reduce((s, i) => s + i.calories, 0);
                return (
                  <TelemetryCard
                    key={groupLabel}
                    padding="sm"
                    microLabel={groupLabel.toUpperCase()}
                    rightSlot={
                      <span className="text-[12px] font-mono-telemetry font-semibold text-[#00D2FF]">
                        {groupKcal} kcal
                      </span>
                    }
                  >
                    <div className="divide-y divide-white/[0.05]">
                      {items.map((meal) => {
                        const checked = selectedMealIds.includes(meal.id);
                        return (
                          <div
                            key={meal.id}
                            className="py-2 flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => toggleSelectMeal(meal.id)}
                                aria-label={`Select ${meal.name}`}
                                className="text-[#6B7280] hover:text-[#00D2FF] cursor-pointer shrink-0"
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-[#00D2FF]" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                              <div className="min-w-0">
                                <div className="type-row-title truncate">{meal.name}</div>
                                <div className="text-[11px] font-mono-telemetry text-[#8E95A2]">
                                  {meal.servingLabel} • P {meal.proteinG}g • C {meal.carbsG}g • F{' '}
                                  {meal.fatG}g
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[13px] font-mono-telemetry font-semibold text-[#F3F4F6]">
                                {meal.calories}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeMealEntry(selectedDate, meal.id)}
                                aria-label={`Delete ${meal.name}`}
                                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#E5E7EB] hover:bg-[#1F232D] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </TelemetryCard>
                );
              })}

              {(todayLog?.quickAdds.length || 0) > 0 && (
                <TelemetryCard padding="sm" microLabel="QUICK-ADD ENTRIES">
                  <div className="divide-y divide-white/[0.05]">
                    {todayLog!.quickAdds.map((qa) => (
                      <div key={qa.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="type-row-title">{qa.label}</div>
                          <div className="text-[11px] font-mono-telemetry text-[#8E95A2]">
                            P {qa.proteinG}g • C {qa.carbsG}g • F {qa.fatG}g
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-mono-telemetry font-semibold text-[#00D2FF]">
                            {qa.calories} kcal
                          </span>
                          <button
                            type="button"
                            onClick={() => removeQuickAddEntry(selectedDate, qa.id)}
                            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#E5E7EB] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </TelemetryCard>
              )}
            </>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: COMPLETE 84-MICRONUTRIENT PANEL */}
      {subView === 'micros' && <MicronutrientPanel />}

      {/* SUB-VIEW 3: ADAPTIVE TDEE & PROGRAM MODE STRATEGY */}
      {subView === 'strategy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TelemetryCard microLabel="COACHING STRATEGY" title="Program Mode">
            <div className="space-y-3">
              <SegmentedControl<ProgramMode>
                fullWidth
                value={userDoc.programMode}
                onChange={updateProgramMode}
                options={[
                  { value: 'coached', label: 'Coached' },
                  { value: 'collaborative', label: 'Collaborative' },
                  { value: 'manual', label: 'Manual' },
                ]}
              />
              <p className="type-subtext">
                {userDoc.programMode === 'coached'
                  ? 'Weekly check-ins automatically compute adaptive TDEE and balanced macro adjustments.'
                  : userDoc.programMode === 'collaborative'
                    ? 'Adaptive TDEE sets your weekly energy budget while you fine-tune protein, carbs, and fat below.'
                    : 'Full direct control over your daily calorie and macro targets without automatic overrides.'}
              </p>

              {(userDoc.programMode === 'collaborative' || userDoc.programMode === 'manual') && (
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  {[
                    { k: 'proteinG' as const, label: 'Protein (g)', val: userDoc.macroTargets.proteinG },
                    { k: 'carbsG' as const, label: 'Carbs (g)', val: userDoc.macroTargets.carbsG },
                    { k: 'fatG' as const, label: 'Fat (g)', val: userDoc.macroTargets.fatG },
                    { k: 'calories' as const, label: 'Calories', val: userDoc.macroTargets.calories },
                  ].map((f) => (
                    <div key={f.k} className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.06]">
                      <label className="type-micro-label block mb-1">{f.label}</label>
                      <input
                        type="number"
                        value={f.val}
                        onChange={(e) => updateManualMacro(f.k, Number(e.target.value))}
                        className="w-full h-9 px-2.5 rounded-lg bg-[#0E1014] border border-white/[0.07] font-mono-telemetry text-[13px] text-[#F9FAFB]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TelemetryCard>

          <TelemetryCard
            microLabel="EXPENDITURE ENGINE"
            title="Adaptive TDEE & Check-In History"
            rightSlot={
              <button
                type="button"
                onClick={() => setCheckInOpen(true)}
                className="text-[12px] font-medium text-[#A78BFA] cursor-pointer"
              >
                Run Check-In
              </button>
            }
          >
            <div className="grid grid-cols-2 gap-2.5 mb-3">
              <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.05]">
                <div className="type-micro-label">ESTIMATED TDEE</div>
                <div className="text-[20px] font-bold font-mono-telemetry text-[#A78BFA] mt-0.5">
                  {adaptive.estimatedTDEE.toLocaleString()} kcal
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.05]">
                <div className="type-micro-label">14D WEIGHT TREND</div>
                <div className="text-[20px] font-bold font-mono-telemetry text-[#00D2FF] mt-0.5">
                  {adaptive.deltaTrendWeightLbs >= 0 ? '+' : ''}
                  {adaptive.deltaTrendWeightLbs} lb
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="type-micro-label">RECENT CHECK-INS</div>
              {Object.values(checkIns).length === 0 ? (
                <div className="type-subtext">No check-ins recorded yet.</div>
              ) : (
                Object.values(checkIns)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 4)
                  .map((ci) => (
                    <div
                      key={ci.date}
                      className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.05] flex items-center justify-between text-[12px] font-mono-telemetry"
                    >
                      <span className="text-[#E5E7EB]">{ci.date}</span>
                      <span className="text-[#A78BFA]">
                        {ci.previousTDEE} → {ci.newTDEE} kcal
                      </span>
                      <span className="capitalize text-[#10B981]">{ci.status}</span>
                    </div>
                  ))
              )}
            </div>
          </TelemetryCard>
        </div>
      )}

      <FoodLoggerSheet
        open={loggerOpen}
        initialTab={loggerTab}
        onClose={() => setLoggerOpen(false)}
      />
      <WeeklyCheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
    </div>
  );
};
