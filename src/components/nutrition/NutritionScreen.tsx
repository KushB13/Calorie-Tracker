import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Camera,
  CheckSquare,
  Copy,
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

function getScoreColor(score: number): string {
  if (score >= 82) return '#50B87F';
  if (score >= 66) return '#5B9DF9';
  if (score >= 48) return '#F8D053';
  return '#A882F6';
}

const FoodCategoryIllustration: React.FC<{ meal: MealEntry }> = ({ meal }) => {
  const n = meal.name.toLowerCase();
  const pKcal = meal.proteinG * 4;
  const fKcal = meal.fatG * 9;
  const cKcal = meal.carbsG * 4;

  // Pick a crisp semantic color & mini vector glyph by food category / dominant macro
  let accent = '#50B87F';
  let glyph: React.ReactNode = (
    <>
      <path d="M12 5C8 5 5.5 8 5.5 11.5C5.5 16 9 19 12 19C15 19 18.5 16 18.5 11.5C18.5 8 16 5 12 5Z" fill="#50B87F" fillOpacity="0.22" stroke="#50B87F" strokeWidth="1.8" />
      <path d="M12 5C12.5 3.2 14 2.5 15.5 3" stroke="#50B87F" strokeWidth="1.8" strokeLinecap="round" />
    </>
  );

  if (/(milk|yogurt|paneer|cheese|whey|protein|tofu|dal|lentil|bean|curd|shake)/.test(n) || (pKcal >= fKcal && pKcal >= cKcal && meal.proteinG >= 10)) {
    accent = '#F5805B';
    glyph = (
      <>
        <rect x="6" y="7" width="12" height="12" rx="3.5" fill="#F5805B" fillOpacity="0.22" stroke="#F5805B" strokeWidth="1.8" />
        <path d="M9 11.5H15M9 15H13" stroke="#F5805B" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M9.5 7V5.2C9.5 4.5 10 4 10.7 4H13.3C14 4 14.5 4.5 14.5 5.2V7" stroke="#F5805B" strokeWidth="1.6" />
      </>
    );
  } else if (/(avocado|almond|walnut|peanut|oil|butter|ghee|nut|seed|olive|coconut|flax|chia)/.test(n) || (fKcal > pKcal && fKcal >= cKcal && meal.fatG >= 8)) {
    accent = '#F8D053';
    glyph = (
      <>
        <path d="M12 4.5C9 4.5 6.5 8.5 6.5 13C6.5 16.6 9 19.5 12 19.5C15 19.5 17.5 16.6 17.5 13C17.5 8.5 15 4.5 12 4.5Z" fill="#F8D053" fillOpacity="0.22" stroke="#F8D053" strokeWidth="1.8" />
        <circle cx="12" cy="14" r="2.4" fill="#F8D053" />
      </>
    );
  } else if (/(oat|rice|roti|bread|pasta|quinoa|potato|banana|berry|apple|mango|fruit|toast|cereal|granola)/.test(n)) {
    accent = '#5B9DF9';
    glyph = (
      <>
        <path d="M5 13.5C5.5 17 8.4 19 12 19C15.6 19 18.5 17 19 13.5H5Z" fill="#5B9DF9" fillOpacity="0.22" stroke="#5B9DF9" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M8.5 10.5C9 8.5 10.5 7 12 7C13.5 7 15 8.5 15.5 10.5" stroke="#5B9DF9" strokeWidth="1.8" strokeLinecap="round" />
      </>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-8 h-8 rounded-lg bg-[#262626] border border-[#343434] flex items-center justify-center shrink-0"
      style={{ color: accent }}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        {glyph}
      </svg>
    </div>
  );
};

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
  const removeMealEntry = useAppStore((s) => s.removeMealEntry);
  const removeQuickAddEntry = useAppStore((s) => s.removeQuickAddEntry);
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
      {/* Upper Matte Charcoal Food Log Header (#181818) */}
      <div className="bg-[var(--bg-canvas)] px-4 pt-5 pb-4 space-y-4">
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

        {/* Sub-view Switcher */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <SegmentedControl
            fullWidth
            size="sm"
            value={subView}
            onChange={setSubView}
            options={[
              { value: 'log', label: 'Timeline' },
              { value: 'micros', label: '84 Micros' },
            ]}
          />
        </div>
      </div>

      {/* Lower Deep Dark Timeline / 84 Micros Body (#121212) */}
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-4 pb-6 space-y-3">
        {subView === 'log' ? (
          <>
            <HydrationCard />

            {/* Multi-select Copy/Move Toolbar */}
            {selectedMealIds.length > 0 && (
              <div className="p-3 rounded-2xl bg-[#222222] border border-white/40 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-white">
                  {selectedMealIds.length} selected
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    aria-label="Target date for copy or move"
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
              <div className="p-3 rounded-xl bg-[#222222] border border-[#2A2A2A] flex items-center justify-between gap-2 text-[12px]">
                <span className="text-[#B0B0B0] min-w-0">
                  Day Quick Estimate:{' '}
                  <strong className="tabular-telemetry text-white">
                    {todayLog.dayQuickEstimateKcal} kcal
                  </strong>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDayQuickEstimate(selectedDate, undefined)}
                    className="min-h-[36px] px-3 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-semibold text-[#B0B0B0] hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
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
                  const groupP = Math.round(items.reduce((s, i) => s + i.proteinG, 0));
                  const groupF = Math.round(items.reduce((s, i) => s + i.fatG, 0));
                  const groupC = Math.round(items.reduce((s, i) => s + i.carbsG, 0));
                  // Partition items into cohesive AI Photo groups vs regular flat rows
                  const blocks: Array<
                    | { kind: 'single'; meal: MealEntry }
                    | { kind: 'photo_group'; title: string; meals: MealEntry[] }
                  > = [];
                  const photoGroupIndex = new Map<string, number>();

                  for (const meal of items) {
                    const title = meal.mealGroupTitle?.trim();
                    if (title) {
                      const existingIdx = photoGroupIndex.get(title);
                      if (existingIdx !== undefined) {
                        const existing = blocks[existingIdx];
                        if (existing.kind === 'photo_group') {
                          existing.meals.push(meal);
                        }
                      } else {
                        photoGroupIndex.set(title, blocks.length);
                        blocks.push({ kind: 'photo_group', title, meals: [meal] });
                      }
                    } else {
                      blocks.push({ kind: 'single', meal });
                    }
                  }

                  const renderMealRow = (meal: MealEntry, indented = false) => {
                    const checked = selectedMealIds.includes(meal.id);
                    return (
                      <div
                        key={meal.id}
                        className={`${indented ? 'px-3 py-2' : 'px-3.5 py-2.5'} flex items-center justify-between gap-2`}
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
                            className="min-w-0 flex-1 flex items-center gap-2.5 text-left py-1 rounded-lg hover:bg-[#2B2B2B]/60 transition-colors cursor-pointer"
                          >
                            {!indented && <FoodCategoryIllustration meal={meal} />}
                            <div className="min-w-0 flex-1">
                            <div
                              className={`${indented ? 'text-[14px]' : 'text-[15.5px]'} font-medium text-[#F5F5F5] truncate`}
                            >
                              {meal.name}
                            </div>
                            <div className="text-[12.5px] tabular-telemetry text-[#B0B0B0] mt-0.5 truncate">
                              {meal.calories} kcal • {Math.round(meal.proteinG)}P{' '}
                              {Math.round(meal.fatG)}F {Math.round(meal.carbsG)}C •{' '}
                              {meal.servingLabel}
                            </div>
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
                  };

                  return (
                    <div
                      key={groupLabel}
                      className="rounded-[14px] bg-[#222222] border border-[#2A2A2A] overflow-hidden"
                    >
                      <div className="px-3.5 min-h-[44px] py-2 bg-[#262626] flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-bold text-white capitalize shrink-0">
                          {groupLabel}
                        </span>
                        <span className="text-[12px] tabular-telemetry font-semibold text-[#B0B0B0] truncate text-right">
                          <span className="text-[#5B9DF9]">{groupKcal} kcal</span>
                          <span className="mx-1.5 text-[#525252]">•</span>
                          <span className="text-[#F5805B]">{groupP}P</span>{' '}
                          <span className="text-[#F8D053]">{groupF}F</span>{' '}
                          <span className="text-[#50B87F]">{groupC}C</span>
                        </span>
                      </div>
                      <div className="divide-y divide-[#2A2A2A]">
                        {blocks.map((block) => {
                          if (block.kind === 'single') {
                            return renderMealRow(block.meal, false);
                          }
                          const gMeals = block.meals;
                          const totalKcal = gMeals.reduce((s, m) => s + m.calories, 0);
                          const totalP = Math.round(gMeals.reduce((s, m) => s + m.proteinG, 0));
                          const totalF = Math.round(gMeals.reduce((s, m) => s + m.fatG, 0));
                          const totalC = Math.round(gMeals.reduce((s, m) => s + m.carbsG, 0));
                          const thumb = gMeals.find((m) => m.photoThumbnailUrl)?.photoThumbnailUrl;
                          const explanation = gMeals.find((m) => m.aiExplanation)?.aiExplanation;
                          const score = gMeals.find((m) => m.foodScore)?.foodScore;

                          return (
                            <div
                              key={`ai_group_${block.title}_${gMeals[0].id}`}
                              className="p-3 bg-[#222222] space-y-2.5"
                            >
                              <div className="flex items-start gap-3">
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={block.title}
                                    className="w-12 h-12 rounded-xl object-cover border border-[#2A2A2A] bg-[#181818] shrink-0"
                                  />
                                ) : (
                                  <div className="w-12 h-12 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
                                    <Camera className="w-5 h-5 text-[#B0B0B0]" aria-hidden="true" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="text-[15.5px] font-semibold text-white leading-snug truncate">
                                      {block.title}
                                    </div>
                                    {score && (
                                      <span
                                        className="text-[12px] font-bold tabular-telemetry px-2 py-0.5 rounded-lg bg-[#181818] border border-[#2A2A2A] shrink-0"
                                        style={{ color: getScoreColor(score.score) }}
                                      >
                                        {score.score}/100
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[12.5px] tabular-telemetry text-[#B0B0B0] mt-0.5">
                                    {totalKcal} kcal • {totalP}P {totalF}F {totalC}C •{' '}
                                    {gMeals.length} item{gMeals.length > 1 ? 's' : ''}
                                  </div>
                                  {explanation && (
                                    <p className="text-[12.5px] text-[#DCDCDC] leading-[1.4] mt-1 line-clamp-2">
                                      {explanation}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] divide-y divide-[#2A2A2A]">
                                {gMeals.map((m) => renderMealRow(m, true))}
                              </div>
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
        onDelete={(mealId) => removeMealEntry(selectedDate, mealId)}
        onClose={() => setEditingMeal(null)}
      />

      <GapCloserModal open={gapCloserOpen} onClose={() => setGapCloserOpen(false)} />
    </div>
  );
};
