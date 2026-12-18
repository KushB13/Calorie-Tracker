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
import { MealEditModal } from '@/components/nutrition/MealEditModal';
import { GapCloserModal } from '@/components/nutrition/GapCloserModal';
import { MicronutrientCoachCard } from '@/components/nutrition/MicronutrientCoachCard';
import { FoodLogDateNav } from '@/components/nutrition/FoodLogDateNav';
import { STARTER_FOOD_BY_ID } from '@/data/starterFoods';
import { recipeToFoodItem } from '@/services/foodService';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import { addDaysToLocalKey, formatHourLabel, formatShortDate, getDayOfWeekIndex } from '@/utils/date';
import { formatWater } from '@/utils/units';
import type { MealEntry } from '@/types';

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
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const updateMealEntry = useAppStore((s) => s.updateMealEntry);
  const removeMealEntry = useAppStore((s) => s.removeMealEntry);
  const removeQuickAddEntry = useAppStore((s) => s.removeQuickAddEntry);
  const copyOrMoveMeals = useAppStore((s) => s.copyOrMoveMeals);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);

  const [subView, setSubView] = useState<'log' | 'micros'>('log');
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [gapCloserOpen, setGapCloserOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const [loggerTab, setLoggerTab] = useState<LoggerTab>('search');
  const [selectedMealIds, setSelectedMealIds] = useState<string[]>([]);
  const [targetTransferDate, setTargetTransferDate] = useState<string>(() =>
    addDaysToLocalKey(selectedDate, 1)
  );

  // Switching days clears any multi-select and re-aims Copy/Move at the following day.
  React.useEffect(() => {
    setSelectedMealIds([]);
    setTargetTransferDate(addDaysToLocalKey(selectedDate, 1));
  }, [selectedDate]);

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
          <h1 className="mf-display-title text-[21px]">FOOD LOG</h1>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setGapCloserOpen(true)}
              className="h-9 px-3 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-white font-semibold text-[13px] inline-flex items-center gap-1 cursor-pointer transition-colors"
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
              className="h-9 px-3.5 rounded-full bg-white text-[#121212] font-semibold text-[13px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Log Food</span>
            </button>
          </div>
        </header>

        <FoodLogDateNav />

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
              label="P"
              value={totals.proteinG}
              target={targets.proteinG}
              color="#F5805B"
              compact
            />
            <SegmentedProgressBar
              label="F"
              value={totals.fatG}
              target={targets.fatG}
              color="#F8D053"
              compact
            />
            <SegmentedProgressBar
              label="C"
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
            <Droplets className="w-4 h-4 text-[#5B9DF9]" />
            <span className="text-[13px] font-semibold tabular-telemetry text-[#DCDCDC]">
              {formatWater(todayLog?.waterMl || 0, userDoc.profile.unitSystem)}
            </span>
            <button
              type="button"
              onClick={() => updateWaterMl(selectedDate, 250)}
              className="px-3.5 py-1.5 min-h-[36px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-semibold tabular-telemetry text-white cursor-pointer whitespace-nowrap"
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
                <span className="text-[13px] font-semibold text-white">
                  {selectedMealIds.length} selected
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={targetTransferDate}
                    onChange={(e) => setTargetTransferDate(e.target.value)}
                    className="h-9 px-2.5 rounded-xl bg-[#2B2B2B] text-[13px] tabular-telemetry text-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleTransfer('copy')}
                    className="h-9 px-3.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTransfer('move')}
                    className="h-9 px-3.5 rounded-full bg-white text-[#121212] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3 h-3" /> Move
                  </button>
                </div>
              </div>
            )}

            {todayLog?.dayQuickEstimateKcal && (
              <div className="p-3 rounded-xl bg-[#222222] border border-[#2A2A2A] flex items-center justify-between text-[12px]">
                <span className="text-[#B0B0B0]">
                  Day Quick Estimate:{' '}
                  <strong className="tabular-telemetry text-white">
                    {todayLog.dayQuickEstimateKcal} kcal
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLoggerTab('quick_add');
                    setLoggerOpen(true);
                  }}
                  className="min-h-[36px] px-3.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-semibold text-white cursor-pointer"
                >
                  Edit
                </button>
              </div>
            )}

            {groupedMeals.length === 0 && (todayLog?.quickAdds.length || 0) === 0 ? (
              <div className="p-8 rounded-2xl bg-[#222222] border border-[#2A2A2A] text-center space-y-3">
                <p className="text-[13px] text-[#B0B0B0]">
                  No foods logged for {formatShortDate(selectedDate)} yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setLoggerTab('search');
                    setLoggerOpen(true);
                  }}
                  className="h-11 px-5 mf-btn-white text-[14px] cursor-pointer"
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
                      className="rounded-[14px] bg-[#222222] border border-[#2A2A2A] overflow-hidden"
                    >
                      <div className="px-3.5 h-11 bg-[#262626] flex items-center justify-between">
                        <span className="text-[12.5px] font-bold text-white capitalize">
                          {groupLabel}
                        </span>
                        <span className="text-[12.5px] tabular-telemetry font-semibold text-[#5B9DF9]">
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
                                  className="w-9 h-9 -ml-2 rounded-full inline-flex items-center justify-center text-[#8E8E8E] hover:text-white cursor-pointer shrink-0"
                                >
                                  {checked ? (
                                    <CheckSquare className="w-5 h-5 text-white" />
                                  ) : (
                                    <Square className="w-5 h-5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMeal(meal)}
                                  aria-label={`Edit ${meal.name}`}
                                  className="min-w-0 flex-1 text-left py-1 rounded-lg hover:bg-[#2B2B2B]/60 transition-colors cursor-pointer"
                                >
                                  <div className="text-[15.5px] font-medium text-[#F5F5F5] truncate">
                                    {meal.name}
                                  </div>
                                  <div className="text-[12.5px] tabular-telemetry text-[#B0B0B0] mt-0.5 truncate">
                                    {meal.calories} kcal • {Math.round(meal.proteinG)}P{' '}
                                    {Math.round(meal.fatG)}F {Math.round(meal.carbsG)}C •{' '}
                                    {meal.servingLabel}
                                  </div>
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeMealEntry(selectedDate, meal.id)}
                                aria-label={`Delete ${meal.name}`}
                                className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-full text-[#8E8E8E] hover:text-white hover:bg-[#2B2B2B] cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {(todayLog?.quickAdds.length || 0) > 0 && (
                  <div className="rounded-2xl bg-[#222222] border border-[#2A2A2A] overflow-hidden">
                    <div className="px-3.5 h-11 flex items-center bg-[#262626] text-[12.5px] font-bold text-white">
                      Quick-Add Entries
                    </div>
                    <div className="divide-y divide-[#2A2A2A]">
                      {todayLog!.quickAdds.map((qa) => (
                        <div
                          key={qa.id}
                          className="px-3.5 py-2.5 flex items-center justify-between"
                        >
                          <div>
                            <div className="text-[15.5px] font-medium text-[#F5F5F5]">{qa.label}</div>
                            <div className="text-[12.5px] tabular-telemetry text-[#B0B0B0] mt-0.5">
                              {qa.calories} kcal • {qa.proteinG}P {qa.fatG}F {qa.carbsG}C
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeQuickAddEntry(selectedDate, qa.id)}
                            aria-label={`Delete ${qa.label}`}
                            className="w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-full text-[#8E8E8E] hover:text-white hover:bg-[#2B2B2B] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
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

      <MealEditModal
        meal={editingMeal}
        sourceFood={
          editingMeal
            ? customFoods[editingMeal.foodId] ||
              STARTER_FOOD_BY_ID[editingMeal.foodId] ||
              (customRecipes[editingMeal.foodId]
                ? recipeToFoodItem(customRecipes[editingMeal.foodId])
                : undefined)
            : undefined
        }
        onSave={(updated) => updateMealEntry(selectedDate, updated.id, updated)}
        onDelete={(mealId) => removeMealEntry(selectedDate, mealId)}
        onClose={() => setEditingMeal(null)}
      />

      <GapCloserModal open={gapCloserOpen} onClose={() => setGapCloserOpen(false)} />
    </div>
  );
};
