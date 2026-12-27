import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { ClearableNumberInput } from '@/components/ui/ClearableNumberInput';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { useAnimatedNumber } from '@/components/ui/useAnimatedNumber';
import { CoreSample } from '@/components/strata/CoreSample';
import { FoodCore } from '@/components/strata/FoodCore';
import { Crest } from '@/components/strata/Ground';
import { FoldRow, Row } from '@/components/strata/Rows';
import { Seam } from '@/components/strata/Seam';
import { MEAL_LABELS, splitIntoChannels } from '@/lib/strataEngine';
import { StackingLayers, StackingMark } from '@/components/ui/StackingLayers';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useModalFocusTrap } from '@/components/ui/useModalFocusTrap';
import { ParsedItems, totalOfItems } from '@/components/nutrition/ParsedItems';
import { BarcodeScanner } from '@/components/nutrition/BarcodeScanner';
import { computeNextTabIndex } from '@/utils/a11y';
import { useAppStore } from '@/store/useAppStore';
import { deleteOwnFood, deleteOwnRecipe } from '@/lib/undo';
import { useExitPresence } from '@/components/ui/useExitPresence';
import { useFoldingList } from '@/components/ui/useFoldingList';
import { useToastStore } from '@/store/useToastStore';
import {
  createMealEntryFromFood,
  explodeRecipeToMealEntries,
  searchFoods,
} from '@/services/foodService';
import {
  analyzeFoodPhoto,
  computeFoodNutritionFacts,
  computeFoodPlanScore,
  parseNaturalLanguageMeal,
  parseRecipeIngredients,
  type CompressedPhotoPayload,
  type FoodPhotoPlanContext,
  type FoodPlanScore,
  type ParsedMealItem,
} from '@/services/aiService';
import {
  applyParsedMealItemPatch,
  createMealThumbnailDataUrl,
  mapPhotoItemsToMealEntries,
  scaleParsedMealItems,
} from '@/utils/dataIntegrity';
import {
  computeRecentAndFavoriteFoods,
  formatServingLabel,
  getServingUnitsForFood,
  gramsToServingQuantity,
  mealSlotForHour,
  servingQuantityToGrams,
  shiftEditingIndexAfterDelete,
  type ServingUnitId,
} from '@/lib/nutritionEngine';
import { formatHourLabel, getDayOfWeekIndex } from '@/utils/date';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import type { CustomRecipe, FoodItem, MealEntry, MicronutrientMap, RecipeIngredient } from '@/types';

export type LoggerTab =
  | 'search'
  | 'barcode'
  | 'ai_text'
  | 'ai_photo'
  | 'recipe'
  | 'custom'
  | 'quick_add';

export interface FoodLoggerSheetProps {
  open: boolean;
  initialTab?: LoggerTab;
  initialPhotoMode?: 'meal_photo' | 'nutrition_label';
  onClose: () => void;
}

const LOGGER_TABS: { id: LoggerTab; label: string }[] = [
  { id: 'search', label: 'Search' },
  { id: 'barcode', label: 'Scan' },
  { id: 'ai_photo', label: 'Photo' },
  { id: 'ai_text', label: 'Describe' },
  { id: 'quick_add', label: 'Quick add' },
  { id: 'recipe', label: 'Recipes' },
  { id: 'custom', label: 'My foods' },
];

const LabelledField: React.FC<{ id: string; label: string; children: React.ReactNode }> = ({
  id,
  label,
  children,
}) => (
  <div>
    <label htmlFor={id} className="block mb-1.5 text-[0.875rem] text-ink-dim">
      {label}
    </label>
    {children}
  </div>
);

const FavoriteButton: React.FC<{
  food: FoodItem;
  active: boolean;
  onToggle: (id: string) => void;
}> = ({ food, active, onToggle }) => (
  <button
    type="button"
    onClick={() => onToggle(food.id)}
    aria-label={active ? `Unpin ${food.name}` : `Pin ${food.name} to favorites`}
    className="mf-press w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
  >
    <Star className={`w-[18px] h-[18px] ${active ? 'text-fat fill-fat' : 'text-ink-faint'}`} />
  </button>
);

const perServing = (food: FoodItem) => {
  const mult = food.servingSizeG / 100;
  return {
    calories: Math.round(food.caloriesPer100g * mult),
    proteinG: food.proteinPer100g * mult,
    carbsG: food.carbsPer100g * mult,
    fatG: food.fatPer100g * mult,
  };
};

/** A food in a list: its core sample, its name, and a button that adds one serving. */
const FoodRow: React.FC<{
  food: FoodItem;
  onOpen: () => void;
  onAdd: () => void;
  addLabel: string;
  children?: React.ReactNode;
}> = ({ food, onOpen, onAdd, addLabel, children }) => {
  const serving = perServing(food);
  return (
    <div className="flex big:flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={onOpen}
        className="min-w-0 flex-1 big:basis-full min-h-[68px] py-2.5 flex items-center gap-3 text-left cursor-pointer"
      >
        <CoreSample item={serving} />
        <span className="min-w-0">
          <span className="text-[1rem] font-semibold text-ink leading-snug line-clamp-2">
            {food.name}
          </span>
          <span className="block mt-0.5 text-[0.875rem] nums text-ink-dim leading-snug">
            {serving.calories} calories, {food.source === 'recipe' ? 'your recipe' : food.servingLabel}
          </span>
        </span>
      </button>
      {children}
      <button type="button" onClick={onAdd} aria-label={addLabel} className="mf-press mf-chip mf-chip-icon">
        <Plus className="w-[18px] h-[18px]" />
      </button>
    </div>
  );
};

/** Foods one tap away: each is a small slab with its own layers under the name. */
const QuickFoods: React.FC<{ title: string; foods: FoodItem[]; onAdd: (food: FoodItem) => void }> = ({
  title,
  foods,
  onAdd,
}) => (
  <section aria-label={title}>
    <h3 className="text-[1.0625rem] font-bold text-ink">{title}</h3>
    <div className="mt-3 -mx-5 px-5 flex gap-2.5 overflow-x-auto no-scrollbar">
      {foods.map((food, i) => {
        const serving = perServing(food);
        return (
          <button
            key={food.id}
            type="button"
            onClick={() => onAdd(food)}
            aria-label={`Add ${food.name}, ${serving.calories} calories`}
            className="mf-press shrink-0 w-[clamp(132px,8.25rem,64*var(--frame-vw))] rounded-[18px] bg-ink/10 overflow-hidden text-left cursor-pointer flex flex-col justify-between"
          >
            <span className="mx-3.5 mt-3 text-[0.9375rem] font-semibold text-ink leading-[1.25] line-clamp-2">
              {food.name}
            </span>
            <span className="block">
              <span className="block px-3.5 pt-2 pb-1 text-[0.875rem] nums text-ink-dim">
                {serving.calories} calories
              </span>
              <span className="block" style={{ height: 14 + Math.min(1, serving.calories / 400) * 20 }}>
                <Seam channels={splitIntoChannels([serving])} seed={i * 1.4} />
              </span>
            </span>
          </button>
        );
      })}
    </div>
  </section>
);

const PhotoInput: React.FC<{
  label: string;
  camera?: boolean;
  disabled?: boolean;
  className: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
}> = ({ label, camera = false, disabled = false, className, onChange }) => (
  <label
    className={`mf-press flex items-center justify-center cursor-pointer focus-within:ring-2 focus-within:ring-ink/60 ${className}`}
  >
    <input
      type="file"
      accept="image/*"
      capture={camera ? 'environment' : undefined}
      aria-label={label}
      disabled={disabled}
      onChange={(e) => void onChange(e)}
      className="sr-only"
    />
    {label}
  </label>
);

/**
 * Where food is added: search, scan, photo, describe, quick add, recipes and your own foods.
 * The day's layers sit at the top and get thicker with everything you add.
 */
