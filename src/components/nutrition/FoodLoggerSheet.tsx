import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  BookOpen,
  Camera,
  Check,
  FileText,
  Flame,
  Maximize2,
  Pencil,
  Plus,
  PlusCircle,
  Rocket,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { ClearableNumberInput } from '@/components/ui/ClearableNumberInput';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useModalFocusTrap } from '@/components/ui/useModalFocusTrap';
import { BarcodeScanner } from '@/components/nutrition/BarcodeScanner';
import { computeNextTabIndex } from '@/utils/a11y';
import { useAppStore } from '@/store/useAppStore';
import { useBuddyStore } from '@/store/useBuddyStore';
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

/**
 * Exact MacroFactor Food Logger Sheet (Screenshot 27):
 * - Floating top pill bar: circular X, time pill (7 PM), blue-progress calorie pill (635 / 2310)
 * - Underlined horizontal tab bar: Scan | Search | AI | Quick Add | Recipes | Custom | Photo
 * - User-pinned Favorites & Recent/Frequent strips + Latest list with Star pin & '+' buttons
 * - Bottom pinned search bar + pure-white "Log Foods" CTA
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
  const addMealEntry = useAppStore((s) => s.addMealEntry);
  const addQuickAddEntry = useAppStore((s) => s.addQuickAddEntry);
  const setDayQuickEstimate = useAppStore((s) => s.setDayQuickEstimate);
  const saveCustomFood = useAppStore((s) => s.saveCustomFood);
  const deleteCustomFood = useAppStore((s) => s.deleteCustomFood);
  const saveCustomRecipe = useAppStore((s) => s.saveCustomRecipe);
  const deleteCustomRecipe = useAppStore((s) => s.deleteCustomRecipe);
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
  const [qaLabel, setQaLabel] = useState('Quick-Add Meal');
  const [qaKcal, setQaKcal] = useState(350);
  const [qaP, setQaP] = useState(28);
  const [qaC, setQaC] = useState(35);
  const [qaF, setQaF] = useState(10);
  const storedDayEst = dailyLogs[selectedDate]?.dayQuickEstimateKcal;
  const [dayEstKcal, setDayEstKcal] = useState<string>(storedDayEst ? String(storedDayEst) : '');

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
      setLoggedHour(new Date().getHours());
    } else {
      resetPhotoState();
    }
  }, [open, initialTab, initialPhotoMode, selectedDate]);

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

  if (!open || !userDoc) return null;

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
            ? 'Parsed with Gemini Nutrition AI.'
            : 'Showing local 84-micronutrient fallback estimate.')
      );
    } catch {
      setAiTextError('Nutrition & Photo AI key failed unexpectedly. Tap Retry.');
    } finally {
      setAiTextLoading(false);
    }
  };

  const handleCommitParsedItems = (items: ParsedMealItem[]) => {
    const valid = items.filter((it) => it && it.food && Number.isFinite(it.grams) && it.grams > 0);
    valid.forEach((it) => quickLogFood(it.food, it.grams));
    if (valid.length > 0) {
      useBuddyStore
        .getState()
        .announce(
          valid.length === 1
            ? `Logged ${valid[0].food.name}!`
            : `Logged ${valid.length} items!`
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
    useBuddyStore
      .getState()
      .announce(entries.length === 1 ? `Logged ${label}!` : `Logged ${label} (${entries.length} items)!`);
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
        detail || 'Could not process this image file. Try a JPEG, PNG, or WebP photo.'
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
      setPhotoError('Nutrition & Photo AI key failed while refining this photo. Tap Retry.');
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
        setRecipeError('No ingredients could be matched. Try listing amounts like "200g paneer, 150g rice".');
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

  const tabs: { id: LoggerTab; label: string; icon: React.ElementType }[] = [
    { id: 'barcode', label: 'Scan', icon: Barcode },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'ai_text', label: 'AI', icon: Sparkles },
    { id: 'quick_add', label: 'Quick Add', icon: Rocket },
    { id: 'recipe', label: 'Recipes', icon: BookOpen },
    { id: 'custom', label: 'Custom', icon: PlusCircle },
    { id: 'ai_photo', label: 'Photo', icon: Camera },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Food Logger"
    >
      <div
        ref={sheetDialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] h-[94dvh] flex flex-col animate-sheet-up focus:outline-none"
      >
        {/* MacroFactor Floating Top Pill Bar (Screenshot 27) */}
        <div className="px-3.5 pb-3 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close food logger"
            className="w-10 h-10 rounded-full bg-[#2B2B2B] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <select
            aria-label="Log Hour"
            value={loggedHour}
            onChange={(e) => setLoggedHour(Number(e.target.value))}
            className="h-10 px-3.5 rounded-full bg-[#2B2B2B] text-white tabular-telemetry text-[13px] font-medium cursor-pointer"
          >
            {Array.from({ length: 24 }).map((_, h) => (
              <option key={h} value={h}>
                {formatHourLabel(h)}
              </option>
            ))}
          </select>

          {/* Blue-Accented Calorie Progress Pill (Screenshot 27) */}
          <div className="h-10 px-4 rounded-full bg-[var(--bg-canvas)] border-2 border-[#5B9DF9] flex items-center gap-1 tabular-telemetry text-[13px] font-semibold text-white">
            <span>{consumedKcal}</span>
            <span className="text-[#8E8E8E]">/</span>
            <span>{targets.calories}</span>
          </div>

          <div className="h-10 px-3 rounded-full bg-[#2B2B2B] text-white tabular-telemetry text-[12px] flex items-center gap-1.5">
            <UtensilsCrossed className="w-3.5 h-3.5 text-[#B0B0B0]" aria-hidden="true" />
            <span>+{sessionLoggedCount}</span>
          </div>
        </div>

        {/* Main Rounded Charcoal Sheet (#1B1B1B) */}
        <div className="flex-1 bg-[#1B1B1B] rounded-t-[24px] border-t border-x border-[#2A2A2A] flex flex-col overflow-hidden">
          <div className="flex justify-center pt-2 pb-1">
            <div className="w-9 h-1 rounded-full bg-[#444444]" />
          </div>

          {/* MacroFactor Underlined Horizontal Tab Strip (Screenshot 27) */}
          <div
            role="tablist"
            aria-label="Food logging modes"
            className="flex items-center overflow-x-auto no-scrollbar border-b border-[var(--border-hairline)] px-2 shrink-0"
          >
            {tabs.map((t, idx) => {
              const active = tab === t.id;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => {
                    const nextIdx = computeNextTabIndex(idx, tabs.length, e.key);
                    if (nextIdx === null) return;
                    e.preventDefault();
                    const nextTab = tabs[nextIdx];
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
                  className={`shrink-0 px-3.5 py-3 text-[13px] font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-white text-white font-semibold'
                      : 'border-transparent text-[#B0B0B0] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {/* Meal Slot Chips */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="Meal slot">
              {(['breakfast', 'lunch', 'dinner', 'peri_workout', 'snack'] as const).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={mealSlot === slot}
                  onClick={() => setMealSlot(slot)}
                  className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-full text-[13px] capitalize cursor-pointer ${
                    mealSlot === slot
                      ? 'bg-white text-[#121212] font-semibold'
                      : 'bg-[#262626] text-[#B0B0B0]'
                  }`}
                >
                  {slot.replace('_', ' ')}
                </button>
              ))}
            </div>

            {selectedFood ? (() => {
              const unitOptions = getServingUnitsForFood(selectedFood);
              const activeUnit = unitOptions.find((u) => u.id === servingUnit) || unitOptions[0];
              const computedGrams = servingQuantityToGrams(
                servingQty,
                servingUnit,
                selectedFood.servingSizeG || 100
              );
              const previewLabel = formatServingLabel(
                servingQty,
                servingUnit,
                computedGrams,
                selectedFood.servingLabel
              );
              const isFav = favoriteFoodIds.includes(selectedFood.id);

              return (
                <div className="p-4 rounded-2xl bg-[#222222] border-2 border-white space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[16px] font-semibold text-white">{selectedFood.name}</div>
                      <div className="text-[12px] text-[#B0B0B0]">
                        {selectedFood.source.replace(/_/g, ' ')} • Default {selectedFood.servingLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFavoriteFood(selectedFood.id)}
                        aria-label={isFav ? `Unpin ${selectedFood.name}` : `Pin ${selectedFood.name} to favorites`}
                        aria-pressed={isFav}
                        className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${isFav ? 'text-[#F8D053] fill-[#F8D053]' : 'text-[#B0B0B0]'}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedFood(null)}
                        className="min-h-[36px] px-2.5 text-[13px] text-[#B0B0B0] hover:text-white cursor-pointer"
                      >
                        Back
                      </button>
                    </div>
                  </div>

                  {/* Multi-unit serving pills */}
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {unitOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const nextQty = gramsToServingQuantity(
                            computedGrams,
                            opt.id,
                            selectedFood.servingSizeG || 100
                          );
                          setServingUnit(opt.id);
                          setServingQty(nextQty);
                        }}
                        className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-full text-[13px] font-medium cursor-pointer transition-colors ${
                          servingUnit === opt.id
                            ? 'bg-white text-[#121212] font-semibold'
                            : 'bg-[#2B2B2B] text-[#B0B0B0] hover:text-white'
                        }`}
                      >
                        {opt.shortLabel}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5">
                    <NumericKeypadStepper
                      label={`PORTION (${activeUnit.shortLabel.toUpperCase()})`}
                      value={servingQty}
                      onChange={setServingQty}
                      step={activeUnit.step}
                      min={activeUnit.decimals === 0 ? 1 : 0.1}
                      max={activeUnit.id === 'g' ? 2000 : 100}
                      unit={activeUnit.shortLabel}
                      decimals={activeUnit.decimals}
                    />
                    <div className="text-[12px] tabular-telemetry text-[#B0B0B0] px-0.5">
                      Logs as <strong className="text-white">{previewLabel}</strong> ({computedGrams}g)
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center tabular-telemetry">
                    {[
                      { l: 'KCAL', v: Math.round((selectedFood.caloriesPer100g * computedGrams) / 100), c: '#5B9DF9' },
                      { l: 'PRO', v: `${Math.round((selectedFood.proteinPer100g * computedGrams) / 10) / 10}g`, c: '#F5805B' },
                      { l: 'FAT', v: `${Math.round((selectedFood.fatPer100g * computedGrams) / 10) / 10}g`, c: '#F8D053' },
                      { l: 'CARB', v: `${Math.round((selectedFood.carbsPer100g * computedGrams) / 10) / 10}g`, c: '#50B87F' },
                    ].map((m) => (
                      <div key={m.l} className="py-2 rounded-xl bg-[#181818]">
                        <div className="text-[12px] text-[#8E8E8E]">{m.l}</div>
                        <div className="text-[14px] font-bold" style={{ color: m.c }}>
                          {m.v}
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleLogSelectedFood}
                    className="w-full h-11 mf-btn-white text-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Add to Food Log</span>
                  </button>
                </div>
              );
            })() : (
              <>
                {tab === 'search' && (
                  <div className="space-y-4">
                    {/* Pinned Favorites Horizontal Strip */}
                    {!query && (
                      <div className="space-y-3">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[14px] font-semibold text-white">Favorites</span>
                            <span className="text-[12px] text-[#B0B0B0]">
                              Tap ★ on any food to pin
                            </span>
                          </div>
                          {recentAndFavs.favorites.length === 0 ? (
                            <div className="px-3 py-2.5 rounded-xl bg-[#222222] border border-[#2A2A2A] text-[12px] text-[#B0B0B0]">
                              No pinned favorites yet. Tap the star icon beside any food below to keep it here.
                            </div>
                          ) : (
                            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                              {recentAndFavs.favorites.map((f) => (
                                <button
                                  key={f.id}
                                  type="button"
                                  onClick={() => quickLogFood(f)}
                                  className="shrink-0 max-w-[140px] px-3 py-2 min-h-[36px] rounded-xl bg-[#262626] hover:bg-[#343434] border border-[#343434] text-left cursor-pointer transition-colors"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <Star className="w-3.5 h-3.5 text-[#F8D053] fill-[#F8D053] shrink-0" />
                                    <span className="text-[12.5px] font-medium text-white truncate">
                                      {f.name}
                                    </span>
                                  </div>
                                  <div className="text-[12px] tabular-telemetry text-[#B0B0B0] mt-0.5">
                                    {Math.round((f.caloriesPer100g * f.servingSizeG) / 100)} kcal
                                  </div>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {recentAndFavs.recents.length > 0 && (
                          <div>
                            <div className="text-[14px] font-semibold text-white mb-2">
                              Recent &amp; Frequent
                            </div>
                            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                              {recentAndFavs.recents.map((item) => (
                                <button
                                  key={item.food.id}
                                  type="button"
                                  onClick={() => quickLogFood(item.food)}
                                  className="shrink-0 max-w-[155px] px-3 py-2 min-h-[36px] rounded-xl bg-[#222222] hover:bg-[#2B2B2B] border border-[#2A2A2A] text-left cursor-pointer transition-colors"
                                >
                                  <div className="text-[12.5px] font-medium text-white truncate">
                                    {item.food.name}
                                  </div>
                                  <div className="text-[12px] tabular-telemetry text-[#B0B0B0] mt-0.5">
                                    {item.count}× logged •{' '}
                                    {Math.round((item.food.caloriesPer100g * item.food.servingSizeG) / 100)} kcal
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Latest / Search Results List */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[14px] font-semibold text-white">
                          {query ? 'Search Results' : 'Whole Foods & Saved Recipes'}
                        </span>
                        {searchingUsda && (
                          <span className="text-[12px] text-[#5B9DF9]">Searching USDA...</span>
                        )}
                      </div>
                      {remoteNotice && (
                        <div className="text-[12px] text-[#B0B0B0] mb-2">{remoteNotice}</div>
                      )}

                      <div className="divide-y divide-[#2A2A2A]">
                        {[...localResults, ...remoteResults].map((food) => {
                          const kcal = Math.round((food.caloriesPer100g * food.servingSizeG) / 100);
                          const p = Math.round((food.proteinPer100g * food.servingSizeG) / 100);
                          const f = Math.round((food.fatPer100g * food.servingSizeG) / 100);
                          const c = Math.round((food.carbsPer100g * food.servingSizeG) / 100);
                          const isFav = favoriteFoodIds.includes(food.id);
                          return (
                            <div
                              key={food.id}
                              className="py-3 flex items-center justify-between gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectFood(food)}
                                className="flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <div className="text-[14px] font-medium text-white truncate">
                                  {food.name}
                                  {food.source === 'recipe' && (
                                    <span className="ml-1.5 text-[12px] text-[#A882F6]">
                                      • Recipe
                                    </span>
                                  )}
                                </div>
                                <div className="text-[12px] tabular-telemetry text-[#B0B0B0] mt-0.5 flex items-center gap-1.5 flex-wrap">
                                  <span className="inline-flex items-center gap-0.5 text-[#DCDCDC]">
                                    {kcal}
                                    <Flame className="w-3 h-3" />
                                  </span>
                                  <span>{p}P</span>
                                  <span>{f}F</span>
                                  <span>{c}C</span>
                                  <span>• {food.servingLabel}</span>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleFavoriteFood(food.id)}
                                aria-label={isFav ? `Unpin ${food.name}` : `Pin ${food.name} to favorites`}
                                aria-pressed={isFav}
                                className="w-9 h-9 rounded-full bg-[#222222] hover:bg-[#343434] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                              >
                                <Star
                                  className={`w-4 h-4 ${isFav ? 'text-[#F8D053] fill-[#F8D053]' : 'text-[#8E8E8E]'}`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => quickLogFood(food)}
                                aria-label={`Quick log ${food.name}`}
                                className="w-9 h-9 rounded-full bg-[var(--bg-surface-2)] hover:bg-white hover:text-[#121212] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}
                        {query.trim().length > 0 &&
                          !searchingUsda &&
                          localResults.length === 0 &&
                          remoteResults.length === 0 && (
                            <div className="py-8 px-4 text-center space-y-2.5">
                              <div className="text-[14px] font-medium text-[#DCDCDC]">
                                No foods match &ldquo;{query.trim()}&rdquo;
                              </div>
                              <p className="text-[12.5px] text-[#B0B0B0]">
                                Try a simpler term, scan a barcode, or create a custom entry.
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setCustomFoodName(query.trim());
                                  setTab('custom');
                                }}
                                className="min-h-[36px] px-4 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-white cursor-pointer"
                              >
                                Create Custom Food
                              </button>
                            </div>
                          )}
                      </div>
                    </div>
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
                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      aria-label="Describe your meal"
                      placeholder='Describe your meal, e.g. "200g Greek yogurt, 80g rolled oats, 1 banana, 150g low-fat paneer"'
                      value={aiText}
                      onChange={(e) => setAiText(e.target.value)}
                      className="w-full p-3.5 rounded-xl bg-[#262626] border border-[#343434] text-[13.5px] text-white"
                    />
                    <button
                      type="button"
                      disabled={aiTextLoading}
                      onClick={() => void handleParseAiText()}
                      className="w-full h-11 mf-btn-white text-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>{aiTextLoading ? 'Parsing...' : 'Parse Meal with AI'}</span>
                    </button>
                    {aiTextError && (
                      <AiErrorBanner
                        message={aiTextError}
                        onRetry={() => void handleParseAiText()}
                        retrying={aiTextLoading}
                      />
                    )}
                    {aiTextNotice && (
                      <div className="p-3 rounded-xl bg-[#163360] text-[12px] text-white">
                        {aiTextNotice}
                      </div>
                    )}
                    {aiParsed.length > 0 && (
                      <div className="space-y-2">
                        {aiParsed.map((it, i) => {
                          const mult = it.grams / 100;
                          const itemKcal = Math.round(it.food.caloriesPer100g * mult);
                          const itemP = Math.round(it.food.proteinPer100g * mult * 10) / 10;
                          const itemC = Math.round(it.food.carbsPer100g * mult * 10) / 10;
                          const itemF = Math.round(it.food.fatPer100g * mult * 10) / 10;
                          const isEditing = editingAiTextIdx === i;
                          return (
                            <div
                              key={`${it.food.id}_${i}`}
                              className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[13.5px] font-semibold text-white truncate">
                                    {it.food.name}
                                  </div>
                                  <div className="text-[12px] tabular-telemetry text-[#B0B0B0]">
                                    {it.grams}g • {itemKcal} kcal • {itemP}P / {itemF}F / {itemC}C
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => setEditingAiTextIdx(isEditing ? null : i)}
                                    className="px-3 py-1.5 min-h-[36px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] text-white inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>{isEditing ? 'Done' : 'Edit'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveAiTextItem(i)}
                                    aria-label={`Remove ${it.food.name}`}
                                    className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[#B0B0B0] hover:text-white flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {isEditing && (
                                <div className="pt-2 border-t border-[#2A2A2A] space-y-2">
                                  <input
                                    type="text"
                                    aria-label="Parsed item name"
                                    value={it.food.name}
                                    onChange={(e) => handleUpdateAiTextItem(i, { name: e.target.value })}
                                    className="w-full h-9 px-3 rounded-xl bg-[#1B1B1B] border border-[#343434] text-[12.5px] text-white"
                                  />
                                  <div className="grid grid-cols-3 gap-2 text-[12px]">
                                    {[
                                      { label: 'Grams', val: it.grams, key: 'grams' as const },
                                      { label: 'Kcal', val: itemKcal, key: 'kcal' as const },
                                      { label: 'Pro g', val: itemP, key: 'proteinG' as const },
                                      { label: 'Carb g', val: itemC, key: 'carbsG' as const },
                                      { label: 'Fat g', val: itemF, key: 'fatG' as const },
                                    ].map((field) => (
                                      <label key={field.key} className="block">
                                        <span className="text-[12px] text-[#8E8E8E] block mb-0.5">
                                          {field.label}
                                        </span>
                                        <ClearableNumberInput
                                          min={field.key === 'grams' ? 1 : 0}
                                          emptyFallback={field.key === 'grams' ? 1 : 0}
                                          step={field.key === 'grams' || field.key === 'kcal' ? 1 : 0.5}
                                          value={field.val}
                                          onValueChange={(nextVal) =>
                                            handleUpdateAiTextItem(i, {
                                              [field.key]: nextVal,
                                            })
                                          }
                                          className="w-full min-h-[36px] h-9 px-2.5 rounded-lg bg-[#1B1B1B] border border-[#343434] tabular-telemetry text-white text-[12.5px]"
                                        />
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => handleCommitParsedItems(aiParsed)}
                          className="w-full h-11 mf-btn-white text-[14px] cursor-pointer"
                        >
                          Log All {aiParsed.length} Items
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'ai_photo' && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        aria-pressed={photoMode === 'meal_photo'}
                        onClick={() => handleSwitchPhotoMode('meal_photo')}
                        className={`min-h-[44px] p-3 rounded-xl border text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                          photoMode === 'meal_photo'
                            ? 'border-2 border-white bg-[#2B2B2B] text-white'
                            : 'border-[#343434] bg-[#222222] text-[#B0B0B0] hover:text-white'
                        }`}
                      >
                        <Camera className="w-4 h-4" /> Meal Photo
                      </button>
                      <button
                        type="button"
                        aria-pressed={photoMode === 'nutrition_label'}
                        onClick={() => handleSwitchPhotoMode('nutrition_label')}
                        className={`min-h-[44px] p-3 rounded-xl border text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                          photoMode === 'nutrition_label'
                            ? 'border-2 border-white bg-[#2B2B2B] text-white'
                            : 'border-[#343434] bg-[#222222] text-[#B0B0B0] hover:text-white'
                        }`}
                      >
                        <FileText className="w-4 h-4" /> Label Scan
                      </button>
                    </div>

                    {!photoPreview && photoItems.length === 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        <label className="p-4 rounded-2xl border border-dashed border-[#444444] bg-[#222222] hover:bg-[#2B2B2B] focus-within:ring-2 focus-within:ring-white/60 text-center cursor-pointer transition-colors">
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            aria-label="Take Photo"
                            onChange={(e) => void handlePhotoUpload(e)}
                            className="sr-only"
                          />
                          <Camera className="w-5 h-5 text-white mx-auto mb-1.5" />
                          <div className="text-[13px] font-semibold text-white">
                            {photoLoading ? 'Analyzing...' : 'Take Photo'}
                          </div>
                          <div className="text-[12px] text-[#B0B0B0] mt-0.5">Use camera</div>
                        </label>
                        <label className="p-4 rounded-2xl border border-dashed border-[#444444] bg-[#222222] hover:bg-[#2B2B2B] focus-within:ring-2 focus-within:ring-white/60 text-center cursor-pointer transition-colors">
                          <input
                            type="file"
                            accept="image/*"
                            aria-label="Upload Image"
                            onChange={(e) => void handlePhotoUpload(e)}
                            className="sr-only"
                          />
                          <FileText className="w-5 h-5 text-[#5B9DF9] mx-auto mb-1.5" />
                          <div className="text-[13px] font-semibold text-white">
                            {photoLoading ? 'Analyzing...' : 'Upload Image'}
                          </div>
                          <div className="text-[12px] text-[#B0B0B0] mt-0.5">From library</div>
                        </label>
                      </div>
                    )}

                    {photoLoading && (
                      <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#2A2A2A] flex items-center gap-3 animate-pulse">
                        <div className="w-9 h-9 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
                          <Sparkles className="w-4 h-4 text-[#5B9DF9]" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-white">
                            {photoCompressed
                              ? 'Refining meal estimate...'
                              : photoMode === 'nutrition_label'
                                ? 'Reading nutrition label...'
                                : 'Analyzing meal photo...'}
                          </div>
                          <div className="text-[12px] text-[#B0B0B0]">
                            Estimating portions, macros, and micronutrients
                          </div>
                        </div>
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

                    {/* 1. Meal Header Card (Editable Title, Explanation & Portion Multiplier Chips) */}
                    {photoItems.length > 0 && (
                      <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3 mf-card-enter">
                        <div className="flex items-start gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                aria-label="Meal title"
                                value={photoMealTitle}
                                onChange={(e) => setPhotoMealTitle(e.target.value)}
                                placeholder={
                                  photoMode === 'nutrition_label' ? 'Scanned label' : 'Meal title'
                                }
                                className="flex-1 min-w-0 min-h-[36px] px-2 -ml-2 rounded-lg bg-transparent hover:bg-[#2B2B2B]/60 focus:bg-[#1B1B1B] focus:outline-none focus:ring-1 focus:ring-white/40 text-[18px] font-bold text-white leading-snug"
                              />
                              <Pencil className="w-4 h-4 text-[#8E8E8E] shrink-0" aria-hidden="true" />
                            </div>
                          </div>
                        </div>

                        {photoExplanation && (
                          <p className="text-[14px] text-[#DCDCDC] leading-[1.45]">
                            {photoExplanation}
                          </p>
                        )}

                        <div
                          className="flex items-center gap-1.5 flex-wrap pt-0.5"
                          role="group"
                          aria-label="Portion multiplier"
                        >
                          {[0.5, 1, 1.5, 2].map((mult) => {
                            const active = photoMultiplier === mult;
                            return (
                              <button
                                key={mult}
                                type="button"
                                aria-pressed={active}
                                disabled={photoLoading}
                                onClick={() => handleSelectPhotoMultiplier(mult)}
                                className={`min-h-[36px] px-3.5 rounded-full text-[13px] font-semibold tabular-telemetry transition-colors cursor-pointer disabled:opacity-50 ${
                                  active
                                    ? 'bg-white text-[#121212]'
                                    : 'bg-[#2B2B2B] text-[#B0B0B0] hover:text-white'
                                }`}
                              >
                                {mult}×
                              </button>
                            );
                          })}
                          <span className="ml-auto text-[12px] tabular-telemetry text-[#B0B0B0]">
                            {livePhotoFacts.calories} kcal • {scaledPhotoItems.reduce((s, it) => s + it.grams, 0)}g
                          </span>
                        </div>
                      </div>
                    )}

                    {/* 2. Plan Fit Score Card (compact, adherence-neutral) */}
                    {photoScore && photoItems.length > 0 && (() => {
                      const scoreVal = Number.isFinite(photoScore.score) ? photoScore.score : 70;
                      const highlights = Array.isArray(photoScore.highlights) ? photoScore.highlights : [];
                      const watchouts = Array.isArray(photoScore.watchouts) ? photoScore.watchouts : [];
                      const scoreColor =
                        scoreVal >= 82
                          ? '#50B87F'
                          : scoreVal >= 66
                            ? '#5B9DF9'
                            : scoreVal >= 48
                              ? '#F8D053'
                              : '#A882F6';
                      return (
                        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2.5 mf-card-enter">
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[12px] font-semibold text-[#B0B0B0]">
                                Plan Fit Score
                              </div>
                              <div className="text-[15.5px] font-bold text-white mt-0.5">
                                {photoScore.grade || 'Strong Fit'}
                              </div>
                            </div>
                            <div
                              className="w-13 h-13 rounded-2xl bg-[#181818] border-2 flex flex-col items-center justify-center shrink-0 tabular-telemetry"
                              style={{ borderColor: scoreColor }}
                            >
                              <span className="text-[18px] font-bold leading-none" style={{ color: scoreColor }}>
                                {scoreVal}
                              </span>
                              <span className="text-[12px] text-[#8E8E8E]">/100</span>
                            </div>
                          </div>

                          <p className="text-[13px] text-[#DCDCDC] leading-[1.45]">
                            {photoScore.why}
                          </p>

                          {highlights.length > 0 && (
                            <div className="space-y-1">
                              {highlights.map((h, i) => (
                                <div key={i} className="flex items-start gap-2 text-[12px] text-[#F5F5F5]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#50B87F] mt-1.5 shrink-0" />
                                  <span>{h}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {watchouts.length > 0 && (
                            <div className="space-y-1 pt-1.5 border-t border-[#2A2A2A]">
                              {watchouts.map((w, i) => (
                                <div key={i} className="flex items-start gap-2 text-[12px] text-[#B0B0B0]">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#F8D053] mt-1.5 shrink-0" />
                                  <span>{w}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* 3. Repositioned Uncropped Photo Preview with Retake / Zoom / Remove */}
                    {photoPreview && (
                      <div className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2.5 mf-card-enter">
                        <button
                          type="button"
                          onClick={() => setPhotoZoomOpen(true)}
                          aria-label="Zoom photo preview"
                          className="block w-full aspect-video rounded-xl bg-[#181818] border border-[#2A2A2A] overflow-hidden cursor-pointer relative group"
                        >
                          <img
                            src={photoPreview}
                            alt={
                              photoMode === 'nutrition_label'
                                ? 'Nutrition label preview'
                                : 'Meal preview'
                            }
                            className="w-full h-full object-contain"
                          />
                        </button>
                        <div className="flex items-center justify-between gap-2">
                          <label className="min-h-[36px] px-3.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] focus-within:ring-2 focus-within:ring-white/60 text-[13px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                            <input
                              type="file"
                              accept="image/*"
                              aria-label="Retake photo"
                              onChange={(e) => void handlePhotoUpload(e)}
                              className="sr-only"
                            />
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Retake</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPhotoZoomOpen(true)}
                              className="min-h-[36px] px-3.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>Zoom</span>
                            </button>
                            <button
                              type="button"
                              onClick={resetPhotoState}
                              className="min-h-[36px] px-3.5 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] font-medium text-[#B0B0B0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 4. Add Context or Refine Input Bar */}
                    {photoCompressed && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleRefinePhotoWithPrompt();
                        }}
                        className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2"
                      >
                        <div className="text-[12px] font-semibold text-[#B0B0B0]">
                          Add Context or Refine
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label="Add context or correct AI"
                            value={photoContextPrompt}
                            onChange={(e) => setPhotoContextPrompt(e.target.value)}
                            placeholder='e.g. "Low-fat paneer, 1 tsp oil, 1.5 cups rice"'
                            className="flex-1 min-h-[40px] px-3.5 rounded-full bg-[#181818] border border-[#343434] text-[13px] text-white placeholder:text-[#8E8E8E]"
                          />
                          <button
                            type="submit"
                            disabled={photoLoading || !photoContextPrompt.trim()}
                            className="min-h-[40px] px-3.5 rounded-full mf-btn-white text-[13px] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-45"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{photoLoading ? 'Refining...' : 'Refine'}</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* 5. Full Nutrition Facts & Editable Detected Items */}
                    {photoItems.length > 0 && (
                      <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] font-semibold text-[#B0B0B0]">
                            Nutrition Facts
                          </span>
                          <span className="text-[12px] tabular-telemetry text-[#B0B0B0]">
                            {scaledPhotoItems.reduce((s, it) => s + it.grams, 0)}g total
                          </span>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-center tabular-telemetry">
                          {[
                            { l: 'KCAL', v: `${livePhotoFacts.calories}`, c: '#5B9DF9' },
                            { l: 'PRO', v: `${livePhotoFacts.proteinG}g`, c: '#F5805B' },
                            { l: 'FAT', v: `${livePhotoFacts.fatG}g`, c: '#F8D053' },
                            { l: 'CARB', v: `${livePhotoFacts.carbsG}g`, c: '#50B87F' },
                          ].map((m) => (
                            <div key={m.l} className="py-2 rounded-xl bg-[#181818] border border-[#2A2A2A]">
                              <div className="text-[12px] text-[#8E8E8E]">{m.l}</div>
                              <div className="text-[14px] font-bold mt-0.5" style={{ color: m.c }}>
                                {m.v}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-[#2A2A2A] text-[12px]">
                          {[
                            { label: 'Dietary Fiber', val: `${livePhotoFacts.fiberG} g` },
                            { label: 'Total Sugars', val: `${livePhotoFacts.sugarG} g` },
                            { label: 'Saturated Fat', val: `${livePhotoFacts.saturatedFatG} g` },
                            { label: 'Sodium', val: `${livePhotoFacts.sodiumMg} mg` },
                            { label: 'Potassium', val: `${livePhotoFacts.potassiumMg} mg` },
                            { label: 'Calcium', val: `${livePhotoFacts.calciumMg} mg` },
                            { label: 'Iron', val: `${livePhotoFacts.ironMg} mg` },
                            { label: 'Magnesium', val: `${livePhotoFacts.magnesiumMg} mg` },
                            { label: 'Vitamin D', val: `${livePhotoFacts.vitaminDMcg} mcg` },
                            { label: 'Vitamin B12', val: `${livePhotoFacts.vitaminB12Mcg} mcg` },
                            { label: 'Vitamin C', val: `${livePhotoFacts.vitaminCMg} mg` },
                            { label: 'Zinc', val: `${livePhotoFacts.zincMg} mg` },
                            { label: 'Omega-3 ALA', val: `${livePhotoFacts.omega3G} g` },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center justify-between py-0.5 border-b border-[#2A2A2A]"
                            >
                              <span className="text-[#B0B0B0]">{row.label}</span>
                              <span className="tabular-telemetry text-white font-medium">{row.val}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {scaledPhotoItems.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[12px] font-semibold text-[#B0B0B0] px-0.5">
                          Detected Items ({scaledPhotoItems.length})
                        </div>
                        {scaledPhotoItems.map((it, idx) => {
                          const mult = it.grams / 100;
                          const itemKcal = Math.round(it.food.caloriesPer100g * mult);
                          const itemP = Math.round(it.food.proteinPer100g * mult * 10) / 10;
                          const itemC = Math.round(it.food.carbsPer100g * mult * 10) / 10;
                          const itemF = Math.round(it.food.fatPer100g * mult * 10) / 10;
                          const isEditing = editingPhotoIdx === idx;

                          return (
                            <div
                              key={it.food.id}
                              className="p-3 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[14px] font-semibold text-white truncate">
                                    {it.food.name}
                                  </div>
                                  <div className="text-[12px] tabular-telemetry text-[#B0B0B0]">
                                    {it.grams}g • {itemKcal} kcal • {itemP}P / {itemF}F / {itemC}C
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={photoLoading}
                                    onClick={() => setEditingPhotoIdx(isEditing ? null : idx)}
                                    className="px-3.5 py-1.5 min-h-[36px] rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[13px] text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-45"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>{isEditing ? 'Done' : 'Edit'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={photoLoading}
                                    onClick={() => handleRemovePhotoItem(idx)}
                                    aria-label={`Remove ${it.food.name}`}
                                    className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] text-[#B0B0B0] hover:text-white flex items-center justify-center cursor-pointer disabled:opacity-45"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              {isEditing && (
                                <div className="pt-2 border-t border-[#2A2A2A] space-y-2.5">
                                  <input
                                    type="text"
                                    aria-label="Detected item name"
                                    value={it.food.name}
                                    onChange={(e) => handleUpdatePhotoItem(idx, { name: e.target.value })}
                                    className="w-full min-h-[36px] h-9 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[13px] text-white"
                                  />
                                  <div className="grid grid-cols-3 gap-2 text-[12px]">
                                    {[
                                      { label: 'Grams', val: it.grams, key: 'grams' as const },
                                      { label: 'Kcal', val: itemKcal, key: 'kcal' as const },
                                      { label: 'Pro g', val: itemP, key: 'proteinG' as const },
                                      { label: 'Carb g', val: itemC, key: 'carbsG' as const },
                                      { label: 'Fat g', val: itemF, key: 'fatG' as const },
                                    ].map((field) => (
                                      <label key={field.key} className="block">
                                        <span className="text-[12px] text-[#8E8E8E] block mb-0.5">
                                          {field.label}
                                        </span>
                                        <ClearableNumberInput
                                          min={field.key === 'grams' ? 1 : 0}
                                          emptyFallback={field.key === 'grams' ? 1 : 0}
                                          step={field.key === 'grams' || field.key === 'kcal' ? 1 : 0.5}
                                          value={field.val}
                                          onValueChange={(nextVal) =>
                                            handleUpdatePhotoItem(idx, {
                                              [field.key]: nextVal,
                                            })
                                          }
                                          className="w-full min-h-[36px] h-9 px-2 rounded-lg bg-[#181818] border border-[#343434] tabular-telemetry text-white text-[12px]"
                                        />
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {/* 6. Single Primary Commit CTA */}
                        <button
                          type="button"
                          disabled={photoLoading}
                          onClick={handleCommitPhotoItems}
                          className="w-full h-12 mf-btn-white text-[14px] cursor-pointer disabled:opacity-45"
                        >
                          {photoLoading
                            ? 'Refining...'
                            : `Log Meal • ${livePhotoFacts.calories} kcal`}
                        </button>
                      </div>
                    )}

                    {photoSummary && photoItems.length === 0 && !photoLoading && (
                      <div className="text-[12px] text-[#B0B0B0] px-0.5">{photoSummary}</div>
                    )}
                  </div>
                )}

                {tab === 'recipe' && (
                  <div className="space-y-4">
                    {Object.values(customRecipes).length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[13px] font-semibold text-white">Saved Recipes</div>
                        {Object.values(customRecipes).map((rec) => (
                          <div
                            key={rec.id}
                            className="p-3 rounded-xl bg-[#262626] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-medium text-white truncate">
                                {rec.name}
                              </div>
                              <div className="text-[12px] tabular-telemetry text-[#B0B0B0]">
                                {rec.caloriesPerServing} kcal/serv • {rec.ingredients.length} items
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleEditRecipe(rec)}
                                aria-label={`Edit recipe ${rec.name}`}
                                className="w-9 h-9 rounded-full bg-[#343434] hover:bg-[#444444] text-white flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  deleteCustomRecipe(rec.id);
                                  if (editingRecipeId === rec.id) resetRecipeForm();
                                }}
                                aria-label={`Delete recipe ${rec.name}`}
                                className="w-9 h-9 rounded-full bg-[#343434] hover:bg-[#444444] text-[#B0B0B0] hover:text-white flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  explodeRecipeToMealEntries(rec, 1, mealSlot, loggedHour).forEach(
                                    (m) => addMealEntry(selectedDate, m)
                                  );
                                  onClose();
                                }}
                                className="px-3 py-1.5 min-h-[36px] rounded-full bg-white text-[#121212] text-[13px] font-semibold cursor-pointer"
                              >
                                Explode
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#343434] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
                          <UtensilsCrossed className="w-4 h-4" />
                          <span>{editingRecipeId ? 'Edit Recipe' : 'Import / Build Recipe'}</span>
                        </div>
                        {editingRecipeId && (
                          <button
                            type="button"
                            onClick={resetRecipeForm}
                            className="min-h-[36px] px-2.5 text-[12.5px] text-[#B0B0B0] hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Recipe Name"
                          aria-label="Recipe Name"
                          value={recipeName}
                          onChange={(e) => setRecipeName(e.target.value)}
                          className="col-span-2 h-9 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[13px] text-white"
                        />
                        <input
                          type="number"
                          min={1}
                          aria-label="Recipe Servings"
                          value={recipeServings}
                          onChange={(e) => setRecipeServings(Math.max(1, Number(e.target.value)))}
                          className="h-9 px-3 rounded-xl bg-[#181818] border border-[#343434] tabular-telemetry text-[13px] text-white"
                        />
                      </div>
                      <textarea
                        rows={2}
                        aria-label="Recipe ingredients"
                        placeholder="200g paneer, 150g spinach, 200g basmati rice"
                        value={recipeText}
                        onChange={(e) => setRecipeText(e.target.value)}
                        className="w-full p-3 rounded-xl bg-[#181818] border border-[#343434] text-[12px] text-white"
                      />
                      <button
                        type="button"
                        disabled={recipeLoading}
                        onClick={() => void handleParseRecipe()}
                        className="min-h-[36px] px-4 rounded-full bg-[#343434] text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        {recipeLoading ? 'Parsing...' : 'Parse Ingredients'}
                      </button>

                      {recipeError && (
                        <AiErrorBanner
                          compact
                          message={recipeError}
                          onRetry={() => void handleParseRecipe()}
                          retrying={recipeLoading}
                        />
                      )}

                      {recipeNotice && (
                        <div className="p-2.5 rounded-xl bg-[#163360] text-[12px] text-white">
                          {recipeNotice}
                        </div>
                      )}

                      {recipeIngredients.length > 0 && (
                        <div className="space-y-2 pt-1">
                          <div className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]">
                            Parsed Ingredients ({recipeIngredients.length})
                          </div>
                          <div className="space-y-1.5">
                            {recipeIngredients.map((ing, idx) => (
                              <div
                                key={`${ing.foodId}_${idx}`}
                                className="px-3 py-2 rounded-xl bg-[#181818] border border-[#2A2A2A] flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="text-[12.5px] font-medium text-white truncate">
                                    {ing.name}
                                  </div>
                                  <div className="text-[12px] tabular-telemetry text-[#B0B0B0]">
                                    {ing.calories} kcal • {Math.round(ing.proteinG)}P{' '}
                                    {Math.round(ing.fatG)}F {Math.round(ing.carbsG)}C
                                  </div>
                                </div>
                                <ClearableNumberInput
                                  min={1}
                                  integer
                                  emptyFallback={1}
                                  aria-label={`${ing.name} grams`}
                                  value={ing.grams}
                                  onValueChange={(nextVal) =>
                                    handleUpdateRecipeIngredientGrams(idx, nextVal)
                                  }
                                  className="w-16 h-9 px-2 rounded-lg bg-[#262626] border border-[#343434] tabular-telemetry text-[12.5px] text-white text-center"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRecipeIngredients((prev) =>
                                      prev.filter((_, i) => i !== idx)
                                    )
                                  }
                                  aria-label={`Remove ingredient ${ing.name}`}
                                  className="w-9 h-9 rounded-full bg-[#262626] hover:bg-[#343434] text-[#B0B0B0] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleSaveRecipe(false)}
                              className="min-h-[38px] rounded-xl bg-[#343434] text-white text-[13px] cursor-pointer"
                            >
                              {editingRecipeId ? 'Update Recipe' : 'Save Recipe'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveRecipe(true)}
                              className="min-h-[38px] mf-btn-white text-[13px] cursor-pointer"
                            >
                              Save &amp; Explode
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'custom' && (
                  <div className="space-y-4">
                    <form
                      onSubmit={(e) => handleCreateCustomFood(e, true)}
                      className="p-4 rounded-2xl bg-[#222222] border border-[#343434] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[14.5px] font-semibold text-white">
                            {editingCustomFoodId ? 'Edit Custom Food' : 'Custom Food Builder'}
                          </div>
                          <div className="text-[12px] text-[#B0B0B0]">
                            Enter nutrition per serving — auto-normalized for accurate gram scaling.
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {editingCustomFoodId && (
                            <button
                              type="button"
                              onClick={resetCustomFoodForm}
                              className="min-h-[36px] px-2.5 text-[12.5px] text-[#B0B0B0] hover:text-white cursor-pointer"
                            >
                              Cancel Edit
                            </button>
                          )}
                          <span className="px-2.5 py-1 rounded-full bg-[#2B2B2B] text-[12px] tabular-telemetry text-[#5B9DF9]">
                            {customServingG}g
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <input
                          type="text"
                          required
                          aria-label="Custom food name"
                          placeholder="Food Name (e.g., Homemade Paneer Bhurji)"
                          value={customFoodName}
                          onChange={(e) => setCustomFoodName(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[13px] text-white placeholder:text-[#9E9E9E]"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            aria-label="Brand or source"
                            placeholder="Brand / Source (optional)"
                            value={customBrand}
                            onChange={(e) => setCustomBrand(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[12.5px] text-white placeholder:text-[#9E9E9E]"
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            aria-label="Barcode / UPC"
                            placeholder="Barcode / UPC (optional)"
                            value={customBarcode}
                            onChange={(e) => setCustomBarcode(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl bg-[#181818] border border-[#343434] tabular-telemetry text-[12.5px] text-white placeholder:text-[#9E9E9E]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label
                            htmlFor="custom-food-serving-g"
                            className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]"
                          >
                            Serving Size (g)
                          </label>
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
                            className="w-full h-9 px-3 rounded-xl bg-[#181818] border border-[#343434] tabular-telemetry text-[13px] text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor="custom-food-serving-label"
                            className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]"
                          >
                            Serving Label
                          </label>
                          <input
                            id="custom-food-serving-label"
                            type="text"
                            placeholder="e.g. 1 bowl (150g)"
                            value={customServingLabel}
                            onChange={(e) => {
                              setCustomServingLabel(e.target.value);
                              setCustomServingLabelDirty(e.target.value.trim().length > 0);
                            }}
                            className="w-full h-9 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[12.5px] text-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { l: 'KCAL', color: '#5B9DF9', v: customKcal, s: setCustomKcal },
                          { l: 'PRO', color: '#F5805B', v: customP, s: setCustomP },
                          { l: 'CARB', color: '#50B87F', v: customC, s: setCustomC },
                          { l: 'FAT', color: '#F8D053', v: customF, s: setCustomF },
                          { l: 'FIBER', color: '#A882F6', v: customFiber, s: setCustomFiber },
                        ].map((f) => (
                          <div key={f.l} className="space-y-1 text-center">
                            <label
                              className="block text-[12px] font-semibold uppercase tracking-wider"
                              style={{ color: f.color }}
                            >
                              {f.l}
                            </label>
                            <ClearableNumberInput
                              min={0}
                              emptyFallback={0}
                              step="any"
                              aria-label={f.l}
                              value={f.v}
                              onValueChange={(nextVal) => f.s(nextVal)}
                              className="w-full h-9 px-1 rounded-lg bg-[#181818] border border-[#343434] tabular-telemetry text-[12px] text-white text-center"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#181818] border border-[#2A2A2A]">
                        <div>
                          <div className="text-[12.5px] font-medium text-white">
                            Lacto-Vegetarian Compliant
                          </div>
                          <div className="text-[12px] text-[#8E8E8E]">
                            Dairy allowed • zero meat, fish, or eggs
                          </div>
                        </div>
                        <InvertedToggleSwitch
                          checked={customLactoVeg}
                          label="Lacto-Vegetarian Compliant"
                          onChange={() => setCustomLactoVeg((v) => !v)}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={(e) => handleCreateCustomFood(e, false)}
                          disabled={!customFoodName.trim()}
                          className="h-10 rounded-full bg-[#343434] hover:bg-[#444444] disabled:opacity-40 text-white text-[12.5px] font-semibold cursor-pointer transition-colors"
                        >
                          {editingCustomFoodId ? 'Save Changes' : 'Save to Library'}
                        </button>
                        <button
                          type="submit"
                          disabled={!customFoodName.trim()}
                          className="h-10 mf-btn-white disabled:opacity-40 text-[12.5px] cursor-pointer"
                        >
                          Save &amp; Log
                        </button>
                      </div>
                    </form>

                    {Object.values(customFoods).length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[12px] font-semibold text-[#B0B0B0] uppercase tracking-wider px-0.5">
                          Your Custom Foods ({Object.values(customFoods).length})
                        </div>
                        <div className="space-y-1.5">
                          {Object.values(customFoods).map((food) => {
                            const servingMult = food.servingSizeG / 100;
                            const servKcal = Math.round(food.caloriesPer100g * servingMult);
                            const servP = Math.round(food.proteinPer100g * servingMult);
                            const servC = Math.round(food.carbsPer100g * servingMult);
                            const servF = Math.round(food.fatPer100g * servingMult);
                            return (
                              <div
                                key={food.id}
                                className="px-3.5 py-2.5 rounded-xl bg-[#262626] border border-[#2A2A2A] flex items-center justify-between gap-2"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleSelectFood(food)}
                                  className="min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <div className="text-[13.5px] font-medium text-white truncate">
                                    {food.name}
                                    {food.brand ? (
                                      <span className="text-[12px] text-[#8E8E8E]">
                                        {' '}
                                        • {food.brand}
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="text-[12px] tabular-telemetry text-[#B0B0B0]">
                                    {food.servingLabel} • {servKcal} kcal •{' '}
                                    <span className="text-[#F5805B]">{servP}P</span>{' '}
                                    <span className="text-[#50B87F]">{servC}C</span>{' '}
                                    <span className="text-[#F8D053]">{servF}F</span>
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEditCustomFood(food)}
                                  aria-label={`Edit custom food ${food.name}`}
                                  className="w-9 h-9 rounded-full bg-[#343434] hover:bg-[#444444] text-white flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    deleteCustomFood(food.id);
                                    if (editingCustomFoodId === food.id) resetCustomFoodForm();
                                  }}
                                  aria-label={`Delete custom food ${food.name}`}
                                  className="w-9 h-9 rounded-full bg-[#343434] hover:bg-[#444444] text-[#B0B0B0] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => quickLogFood(food, food.servingSizeG, food.servingLabel)}
                                  aria-label={`Log ${food.name}`}
                                  className="w-9 h-9 rounded-full bg-[#343434] hover:bg-white hover:text-[#121212] text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'quick_add' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-2xl bg-[#222222] border border-[#343434] space-y-3">
                      <div className="text-[14px] font-semibold text-white">Quick Add Macros</div>
                      <input
                        type="text"
                        aria-label="Quick add label"
                        value={qaLabel}
                        onChange={(e) => setQaLabel(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#181818] border border-[#343434] text-[13px] text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <NumericKeypadStepper label="KCAL" value={qaKcal} onChange={setQaKcal} step={25} compact decimals={0} />
                        <NumericKeypadStepper label="PRO (g)" value={qaP} onChange={setQaP} step={5} compact decimals={0} />
                        <NumericKeypadStepper label="FAT (g)" value={qaF} onChange={setQaF} step={2} compact decimals={0} />
                        <NumericKeypadStepper label="CARB (g)" value={qaC} onChange={setQaC} step={5} compact decimals={0} />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          addQuickAddEntry(selectedDate, {
                            id: `qa_${Date.now()}`,
                            label: qaLabel.trim() || 'Quick Add',
                            timestamp: Date.now(),
                            loggedHour,
                            calories: qaKcal,
                            proteinG: qaP,
                            carbsG: qaC,
                            fatG: qaF,
                          });
                          onClose();
                        }}
                        className="w-full h-11 mf-btn-white text-[14px] cursor-pointer"
                      >
                        Add Quick Entry
                      </button>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#222222] border border-[#343434] space-y-2.5">
                      <div className="text-[13.5px] font-semibold text-white">
                        Quick-Edit Day Estimate
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          aria-label="Day quick estimate calories"
                          placeholder="e.g. 2400 kcal"
                          value={dayEstKcal}
                          onChange={(e) => setDayEstKcal(e.target.value)}
                          className="flex-1 h-10 px-3 rounded-xl bg-[#181818] border border-[#343434] tabular-telemetry text-[13px] text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const n = parseInt(dayEstKcal, 10);
                            setDayQuickEstimate(selectedDate, Number.isFinite(n) && n > 0 ? n : undefined);
                            onClose();
                          }}
                          className="h-10 px-4 mf-btn-white text-[12.5px] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Quick-Log Confirmation Toast */}
          {quickLogToast && (
            <div
              role="status"
              aria-live="polite"
              className="mx-3.5 mb-2 px-3.5 py-2 rounded-full bg-[#2B2B2B] border border-[#444444] text-[13px] font-medium text-white flex items-center gap-2 mf-bubble-in shrink-0"
            >
              <Check className="w-4 h-4 text-[#50B87F] shrink-0" aria-hidden="true" />
              <span className="truncate">{quickLogToast}</span>
            </div>
          )}

          {/* MacroFactor Pinned Bottom Search Bar (Search tab only) + Pure-White "Log Foods" Pill */}
          {(tab === 'search' || !(tab === 'ai_photo' && photoItems.length > 0)) && (
            <div className="px-3.5 py-3 bg-[#181818] border-t border-[#2A2A2A] pb-safe flex items-center gap-2.5 shrink-0">
              {tab === 'search' && (
                <div className="flex-1 h-11 rounded-full bg-[#2B2B2B] px-3.5 flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#B0B0B0] shrink-0" />
                  <input
                    type="text"
                    aria-label="Search for a food"
                    placeholder="Search for a food"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full bg-transparent text-[13.5px] text-white placeholder:text-[#B0B0B0] focus:outline-none focus:shadow-none"
                  />
                </div>
              )}
              {!(tab === 'ai_photo' && photoItems.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    if (tab === 'ai_text' && aiParsed.length > 0) {
                      handleCommitParsedItems(aiParsed);
                      return;
                    }
                    onClose();
                  }}
                  className={`h-11 px-5 rounded-full bg-white text-[#121212] font-semibold text-[13.5px] shrink-0 cursor-pointer active:scale-95 transition-transform ${
                    tab !== 'search' ? 'w-full' : ''
                  }`}
                >
                  {tab === 'ai_text' && aiParsed.length > 0
                    ? `Log ${aiParsed.length} Items`
                    : 'Log Foods'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {photoZoomOpen && photoPreview && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex items-center justify-center p-4"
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
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#2B2B2B] text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={photoPreview}
            alt={photoMealTitle || 'Scanned photo'}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85dvh] object-contain rounded-2xl border border-[#2A2A2A]"
          />
        </div>
      )}
    </div>
  );
};
