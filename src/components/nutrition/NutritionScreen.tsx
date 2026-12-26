import React, { useMemo, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { TabHeader } from '@/components/layout/ScreenHeader';
import { MacroFigures } from '@/components/hub/MacroFigures';
import { CoreSample } from '@/components/strata/CoreSample';
import { Ground, type GroundTone } from '@/components/strata/Ground';
import { Rows } from '@/components/strata/Rows';
import { Seam } from '@/components/strata/Seam';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { MEAL_LABELS, splitIntoChannels, type StrataChannel } from '@/lib/strataEngine';
import { deleteMeals, deleteQuickAdd, offerUndoDelete } from '@/lib/undo';
import { foldClass, useFoldingList } from '@/components/ui/useFoldingList';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { MicronutrientPanel } from '@/components/nutrition/MicronutrientPanel';
import { FoodLoggerSheet, type LoggerTab } from '@/components/nutrition/FoodLoggerSheet';
import { MealEditModal } from '@/components/nutrition/MealEditModal';
import { GapCloserModal } from '@/components/nutrition/GapCloserModal';
import { MicronutrientCoachCard } from '@/components/nutrition/MicronutrientCoachCard';
import { FoodLogDateNav } from '@/components/nutrition/FoodLogDateNav';
import { HydrationCard } from '@/components/nutrition/HydrationCard';
import { STARTER_FOOD_BY_ID } from '@/data/starterFoods';
import { recipeToFoodItem } from '@/services/foodService';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import { addDaysToLocalKey, formatHourLabel, formatShortDate, getDayOfWeekIndex } from '@/utils/date';
import type { MealEntry } from '@/types';

export interface NutritionScreenProps {
  externalLoggerTab?: LoggerTab | null;
  externalPhotoMode?: 'meal_photo' | 'nutrition_label';
  onClearExternalLoggerTab?: () => void;
}

export const NutritionScreen: React.FC<NutritionScreenProps> = ({
  externalLoggerTab,
  externalPhotoMode = 'meal_photo',
  onClearExternalLoggerTab,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const updateMealEntry = useAppStore((s) => s.updateMealEntry);
  const setDayQuickEstimate = useAppStore((s) => s.setDayQuickEstimate);
  const copyOrMoveMeals = useAppStore((s) => s.copyOrMoveMeals);

  const [subView, setSubView] = useState<'log' | 'micros'>('log');
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [gapCloserOpen, setGapCloserOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<MealEntry | null>(null);
  const [loggerTab, setLoggerTab] = useState<LoggerTab>('search');
  const [loggerPhotoMode, setLoggerPhotoMode] = useState<'meal_photo' | 'nutrition_label'>(
    'meal_photo'
  );
  const showToast = useToastStore((s) => s.showToast);
  const [selecting, setSelecting] = useState(false);
  const [selectedMealIds, setSelectedMealIds] = useState<string[]>([]);
  const [targetTransferDate, setTargetTransferDate] = useState<string>(() =>
    addDaysToLocalKey(selectedDate, 1)
  );

  // Switching days clears any multi-select and re-aims Copy/Move at the following day.
  React.useEffect(() => {
    setSelecting(false);
    setSelectedMealIds([]);
    setTargetTransferDate(addDaysToLocalKey(selectedDate, 1));
  }, [selectedDate]);

  React.useEffect(() => {
    if (externalLoggerTab) {
      setLoggerTab(externalLoggerTab);
      setLoggerPhotoMode(externalPhotoMode);
      setLoggerOpen(true);
      onClearExternalLoggerTab?.();
    }
  }, [externalLoggerTab, externalPhotoMode, onClearExternalLoggerTab]);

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

  const foldingMeals = useFoldingList(todayLog?.meals, selectedDate);
  const foldingQuickAdds = useFoldingList(todayLog?.quickAdds, selectedDate);
  const allClosing = (items: MealEntry[]) => items.every((m) => foldingMeals.isClosing(m.id));

  // One section per meal, newest first, so the list reads down through the day like the face on Today
  const sections = useMemo(() => {
    const bySlot = new Map<string, MealEntry[]>();
    const meals = [...foldingMeals.shown].sort((a, b) => a.loggedHour - b.loggedHour);
    for (const m of meals) bySlot.set(m.mealSlot, [...(bySlot.get(m.mealSlot) ?? []), m]);
    return [...bySlot.entries()]
      .map(([slot, items], order) => ({ slot, items, order }))
      .reverse();
  }, [foldingMeals.shown]);
  const caloriesLeft = Math.round(targets.calories - (todayLog?.dayQuickEstimateKcal ?? totals.calories));
  const quickAdds = foldingQuickAdds.shown;
  const quickAddsClosing = quickAdds.every((q) => foldingQuickAdds.isClosing(q.id));
  /** A row on its way out no longer counts, unless its whole section goes with it. */
  const counted = <T extends { id: string }>(items: T[], isClosing: (id: string) => boolean) => {
    const staying = items.filter((x) => !isClosing(x.id));
    return staying.length ? staying : items;
  };
  const countedQuickAdds = counted(quickAdds, foldingQuickAdds.isClosing);
  const quickAddKcal = countedQuickAdds.reduce((s, q) => s + q.calories, 0);
  const isEmpty = sections.length === 0 && quickAdds.length === 0;

  const openLogger = (tab: LoggerTab) => {
    setLoggerTab(tab);
    setLoggerOpen(true);
  };

  const toggleSelectMeal = (id: string) => {
    setSelectedMealIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const leaveSelecting = () => {
    setSelecting(false);
    setSelectedMealIds([]);
  };

  const handleTransfer = (mode: 'copy' | 'move') => {
    copyOrMoveMeals(selectedDate, targetTransferDate, selectedMealIds, mode);
    showToast(
      `${selectedMealIds.length} ${selectedMealIds.length === 1 ? 'food' : 'foods'} ${
        mode === 'copy' ? 'copied' : 'moved'
      } to ${formatShortDate(targetTransferDate)}`
    );
    leaveSelecting();
  };

  const foodRow = (meal: MealEntry, nested = false) => {
    const checked = selectedMealIds.includes(meal.id);
    return (
      <button
        type="button"
        onClick={() => (selecting ? toggleSelectMeal(meal.id) : setEditingMeal(meal))}
        aria-label={`${selecting ? 'Select' : 'Edit'} ${meal.name}`}
        aria-pressed={selecting ? checked : undefined}
        className="w-full min-h-[60px] py-2.5 flex items-center gap-3 text-left cursor-pointer"
      >
        {selecting ? (
          <span
            className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center ${
              checked ? 'bg-ink text-on-ink' : 'border-2 border-edge-bright'
            } ${nested ? 'ml-1.5' : 'mx-1.5'}`}
          >
            {checked && <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />}
          </span>
        ) : (
          <CoreSample item={meal} size={nested ? 32 : 40} />
        )}
        <span className="flex-1 min-w-0">
          <span className="block text-[16px] font-semibold text-ink truncate">{meal.name}</span>
          <span className="block mt-0.5 text-[14px] text-ink-dim nums truncate">
            {Math.round(meal.proteinG)}g protein, {meal.servingLabel}
          </span>
        </span>
        <span className="text-[17px] font-bold nums text-ink shrink-0">{Math.round(meal.calories)}</span>
      </button>
    );
  };

  const foldingRow = (meal: MealEntry, nested = false) => (
    <div key={meal.id} className={foldingMeals.fold(meal.id)} inert={foldingMeals.isClosing(meal.id)}>
      {foodRow(meal, nested)}
    </div>
  );

  /** Foods from one photo stay together under the name of the dish. */
  const mealBlocks = (items: MealEntry[]) => {
    const dishes = new Map<string, MealEntry[]>();
    const out: { key: string; title?: string; items: MealEntry[] }[] = [];
    for (const meal of items) {
      const title = meal.mealGroupTitle?.trim();
      if (!title) {
        out.push({ key: meal.id, items: [meal] });
      } else if (dishes.has(title)) {
        dishes.get(title)!.push(meal);
      } else {
        const list = [meal];
        dishes.set(title, list);
        out.push({ key: `dish_${meal.id}`, title, items: list });
      }
    }
    return out;
  };

  const bandHeight = (kcal: number) => Math.round(Math.min(132, Math.max(64, kcal * 0.15)));

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <TabHeader title="Food">
        <button type="button" onClick={() => setGapCloserOpen(true)} className="mf-press mf-chip px-3.5">
          Ideas
        </button>
      </TabHeader>

      <div className="pt-3 pb-9">
        <FoodLogDateNav
          summary={`${Math.abs(caloriesLeft).toLocaleString('en-US')} calories ${
            caloriesLeft < 0 ? 'above target' : 'left'
          }`}
        />
        <div className="px-5 mt-6">
          <MacroFigures
            figures={[
              { id: 'protein', eaten: totals.proteinG, goal: targets.proteinG },
              { id: 'fat', eaten: totals.fatG, goal: targets.fatG },
              { id: 'carbs', eaten: totals.carbsG, goal: targets.carbsG },
            ]}
          />
          <div className="mt-6 flex items-center gap-2">
            <SegmentedControl
              fullWidth
              size="sm"
              value={subView}
              onChange={setSubView}
              options={[
                { value: 'log', label: 'Meals' },
                { value: 'micros', label: '84 nutrients' },
              ]}
            />
            {subView === 'log' && sections.length > 0 && (
              <button
                type="button"
                aria-pressed={selecting}
                onClick={() => (selecting ? leaveSelecting() : setSelecting(true))}
                className="mf-press mf-chip px-4 h-11"
              >
                {selecting ? 'Done' : 'Select'}
              </button>
            )}
          </div>
        </div>
      </div>

      {subView === 'micros' ? (
        <>
          <Ground tone="surface-1" seed={1.3} label="Nutrient coverage">
            <MicronutrientPanel />
          </Ground>
          <Ground tone="deep" seed={4} last title="Closing the gaps">
            <MicronutrientCoachCard />
          </Ground>
        </>
      ) : (
        <>
          {selecting && (
            <div className="sticky top-0 z-20 bg-ink text-on-ink px-5 py-3 flex flex-wrap items-center gap-x-3 gap-y-2 mf-settle-in">
              <span className="text-[15px] font-bold nums mr-auto">
                {selectedMealIds.length === 0 ? 'Tap foods to select' : `${selectedMealIds.length} selected`}
              </span>
              <input
                type="date"
                aria-label="Day to copy or move to"
                value={targetTransferDate}
                onChange={(e) => setTargetTransferDate(e.target.value)}
                className="h-10 px-3 rounded-full bg-on-ink/10 text-[14px] nums font-semibold [color-scheme:light]"
              />
              {(['copy', 'move'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={selectedMealIds.length === 0}
                  onClick={() => handleTransfer(mode)}
                  className="mf-press h-10 px-4 rounded-full bg-on-ink text-ink text-[14px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-default"
                >
                  {mode === 'copy' ? 'Copy' : 'Move'}
                </button>
              ))}
              <button
                type="button"
                disabled={selectedMealIds.length === 0}
                onClick={() => {
                  deleteMeals(selectedDate, selectedMealIds);
                  leaveSelecting();
                }}
                aria-label="Delete selected foods"
                className="mf-press h-10 w-10 rounded-full bg-on-ink text-ink flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-default"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {typeof todayLog?.dayQuickEstimateKcal === 'number' && todayLog.dayQuickEstimateKcal > 0 && (
            <MealBand
              label="Day estimate"
              kcal={todayLog.dayQuickEstimateKcal}
              height={110}
              channels={[{ channel: 'calories', kcal: todayLog.dayQuickEstimateKcal }]}
              seed={3}
              tone="surface-2"
            >
              <p className="text-[15px] text-ink-soft leading-snug">
                This one number stands in for the whole day.
              </p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => openLogger('quick_add')} className="mf-press mf-chip">
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const before = todayLog.dayQuickEstimateKcal;
                    setDayQuickEstimate(selectedDate, undefined);
                    offerUndoDelete('Day estimate cleared', () =>
                      setDayQuickEstimate(selectedDate, before)
                    );
                  }}
                  className="mf-press mf-chip"
                >
                  Clear
                </button>
              </div>
            </MealBand>
          )}

          {isEmpty && !todayLog?.dayQuickEstimateKcal && (
            <Ground tone="surface-2" seed={2.6} title="Nothing here yet">
              <p className="text-[15px] text-ink-soft leading-[1.45]">
                The first thing you log becomes the bottom layer of the day.
              </p>
              <button
                type="button"
                onClick={() => openLogger('search')}
                className="mt-5 h-[52px] w-full mf-btn-white text-[17px] cursor-pointer"
              >
                Log food
              </button>
            </Ground>
          )}

          {quickAdds.length > 0 && (
            <MealBand
              label="Quick add"
              kcal={quickAddKcal}
              height={bandHeight(quickAddKcal)}
              channels={splitIntoChannels(countedQuickAdds)}
              closing={quickAddsClosing}
              seed={7.2}
              alt={sections.length % 2 === 1}
              tone="surface-2"
            >
              <Rows>
                {quickAdds.map((qa) => (
                  <div key={qa.id} className={foldingQuickAdds.fold(qa.id)} inert={foldingQuickAdds.isClosing(qa.id)}>
                  <div className="min-h-[60px] py-2.5 flex items-center gap-3">
                    <CoreSample item={qa} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[16px] font-semibold text-ink truncate">{qa.label}</span>
                      <span className="block mt-0.5 text-[14px] text-ink-dim nums">
                        {Math.round(qa.proteinG)}g protein
                      </span>
                    </span>
                    <span className="text-[17px] font-bold nums text-ink">{Math.round(qa.calories)}</span>
                    <button
                      type="button"
                      onClick={() => deleteQuickAdd(selectedDate, qa.id)}
                      aria-label={`Delete ${qa.label}`}
                      className="mf-press mf-chip mf-chip-icon -mr-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  </div>
                ))}
              </Rows>
            </MealBand>
          )}

          {sections.map(({ slot, items, order }, i) => {
            const live = counted(items, foldingMeals.isClosing);
            const kcal = live.reduce((s, m) => s + m.calories, 0);
            return (
            <MealBand
              key={slot}
              label={MEAL_LABELS[slot] ?? slot}
              time={formatHourLabel(live[0].loggedHour)}
              kcal={kcal}
              height={bandHeight(kcal)}
              channels={splitIntoChannels(live)}
              closing={allClosing(items)}
              seed={order * 1.7}
              alt={order % 2 === 1}
              tone={MEAL_TONES[Math.min(i + (quickAdds.length ? 1 : 0), MEAL_TONES.length - 1)]}
            >
              <Rows>
                {mealBlocks(items).map((block) => {
                  if (!block.title) return foldingRow(block.items[0]);
                  const thumb = block.items.find((m) => m.photoThumbnailUrl)?.photoThumbnailUrl;
                  const explanation = block.items.find((m) => m.aiExplanation)?.aiExplanation;
                  const score = block.items.find((m) => m.foodScore)?.foodScore;
                  return (
                    <div key={block.key} className={foldClass(allClosing(block.items), false)}>
                    <div className="py-4">
                      <div className="flex items-start gap-3.5">
                        {thumb && (
                          <img
                            src={thumb}
                            alt={block.title}
                            className="w-20 h-20 rounded-[16px] object-cover shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[17px] font-bold text-ink leading-snug">{block.title}</div>
                          <div className="mt-0.5 text-[14px] text-ink-dim nums">
                            {Math.round(block.items.reduce((s, m) => s + m.calories, 0))} calories
                            {score ? `, food score ${score.score}` : ''}
                          </div>
                          {explanation && (
                            <p className="mt-1.5 text-[14px] text-ink-soft leading-[1.4] line-clamp-3">
                              {explanation}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="mt-1">{block.items.map((m) => foldingRow(m, true))}</div>
                    </div>
                    </div>
                  );
                })}
              </Rows>
            </MealBand>
            );
          })}

          <Ground tone="deep" seed={5.5} last title="Water" bleed>
            <HydrationCard />
          </Ground>
        </>
      )}

      <FoodLoggerSheet
        open={loggerOpen}
        initialTab={loggerTab}
        initialPhotoMode={loggerPhotoMode}
        onClose={() => setLoggerOpen(false)}
      />

      <MealEditModal
        meal={editingMeal}
        groupThumbnailUrl={
          editingMeal?.photoThumbnailUrl ||
          (editingMeal?.mealGroupTitle
            ? (todayLog?.meals || []).find(
                (m) =>
                  m.mealGroupTitle === editingMeal.mealGroupTitle &&
                  m.loggedHour === editingMeal.loggedHour &&
                  m.mealSlot === editingMeal.mealSlot &&
                  Boolean(m.photoThumbnailUrl)
              )?.photoThumbnailUrl
            : undefined)
        }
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
        onDelete={(mealId) => deleteMeals(selectedDate, [mealId])}
        onClose={() => setEditingMeal(null)}
      />

      <GapCloserModal open={gapCloserOpen} onClose={() => setGapCloserOpen(false)} />
    </div>
  );
};

const MEAL_TONES: GroundTone[] = ['surface-2', 'surface-1', 'canvas-alt', 'canvas'];

/** A meal cut out of the day, with what it is made of on the ground below it. */
const MealBand: React.FC<{
  label: string;
  time?: string;
  kcal: number;
  height: number;
  channels: { channel: StrataChannel; kcal: number }[];
  seed: number;
  alt?: boolean;
  tone: GroundTone;
  closing?: boolean;
  children: React.ReactNode;
}> = ({ label, time, kcal, height, channels, seed, alt, tone, closing = false, children }) => (
  <section aria-label={label} className={foldClass(closing, false)} inert={closing}>
   <div>
    <div className="relative -mt-4 overflow-hidden" style={{ height: height + 16 }}>
      <Seam channels={channels} seed={seed} alt={alt} />
      <div className="absolute inset-x-5 inset-y-0 pt-1 flex items-center justify-between gap-3 text-on-ink">
        <h2 className="text-[20px] font-extrabold tracking-[-0.02em]" style={{ fontStretch: '112%' }}>
          {label}
          {time && <span className="ml-2 text-[14px] font-semibold tracking-normal">{time}</span>}
        </h2>
        <span className="text-[20px] font-extrabold nums tracking-[-0.02em]">
          {Math.round(kcal).toLocaleString('en-US')}
        </span>
      </div>
    </div>
    <Ground tone={tone} seed={seed + 2} label={`${label} foods`} className="!pt-1 !pb-9">
      {children}
    </Ground>
   </div>
  </section>
);