export const FoodLoggerSheet: React.FC<FoodLoggerSheetProps> = ({
  open,
  initialTab = 'search',
  initialPhotoMode = 'meal_photo',
  onClose,
}) => {
  const userDoc = useAppStore((s) => s.userDoc);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const ownFoods = useFoldingList(Object.values(customFoods));
  const ownRecipes = useFoldingList(Object.values(customRecipes));
  const addMealEntry = useAppStore((s) => s.addMealEntry);
  const addQuickAddEntry = useAppStore((s) => s.addQuickAddEntry);
  const setDayQuickEstimate = useAppStore((s) => s.setDayQuickEstimate);
  const saveCustomFood = useAppStore((s) => s.saveCustomFood);
  const saveCustomRecipe = useAppStore((s) => s.saveCustomRecipe);
  const toggleFavoriteFood = useAppStore((s) => s.toggleFavoriteFood);

  const [tab, setTab] = useState<LoggerTab>(initialTab);
  const [mealSlot, setMealSlot] = useState<MealEntry['mealSlot']>('lunch');
  const [loggedHour, setLoggedHour] = useState<number>(() => new Date().getHours());

  const [query, setQuery] = useState('');
  const [localResults, setLocalResults] = useState<FoodItem[]>([]);
  const [remoteResults, setRemoteResults] = useState<FoodItem[]>([]);
  const [searchingUsda, setSearchingUsda] = useState(false);
  const [remoteNotice, setRemoteNotice] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [servingUnit, setServingUnit] = useState<ServingUnitId>('g');
  const [servingQty, setServingQty] = useState(100);
  const [sessionLoggedCount, setSessionLoggedCount] = useState(0);

  // AI Text & Photo (isolated per tab so notices/spinners never leak)
  const [aiText, setAiText] = useState('');
  const [aiParsed, setAiParsed] = useState<ParsedMealItem[]>([]);
  const [editingAiTextIdx, setEditingAiTextIdx] = useState<number | null>(null);
  const [aiTextNotice, setAiTextNotice] = useState<string | null>(null);
  const [aiTextLoading, setAiTextLoading] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [recipeNotice, setRecipeNotice] = useState<string | null>(null);
  const [recipeError, setRecipeError] = useState<string | null>(null);
  const [recipeLoading, setRecipeLoading] = useState(false);
  const [quickLogToast, setQuickLogToast] = useState<string | null>(null);
  const quickLogTimerRef = useRef<number | null>(null);
  const present = useExitPresence(open);
  const lastSheetRef = useRef<React.ReactNode>(null);
  const sheetDialogRef = useRef<HTMLDivElement | null>(null);
  const tabBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [photoMode, setPhotoMode] = useState<'meal_photo' | 'nutrition_label'>(initialPhotoMode);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoCompressed, setPhotoCompressed] = useState<CompressedPhotoPayload | null>(null);
  const [photoThumbnail, setPhotoThumbnail] = useState<string | null>(null);
  const [photoItems, setPhotoItems] = useState<ParsedMealItem[]>([]);
  const [photoMealTitle, setPhotoMealTitle] = useState('');
  const [photoExplanation, setPhotoExplanation] = useState('');
  const [photoConfidence, setPhotoConfidence] = useState<'high' | 'medium' | 'low' | undefined>(
    undefined
  );
  const [photoMultiplier, setPhotoMultiplier] = useState<number>(1);
  const [photoScore, setPhotoScore] = useState<FoodPlanScore | null>(null);
  const [photoContextPrompt, setPhotoContextPrompt] = useState('');
  const [editingPhotoIdx, setEditingPhotoIdx] = useState<number | null>(null);
  const [photoSummary, setPhotoSummary] = useState<string | null>(null);
  const [photoZoomOpen, setPhotoZoomOpen] = useState(false);
  const [aiTextError, setAiTextError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoRequestIdRef = useRef(0);

  // Recipe & Custom Food Builder
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [editingRecipeCreatedAt, setEditingRecipeCreatedAt] = useState<number | null>(null);
  const [recipeName, setRecipeName] = useState('');
  const [recipeServings, setRecipeServings] = useState(2);
  const [recipeText, setRecipeText] = useState('');
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);

  const [editingCustomFoodId, setEditingCustomFoodId] = useState<string | null>(null);
  const [customFoodName, setCustomFoodName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customBarcode, setCustomBarcode] = useState('');
  const [customServingG, setCustomServingG] = useState(100);
  const [customServingLabel, setCustomServingLabel] = useState('1 serving (100g)');
  const [customServingLabelDirty, setCustomServingLabelDirty] = useState(false);
  const [customKcal, setCustomKcal] = useState(180);
  const [customP, setCustomP] = useState(14);
  const [customC, setCustomC] = useState(18);
  const [customF, setCustomF] = useState(6);
  const [customFiber, setCustomFiber] = useState(3);
  const [customLactoVeg, setCustomLactoVeg] = useState(true);

  // Quick Add
  const [qaLabel, setQaLabel] = useState('Quick add');
  const [qaKcal, setQaKcal] = useState(350);
  const [qaP, setQaP] = useState(28);
  const [qaC, setQaC] = useState(35);
  const [qaF, setQaF] = useState(10);
  const storedDayEst = dailyLogs[selectedDate]?.dayQuickEstimateKcal;
  const [dayEstKcal, setDayEstKcal] = useState<string>(storedDayEst ? String(storedDayEst) : '');

  const shownKcal = useAnimatedNumber(dailyLogs[selectedDate]?.dailyTotals.calories || 0);

  const strictLactoVeg = userDoc?.profile?.strictNoMeatFishEggs ?? true;
  const favoriteFoodIds = userDoc?.favoriteFoodIds || [];

  useEffect(() => {
    if (!open) return;
    useAppStore.getState().registerOpenModal();
    return () => {
      useAppStore.getState().unregisterOpenModal();
    };
  }, [open]);

  useModalFocusTrap({
    open,
    containerRef: sheetDialogRef,
    onEscape: () => {
      if (photoZoomOpen) {
        setPhotoZoomOpen(false);
      } else {
        onClose();
      }
    },
    lockScroll: true,
  });

  const resetPhotoState = () => {
    photoRequestIdRef.current += 1;
    setPhotoLoading(false);
    setPhotoPreview(null);
    setPhotoCompressed(null);
    setPhotoThumbnail(null);
    setPhotoItems([]);
    setPhotoMealTitle('');
    setPhotoExplanation('');
    setPhotoConfidence(undefined);
    setPhotoMultiplier(1);
    setPhotoScore(null);
    setPhotoContextPrompt('');
    setEditingPhotoIdx(null);
    setPhotoSummary(null);
    setPhotoError(null);
    setPhotoZoomOpen(false);
  };

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setPhotoMode(initialPhotoMode);
      resetPhotoState();
      setSelectedFood(null);
      setSessionLoggedCount(0);
      setEditingAiTextIdx(null);
      const hour = new Date().getHours();
      setLoggedHour(hour);
      setMealSlot(mealSlotForHour(hour));
    } else {
      resetPhotoState();
    }
  }, [open, initialTab, initialPhotoMode, selectedDate]);

  // The tab strip scrolls sideways, so bring the open tab into view
  useEffect(() => {
    if (!open) return;
    tabBtnRefs.current[LOGGER_TABS.findIndex((t) => t.id === tab)]?.scrollIntoView?.({
      block: 'nearest',
      inline: 'center',
    });
  }, [open, tab]);

  useEffect(() => {
    if (open) {
      setDayEstKcal(storedDayEst ? String(storedDayEst) : '');
    }
  }, [open, selectedDate, storedDayEst]);

  useEffect(() => {
    if (!open || tab !== 'search') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingUsda(query.trim().length >= 2);
      const res = await searchFoods({
        query,
        customFoods,
        customRecipes,
        includeRemoteUsda: query.trim().length >= 2,
        strictNoMeatFishEggs: strictLactoVeg,
      });
      if (!cancelled) {
        setLocalResults(res.local);
        setRemoteResults(res.remote);
        setRemoteNotice(res.remoteError || null);
        setSearchingUsda(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, tab, query, customFoods, customRecipes, strictLactoVeg]);

  const recentAndFavs = useMemo(
    () =>
      computeRecentAndFavoriteFoods({
        dailyLogs,
        customFoods,
        customRecipes,
        favoriteFoodIds: userDoc?.favoriteFoodIds || [],
        strictNoMeatFishEggs: strictLactoVeg,
        maxItems: 10,
      }),
    [customFoods, customRecipes, dailyLogs, strictLactoVeg, userDoc?.favoriteFoodIds]
  );

  const todayTotals = dailyLogs[selectedDate]?.dailyTotals || {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };

  const photoPlanContext: FoodPhotoPlanContext = useMemo(() => {
    if (!userDoc) {
      return {
        goal: 'maintenance',
        remainingCalories: 2000,
        remainingProteinG: 140,
        remainingCarbsG: 200,
        remainingFatG: 65,
        strictNoMeatFishEggs: strictLactoVeg,
        allergies: [],
      };
    }
    const splitDays = userDoc.activePlan?.splitDays || [];
    const hasSplit = splitDays.some((d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate));
    const hasWorkout = Object.values(workouts).some((w) => w.date === selectedDate);
    const t = getTargetMacrosForDate(userDoc, hasSplit || hasWorkout);
    return {
      goal: userDoc.activePlan?.goal || 'maintenance',
      remainingCalories: Math.max(0, t.calories - todayTotals.calories),
      remainingProteinG: Math.max(0, t.proteinG - todayTotals.proteinG),
      remainingCarbsG: Math.max(0, t.carbsG - todayTotals.carbsG),
      remainingFatG: Math.max(0, t.fatG - todayTotals.fatG),
      strictNoMeatFishEggs: strictLactoVeg,
      allergies: userDoc.profile?.allergies || [],
    };
  }, [userDoc, selectedDate, workouts, todayTotals, strictLactoVeg]);

  const scaledPhotoItems = useMemo(
    () => scaleParsedMealItems(photoItems, photoMultiplier),
    [photoItems, photoMultiplier]
  );

  const livePhotoFacts = useMemo(
    () => computeFoodNutritionFacts(scaledPhotoItems),
    [scaledPhotoItems]
  );

  useEffect(() => {
    return () => {
      if (quickLogTimerRef.current !== null) {
        window.clearTimeout(quickLogTimerRef.current);
      }
    };
  }, []);

  if (!present || !userDoc) return null;
  const closing = !open;

  const isTrainingDay =
    (userDoc.activePlan?.splitDays || []).some((d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate)) ||
    Object.values(workouts).some((w) => w.date === selectedDate);
  const targets = getTargetMacrosForDate(userDoc, isTrainingDay);
  const consumedKcal = dailyLogs[selectedDate]?.dailyTotals.calories || 0;

  const quickLogFood = (food: FoodItem, customGrams?: number, customServingLabel?: string) => {
    addMealEntry(
      selectedDate,
      createMealEntryFromFood({
        food,
        grams: customGrams ?? food.servingSizeG,
        mealSlot,
        loggedHour,
        recipeId: food.source === 'recipe' ? food.id : undefined,
        servingLabel: customServingLabel,
      })
    );
    setSessionLoggedCount((c) => c + 1);
    setQuickLogToast(`Added ${food.name}`);
    if (quickLogTimerRef.current !== null) {
      window.clearTimeout(quickLogTimerRef.current);
    }
    quickLogTimerRef.current = window.setTimeout(() => {
      setQuickLogToast(null);
      quickLogTimerRef.current = null;
    }, 2200);
  };

  const handleSelectFood = (food: FoodItem) => {
    const defaultG = Math.max(1, food.servingSizeG || 100);
    setSelectedFood(food);
    setServingUnit('g');
    setServingQty(defaultG);
  };

  const handleLogSelectedFood = () => {
    if (!selectedFood) return;
    const computedGrams = servingQuantityToGrams(
      servingQty,
      servingUnit,
      selectedFood.servingSizeG || 100
    );
    const label = formatServingLabel(
      servingQty,
      servingUnit,
      computedGrams,
      selectedFood.servingLabel
    );
    quickLogFood(selectedFood, computedGrams, label);
    setSelectedFood(null);
  };

  const handleParseAiText = async () => {
    if (!aiText.trim()) return;
    setAiTextLoading(true);
    setAiTextNotice(null);
    setAiTextError(null);
    try {
      const res = await parseNaturalLanguageMeal(aiText, strictLactoVeg);
      setAiParsed(res.items);
      setAiTextError(res.apiError || null);
      setAiTextNotice(
        res.guardrailNotice ||
          (res.usedGemini
            ? 'Check the amounts before you log it.'
            : 'This is a rough estimate. Check the amounts before you log it.')
      );
    } catch {
      setAiTextError('Coach could not read that. Try again.');
    } finally {
      setAiTextLoading(false);
    }
  };

  const handleCommitParsedItems = (items: ParsedMealItem[]) => {
    const valid = items.filter((it) => it && it.food && Number.isFinite(it.grams) && it.grams > 0);
    valid.forEach((it) => quickLogFood(it.food, it.grams));
    if (valid.length > 0) {
      useToastStore.getState().showToast(
          valid.length === 1
            ? `${valid[0].food.name} logged`
            : `${valid.length} items logged`
        );
    }
    setAiParsed([]);
    setAiTextNotice(null);
    setAiTextError(null);
    setEditingAiTextIdx(null);
    resetPhotoState();
    setAiText('');
    onClose();
  };

  const handleCommitPhotoItems = () => {
    if (photoLoading || photoItems.length === 0) return;
    const entries = mapPhotoItemsToMealEntries({
      items: photoItems,
      mealSlot,
      loggedHour,
      mealGroupTitle: photoMealTitle,
      aiExplanation: photoExplanation,
      foodScore: photoScore,
      photoThumbnailUrl: photoThumbnail,
      aiConfidence: photoConfidence,
      portionMultiplier: photoMultiplier,
    });
    if (entries.length === 0) return;
    entries.forEach((entry) => addMealEntry(selectedDate, entry));
    setSessionLoggedCount((c) => c + entries.length);
    const label = photoMealTitle.trim() || entries[0].name;
    useToastStore.getState().showToast(entries.length === 1 ? `${label} logged` : `${label} logged (${entries.length} items)`);
    resetPhotoState();
    onClose();
  };

  const handleSwitchPhotoMode = (nextMode: 'meal_photo' | 'nutrition_label') => {
    if (nextMode === photoMode) return;
    setPhotoMode(nextMode);
    resetPhotoState();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    const reqId = ++photoRequestIdRef.current;
    setPhotoLoading(true);
    setPhotoItems([]);
    setPhotoScore(null);
    setPhotoMealTitle('');
    setPhotoExplanation('');
    setPhotoConfidence(undefined);
    setPhotoMultiplier(1);
    setPhotoThumbnail(null);
    setPhotoSummary(null);
    setPhotoZoomOpen(false);
    setEditingPhotoIdx(null);
    setPhotoError(null);
    try {
      const res = await analyzeFoodPhoto(file, photoMode, strictLactoVeg, {
        planContext: photoPlanContext,
        userContext: photoContextPrompt,
      });
      if (photoRequestIdRef.current !== reqId) return;
      setPhotoPreview(res.previewUrl || null);
      setPhotoCompressed(res.compressed || null);
      setPhotoItems(Array.isArray(res.items) ? res.items : []);
      setPhotoMealTitle(res.mealTitle || '');
      setPhotoExplanation(res.explanation || '');
      setPhotoConfidence(res.aiConfidence);
      setPhotoMultiplier(1);
      setPhotoScore(res.foodScore || null);
      setPhotoSummary(res.summary || null);
      setPhotoError(res.apiError || null);
      if (res.previewUrl) {
        void createMealThumbnailDataUrl(res.previewUrl).then((thumb) => {
          if (photoRequestIdRef.current === reqId) {
            setPhotoThumbnail(thumb || null);
          }
        });
      }
    } catch (err) {
      if (photoRequestIdRef.current !== reqId) return;
      const detail = err instanceof Error && err.message ? err.message : '';
      setPhotoError(
        detail || 'Could not process this image file. Try a JPEG, PNG or WebP photo.'
      );
    } finally {
      try {
        inputEl.value = '';
      } catch {
        // ignore reset errors on unmounted input
      }
      if (photoRequestIdRef.current === reqId) {
        setPhotoLoading(false);
      }
    }
  };

  const handleRefinePhotoWithPrompt = async (customContext?: string) => {
    if (!photoCompressed || photoLoading) return;
    const reqId = ++photoRequestIdRef.current;
    const contextToUse = customContext !== undefined ? customContext : photoContextPrompt;
    setPhotoLoading(true);
    setEditingPhotoIdx(null);
    setPhotoError(null);
    try {
      const res = await analyzeFoodPhoto(null, photoMode, strictLactoVeg, {
        planContext: photoPlanContext,
        userContext: contextToUse,
        existingCompressed: photoCompressed,
      });
      if (photoRequestIdRef.current !== reqId) return;
      setPhotoItems(Array.isArray(res.items) ? res.items : []);
      setPhotoMealTitle(res.mealTitle || '');
      setPhotoExplanation(res.explanation || '');
      setPhotoConfidence(res.aiConfidence);
      setPhotoMultiplier(1);
      setPhotoScore(res.foodScore || null);
      setPhotoSummary(res.summary || null);
      setPhotoError(res.apiError || null);
      if (customContext === undefined) setPhotoContextPrompt('');
    } catch {
      if (photoRequestIdRef.current !== reqId) return;
      setPhotoError('Coach could not look at the photo again. Try again.');
    } finally {
      if (photoRequestIdRef.current === reqId) {
        setPhotoLoading(false);
      }
    }
  };

  const handleSelectPhotoMultiplier = (nextMult: number) => {
    setPhotoMultiplier(nextMult);
    setPhotoScore(
      photoItems.length > 0
        ? computeFoodPlanScore(
            computeFoodNutritionFacts(scaleParsedMealItems(photoItems, nextMult)),
            photoPlanContext
          )
        : null
    );
  };

  const handleUpdatePhotoItem = (
    idx: number,
    patch: { name?: string; grams?: number; kcal?: number; proteinG?: number; carbsG?: number; fatG?: number }
  ) => {
    setPhotoItems((prev) => {
      const base = photoMultiplier === 1 ? prev : scaleParsedMealItems(prev, photoMultiplier);
      const next = base.map((it, i) => (i === idx ? applyParsedMealItemPatch(it, patch, 5) : it));
      setPhotoScore(computeFoodPlanScore(computeFoodNutritionFacts(next), photoPlanContext));
      return next;
    });
    if (photoMultiplier !== 1) setPhotoMultiplier(1);
  };

  const handleRemovePhotoItem = (idx: number) => {
    setPhotoItems((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setPhotoScore(
        next.length > 0
          ? computeFoodPlanScore(
              computeFoodNutritionFacts(scaleParsedMealItems(next, photoMultiplier)),
              photoPlanContext
            )
          : null
      );
      return next;
    });
    setEditingPhotoIdx((prev) => shiftEditingIndexAfterDelete(prev, idx));
  };

  const handleUpdateAiTextItem = (
    idx: number,
    patch: { name?: string; grams?: number; kcal?: number; proteinG?: number; carbsG?: number; fatG?: number }
  ) => {
    setAiParsed((prev) =>
      prev.map((it, i) => (i === idx ? applyParsedMealItemPatch(it, patch, 1) : it))
    );
  };

  const handleRemoveAiTextItem = (idx: number) => {
    setAiParsed((prev) => prev.filter((_, i) => i !== idx));
    setEditingAiTextIdx((prev) => shiftEditingIndexAfterDelete(prev, idx));
  };

  const handleUpdateRecipeIngredientGrams = (idx: number, nextGramsRaw: number) => {
    const nextGrams = Math.max(1, Math.round(nextGramsRaw || 1));
    setRecipeIngredients((prev) =>
      prev.map((ing, i) => {
        if (i !== idx) return ing;
        const ratio = nextGrams / Math.max(1, ing.grams);
        const micros: MicronutrientMap = {};
        for (const [k, v] of Object.entries(ing.micronutrients || {})) {
          micros[k] = Math.round(v * ratio * 1000) / 1000;
        }
        return {
          ...ing,
          grams: nextGrams,
          calories: Math.round(ing.calories * ratio),
          proteinG: Math.round(ing.proteinG * ratio * 10) / 10,
          carbsG: Math.round(ing.carbsG * ratio * 10) / 10,
          fatG: Math.round(ing.fatG * ratio * 10) / 10,
          micronutrients: micros,
        };
      })
    );
  };

  const handleParseRecipe = async () => {
    if (!recipeText.trim()) return;
    setRecipeLoading(true);
    setRecipeNotice(null);
    setRecipeError(null);
    try {
      const res = await parseRecipeIngredients(recipeText, strictLactoVeg);
      setRecipeIngredients(res.ingredients);
      setRecipeNotice(res.guardrailNotice || null);
      if (res.ingredients.length === 0) {
        setRecipeError('No ingredients found. List them with amounts, like 200g paneer, 150g rice.');
      }
    } catch (err) {
      setRecipeError(
        err instanceof Error ? err.message : 'Could not parse recipe ingredients right now.'
      );
    } finally {
      setRecipeLoading(false);
    }
  };

  const resetRecipeForm = () => {
    setEditingRecipeId(null);
    setEditingRecipeCreatedAt(null);
    setRecipeName('');
    setRecipeServings(2);
    setRecipeText('');
    setRecipeIngredients([]);
    setRecipeNotice(null);
    setRecipeError(null);
  };

  const handleEditRecipe = (rec: CustomRecipe) => {
    setEditingRecipeId(rec.id);
    setEditingRecipeCreatedAt(rec.createdAt);
    setRecipeName(rec.name);
    setRecipeServings(rec.servings);
    setRecipeIngredients(rec.ingredients);
    setRecipeNotice(null);
    setRecipeError(null);
  };

  const handleSaveRecipe = (explodeImmediately: boolean) => {
    if (!recipeName.trim() || recipeIngredients.length === 0) return;
    const totalGrams = recipeIngredients.reduce((s, i) => s + i.grams, 0);
    const totalKcal = recipeIngredients.reduce((s, i) => s + i.calories, 0);
    const totalP = recipeIngredients.reduce((s, i) => s + i.proteinG, 0);
    const totalC = recipeIngredients.reduce((s, i) => s + i.carbsG, 0);
    const totalF = recipeIngredients.reduce((s, i) => s + i.fatG, 0);
    const microsPerServing: MicronutrientMap = {};
    for (const ing of recipeIngredients) {
      for (const [k, v] of Object.entries(ing.micronutrients || {})) {
        microsPerServing[k] = (microsPerServing[k] || 0) + v / Math.max(1, recipeServings);
      }
    }
    const recipe: CustomRecipe = {
      id: editingRecipeId || `recipe_${Date.now()}`,
      name: recipeName.trim(),
      servings: Math.max(1, recipeServings),
      ingredients: recipeIngredients,
      totalGrams,
      caloriesPerServing: Math.round(totalKcal / Math.max(1, recipeServings)),
      proteinPerServing: Math.round((totalP / Math.max(1, recipeServings)) * 10) / 10,
      carbsPerServing: Math.round((totalC / Math.max(1, recipeServings)) * 10) / 10,
      fatPerServing: Math.round((totalF / Math.max(1, recipeServings)) * 10) / 10,
      micronutrientsPerServing: microsPerServing,
      createdAt: editingRecipeCreatedAt ?? Date.now(),
    };
    saveCustomRecipe(recipe);
    if (explodeImmediately) {
      explodeRecipeToMealEntries(recipe, 1, mealSlot, loggedHour).forEach((m) =>
        addMealEntry(selectedDate, m)
      );
      resetRecipeForm();
      onClose();
    } else {
      resetRecipeForm();
    }
  };

  const resetCustomFoodForm = () => {
    setEditingCustomFoodId(null);
    setCustomFoodName('');
    setCustomBrand('');
    setCustomBarcode('');
    setCustomServingG(100);
    setCustomServingLabel('1 serving (100g)');
    setCustomServingLabelDirty(false);
    setCustomKcal(180);
    setCustomP(14);
    setCustomC(18);
    setCustomF(6);
    setCustomFiber(3);
    setCustomLactoVeg(true);
  };

  const handleEditCustomFood = (food: FoodItem) => {
    const mult = Math.max(1, food.servingSizeG || 100) / 100;
    const g = food.servingSizeG || 100;
    const label = food.servingLabel || `${g}g`;
    setEditingCustomFoodId(food.id);
    setCustomFoodName(food.name);
    setCustomBrand(food.brand || '');
    setCustomBarcode(food.barcode || '');
    setCustomServingG(g);
    setCustomServingLabel(label);
    setCustomServingLabelDirty(label !== `1 serving (${g}g)`);
    setCustomKcal(Math.round(food.caloriesPer100g * mult));
    setCustomP(Math.round(food.proteinPer100g * mult * 10) / 10);
    setCustomC(Math.round(food.carbsPer100g * mult * 10) / 10);
    setCustomF(Math.round(food.fatPer100g * mult * 10) / 10);
    setCustomFiber(Math.round((food.micronutrientsPer100g?.dietary_fiber || 0) * mult * 10) / 10);
    setCustomLactoVeg(!food.containsMeatFishOrEggs);
  };

  const handleCreateCustomFoodFromBarcode = (barcode: string) => {
    resetCustomFoodForm();
    setCustomBarcode(barcode);
    setTab('custom');
  };

  const handleCreateCustomFood = (e: React.FormEvent, logImmediately = true) => {
    e.preventDefault();
    if (!customFoodName.trim()) return;
    const safeServingG = Math.max(1, Math.round(customServingG || 100));
    const per100Factor = 100 / safeServingG;
    const round1 = (n: number) => Math.round(Math.max(0, n) * per100Factor * 10) / 10;
    const fiberPer100 = round1(customFiber);

    const existingFood = editingCustomFoodId ? customFoods[editingCustomFoodId] : undefined;
    const food: FoodItem = {
      id: editingCustomFoodId || `custom_${Date.now()}`,
      name: customFoodName.trim(),
      brand: customBrand.trim() || undefined,
      barcode: customBarcode.trim() || undefined,
      source: 'custom',
      servingSizeG: safeServingG,
      servingLabel: customServingLabel.trim() || `${safeServingG}g`,
      caloriesPer100g: Math.round(Math.max(0, customKcal) * per100Factor),
      proteinPer100g: round1(customP),
      carbsPer100g: round1(customC),
      fatPer100g: round1(customF),
      micronutrientsPer100g: {
        ...(existingFood?.micronutrientsPer100g || {}),
        ...(fiberPer100 > 0 ? { dietary_fiber: fiberPer100 } : {}),
      },
      dietaryTags: customLactoVeg ? ['lacto_vegetarian'] : [],
      containsMeatFishOrEggs: !customLactoVeg,
    };
    saveCustomFood(food);
    resetCustomFoodForm();
    if (logImmediately) {
      quickLogFood(food, safeServingG, food.servingLabel);
      onClose();
    }
  };

  const dayLog = dailyLogs[selectedDate];
  const dayItems = [...(dayLog?.meals || []), ...(dayLog?.quickAdds || [])];
  const photoTotals = totalOfItems(scaledPhotoItems);
  const describedTotals = totalOfItems(aiParsed);
  const showingPhotoResult = tab === 'ai_photo' && photoItems.length > 0;
  const hasFooter =
    selectedFood !== null ||
    tab === 'search' ||
    tab === 'quick_add' ||
    showingPhotoResult ||
    (tab === 'ai_text' && aiParsed.length > 0) ||
    sessionLoggedCount > 0;

  // The food comes first once it has been read, and the photo moves below it
  const photoPreviewButton = photoPreview && (
    <button
      type="button"
      onClick={() => setPhotoZoomOpen(true)}
      aria-label="Zoom photo preview"
      className="block w-full aspect-video rounded-[20px] bg-deep overflow-hidden cursor-pointer"
    >
      <img
        src={photoPreview}
        alt={photoMode === 'nutrition_label' ? 'Nutrition label preview' : 'Meal preview'}
        className="w-full h-full object-contain"
      />
    </button>
  );

  const sheet = (
      <>
        <Crest tone="surface-1" seed={1.3} height={22} />

        {/* Which meal, what time */}
        <div className="px-5 pt-3 flex big:flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Meal"
            value={mealSlot}
            onChange={(e) => setMealSlot(e.target.value as MealEntry['mealSlot'])}
            className="mf-chip mf-select pl-4"
          >
            {(['breakfast', 'lunch', 'dinner', 'peri_workout', 'snack'] as const).map((slot) => (
              <option key={slot} value={slot}>
                {MEAL_LABELS[slot]}
              </option>
            ))}
          </select>
          <select
            aria-label="Time"
            value={loggedHour}
            onChange={(e) => setLoggedHour(Number(e.target.value))}
            className="mf-chip mf-select pl-4 nums"
          >
            {Array.from({ length: 24 }).map((_, h) => (
              <option key={h} value={h}>
                {formatHourLabel(h)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close food logger"
            className="mf-press mf-chip mf-chip-icon ml-auto"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
        </div>

        {/* The day so far. It gets thicker with everything you add. */}
        <div className="px-5 pt-4 flex big:flex-wrap items-baseline gap-2 shrink-0 nums">
          <span className="mf-hero text-[clamp(34px,2.125rem,11.3333*var(--frame-vw))]">
            {Math.round(shownKcal).toLocaleString('en-US')}
          </span>
          <span className="text-[0.9375rem] text-ink-dim">
            of {targets.calories.toLocaleString('en-US')} calories
          </span>
          {sessionLoggedCount > 0 && (
            <span className="ml-auto text-[0.9375rem] font-semibold text-ink">{sessionLoggedCount} added</span>
          )}
        </div>
        <div className="mt-2.5 h-11 shrink-0 overflow-hidden bg-surface-2">
          <div
            className="mf-settle h-full origin-bottom"
            style={{
              transform: `scaleY(${((10 + Math.min(1, consumedKcal / Math.max(1, targets.calories)) * 34) / 44).toFixed(3)})`,
            }}
          >
            {consumedKcal > 0 && <Seam channels={splitIntoChannels(dayItems)} seed={0.7} />}
          </div>
        </div>

        {/* Ways to add food */}
        <div
          role="tablist"
          aria-label="Ways to add food"
          className="flex gap-2 overflow-x-auto no-scrollbar px-5 pt-4 pb-1 shrink-0"
        >
          {LOGGER_TABS.map((t, idx) => (
            <button
              key={t.id}
              ref={(el) => {
                tabBtnRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              tabIndex={tab === t.id ? 0 : -1}
              onKeyDown={(e) => {
                const nextIdx = computeNextTabIndex(idx, LOGGER_TABS.length, e.key);
                if (nextIdx === null) return;
                e.preventDefault();
                const nextTab = LOGGER_TABS[nextIdx];
                if (nextTab) {
                  setTab(nextTab.id);
                  setSelectedFood(null);
                  tabBtnRefs.current[nextIdx]?.focus();
                }
              }}
              onClick={() => {
                setTab(t.id);
                setSelectedFood(null);
              }}
              className="mf-press mf-chip shrink-0"
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          key={selectedFood ? 'food' : tab}
          className="flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-8 mf-settle-in"
        >
          {selectedFood ? (() => {
            const unitOptions = getServingUnitsForFood(selectedFood);
            const activeUnit = unitOptions.find((u) => u.id === servingUnit) || unitOptions[0];
            const computedGrams = servingQuantityToGrams(
              servingQty,
              servingUnit,
              selectedFood.servingSizeG || 100
            );
            const isFav = favoriteFoodIds.includes(selectedFood.id);
            const share = computedGrams / 100;

            return (
              <div className="space-y-6">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedFood(null)}
                    aria-label="Back to the list"
                    className="mf-press mf-chip mf-chip-icon"
                  >
                    <ArrowLeft className="w-[18px] h-[18px]" />
                  </button>
                  <h2 className="mf-bed-title min-w-0 flex-1 pt-1.5">{selectedFood.name}</h2>
                  <FavoriteButton food={selectedFood} active={isFav} onToggle={toggleFavoriteFood} />
                </div>

                <FoodCore
                  calories={selectedFood.caloriesPer100g * share}
                  proteinG={selectedFood.proteinPer100g * share}
                  fatG={selectedFood.fatPer100g * share}
                  carbsG={selectedFood.carbsPer100g * share}
                />

                <div>
                  <div className="flex items-end gap-3">
                    <NumericKeypadStepper
                      label="How much"
                      value={servingQty}
                      onChange={setServingQty}
                      step={activeUnit.step}
                      min={activeUnit.decimals === 0 ? 1 : 0.1}
                      max={activeUnit.id === 'g' ? 2000 : 100}
                      decimals={activeUnit.decimals}
                    />
                    <span className="pb-4 text-[0.9375rem] nums text-ink-dim">
                      {activeUnit.id === 'g' ? 'grams' : `${computedGrams}g`}
                    </span>
                  </div>
                  <div className="mt-3 -mx-5 px-5 flex gap-2 overflow-x-auto no-scrollbar">
                    {unitOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={servingUnit === opt.id}
                        onClick={() => {
                          setServingUnit(opt.id);
                          setServingQty(
                            gramsToServingQuantity(computedGrams, opt.id, selectedFood.servingSizeG || 100)
                          );
                        }}
                        className="mf-press mf-chip shrink-0"
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })() : (
            <>
              {tab === 'search' && (
                <div className="space-y-7">
                  {!query && recentAndFavs.favorites.length > 0 && (
                    <QuickFoods
                      title="Favorites"
                      foods={recentAndFavs.favorites}
                      onAdd={quickLogFood}
                    />
                  )}
                  {!query && recentAndFavs.recents.length > 0 && (
                    <QuickFoods
                      title="You often eat"
                      foods={recentAndFavs.recents.map((r) => r.food)}
                      onAdd={quickLogFood}
                    />
                  )}

                  <section aria-label={query ? 'Results' : 'All foods'}>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-[1.0625rem] font-bold text-ink">{query ? 'Results' : 'All foods'}</h3>
                      {searchingUsda && (
                        <span className="text-[0.875rem] text-ink-dim">
                          <StackingMark className="w-4 mr-2 align-middle" />
                          Looking for more
                        </span>
                      )}
                    </div>
                    {remoteNotice && <p className="mt-1 text-[0.875rem] text-ink-dim">{remoteNotice}</p>}

                    <div className="mt-1 divide-y divide-ink/10">
                      {[...localResults, ...remoteResults].map((food) => (
                        <FoodRow
                          key={food.id}
                          food={food}
                          onOpen={() => handleSelectFood(food)}
                          onAdd={() => quickLogFood(food)}
                          addLabel={`Quick log ${food.name}`}
                        >
                          <FavoriteButton
                            food={food}
                            active={favoriteFoodIds.includes(food.id)}
                            onToggle={toggleFavoriteFood}
                          />
                        </FoodRow>
                      ))}
                    </div>
                    {query.trim().length > 0 &&
                      !searchingUsda &&
                      localResults.length === 0 &&
                      remoteResults.length === 0 && (
                        <div className="py-5">
                          <p className="mf-bed-title">Nothing called “{query.trim()}”</p>
                          <p className="mt-1.5 text-[0.9375rem] text-ink-dim">
                            Try a shorter name, scan the barcode, or add it yourself.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomFoodName(query.trim());
                              setTab('custom');
                            }}
                            className="mf-press mf-chip mt-4 min-h-12"
                          >
                            Add this food yourself
                          </button>
                        </div>
                      )}
                  </section>
                </div>
              )}

              {tab === 'barcode' && (
                <BarcodeScanner
                  customFoods={customFoods}
                  strictNoMeatFishEggs={strictLactoVeg}
                  onFoodFound={handleSelectFood}
                  onCreateCustomFoodWithBarcode={handleCreateCustomFoodFromBarcode}
                />
              )}

              {tab === 'ai_text' && (
                <div className="space-y-5">
                  <h2 className="mf-bed-title">What did you eat?</h2>
                  <textarea
                    rows={3}
                    aria-label="Describe your meal"
                    placeholder="A bowl of oats with a banana and 200g yogurt"
                    value={aiText}
                    onChange={(e) => setAiText(e.target.value)}
                    className="mf-field w-full"
                  />
                  <button
                    type="button"
                    disabled={aiTextLoading || !aiText.trim()}
                    onClick={() => void handleParseAiText()}
                    className={`mf-press w-full min-h-[52px] ${aiParsed.length > 0 ? 'mf-chip' : 'mf-btn-white'}`}
                  >
                    {aiTextLoading && <StackingMark className="w-4 mr-2 align-middle" />}
                    {aiTextLoading ? 'Working it out' : 'Work out the calories'}
                  </button>
                  {aiTextError && (
                    <AiErrorBanner
                      message={aiTextError}
                      onRetry={() => void handleParseAiText()}
                      retrying={aiTextLoading}
                    />
                  )}
                  {aiTextNotice && (
                    <p role="status" className="text-[0.9375rem] text-ink-dim leading-snug">
                      {aiTextNotice}
                    </p>
                  )}
                  {aiParsed.length > 0 && (
                    <div className="mf-settle-in">
                      <FoodCore {...describedTotals} />
                      <div className="mt-3">
                        <ParsedItems
                          items={aiParsed}
                          editingIdx={editingAiTextIdx}
                          onEdit={setEditingAiTextIdx}
                          onChange={handleUpdateAiTextItem}
                          onRemove={handleRemoveAiTextItem}
                          nameLabel="Parsed item name"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === 'ai_photo' && (
                <div className="space-y-6">
                  <div className="flex gap-2" role="group" aria-label="What the photo shows">
                    {(
                      [
                        ['meal_photo', 'A meal'],
                        ['nutrition_label', 'A label'],
                      ] as const
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={photoMode === mode}
                        onClick={() => handleSwitchPhotoMode(mode)}
                        className="mf-press mf-chip flex-1 min-h-11"
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {!photoPreview && photoItems.length === 0 && (
                    <div>
                      <h2 className="mf-bed-title">
                        {photoMode === 'nutrition_label' ? 'Photograph the label' : 'Photograph your plate'}
                      </h2>
                      <p className="mt-1.5 text-[0.9375rem] text-ink-dim leading-[1.45]">
                        {photoMode === 'nutrition_label'
                          ? 'Get the whole nutrition table in the picture.'
                          : 'Coach works out what is on it and how much. You can change anything before it is logged.'}
                      </p>
                      <div className="mt-5 space-y-2">
                        <PhotoInput
                          label="Take photo"
                          camera
                          disabled={photoLoading}
                          onChange={handlePhotoUpload}
                          className="mf-btn-white w-full min-h-[52px]"
                        />
                        <PhotoInput
                          label="Upload image"
                          disabled={photoLoading}
                          onChange={handlePhotoUpload}
                          className="mf-chip w-full min-h-12"
                        />
                      </div>
                    </div>
                  )}

                  {photoItems.length === 0 && photoPreviewButton}

                  {photoLoading && (
                    <div className="space-y-4">
                      <p role="status" className="text-[1.0625rem] font-bold text-ink">
                        {photoCompressed
                          ? 'Working it out again'
                          : photoMode === 'nutrition_label'
                            ? 'Reading the label'
                            : 'Looking at your plate'}
                      </p>
                      <StackingLayers />
                    </div>
                  )}

                  {photoError && (
                    <AiErrorBanner
                      message={photoError}
                      onRetry={
                        photoCompressed
                          ? () => void handleRefinePhotoWithPrompt(photoContextPrompt)
                          : undefined
                      }
                      retrying={photoLoading}
                    />
                  )}

                  {photoItems.length > 0 && (
                    <div className="mf-settle-in space-y-5">
                      <input
                        type="text"
                        aria-label="Meal title"
                        value={photoMealTitle}
                        onChange={(e) => setPhotoMealTitle(e.target.value)}
                        placeholder={photoMode === 'nutrition_label' ? 'Name this food' : 'Name this meal'}
                        className="mf-field w-full font-bold"
                      />
                      <FoodCore {...photoTotals} />
                      <div className="flex gap-2" role="group" aria-label="Portion size">
                        {[0.5, 1, 1.5, 2].map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            aria-pressed={photoMultiplier === mult}
                            disabled={photoLoading}
                            onClick={() => handleSelectPhotoMultiplier(mult)}
                            className="mf-press mf-chip flex-1 px-0 nums disabled:opacity-50"
                          >
                            {mult}×
                          </button>
                        ))}
                      </div>
                      {photoExplanation && (
                        <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{photoExplanation}</p>
                      )}
                      <ParsedItems
                        items={scaledPhotoItems}
                        editingIdx={editingPhotoIdx}
                        onEdit={setEditingPhotoIdx}
                        onChange={handleUpdatePhotoItem}
                        onRemove={handleRemovePhotoItem}
                        nameLabel="Detected item name"
                        disabled={photoLoading}
                      />
                    </div>
                  )}

                  {photoCompressed && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleRefinePhotoWithPrompt();
                      }}
                    >
                      <label htmlFor="photo-context" className="block mb-1.5 text-[0.875rem] text-ink-dim">
                        Something Coach should know?
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="photo-context"
                          type="text"
                          value={photoContextPrompt}
                          onChange={(e) => setPhotoContextPrompt(e.target.value)}
                          placeholder="Low-fat paneer, 1 tsp oil"
                          className="mf-field flex-1 min-w-0"
                        />
                        <button
                          type="submit"
                          disabled={photoLoading || !photoContextPrompt.trim()}
                          className="mf-press mf-chip min-h-12 disabled:opacity-50"
                        >
                          Try again
                        </button>
                      </div>
                    </form>
                  )}

                  {photoItems.length > 0 && (
                    <div>
                      {photoScore && (
                        <FoldRow
                          title="How it fits your day"
                          value={`${Number.isFinite(photoScore.score) ? photoScore.score : 70} of 100`}
                        >
                          <div className="space-y-2.5 text-[0.9375rem] text-ink-soft leading-[1.45]">
                            <p>{photoScore.why}</p>
                            {(Array.isArray(photoScore.highlights) ? photoScore.highlights : []).map((h, i) => (
                              <p key={`h${i}`} className="flex gap-2.5 text-ink">
                                <span aria-hidden="true" className="w-1 rounded-full bg-carbs shrink-0" />
                                {h}
                              </p>
                            ))}
                            {(Array.isArray(photoScore.watchouts) ? photoScore.watchouts : []).map((w, i) => (
                              <p key={`w${i}`} className="flex gap-2.5">
                                <span aria-hidden="true" className="w-1 rounded-full bg-fat shrink-0" />
                                {w}
                              </p>
                            ))}
                          </div>
                        </FoldRow>
                      )}
                      <FoldRow title="Vitamins and minerals">
                        <dl className="divide-y divide-ink/10 text-[0.9375rem]">
                          {[
                            ['Fiber', `${livePhotoFacts.fiberG} g`],
                            ['Sugar', `${livePhotoFacts.sugarG} g`],
                            ['Saturated fat', `${livePhotoFacts.saturatedFatG} g`],
                            ['Sodium', `${livePhotoFacts.sodiumMg} mg`],
                            ['Potassium', `${livePhotoFacts.potassiumMg} mg`],
                            ['Calcium', `${livePhotoFacts.calciumMg} mg`],
                            ['Iron', `${livePhotoFacts.ironMg} mg`],
                            ['Magnesium', `${livePhotoFacts.magnesiumMg} mg`],
                            ['Vitamin D', `${livePhotoFacts.vitaminDMcg} mcg`],
                            ['Vitamin B12', `${livePhotoFacts.vitaminB12Mcg} mcg`],
                            ['Vitamin C', `${livePhotoFacts.vitaminCMg} mg`],
                            ['Zinc', `${livePhotoFacts.zincMg} mg`],
                            ['Omega-3 ALA', `${livePhotoFacts.omega3G} g`],
                          ].map(([label, val]) => (
                            <div key={label} className="flex justify-between py-2.5">
                              <dt className="text-ink-dim">{label}</dt>
                              <dd className="nums font-semibold text-ink">{val}</dd>
                            </div>
                          ))}
                        </dl>
                      </FoldRow>
                    </div>
                  )}

                  {photoSummary && photoItems.length === 0 && !photoLoading && (
                    <p className="text-[0.9375rem] text-ink-dim">{photoSummary}</p>
                  )}

                  {photoItems.length > 0 && photoPreviewButton}

                  {photoPreview && (
                    <div className="flex gap-2">
                      <PhotoInput
                        label="Retake photo"
                        disabled={photoLoading}
                        onChange={handlePhotoUpload}
                        className="mf-chip flex-1 min-h-12"
                      />
                      <button type="button" onClick={resetPhotoState} className="mf-press mf-chip flex-1 min-h-12">
                        Remove photo
                      </button>
                    </div>
                  )}
                </div>
              )}

              {tab === 'recipe' && (
                <div className="space-y-9">
                  {ownRecipes.shown.length > 0 && (
                    <section aria-label="Your recipes">
                      <h2 className="mf-bed-title">Your recipes</h2>
                      <div className="mt-1 divide-y divide-ink/10">
                        {ownRecipes.shown.map((rec) => (
                          <div key={rec.id} className={ownRecipes.fold(rec.id)} inert={ownRecipes.isClosing(rec.id)}>
                          <div className="py-3 flex items-center gap-2">
                            <CoreSample
                              item={{
                                calories: rec.caloriesPerServing,
                                proteinG: rec.proteinPerServing,
                                carbsG: rec.carbsPerServing,
                                fatG: rec.fatPerServing,
                              }}
                            />
                            <div className="min-w-0 flex-1 pl-1">
                              <div className="text-[1rem] font-semibold text-ink leading-snug">{rec.name}</div>
                              <div className="mt-0.5 text-[0.875rem] nums text-ink-dim">
                                {rec.caloriesPerServing} calories a serving
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleEditRecipe(rec)}
                              aria-label={`Edit recipe ${rec.name}`}
                              className="mf-press mf-chip mf-chip-icon"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteOwnRecipe(rec);
                                if (editingRecipeId === rec.id) resetRecipeForm();
                              }}
                              aria-label={`Delete recipe ${rec.name}`}
                              className="mf-press mf-chip mf-chip-icon"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                explodeRecipeToMealEntries(rec, 1, mealSlot, loggedHour).forEach((m) =>
                                  addMealEntry(selectedDate, m)
                                );
                                onClose();
                              }}
                              aria-label={`Log ${rec.name}`}
                              className="mf-press mf-chip mf-chip-icon"
                            >
                              <Plus className="w-[18px] h-[18px]" />
                            </button>
                          </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <section aria-label="Recipe" className="space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="mf-bed-title">{editingRecipeId ? 'Edit recipe' : 'New recipe'}</h2>
                      {editingRecipeId && (
                        <button type="button" onClick={resetRecipeForm} className="mf-press mf-chip">
                          Cancel
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-[1fr_96px] big:grid-cols-1 gap-3">
                      <label>
                        <span className="block mb-1.5 text-[0.875rem] text-ink-dim">Name</span>
                        <input
                          type="text"
                          placeholder="Paneer rice bowl"
                          aria-label="Recipe name"
                          value={recipeName}
                          onChange={(e) => setRecipeName(e.target.value)}
                          className="mf-field w-full"
                        />
                      </label>
                      <label>
                        <span className="block mb-1.5 text-[0.875rem] text-ink-dim">Servings</span>
                        <input
                          type="number"
                          min={1}
                          aria-label="Recipe servings"
                          value={recipeServings}
                          onChange={(e) => setRecipeServings(Math.max(1, Number(e.target.value)))}
                          className="mf-field w-full nums"
                        />
                      </label>
                    </div>
                    <div>
                      <label htmlFor="recipe-ingredients" className="block mb-1.5 text-[0.875rem] text-ink-dim">
                        What goes in it
                      </label>
                      <textarea
                        id="recipe-ingredients"
                        rows={3}
                        placeholder="200g paneer, 150g spinach, 200g basmati rice"
                        value={recipeText}
                        onChange={(e) => setRecipeText(e.target.value)}
                        className="mf-field w-full"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={recipeLoading || !recipeText.trim()}
                      onClick={() => void handleParseRecipe()}
                      className={`mf-press w-full min-h-12 ${
                        recipeIngredients.length > 0 ? 'mf-chip disabled:opacity-50' : 'mf-btn-white'
                      }`}
                    >
                      {recipeLoading && <StackingMark className="w-4 mr-2 align-middle" />}
                      {recipeLoading ? 'Working it out' : 'Find the ingredients'}
                    </button>

                    {recipeError && (
                      <AiErrorBanner
                        compact
                        message={recipeError}
                        onRetry={() => void handleParseRecipe()}
                        retrying={recipeLoading}
                      />
                    )}
                    {recipeNotice && <p className="text-[0.9375rem] text-ink-dim leading-snug">{recipeNotice}</p>}

                    {recipeIngredients.length > 0 && (
                      <div className="space-y-4 mf-settle-in">
                        <div className="divide-y divide-ink/10">
                          {recipeIngredients.map((ing, idx) => (
                            <div key={`${ing.foodId}_${idx}`} className="py-3 flex items-center gap-2">
                              <CoreSample item={ing} />
                              <div className="min-w-0 flex-1 pl-1">
                                <div className="text-[1rem] font-semibold text-ink leading-snug">{ing.name}</div>
                                <div className="mt-0.5 text-[0.875rem] nums text-ink-dim">{ing.calories} calories</div>
                              </div>
                              <ClearableNumberInput
                                min={1}
                                integer
                                emptyFallback={1}
                                aria-label={`${ing.name} grams`}
                                value={ing.grams}
                                onValueChange={(nextVal) => handleUpdateRecipeIngredientGrams(idx, nextVal)}
                                className="mf-field !px-1.5 w-[72px] nums text-center"
                              />
                              <button
                                type="button"
                                onClick={() => setRecipeIngredients((prev) => prev.filter((_, i) => i !== idx))}
                                aria-label={`Remove ingredient ${ing.name}`}
                                className="mf-press mf-chip mf-chip-icon"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={!recipeName.trim()}
                            onClick={() => handleSaveRecipe(false)}
                            className="mf-press mf-chip min-h-[52px] flex-1 disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={!recipeName.trim()}
                            onClick={() => handleSaveRecipe(true)}
                            className="mf-press mf-btn-white min-h-[52px] flex-[2]"
                          >
                            Save and log a serving
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {tab === 'custom' && (
                <div className="space-y-9">
                  <form onSubmit={(e) => handleCreateCustomFood(e, true)} className="space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="mf-bed-title">{editingCustomFoodId ? 'Edit your food' : 'Your own food'}</h2>
                      {editingCustomFoodId && (
                        <button type="button" onClick={resetCustomFoodForm} className="mf-press mf-chip">
                          Cancel
                        </button>
                      )}
                    </div>

                    <LabelledField id="custom-food-name" label="Name">
                      <input
                        id="custom-food-name"
                        type="text"
                        required
                        placeholder="Homemade paneer bhurji"
                        value={customFoodName}
                        onChange={(e) => setCustomFoodName(e.target.value)}
                        className="mf-field w-full"
                      />
                    </LabelledField>

                    <div className="grid grid-cols-2 big:grid-cols-1 gap-3">
                      <LabelledField id="custom-food-serving-g" label="Serving (g)">
                        <ClearableNumberInput
                          id="custom-food-serving-g"
                          min={1}
                          max={2000}
                          emptyFallback={100}
                          integer
                          value={customServingG}
                          onValueChange={(nextG) => {
                            setCustomServingG(nextG);
                            if (!customServingLabelDirty) {
                              setCustomServingLabel(`1 serving (${nextG}g)`);
                            }
                          }}
                          className="mf-field w-full nums"
                        />
                      </LabelledField>
                      <LabelledField id="custom-food-serving-label" label="Called">
                        <input
                          id="custom-food-serving-label"
                          type="text"
                          placeholder="1 bowl (150g)"
                          value={customServingLabel}
                          onChange={(e) => {
                            setCustomServingLabel(e.target.value);
                            setCustomServingLabelDirty(e.target.value.trim().length > 0);
                          }}
                          className="mf-field w-full"
                        />
                      </LabelledField>
                    </div>

                    <div>
                      <h3 className="mb-3 text-[1rem] font-semibold text-ink">In one serving</h3>
                      <FoodCore calories={customKcal} proteinG={customP} fatG={customF} carbsG={customC} compact />
                      <div className="mt-4 grid grid-cols-3 big:grid-cols-1 gap-3">
                        {(
                          [
                            ['Calories', customKcal, setCustomKcal],
                            ['Protein', customP, setCustomP],
                            ['Fat', customF, setCustomF],
                            ['Carbs', customC, setCustomC],
                            ['Fiber', customFiber, setCustomFiber],
                          ] as const
                        ).map(([label, value, set]) => (
                          <label key={label}>
                            <span className="block mb-1.5 text-[0.875rem] text-ink-dim">{label}</span>
                            <ClearableNumberInput
                              min={0}
                              emptyFallback={0}
                              step="any"
                              aria-label={label}
                              value={value}
                              onValueChange={(nextVal) => set(nextVal)}
                              className="mf-field w-full nums"
                            />
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 big:grid-cols-1 gap-3">
                      <LabelledField id="custom-food-brand" label="Brand (optional)">
                        <input
                          id="custom-food-brand"
                          type="text"
                          value={customBrand}
                          onChange={(e) => setCustomBrand(e.target.value)}
                          className="mf-field w-full"
                        />
                      </LabelledField>
                      <LabelledField id="custom-food-barcode" label="Barcode (optional)">
                        <input
                          id="custom-food-barcode"
                          type="text"
                          inputMode="numeric"
                          value={customBarcode}
                          onChange={(e) => setCustomBarcode(e.target.value)}
                          className="mf-field w-full nums"
                        />
                      </LabelledField>
                    </div>

                    <Row
                      title="No meat, fish or eggs"
                      detail="Dairy is fine"
                      action={
                        <InvertedToggleSwitch
                          checked={customLactoVeg}
                          label="No meat, fish or eggs"
                          onChange={() => setCustomLactoVeg((v) => !v)}
                        />
                      }
                    />

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleCreateCustomFood(e, false)}
                        disabled={!customFoodName.trim()}
                        className="mf-press mf-chip min-h-[52px] flex-1 disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="submit"
                        disabled={!customFoodName.trim()}
                        className="mf-press mf-btn-white min-h-[52px] flex-[2]"
                      >
                        Save and log it
                      </button>
                    </div>
                  </form>

                  {ownFoods.shown.length > 0 && (
                    <section aria-label="Foods you added">
                      <h2 className="mf-bed-title">Foods you added</h2>
                      <div className="mt-1 divide-y divide-ink/10">
                        {ownFoods.shown.map((food) => (
                          <div key={food.id} className={ownFoods.fold(food.id)} inert={ownFoods.isClosing(food.id)}>
                          <FoodRow
                            food={food}
                            onOpen={() => handleSelectFood(food)}
                            onAdd={() => quickLogFood(food, food.servingSizeG, food.servingLabel)}
                            addLabel={`Log ${food.name}`}
                          >
                            <button
                              type="button"
                              onClick={() => handleEditCustomFood(food)}
                              aria-label={`Edit custom food ${food.name}`}
                              className="mf-press mf-chip mf-chip-icon"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                deleteOwnFood(food);
                                if (editingCustomFoodId === food.id) resetCustomFoodForm();
                              }}
                              aria-label={`Delete custom food ${food.name}`}
                              className="mf-press mf-chip mf-chip-icon"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </FoodRow>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {tab === 'quick_add' && (
                <div className="space-y-9">
                  <section aria-label="Quick add" className="space-y-6">
                    <FoodCore calories={qaKcal} proteinG={qaP} fatG={qaF} carbsG={qaC} />
                    <LabelledField id="quick-add-label" label="Name">
                      <input
                        id="quick-add-label"
                        type="text"
                        value={qaLabel}
                        onChange={(e) => setQaLabel(e.target.value)}
                        className="mf-field w-full"
                      />
                    </LabelledField>
                    <div className="grid grid-cols-2 big:grid-cols-1 gap-x-3 gap-y-4 [&_.inline-flex]:w-full">
                      <NumericKeypadStepper label="Calories" value={qaKcal} onChange={setQaKcal} step={25} compact decimals={0} />
                      <NumericKeypadStepper label="Protein (g)" value={qaP} onChange={setQaP} step={5} compact decimals={0} />
                      <NumericKeypadStepper label="Fat (g)" value={qaF} onChange={setQaF} step={2} compact decimals={0} />
                      <NumericKeypadStepper label="Carbs (g)" value={qaC} onChange={setQaC} step={5} compact decimals={0} />
                    </div>
                  </section>

                  <section aria-label="Whole day">
                    <h2 className="mf-bed-title">Only know the day’s total?</h2>
                    <p className="mt-1.5 text-[0.9375rem] text-ink-dim leading-snug">
                      Use one number for the whole day instead of single foods.
                    </p>
                    <div className="mt-4 flex gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label="Calories for the whole day"
                        placeholder="2400"
                        value={dayEstKcal}
                        onChange={(e) => setDayEstKcal(e.target.value)}
                        className="mf-field flex-1 min-w-0 nums"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const n = parseInt(dayEstKcal, 10);
                          setDayQuickEstimate(selectedDate, Number.isFinite(n) && n > 0 ? n : undefined);
                          onClose();
                        }}
                        className="mf-press mf-chip min-h-12"
                      >
                        Save total
                      </button>
                    </div>
                  </section>
                </div>
              )}
            </>
          )}
        </div>

        {/* The one main action, always in reach of a thumb */}
        {hasFooter && (
        <div className="relative px-5 pt-3 pb-4 bg-surface-1 pb-safe shrink-0">
          {quickLogToast && (
            <div
              role="status"
              aria-live="polite"
              className="absolute left-5 right-5 bottom-full mb-2 h-12 px-4 rounded-full bg-ink text-on-ink text-[0.9375rem] font-semibold flex items-center gap-2 mf-settle-in"
            >
              <Check className="w-4 h-4 shrink-0 stroke-[2.5]" aria-hidden="true" />
              <span className="truncate">{quickLogToast}</span>
            </div>
          )}
          {selectedFood ? (
            <button
              type="button"
              onClick={handleLogSelectedFood}
              className="mf-press mf-btn-white w-full min-h-[52px]"
            >
              Add to {(MEAL_LABELS[mealSlot] ?? 'your day').toLowerCase()}
            </button>
          ) : tab === 'search' ? (
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-[18px] h-[18px] text-ink-dim absolute left-4 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Search for a food"
                  placeholder="Search for a food"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="mf-field w-full !pl-11"
                />
              </div>
              <button
                type="button"
                onClick={onClose}
                className={`mf-press min-h-12 px-5 ${sessionLoggedCount > 0 ? 'mf-btn-white' : 'mf-chip'}`}
              >
                Done
              </button>
            </div>
          ) : tab === 'quick_add' ? (
            <button
              type="button"
              onClick={() => {
                addQuickAddEntry(selectedDate, {
                  id: `qa_${Date.now()}`,
                  label: qaLabel.trim() || 'Quick add',
                  timestamp: Date.now(),
                  loggedHour,
                  calories: qaKcal,
                  proteinG: qaP,
                  carbsG: qaC,
                  fatG: qaF,
                });
                onClose();
              }}
              className="mf-press mf-btn-white w-full min-h-[52px]"
            >
              Add {qaKcal.toLocaleString('en-US')} calories
            </button>
          ) : showingPhotoResult ? (
            <button
              type="button"
              disabled={photoLoading}
              onClick={handleCommitPhotoItems}
              className="mf-press mf-btn-white w-full min-h-[52px]"
            >
              {photoLoading && <StackingMark className="w-4 mr-2 align-middle" />}
              {photoLoading ? 'Working it out' : `Log ${livePhotoFacts.calories} calories`}
            </button>
          ) : tab === 'ai_text' && aiParsed.length > 0 ? (
            <button
              type="button"
              onClick={() => handleCommitParsedItems(aiParsed)}
              className="mf-press mf-btn-white w-full min-h-[52px]"
            >
              {aiParsed.length === 1 ? 'Log this food' : `Log all ${aiParsed.length} foods`}
            </button>
          ) : (
            <button type="button" onClick={onClose} className="mf-press mf-btn-white w-full min-h-[52px]">
              Done
            </button>
          )}
        </div>
        )}
      </>
  );
  // On its way out it shows what was last on screen, though the forms behind it are cleared
  if (open) lastSheetRef.current = sheet;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center ${closing ? 'pointer-events-none' : ''}`}
      onClick={closing ? undefined : onClose}
      role={closing ? undefined : 'dialog'}
      aria-modal={closing ? undefined : 'true'}
      aria-hidden={closing || undefined}
      inert={closing}
      aria-label="Add food"
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-shade/75 backdrop-blur-sm ${closing ? 'mf-backdrop-out' : 'mf-backdrop-in'}`}
      />
      <div
        ref={sheetDialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[430px] h-[94dvh] flex flex-col bg-surface-1 focus:outline-none ${
          closing ? 'mf-sheet-exit' : 'animate-sheet-up'
        }`}
      >
        {lastSheetRef.current}
      </div>

      {!closing && photoZoomOpen && photoPreview && (
        <div
          className="fixed inset-0 z-[60] bg-shade/95 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Full photo preview"
          onClick={(e) => {
            e.stopPropagation();
            setPhotoZoomOpen(false);
          }}
        >
          <button
            type="button"
            aria-label="Close photo preview"
            onClick={(e) => {
              e.stopPropagation();
              setPhotoZoomOpen(false);
            }}
            className="mf-press mf-chip mf-chip-icon absolute top-4 right-4"
          >
            <X className="w-[18px] h-[18px]" />
          </button>
          <img
            src={photoPreview}
            alt={photoMealTitle || 'Scanned photo'}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85dvh] object-contain rounded-[20px]"
          />
        </div>
      )}
    </div>
  );
};
