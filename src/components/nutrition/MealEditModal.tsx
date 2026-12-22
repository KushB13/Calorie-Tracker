import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Sparkles, Trash2 } from 'lucide-react';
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
  const [aiDetailsOpen, setAiDetailsOpen] = useState(false);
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
    <div className="space-y-4">
      {/* Serving Unit Pills */}
      <div className="space-y-2">
        <div className="text-[12px] font-semibold text-ink-dim">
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
                  ? 'bg-ink text-on-ink font-semibold'
                  : 'bg-surface-inset text-ink-dim hover:text-ink'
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
          label={`Quantity (${activeUnitOpt.shortLabel})`}
          value={qty}
          onChange={setQty}
          step={activeUnitOpt.step}
          min={activeUnitOpt.decimals === 0 ? 1 : 0.1}
          max={activeUnitOpt.id === 'g' ? 2500 : 100}
          unit={activeUnitOpt.shortLabel}
          decimals={activeUnitOpt.decimals}
        />
        <div className="text-[12px] nums text-ink-dim px-0.5">
          Equals <strong className="text-ink">{computedGrams}g</strong> ({preview.servingLabel})
        </div>
      </div>

      {/* Live 4-Macro Preview */}
      <div className="grid grid-cols-4 gap-2 text-center nums">
        {[
          { l: 'Calories', v: `${preview.calories}`, c: 'var(--color-calories)' },
          { l: 'Protein', v: `${preview.proteinG}g`, c: 'var(--color-protein)' },
          { l: 'Fat', v: `${preview.fatG}g`, c: 'var(--color-fat)' },
          { l: 'Carbs', v: `${preview.carbsG}g`, c: 'var(--color-carbs)' },
        ].map((m) => (
          <div key={m.l} className="py-2 rounded-xl bg-surface-1 border border-hairline">
            <div className="text-[12px] text-ink-faint">{m.l}</div>
            <div className="text-[14px] font-bold mt-0.5" style={{ color: m.c }}>
              {m.v}
            </div>
          </div>
        ))}
      </div>

      {/* Meal Slot */}
      <div className="space-y-2">
        <div className="text-[12px] font-semibold text-ink-dim">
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
                  ? 'bg-ink text-on-ink font-semibold'
                  : 'bg-surface-inset text-ink-dim hover:text-ink'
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
          className="block text-[12px] font-semibold text-ink-dim"
        >
          Logged Time
        </label>
        <select
          id="edit-meal-hour"
          value={loggedHour}
          onChange={(e) => setLoggedHour(Number(e.target.value))}
          className="w-full h-11 px-3.5 rounded-xl bg-surface-inset border border-edge nums text-[13.5px] text-ink cursor-pointer"
        >
          {Array.from({ length: 24 }).map((_, h) => (
            <option key={h} value={h}>
              {formatHourLabel(h)}
            </option>
          ))}
        </select>
      </div>

      {/* Expandable AI Scan Details */}
      {hasAiDetails && (
        <div className="rounded-2xl bg-surface-1 border border-hairline overflow-hidden">
          <button
            type="button"
            aria-expanded={aiDetailsOpen}
            onClick={() => setAiDetailsOpen((prev) => !prev)}
            className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-surface-2/60 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-calories shrink-0" aria-hidden="true" />
              <span className="text-[13px] font-semibold text-ink truncate">
                AI Scan Details
                {meal.foodScore ? ` • ${meal.foodScore.score}/100` : ''}
              </span>
            </div>
            {aiDetailsOpen ? (
              <ChevronUp className="w-4 h-4 text-ink-dim shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-ink-dim shrink-0" />
            )}
          </button>

          {aiDetailsOpen && (
            <div className="px-3.5 pb-3.5 pt-2 border-t border-hairline space-y-2.5">
              {meal.mealGroupTitle && (
                <div className="text-[14px] font-semibold text-ink">
                  {meal.mealGroupTitle}
                </div>
              )}
              {thumbnailUrl && (
                <div className="aspect-video rounded-xl bg-canvas border border-hairline overflow-hidden">
                  <img
                    src={thumbnailUrl}
                    alt={meal.mealGroupTitle || meal.name}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              {meal.aiExplanation && (
                <p className="text-[13px] text-ink-soft leading-[1.45]">
                  {meal.aiExplanation}
                </p>
              )}
              {meal.foodScore && (() => {
                const s = meal.foodScore.score;
                const color =
                  s >= 82 ? 'var(--color-carbs)' : s >= 66 ? 'var(--color-calories)' : s >= 48 ? 'var(--color-fat)' : 'var(--color-trend)';
                return (
                  <div className="p-3 rounded-xl bg-canvas border border-hairline space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold text-ink">
                        {meal.foodScore.grade}
                      </span>
                      <span
                        className="text-[13px] font-bold nums"
                        style={{ color }}
                      >
                        {s}/100
                      </span>
                    </div>
                    <p className="text-[12.5px] text-ink-soft leading-[1.4]">
                      {meal.foodScore.why}
                    </p>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => {
            onDelete(meal.id);
            onClose();
          }}
          className="h-11 px-4 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Trash2 className="w-4 h-4 text-ink-dim" />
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
  groupThumbnailUrl,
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
        groupThumbnailUrl={groupThumbnailUrl}
        sourceFood={sourceFood}
        onSave={onSave}
        onDelete={onDelete}
        onClose={onClose}
      />
    )}
  </BottomSheetModal>
);
