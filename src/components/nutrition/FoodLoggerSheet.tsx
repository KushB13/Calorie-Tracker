import React, { useEffect, useState } from 'react';
import {
  Barcode,
  Camera,
  Check,
  ChefHat,
  FileText,
  Flame,
  Plus,
  Search,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { BarcodeScanner } from '@/components/nutrition/BarcodeScanner';
import { useAppStore } from '@/store/useAppStore';
import {
  createMealEntryFromFood,
  explodeRecipeToMealEntries,
  searchFoods,
} from '@/services/foodService';
import {
  analyzeFoodPhoto,
  parseNaturalLanguageMeal,
  parseRecipeIngredients,
  type ParsedMealItem,
} from '@/services/aiService';
import type { CustomRecipe, FoodItem, MealEntry, MicronutrientMap, RecipeIngredient } from '@/types';

export type LoggerTab =
  | 'search'
  | 'barcode'
  | 'ai_text'
  | 'ai_photo'
  | 'recipe'
  | 'quick_add';

export interface FoodLoggerSheetProps {
  open: boolean;
  initialTab?: LoggerTab;
  onClose: () => void;
}

export const FoodLoggerSheet: React.FC<FoodLoggerSheetProps> = ({
  open,
  initialTab = 'search',
  onClose,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const addMealEntry = useAppStore((s) => s.addMealEntry);
  const addQuickAddEntry = useAppStore((s) => s.addQuickAddEntry);
  const setDayQuickEstimate = useAppStore((s) => s.setDayQuickEstimate);
  const saveCustomFood = useAppStore((s) => s.saveCustomFood);
  const saveCustomRecipe = useAppStore((s) => s.saveCustomRecipe);

  const [tab, setTab] = useState<LoggerTab>(initialTab);
  const [mealSlot, setMealSlot] = useState<MealEntry['mealSlot']>('lunch');
  const [loggedHour, setLoggedHour] = useState<number>(() => new Date().getHours());

  // Search state
  const [query, setQuery] = useState('');
  const [localResults, setLocalResults] = useState<FoodItem[]>([]);
  const [remoteResults, setRemoteResults] = useState<FoodItem[]>([]);
  const [searchingUsda, setSearchingUsda] = useState(false);
  const [remoteNotice, setRemoteNotice] = useState<string | null>(null);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState(100);

  // AI Text state
  const [aiText, setAiText] = useState('');
  const [aiParsed, setAiParsed] = useState<ParsedMealItem[]>([]);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // AI Photo / Label state
  const [photoMode, setPhotoMode] = useState<'meal_photo' | 'nutrition_label'>('meal_photo');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoItems, setPhotoItems] = useState<ParsedMealItem[]>([]);
  const [photoSummary, setPhotoSummary] = useState<string | null>(null);

  // Recipe & Custom Food state
  const [recipeName, setRecipeName] = useState('');
  const [recipeServings, setRecipeServings] = useState(2);
  const [recipeText, setRecipeText] = useState('');
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeIngredient[]>([]);
  const [customFoodName, setCustomFoodName] = useState('');
  const [customKcal, setCustomKcal] = useState(180);
  const [customP, setCustomP] = useState(14);
  const [customC, setCustomC] = useState(18);
  const [customF, setCustomF] = useState(6);

  // Quick-Add & Quick-Edit Day Estimate
  const [qaLabel, setQaLabel] = useState('Quick-Add Meal');
  const [qaKcal, setQaKcal] = useState(350);
  const [qaP, setQaP] = useState(28);
  const [qaC, setQaC] = useState(35);
  const [qaF, setQaF] = useState(10);
  const [dayEstKcal, setDayEstKcal] = useState<string>(
    dailyLogs[selectedDate]?.dayQuickEstimateKcal
      ? String(dailyLogs[selectedDate].dayQuickEstimateKcal)
      : ''
  );

  const strictLactoVeg = userDoc.profile.strictNoMeatFishEggs;

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setSelectedFood(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || tab !== 'search') return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingUsda(query.trim().length >= 2);
      const res = await searchFoods({
        query,
        customFoods,
        includeRemoteUsda: query.trim().length >= 2,
        strictNoMeatFishEggs: strictLactoVeg,
      });
      if (!cancelled) {
        setLocalResults(res.local);
        setRemoteResults(res.remote);
        setRemoteNotice(res.remoteError || null);
        setSearchingUsda(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, tab, query, customFoods, strictLactoVeg]);

  const handleSelectFood = (food: FoodItem) => {
    setSelectedFood(food);
    setGrams(food.servingSizeG || 100);
  };

  const handleLogSelectedFood = () => {
    if (!selectedFood) return;
    const entry = createMealEntryFromFood({
      food: selectedFood,
      grams,
      mealSlot,
      loggedHour,
    });
    addMealEntry(selectedDate, entry);
    setSelectedFood(null);
    onClose();
  };

  const handleParseAiText = async () => {
    if (!aiText.trim()) return;
    setAiLoading(true);
    setAiNotice(null);
    const res = await parseNaturalLanguageMeal(aiText, strictLactoVeg);
    setAiParsed(res.items);
    setAiNotice(
      res.guardrailNotice ||
        (res.usedGemini
          ? 'Parsed with Gemini API.'
          : 'Parsed with offline lacto-vegetarian lab engine (full 84-micronutrient data included).')
    );
    setAiLoading(false);
  };

  const handleCommitParsedItems = (items: ParsedMealItem[]) => {
    for (const item of items) {
      addMealEntry(
        selectedDate,
        createMealEntryFromFood({
          food: item.food,
          grams: item.grams,
          mealSlot,
          loggedHour,
        })
      );
    }
    setAiParsed([]);
    setPhotoItems([]);
    setAiText('');
    onClose();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiLoading(true);
    try {
      const res = await analyzeFoodPhoto(file, photoMode, strictLactoVeg);
      setPhotoPreview(res.previewUrl);
      setPhotoItems(res.items);
      setPhotoSummary(res.summary);
    } finally {
      setAiLoading(false);
    }
  };

  const handleParseRecipe = async () => {
    if (!recipeText.trim()) return;
    setAiLoading(true);
    const res = await parseRecipeIngredients(recipeText, strictLactoVeg);
    setRecipeIngredients(res.ingredients);
    setAiNotice(res.guardrailNotice || null);
    setAiLoading(false);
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
      id: `recipe_${Date.now()}`,
      name: recipeName.trim(),
      servings: Math.max(1, recipeServings),
      ingredients: recipeIngredients,
      totalGrams,
      caloriesPerServing: Math.round(totalKcal / Math.max(1, recipeServings)),
      proteinPerServing: Math.round((totalP / Math.max(1, recipeServings)) * 10) / 10,
      carbsPerServing: Math.round((totalC / Math.max(1, recipeServings)) * 10) / 10,
      fatPerServing: Math.round((totalF / Math.max(1, recipeServings)) * 10) / 10,
      micronutrientsPerServing: microsPerServing,
      createdAt: Date.now(),
    };
    saveCustomRecipe(recipe);

    if (explodeImmediately) {
      const exploded = explodeRecipeToMealEntries(recipe, 1, mealSlot, loggedHour);
      exploded.forEach((m) => addMealEntry(selectedDate, m));
      onClose();
    } else {
      setRecipeName('');
      setRecipeText('');
      setRecipeIngredients([]);
    }
  };

  const handleCreateCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFoodName.trim()) return;
    const food: FoodItem = {
      id: `custom_${Date.now()}`,
      name: customFoodName.trim(),
      source: 'custom',
      servingSizeG: 100,
      servingLabel: '100g',
      caloriesPer100g: customKcal,
      proteinPer100g: customP,
      carbsPer100g: customC,
      fatPer100g: customF,
      micronutrientsPer100g: {},
      dietaryTags: ['lacto_vegetarian'],
      containsMeatFishOrEggs: false,
    };
    saveCustomFood(food);
    addMealEntry(
      selectedDate,
      createMealEntryFromFood({ food, grams: 100, mealSlot, loggedHour })
    );
    setCustomFoodName('');
    onClose();
  };

  const tabs: { id: LoggerTab; label: string; icon: React.ElementType }[] = [
    { id: 'search', label: 'USDA / Foods', icon: Search },
    { id: 'barcode', label: 'Barcode', icon: Barcode },
    { id: 'ai_text', label: 'AI Text', icon: Sparkles },
    { id: 'ai_photo', label: 'Photo / Label', icon: Camera },
    { id: 'recipe', label: 'Recipes', icon: ChefHat },
    { id: 'quick_add', label: 'Quick Add', icon: Zap },
  ];

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Log Nutrition"
      subtitle={`Date: ${selectedDate}${strictLactoVeg ? ' • Lacto-Vegetarian Filter Active' : ''}`}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-4">
        {/* Mode Switcher Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setSelectedFood(null);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#252A34] border-[#00D2FF]/50 text-[#F9FAFB]'
                    : 'bg-[#161920] border-white/[0.06] text-[#8E95A2] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Meal Slot & Hour Picker */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#161920] border border-white/[0.06]">
          <div className="flex gap-1 flex-wrap">
            {(['breakfast', 'lunch', 'dinner', 'peri_workout', 'snack'] as const).map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => setMealSlot(slot)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize cursor-pointer ${
                  mealSlot === slot
                    ? 'bg-[#00D2FF]/20 text-[#00D2FF]'
                    : 'text-[#8E95A2] hover:text-white'
                }`}
              >
                {slot.replace('_', ' ')}
              </button>
            ))}
          </div>
          <select
            aria-label="Log Hour"
            value={loggedHour}
            onChange={(e) => setLoggedHour(Number(e.target.value))}
            className="h-7 px-2 rounded-lg bg-[#0E1014] border border-white/[0.07] font-mono-telemetry text-[11px] text-[#E5E7EB]"
          >
            {Array.from({ length: 24 }).map((_, h) => (
              <option key={h} value={h}>
                {h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`}
              </option>
            ))}
          </select>
        </div>

        {/* SELECTED FOOD PORTION CONFIRMATION */}
        {selectedFood ? (
          <div className="p-4 rounded-2xl bg-[#161920] border border-[#00D2FF]/35 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[15px] font-semibold text-[#F9FAFB]">{selectedFood.name}</div>
                <div className="text-[12px] text-[#8E95A2]">
                  {selectedFood.brand ? `${selectedFood.brand} • ` : ''}
                  Source: {selectedFood.source.replace(/_/g, ' ')} • Default{' '}
                  {selectedFood.servingLabel}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFood(null)}
                className="text-[12px] text-[#8E95A2] hover:text-white cursor-pointer"
              >
                Change
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <NumericKeypadStepper
                label="PORTION (GRAMS)"
                value={grams}
                onChange={setGrams}
                step={10}
                min={5}
                max={2000}
                unit="g"
                decimals={0}
              />
              <div className="grid grid-cols-4 gap-2 text-center font-mono-telemetry">
                {[
                  {
                    l: 'KCAL',
                    v: Math.round((selectedFood.caloriesPer100g * grams) / 100),
                    c: '#00D2FF',
                  },
                  {
                    l: 'PRO',
                    v: `${Math.round((selectedFood.proteinPer100g * grams) / 10) / 10}g`,
                    c: '#10B981',
                  },
                  {
                    l: 'CARB',
                    v: `${Math.round((selectedFood.carbsPer100g * grams) / 10) / 10}g`,
                    c: '#F59E0B',
                  },
                  {
                    l: 'FAT',
                    v: `${Math.round((selectedFood.fatPer100g * grams) / 10) / 10}g`,
                    c: '#F43F5E',
                  },
                ].map((m) => (
                  <div key={m.l} className="px-2.5 py-2 rounded-xl bg-[#0E1014]">
                    <div className="text-[10px] text-[#6B7280]">{m.l}</div>
                    <div className="text-[14px] font-bold" style={{ color: m.c }}>
                      {m.v}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogSelectedFood}
              className="w-full h-11 rounded-xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] font-semibold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>Add to {selectedDate} Food Log</span>
            </button>
          </div>
        ) : (
          <>
            {/* TAB 1: SEARCH USDA + LOCAL LACTO-VEG STARTER DB */}
            {tab === 'search' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    placeholder="Search paneer, Greek yogurt, lentils, oats, or USDA lab foods..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#161920] border border-white/[0.08] text-[13px] text-[#F9FAFB] placeholder:text-[#6B7280]"
                  />
                </div>

                {remoteNotice && (
                  <div className="text-[11px] text-[#8E95A2] px-1">{remoteNotice}</div>
                )}

                {/* Saved Recipes quick list with Explode option */}
                {Object.values(customRecipes).length > 0 && !query && (
                  <div className="space-y-1.5">
                    <div className="type-micro-label text-[#A78BFA]">SAVED RECIPES</div>
                    {Object.values(customRecipes).map((rec) => (
                      <div
                        key={rec.id}
                        className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.06] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="type-row-title truncate">{rec.name}</div>
                          <div className="text-[11px] font-mono-telemetry text-[#8E95A2]">
                            {rec.caloriesPerServing} kcal/serv • P {rec.proteinPerServing}g •{' '}
                            {rec.ingredients.length} ingredients
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            explodeRecipeToMealEntries(rec, 1, mealSlot, loggedHour).forEach((m) =>
                              addMealEntry(selectedDate, m)
                            );
                            onClose();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#A78BFA]/20 text-[#A78BFA] text-[11px] font-medium shrink-0 cursor-pointer"
                        >
                          Explode & Log
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
                  {localResults.map((food) => (
                    <button
                      key={food.id}
                      type="button"
                      onClick={() => handleSelectFood(food)}
                      className="w-full p-3 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.06] flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="type-row-title truncate">{food.name}</div>
                        <div className="text-[11px] text-[#8E95A2] font-mono-telemetry">
                          {food.servingLabel} • P{' '}
                          {Math.round((food.proteinPer100g * food.servingSizeG) / 100)}g • C{' '}
                          {Math.round((food.carbsPer100g * food.servingSizeG) / 100)}g • F{' '}
                          {Math.round((food.fatPer100g * food.servingSizeG) / 100)}g
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[13px] font-mono-telemetry font-semibold text-[#00D2FF]">
                          {Math.round((food.caloriesPer100g * food.servingSizeG) / 100)} kcal
                        </div>
                        <div className="text-[10px] font-mono-telemetry text-[#10B981]">
                          84-Micro Lab
                        </div>
                      </div>
                    </button>
                  ))}

                  {searchingUsda && (
                    <div className="py-3 text-center text-[12px] text-[#8E95A2]">
                      Querying USDA FoodData Central (Foundation & SR Legacy first)...
                    </div>
                  )}

                  {remoteResults.length > 0 && (
                    <>
                      <div className="type-micro-label pt-2 text-[#00D2FF]">
                        USDA FOODDATA CENTRAL (FOUNDATION / SR LEGACY PRIORITIZED)
                      </div>
                      {remoteResults.map((food) => (
                        <button
                          key={food.id}
                          type="button"
                          onClick={() => handleSelectFood(food)}
                          className="w-full p-3 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.06] flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="type-row-title truncate">{food.name}</div>
                            <div className="text-[11px] text-[#8E95A2] font-mono-telemetry">
                              {food.source === 'usda_foundation'
                                ? 'USDA Foundation'
                                : food.source === 'usda_sr_legacy'
                                  ? 'USDA SR Legacy'
                                  : 'USDA Branded'}{' '}
                              • per 100g: P {food.proteinPer100g}g • C {food.carbsPer100g}g • F{' '}
                              {food.fatPer100g}g
                            </div>
                          </div>
                          <span className="text-[13px] font-mono-telemetry font-semibold text-[#00D2FF] shrink-0">
                            {food.caloriesPer100g} kcal
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: BARCODE SCANNER */}
            {tab === 'barcode' && (
              <BarcodeScanner
                customFoods={customFoods}
                strictNoMeatFishEggs={strictLactoVeg}
                onFoodFound={handleSelectFood}
              />
            )}

            {/* TAB 3: AI NATURAL-LANGUAGE TEXT / VOICE LOG */}
            {tab === 'ai_text' && (
              <div className="space-y-3">
                <textarea
                  rows={3}
                  placeholder='Describe your meal naturally, e.g. "200g Greek yogurt, 80g rolled oats, 1 banana, 2 tbsp chia seeds, and 150g low-fat paneer"'
                  value={aiText}
                  onChange={(e) => setAiText(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-[#161920] border border-white/[0.08] text-[13px] text-[#F9FAFB] placeholder:text-[#6B7280]"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleParseAiText()}
                  className="w-full h-10 rounded-xl bg-[#A78BFA] hover:bg-[#B49DFB] text-[#050507] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{aiLoading ? 'Parsing Meal Telemetry...' : 'Parse Meal with AI'}</span>
                </button>

                {aiNotice && (
                  <div className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.06] text-[12px] text-[#94A3B8]">
                    {aiNotice}
                  </div>
                )}

                {aiParsed.length > 0 && (
                  <div className="space-y-2">
                    {aiParsed.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-[#161920] border border-white/[0.06] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="type-row-title truncate">{item.food.name}</div>
                          <div className="text-[11px] text-[#8E95A2]">
                            {item.grams}g •{' '}
                            {Math.round((item.food.caloriesPer100g * item.grams) / 100)} kcal • P{' '}
                            {Math.round((item.food.proteinPer100g * item.grams) / 100)}g
                            {item.note ? ` • ${item.note}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleCommitParsedItems(aiParsed)}
                      className="w-full h-11 rounded-xl bg-[#00D2FF] text-[#050507] font-semibold text-[13px] cursor-pointer"
                    >
                      Log All {aiParsed.length} Parsed Items
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: AI MEAL PHOTO & NUTRITION LABEL SCANNER (1024px JPEG COMPRESSION) */}
            {tab === 'ai_photo' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPhotoMode('meal_photo')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
                      photoMode === 'meal_photo'
                        ? 'bg-[#1F232D] border-[#F59E0B]/60 text-[#F9FAFB]'
                        : 'bg-[#161920] border-white/[0.06] text-[#8E95A2]'
                    }`}
                  >
                    <Camera className="w-4 h-4 text-[#F59E0B]" />
                    <span className="text-[12px] font-medium">AI Meal Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoMode('nutrition_label')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-2 cursor-pointer ${
                      photoMode === 'nutrition_label'
                        ? 'bg-[#1F232D] border-[#14B8A6]/60 text-[#F9FAFB]'
                        : 'bg-[#161920] border-white/[0.06] text-[#8E95A2]'
                    }`}
                  >
                    <FileText className="w-4 h-4 text-[#14B8A6]" />
                    <span className="text-[12px] font-medium">Nutrition Label Scan</span>
                  </button>
                </div>

                <label className="block p-6 rounded-2xl border border-dashed border-white/15 bg-[#161920]/70 hover:bg-[#161920] text-center cursor-pointer transition-colors">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="hidden"
                  />
                  <Camera className="w-6 h-6 text-[#00D2FF] mx-auto mb-2" />
                  <div className="text-[13px] font-medium text-[#F3F4F6]">
                    {aiLoading
                      ? 'Compressing to 1024px JPEG & Analyzing...'
                      : 'Upload or Capture Photo'}
                  </div>
                  <div className="text-[11px] text-[#6B7280] mt-1">
                    Client-side 1024px JPEG compression + Gemini Vision / local fallback
                  </div>
                </label>

                {photoPreview && (
                  <img
                    src={photoPreview}
                    alt="Uploaded meal preview"
                    className="w-full max-h-48 object-cover rounded-xl border border-white/10"
                  />
                )}
                {photoSummary && <div className="text-[12px] text-[#94A3B8]">{photoSummary}</div>}

                {photoItems.length > 0 && (
                  <div className="space-y-2">
                    {photoItems.map((it, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.06] flex justify-between text-[12px]"
                      >
                        <span className="text-[#E5E7EB]">{it.food.name}</span>
                        <span className="font-mono-telemetry text-[#00D2FF]">
                          {it.grams}g • {Math.round((it.food.caloriesPer100g * it.grams) / 100)} kcal
                        </span>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleCommitParsedItems(photoItems)}
                      className="w-full h-11 rounded-xl bg-[#00D2FF] text-[#050507] font-semibold text-[13px] cursor-pointer"
                    >
                      Log Scanned Items
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: RECIPE BUILDER / AI IMPORTER + CUSTOM FOOD */}
            {tab === 'recipe' && (
              <div className="space-y-5">
                <div className="p-3.5 rounded-2xl bg-[#161920] border border-white/[0.07] space-y-3">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F9FAFB]">
                    <UtensilsCrossed className="w-4 h-4 text-[#F43F5E]" />
                    <span>Multi-Ingredient Recipe Builder & AI Importer</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Recipe Name (e.g. Palak Paneer Bowl)"
                      value={recipeName}
                      onChange={(e) => setRecipeName(e.target.value)}
                      className="col-span-2 h-10 px-3 rounded-xl bg-[#0E1014] border border-white/[0.07] text-[13px] text-[#F9FAFB]"
                    />
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={recipeServings}
                      onChange={(e) => setRecipeServings(Math.max(1, Number(e.target.value)))}
                      placeholder="Servings"
                      className="h-10 px-3 rounded-xl bg-[#0E1014] border border-white/[0.07] font-mono-telemetry text-[13px] text-[#F9FAFB]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder='Paste ingredients text, e.g. "200g low-fat paneer, 150g spinach, 1 tbsp ghee, 200g basmati rice"'
                    value={recipeText}
                    onChange={(e) => setRecipeText(e.target.value)}
                    className="w-full p-3 rounded-xl bg-[#0E1014] border border-white/[0.07] text-[12px] text-[#F9FAFB]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleParseRecipe()}
                    className="h-9 px-4 rounded-xl bg-[#1F232D] hover:bg-[#2A303D] text-[12px] text-[#00D2FF] font-medium cursor-pointer"
                  >
                    Parse Ingredients
                  </button>

                  {recipeIngredients.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                      {recipeIngredients.map((ing, i) => (
                        <div key={i} className="flex justify-between text-[12px] font-mono-telemetry">
                          <span className="text-[#E5E7EB]">{ing.name}</span>
                          <span className="text-[#8E95A2]">
                            {ing.grams}g • {ing.calories} kcal
                          </span>
                        </div>
                      ))}
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSaveRecipe(false)}
                          className="h-10 rounded-xl bg-[#1F232D] text-[#E5E7EB] text-[12px] font-medium cursor-pointer"
                        >
                          Save Recipe
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveRecipe(true)}
                          className="h-10 rounded-xl bg-[#00D2FF] text-[#050507] text-[12px] font-semibold cursor-pointer"
                        >
                          Save & Explode 1 Serving
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Custom Food Quick Creator */}
                <form
                  onSubmit={handleCreateCustomFood}
                  className="p-3.5 rounded-2xl bg-[#161920] border border-white/[0.07] space-y-2.5"
                >
                  <div className="type-micro-label text-[#10B981]">CREATE CUSTOM FOOD (PER 100G)</div>
                  <input
                    type="text"
                    placeholder="Custom Food Name"
                    value={customFoodName}
                    onChange={(e) => setCustomFoodName(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#0E1014] border border-white/[0.07] text-[13px] text-[#F9FAFB]"
                  />
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { l: 'KCAL', v: customKcal, s: setCustomKcal },
                      { l: 'PRO (g)', v: customP, s: setCustomP },
                      { l: 'CARB (g)', v: customC, s: setCustomC },
                      { l: 'FAT (g)', v: customF, s: setCustomF },
                    ].map((f) => (
                      <div key={f.l}>
                        <label className="text-[10px] text-[#6B7280] block mb-0.5">{f.l}</label>
                        <input
                          type="number"
                          value={f.v}
                          onChange={(e) => f.s(Number(e.target.value))}
                          className="w-full h-9 px-2 rounded-lg bg-[#0E1014] border border-white/[0.07] font-mono-telemetry text-[12px] text-[#F9FAFB]"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="w-full h-9 rounded-xl bg-[#10B981]/20 hover:bg-[#10B981]/30 text-[#10B981] text-[12px] font-semibold cursor-pointer"
                  >
                    Save Custom Food & Log 100g
                  </button>
                </form>
              </div>
            )}

            {/* TAB 6: QUICK-ADD MACROS & QUICK-EDIT DAY ESTIMATE */}
            {tab === 'quick_add' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#161920] border border-white/[0.07] space-y-3">
                  <div className="type-micro-label text-[#00D2FF]">QUICK-ADD CALORIES & MACROS</div>
                  <input
                    type="text"
                    value={qaLabel}
                    onChange={(e) => setQaLabel(e.target.value)}
                    placeholder="Label (e.g. Restaurant Paneer Tikka)"
                    className="w-full h-10 px-3 rounded-xl bg-[#0E1014] border border-white/[0.07] text-[13px] text-[#F9FAFB]"
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <NumericKeypadStepper label="KCAL" value={qaKcal} onChange={setQaKcal} step={25} compact decimals={0} />
                    <NumericKeypadStepper label="PRO (g)" value={qaP} onChange={setQaP} step={5} compact decimals={0} />
                    <NumericKeypadStepper label="CARB (g)" value={qaC} onChange={setQaC} step={5} compact decimals={0} />
                    <NumericKeypadStepper label="FAT (g)" value={qaF} onChange={setQaF} step={2} compact decimals={0} />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      addQuickAddEntry(selectedDate, {
                        id: `qa_${Date.now()}`,
                        label: qaLabel.trim() || 'Quick-Add',
                        timestamp: Date.now(),
                        loggedHour,
                        calories: qaKcal,
                        proteinG: qaP,
                        carbsG: qaC,
                        fatG: qaF,
                      });
                      onClose();
                    }}
                    className="w-full h-10 rounded-xl bg-[#00D2FF] text-[#050507] font-semibold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Add Quick-Add Entry</span>
                  </button>
                </div>

                {/* Quick-Edit Day Estimate */}
                <div className="p-4 rounded-2xl bg-[#161920] border border-white/[0.07] space-y-2.5">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F9FAFB]">
                    <Flame className="w-4 h-4 text-[#94A3B8]" />
                    <span>Quick-Edit Whole-Day Estimate (Adherence-Neutral)</span>
                  </div>
                  <p className="text-[12px] text-[#8E95A2]">
                    Busy day or eating out? Enter a single rough calorie estimate so your adaptive
                    TDEE stays accurate without logging every ingredient.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="e.g. 2400 kcal"
                      value={dayEstKcal}
                      onChange={(e) => setDayEstKcal(e.target.value)}
                      className="flex-1 h-10 px-3 rounded-xl bg-[#0E1014] border border-white/[0.07] font-mono-telemetry text-[13px] text-[#F9FAFB]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const n = parseInt(dayEstKcal, 10);
                        setDayQuickEstimate(selectedDate, Number.isFinite(n) && n > 0 ? n : undefined);
                        onClose();
                      }}
                      className="h-10 px-4 rounded-xl bg-[#252A34] hover:bg-[#334155] text-[#F9FAFB] text-[12px] font-semibold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </BottomSheetModal>
  );
};
