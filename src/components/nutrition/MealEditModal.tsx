import React, { useMemo, useState } from 'react';
import { FoodCore } from '@/components/strata/FoodCore';
import { FoldRow } from '@/components/strata/Rows';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import {
  formatServingLabel,
  getServingUnitsForFood,
  gramsToServingQuantity,
  inferServingUnitFromMeal,
  rescaleMealEntry,
  servingQuantityToGrams,
  type ServingUnitId,
} from '@/lib/nutritionEngine';
import { MEAL_LABELS } from '@/lib/strataEngine';
import { formatHourLabel } from '@/utils/date';
import type { FoodItem, MealEntry } from '@/types';

export interface MealEditModalProps {
  meal: MealEntry | null;
  groupThumbnailUrl?: string;
  sourceFood?: FoodItem;
  onSave: (updated: MealEntry) => void;
  onDelete: (mealId: string) => void;
  onClose: () => void;
}

const MEAL_SLOTS: MealEntry['mealSlot'][] = [
  'breakfast',
  'lunch',
  'dinner',
  'peri_workout',
  'snack',
];

const MealEditForm: React.FC<{
  meal: MealEntry;
  groupThumbnailUrl?: string;
  sourceFood?: FoodItem;
  onSave: (updated: MealEntry) => void;
  onDelete: (mealId: string) => void;
  onClose: () => void;
}> = ({ meal, groupThumbnailUrl, sourceFood, onSave, onDelete, onClose }) => {
  const thumbnailUrl = meal.photoThumbnailUrl || groupThumbnailUrl;
  const hasAiDetails = Boolean(
    meal.mealGroupTitle || meal.aiExplanation || meal.foodScore || thumbnailUrl
  );
  const baseServingG = sourceFood?.servingSizeG || meal.grams || 100;
  const unitOptions = useMemo(
    () =>
      getServingUnitsForFood({
        servingSizeG: baseServingG,
        servingLabel: sourceFood?.servingLabel || meal.servingLabel,
      }),
    [baseServingG, meal.servingLabel, sourceFood?.servingLabel]
  );

  const initialUnit = useMemo(
    () => inferServingUnitFromMeal(meal.servingLabel, baseServingG, meal.grams),
    [baseServingG, meal.grams, meal.servingLabel]
  );

  const [unit, setUnit] = useState<ServingUnitId>(initialUnit);
  const [qty, setQty] = useState<number>(() =>
    gramsToServingQuantity(Math.max(1, meal.grams), initialUnit, baseServingG)
  );
  const [mealSlot, setMealSlot] = useState<MealEntry['mealSlot']>(meal.mealSlot);
  const [loggedHour, setLoggedHour] = useState<number>(meal.loggedHour);

  const activeUnitOpt = unitOptions.find((u) => u.id === unit) || unitOptions[0];
  const computedGrams = servingQuantityToGrams(
    qty,
    unit,
    sourceFood?.servingSizeG || meal.grams || 100
  );
  const preview = useMemo(
    () =>
      rescaleMealEntry(meal, {
        grams: computedGrams,
        servingLabel: formatServingLabel(
          qty,
          unit,
          computedGrams,
          sourceFood?.servingLabel
        ),
        mealSlot,
        loggedHour,
        sourceFood,
      }),
    [computedGrams, loggedHour, meal, mealSlot, qty, sourceFood, unit]
  );

  const handleUnitChange = (nextUnit: ServingUnitId) => {
    const nextQty = gramsToServingQuantity(
      computedGrams,
      nextUnit,
      sourceFood?.servingSizeG || meal.grams || 100
    );
    setUnit(nextUnit);
    setQty(nextQty);
  };

  return (
    <div className="space-y-7">
      <FoodCore
        calories={preview.calories}
        proteinG={preview.proteinG}
        fatG={preview.fatG}
        carbsG={preview.carbsG}
      />

      <div>
        <div className="flex items-end gap-3">
          <NumericKeypadStepper
            label="How much"
            value={qty}
            onChange={setQty}
            step={activeUnitOpt.step}
            min={activeUnitOpt.decimals === 0 ? 1 : 0.1}
            max={activeUnitOpt.id === 'g' ? 2500 : 100}
            decimals={activeUnitOpt.decimals}
          />
          <span className="pb-4 text-[0.9375rem] text-ink-dim nums">
            {activeUnitOpt.id === 'g' ? 'grams' : `${computedGrams}g`}
          </span>
        </div>
        <div className="mt-3 -mx-5 px-5 flex gap-2 overflow-x-auto no-scrollbar">
          {unitOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={unit === opt.id}
              onClick={() => handleUnitChange(opt.id)}
              className="mf-press mf-chip shrink-0"
            >
              {opt.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2.5 text-[1rem] font-semibold text-ink">Meal</h3>
        <div className="flex flex-wrap gap-2">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              aria-pressed={mealSlot === slot}
              onClick={() => setMealSlot(slot)}
              className="mf-press mf-chip"
            >
              {MEAL_LABELS[slot]}
            </button>
          ))}
        </div>
        <label htmlFor="edit-meal-hour" className="block mt-5 mb-1.5 text-[0.875rem] text-ink-dim">
          Time
        </label>
        <select
          id="edit-meal-hour"
          value={loggedHour}
          onChange={(e) => setLoggedHour(Number(e.target.value))}
          className="mf-field w-full nums cursor-pointer"
        >
          {Array.from({ length: 24 }).map((_, h) => (
            <option key={h} value={h}>
              {formatHourLabel(h)}
            </option>
          ))}
        </select>
      </div>

      {hasAiDetails && (
        <FoldRow
          title="What the photo showed"
          value={meal.foodScore ? `${meal.foodScore.score} of 100` : undefined}
        >
          <div className="space-y-3">
            {thumbnailUrl && (
              <img
                src={thumbnailUrl}
                alt={meal.mealGroupTitle || meal.name}
                className="w-full aspect-video object-cover rounded-[16px]"
              />
            )}
            {meal.mealGroupTitle && (
              <p className="text-[1rem] font-semibold text-ink">{meal.mealGroupTitle}</p>
            )}
            {meal.aiExplanation && (
              <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{meal.aiExplanation}</p>
            )}
            {meal.foodScore && (
              <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">
                <span className="font-semibold text-ink">{meal.foodScore.grade}. </span>
                {meal.foodScore.why}
              </p>
            )}
          </div>
        </FoldRow>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onDelete(meal.id);
            onClose();
          }}
          className="mf-press mf-chip min-h-[52px] shrink-0"
        >
          Delete
        </button>
        <button
          type="button"
          onClick={() => {
            onSave(preview);
            onClose();
          }}
          className="mf-press mf-btn-white flex-1 min-h-[52px]"
        >
          Save changes
        </button>
      </div>
    </div>
  );
};

export const MealEditModal: React.FC<MealEditModalProps> = ({
  meal,
  groupThumbnailUrl,
  sourceFood,
  onSave,
  onDelete,
  onClose,
}) => (
  <BottomSheetModal
    open={Boolean(meal)}
    onClose={onClose}
    title={meal ? meal.name : 'Edit food'}
    subtitle={meal ? `${formatHourLabel(meal.loggedHour)}, ${meal.servingLabel}` : undefined}
  >
    {meal && (
      <MealEditForm
        key={meal.id}
        meal={meal}
        groupThumbnailUrl={groupThumbnailUrl}
        sourceFood={sourceFood}
        onSave={onSave}
        onDelete={onDelete}
        onClose={onClose}
      />
    )}
  </BottomSheetModal>
);
