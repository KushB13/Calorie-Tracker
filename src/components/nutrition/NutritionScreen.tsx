import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckSquare,
  Copy,
  Droplets,
  Plus,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SegmentedProgressBar } from '@/components/ui/SegmentedProgressBar';
import { MicronutrientPanel } from '@/components/nutrition/MicronutrientPanel';
import { FoodLoggerSheet, type LoggerTab } from '@/components/nutrition/FoodLoggerSheet';
import { GapCloserModal } from '@/components/nutrition/GapCloserModal';
import { MicronutrientCoachCard } from '@/components/nutrition/MicronutrientCoachCard';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import { addDaysToLocalKey, formatHourLabel, formatShortDate, getDayOfWeekIndex } from '@/utils/date';
import { formatWater } from '@/utils/units';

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
  const workouts = useAppStore((s) => s.workouts);
  const removeMealEntry = useAppStore((s) => s.removeMealEntry);
  const removeQuickAddEntry = useAppStore((s) => s.removeQuickAddEntry);
  const copyOrMoveMeals = useAppStore((s) => s.copyOrMoveMeals);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);

  const [subView, setSubView] = useState<'log' | 'micros'>('log');
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [gapCloserOpen, setGapCloserOpen] = useState(false);
  const [loggerTab, setLoggerTab] = useState<LoggerTab>('search');
  const [selectedMealIds, setSelectedMealIds] = useState<string[]>([]);
  const [targetTransferDate, setTargetTransferDate] = useState<string>(() =>
    addDaysToLocalKey(selectedDate, 1)
  );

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

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Upper Matte Charcoal Food Log Header (#1B1B1B) */}
      <div className="bg-[#1B1B1B] px-4 pt-5 pb-4 space-y-4">
        <header className="flex items-center justify-between gap-2">
          <div>
            <h1 className="mf-display-title text-[21px]">FOOD LOG</h1>
            <div className="text-[12px] text-[#9E9E9E] mt-0.5">{formatShortDate(selectedDate)}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setGapCloserOpen(true)}
              className="h-9 px-3 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#383838] text-white font-semibold text-[12px] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#50B87F]" />
              <span>Gaps</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoggerTab('search');
                setLoggerOpen(true);
              }}
              className="h-9 px-3.5 rounded-full bg-white text-[#121212] font-semibold text-[12.5px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Log Food</span>
            </button>
          </div>
        </header>

        {/* Exact MacroFactor 4-Color Progress Bars */}
        <div className="space-y-2.5">
          <SegmentedProgressBar
            label="Calories"
            value={totals.calories}
            target={targets.calories}
            unit=" kcal"
            color="#5B9DF9"
            compact
          />
          <div className="grid grid-cols-3 gap-2.5">
            <SegmentedProgressBar
              label="Protein"
              value={totals.proteinG}
              target={targets.proteinG}
              color="#F5805B"
              compact
            />
            <SegmentedProgressBar
              label="Fat"
              value={totals.fatG}
              target={targets.fatG}
              color="#F8D053"
              compact
            />
            <SegmentedProgressBar
              label="Carbs"
              value={totals.carbsG}
              target={targets.carbsG}
              color="#50B87F"
              compact
            />
          </div>
        </div>

        {/* Sub-view Switcher + Hydration */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <SegmentedControl
            size="sm"
            value={subView}
            onChange={setSubView}
            options={[
              { value: 'log', label: 'Timeline' },
              { value: 'micros', label: '84 Micros' },
            ]}
          />
          <div className="flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-[#5B9DF9]" />
            <span className="text-[11.5px] font-mono-telemetry text-[#D4D4D4]">
              {formatWater(todayLog?.waterMl || 0, userDoc.profile.unitSystem)}
            </span>
            <button
              type="button"
              onClick={() => updateWaterMl(selectedDate, 250)}
              className="px-2 py-1 rounded-full bg-[#2B2B2B] hover:bg-[#363636] text-[10.5px] font-mono-telemetry text-white cursor-pointer"
            >
              +250ml
            </button>
          </div>
        </div>
      </div>

      {/* Lower Deep Dark Timeline / 84 Micros Body (#121212) */}
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-4 pb-6 space-y-3">
        {subView === 'log' ? (
          <>
            {/* Multi-select Copy/Move Toolbar */}
            {selectedMealIds.length > 0 && (
              <div className="p-3 rounded-2xl bg-[#222222] border border-white/40 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-white">
                  {selectedMealIds.length} selected
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={targetTransferDate}
                    onChange={(e) => setTargetTransferDate(e.target.value)}
                    className="h-8 px-2 rounded-lg bg-[#2B2B2B] text-[11px] font-mono-telemetry text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleTransfer('copy')}
                    className="h-8 px-2.5 rounded-lg bg-[#2B2B2B] text-[11.5px] text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTransfer('move')}
                    className="h-8 px-2.5 rounded-lg bg-white text-[#121212] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3 h-3" /> Move
                  </button>
                </div>
              </div>
            )}

            {todayLog?.dayQuickEstimateKcal && (
              <div className="p-3 rounded-xl bg-[#222222] border border-[#2E2E2E] flex items-center justify-between text-[12px]">
                <span className="text-[#BDBDBD]">
                  Day Quick Estimate:{' '}
                  <strong className="font-mono-telemetry text-white">
                    {todayLog.dayQuickEstimateKcal} kcal
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLoggerTab('quick_add');
                    setLoggerOpen(true);
                  }}
                  className="text-[#5B9DF9] cursor-pointer"
                >
                  Edit
                </button>
              </div>
            )}

            {groupedMeals.length === 0 && (todayLog?.quickAdds.length || 0) === 0 ? (
              <div className="p-8 rounded-2xl bg-[#222222] border border-[#2E2E2E] text-center space-y-3">
                <p className="text-[13px] text-[#9E9E9E]">
                  No foods logged for {formatShortDate(selectedDate)} yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLoggerTab('search');
                    setLoggerOpen(true);
                  }}
                  className="h-10 px-5 mf-btn-white text-[13px] cursor-pointer"
                >
                  Search or Scan Food
                </button>
              </div>
            ) : (
              <>
                {groupedMeals.map(([groupLabel, items]) => {
                  const groupKcal = items.reduce((s, i) => s + i.calories, 0);
                  return (
                    <div
                      key={groupLabel}
                      className="rounded-2xl bg-[#222222] border border-[#2E2E2E] overflow-hidden"
                    >
                      <div className="px-3.5 py-2.5 bg-[#242424] flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9E9E9E]">
                          {groupLabel}
                        </span>
                        <span className="text-[12px] font-mono-telemetry font-semibold text-[#5B9DF9]">
                          {groupKcal} kcal
                        </span>
                      </div>
                      <div className="divide-y divide-[#2A2A2A]">
                        {items.map((meal) => {
                          const checked = selectedMealIds.includes(meal.id);
                          return (
                            <div
                              key={meal.id}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => toggleSelectMeal(meal.id)}
                                  aria-label={`Select ${meal.name}`}
                                  className="text-[#7A7A7A] hover:text-white cursor-pointer shrink-0"
                                >
                                  {checked ? (
                                    <CheckSquare className="w-4 h-4 text-white" />
                                  ) : (
                                    <Square className="w-4 h-4" />
                                  )}
                                </button>
                                <div className="min-w-0">
                                  <div className="text-[13.5px] font-medium text-white truncate">
                                    {meal.name}
                                  </div>
                                  <div className="text-[11px] font-mono-telemetry text-[#9E9E9E]">
                                    {meal.calories} kcal • {Math.round(meal.proteinG)}P{' '}
                                    {Math.round(meal.fatG)}F {Math.round(meal.carbsG)}C •{' '}
                                    {meal.servingLabel}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeMealEntry(selectedDate, meal.id)}
                                aria-label={`Delete ${meal.name}`}
                                className="p-1.5 rounded-lg text-[#7A7A7A] hover:text-white cursor-pointer shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {(todayLog?.quickAdds.length || 0) > 0 && (
                  <div className="rounded-2xl bg-[#222222] border border-[#2E2E2E] overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-[#242424] text-[11px] font-semibold uppercase tracking-wider text-[#9E9E9E]">
                      Quick-Add Entries
                    </div>
                    <div className="divide-y divide-[#2A2A2A]">
                      {todayLog!.quickAdds.map((qa) => (
                        <div
                          key={qa.id}
                          className="px-3.5 py-2.5 flex items-center justify-between"
                        >
                          <div>
                            <div className="text-[13.5px] font-medium text-white">{qa.label}</div>
                            <div className="text-[11px] font-mono-telemetry text-[#9E9E9E]">
                              {qa.calories} kcal • {qa.proteinG}P {qa.fatG}F {qa.carbsG}C
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeQuickAddEntry(selectedDate, qa.id)}
                            className="p-1.5 text-[#7A7A7A] hover:text-white cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <MicronutrientCoachCard />
            <MicronutrientPanel />
          </div>
        )}
      </div>

      <FoodLoggerSheet
        open={loggerOpen}
        initialTab={loggerTab}
        onClose={() => setLoggerOpen(false)}
      />

      <GapCloserModal open={gapCloserOpen} onClose={() => setGapCloserOpen(false)} />
    </div>
  );
};
