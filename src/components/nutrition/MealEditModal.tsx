import React, { useMemo, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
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
import { formatHourLabel } from '@/utils/date';
import type { FoodItem, MealEntry } from '@/types';

export interface MealEditModalProps {
  meal: MealEntry | null;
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
  sourceFood?: FoodItem;
  onSave: (updated: MealEntry) => void;
  onDelete: (mealId: string) => void;
  onClose: () => void;
}> = ({ meal, sourceFood, onSave, onDelete, onClose }) => {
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
    <div className="space-y-4">
      {/* Serving Unit Pills */}
      <div className="space-y-2">
        <div className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]">
          Serving Unit
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {unitOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleUnitChange(opt.id)}
              className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-full text-[13px] font-medium cursor-pointer transition-colors ${
                unit === opt.id
                  ? 'bg-white text-[#121212] font-semibold'
                  : 'bg-[#262626] text-[#B0B0B0] hover:text-white'
              }`}
            >
              {opt.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Quantity Stepper */}
      <div className="space-y-1.5">
        <NumericKeypadStepper
          label={`QUANTITY (${activeUnitOpt.shortLabel.toUpperCase()})`}
          value={qty}
          onChange={setQty}
          step={activeUnitOpt.step}
          min={activeUnitOpt.decimals === 0 ? 1 : 0.1}
          max={activeUnitOpt.id === 'g' ? 2500 : 100}
          unit={activeUnitOpt.shortLabel}
          decimals={activeUnitOpt.decimals}
        />
        <div className="text-[12px] tabular-telemetry text-[#B0B0B0] px-0.5">
          Equals <strong className="text-white">{computedGrams}g</strong> ({preview.servingLabel})
        </div>
      </div>

      {/* Live 4-Macro Preview */}
      <div className="grid grid-cols-4 gap-2 text-center tabular-telemetry">
        {[
          { l: 'KCAL', v: `${preview.calories}`, c: '#5B9DF9' },
          { l: 'PRO', v: `${preview.proteinG}g`, c: '#F5805B' },
          { l: 'FAT', v: `${preview.fatG}g`, c: '#F8D053' },
          { l: 'CARB', v: `${preview.carbsG}g`, c: '#50B87F' },
        ].map((m) => (
          <div key={m.l} className="py-2 rounded-xl bg-[#222222] border border-[#2A2A2A]">
            <div className="text-[12px] text-[#8E8E8E]">{m.l}</div>
            <div className="text-[14px] font-bold mt-0.5" style={{ color: m.c }}>
              {m.v}
            </div>
          </div>
        ))}
      </div>

      {/* Meal Slot */}
      <div className="space-y-2">
        <div className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]">
          Meal Slot
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setMealSlot(slot)}
              className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-full text-[13px] capitalize cursor-pointer ${
                mealSlot === slot
                  ? 'bg-white text-[#121212] font-semibold'
                  : 'bg-[#262626] text-[#B0B0B0] hover:text-white'
              }`}
            >
              {slot.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Logged Hour */}
      <div className="space-y-1.5">
        <label
          htmlFor="edit-meal-hour"
          className="block text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]"
        >
          Logged Time
        </label>
        <select
          id="edit-meal-hour"
          value={loggedHour}
          onChange={(e) => setLoggedHour(Number(e.target.value))}
          className="w-full h-11 px-3.5 rounded-xl bg-[#262626] border border-[#343434] tabular-telemetry text-[13.5px] text-white cursor-pointer"
        >
          {Array.from({ length: 24 }).map((_, h) => (
            <option key={h} value={h}>
              {formatHourLabel(h)}
            </option>
          ))}
        </select>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => {
            onDelete(meal.id);
            onClose();
          }}
          className="h-11 px-4 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-[13px] font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Trash2 className="w-4 h-4 text-[#B0B0B0]" />
          <span>Delete</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onSave(preview);
            onClose();
          }}
          className="flex-1 h-11 mf-btn-white text-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Check className="w-4 h-4 stroke-[2.5]" />
          <span>Save Changes</span>
        </button>
      </div>
    </div>
  );
};

export const MealEditModal: React.FC<MealEditModalProps> = ({
  meal,
  sourceFood,
  onSave,
  onDelete,
  onClose,
}) => (
  <BottomSheetModal
    open={Boolean(meal)}
    onClose={onClose}
    title={meal ? `Edit ${meal.name}` : 'Edit Meal'}
    subtitle={meal ? `Logged at ${formatHourLabel(meal.loggedHour)} • ${meal.servingLabel}` : undefined}
  >
    {meal && (
      <MealEditForm
        key={meal.id}
        meal={meal}
        sourceFood={sourceFood}
        onSave={onSave}
        onDelete={onDelete}
        onClose={onClose}
      />
    )}
  </BottomSheetModal>
);
