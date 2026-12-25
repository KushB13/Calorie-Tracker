import { beforeEach, describe, expect, it } from 'vitest';
import {
  computeRecentAndFavoriteFoods,
  formatServingLabel,
  getServingUnitsForFood,
  gramsToServingQuantity,
  rescaleMealEntry,
  servingQuantityToGrams,
} from '@/lib/nutritionEngine';
import { build14DaySampleWorkspace, loadSampleWorkspace } from './fixtures/sampleWorkspace';
import { recipeToFoodItem, searchFoods } from '@/services/foodService';
import { useAppStore } from '@/store/useAppStore';
import type { CustomRecipe, FoodItem, MealEntry } from '@/types';

describe('Food Log Parity (#20)', () => {
  beforeEach(() => {
    const snap = build14DaySampleWorkspace();
    loadSampleWorkspace(snap);
  });

  it('converts and formats multi-unit servings accurately', () => {
    const units = getServingUnitsForFood({ servingSizeG: 150, servingLabel: '1 bowl (150g)' });
    expect(units.map((u) => u.id)).toEqual(['g', 'serving', 'oz', 'cup', 'tbsp']);

    expect(servingQuantityToGrams(2, 'serving', 150)).toBe(300);
    expect(servingQuantityToGrams(4, 'oz', 150)).toBe(113);
    expect(servingQuantityToGrams(0.5, 'cup', 150)).toBe(120);
    expect(servingQuantityToGrams(2, 'tbsp', 150)).toBe(30);

    expect(gramsToServingQuantity(300, 'serving', 150)).toBe(2);
    expect(formatServingLabel(150, 'g', 150)).toBe('150g');
    expect(formatServingLabel(1, 'serving', 150, '1 bowl (150g)')).toBe('1 bowl (150g)');
    expect(formatServingLabel(2, 'cup', 480)).toBe('2 cups (480g)');
  });

  it('rescales logged meal entries from source food or proportional fallback', () => {
    const baseMeal: MealEntry = {
      id: 'meal_test_1',
      foodId: 'custom_1',
      name: 'Homemade Paneer',
      mealSlot: 'lunch',
      loggedHour: 12,
      timestamp: 1000,
      servings: 1,
      grams: 100,
      servingLabel: '100g',
      calories: 200,
      proteinG: 20,
      carbsG: 4,
      fatG: 10,
      micronutrients: { calcium: 250 },
      source: 'custom',
    };

    const scaled = rescaleMealEntry(baseMeal, {
      grams: 150,
      servingLabel: '150g',
      mealSlot: 'dinner',
      loggedHour: 19,
    });
    expect(scaled.calories).toBe(300);
    expect(scaled.proteinG).toBe(30);
    expect(scaled.carbsG).toBe(6);
    expect(scaled.fatG).toBe(15);
    expect(scaled.micronutrients.calcium).toBe(375);
    expect(scaled.mealSlot).toBe('dinner');
    expect(scaled.loggedHour).toBe(19);
  });

  it('converts custom recipes into searchable FoodItems and resolves favorites & recents', async () => {
    const recipe: CustomRecipe = {
      id: 'recipe_palak_paneer',
      name: 'Palak Paneer Bowl',
      servings: 2,
      ingredients: [
        {
          foodId: 'starter_lowfat_paneer',
          name: 'Low-Fat Paneer',
          grams: 200,
          calories: 360,
          proteinG: 40,
          carbsG: 8,
          fatG: 18,
          micronutrients: { calcium: 400 },
        },
      ],
      totalGrams: 400,
      caloriesPerServing: 240,
      proteinPerServing: 22,
      carbsPerServing: 12,
      fatPerServing: 11,
      micronutrientsPerServing: { calcium: 260 },
      createdAt: Date.now(),
    };

    const asFood = recipeToFoodItem(recipe);
    expect(asFood.source).toBe('recipe');
    expect(asFood.servingSizeG).toBe(200);
    expect(asFood.caloriesPer100g).toBe(120);

    const search = await searchFoods({
      query: 'Palak',
      customRecipes: { [recipe.id]: recipe },
      includeRemoteUsda: false,
    });
    expect(search.local.some((f) => f.id === recipe.id)).toBe(true);

    const s = useAppStore.getState();
    const { favorites, recents } = computeRecentAndFavoriteFoods({
      dailyLogs: s.dailyLogs,
      customFoods: s.customFoods,
      customRecipes: { [recipe.id]: recipe },
      favoriteFoodIds: [recipe.id],
      strictNoMeatFishEggs: true,
    });
    expect(favorites.map((f) => f.id)).toEqual([recipe.id]);
    expect(recents.length).toBeGreaterThan(0);
  });

  it('supports updateMealEntry, toggleFavoriteFood, deleteCustomFood, and deleteCustomRecipe in store', () => {
    const s = useAppStore.getState();
    const dateKey = s.selectedDate;
    const meal: MealEntry = {
      id: 'meal_edit_store',
      foodId: 'starter_rolled_oats',
      name: 'Rolled Oats',
      mealSlot: 'breakfast',
      loggedHour: 8,
      timestamp: Date.now(),
      servings: 1,
      grams: 80,
      servingLabel: '80g',
      calories: 300,
      proteinG: 10,
      carbsG: 54,
      fatG: 5,
      micronutrients: { dietary_fiber: 8 },
      source: 'starter',
    };

    s.addMealEntry(dateKey, meal);
    const beforeKcal = useAppStore.getState().dailyLogs[dateKey].dailyTotals.calories;
    s.updateMealEntry(dateKey, meal.id, { ...meal, grams: 160, calories: 600 });
    const afterKcal = useAppStore.getState().dailyLogs[dateKey].dailyTotals.calories;
    expect(afterKcal - beforeKcal).toBe(300);

    s.toggleFavoriteFood('starter_rolled_oats');
    expect(useAppStore.getState().userDoc?.favoriteFoodIds).toContain('starter_rolled_oats');
    s.toggleFavoriteFood('starter_rolled_oats');
    expect(useAppStore.getState().userDoc?.favoriteFoodIds).not.toContain('starter_rolled_oats');

    const food: FoodItem = {
      id: 'custom_del_test',
      name: 'Test Bar',
      source: 'custom',
      barcode: '1234567890123',
      servingSizeG: 60,
      servingLabel: '1 bar (60g)',
      caloriesPer100g: 350,
      proteinPer100g: 30,
      carbsPer100g: 40,
      fatPer100g: 10,
      micronutrientsPer100g: {},
      dietaryTags: ['lacto_vegetarian'],
    };
    s.saveCustomFood(food);
    expect(useAppStore.getState().customFoods[food.id]).toBeDefined();
    s.deleteCustomFood(food.id);
    expect(useAppStore.getState().customFoods[food.id]).toBeUndefined();

    const recipe: CustomRecipe = {
      id: 'recipe_del_test',
      name: 'Test Smoothie',
      servings: 1,
      ingredients: [],
      totalGrams: 300,
      caloriesPerServing: 300,
      proteinPerServing: 30,
      carbsPerServing: 35,
      fatPerServing: 5,
      micronutrientsPerServing: {},
      createdAt: Date.now(),
    };
    s.saveCustomRecipe(recipe);
    expect(useAppStore.getState().customRecipes[recipe.id]).toBeDefined();
    s.deleteCustomRecipe(recipe.id);
    expect(useAppStore.getState().customRecipes[recipe.id]).toBeUndefined();
  });
});
