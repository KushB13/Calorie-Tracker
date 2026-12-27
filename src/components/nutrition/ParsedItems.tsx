import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { ClearableNumberInput } from '@/components/ui/ClearableNumberInput';
import { CoreSample } from '@/components/strata/CoreSample';
import type { ParsedMealItem } from '@/services/aiService';

export type ParsedItemPatch = {
  name?: string;
  grams?: number;
  kcal?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

const amounts = (it: ParsedMealItem) => {
  const mult = it.grams / 100;
  return {
    calories: Math.round(it.food.caloriesPer100g * mult),
    proteinG: round1(it.food.proteinPer100g * mult),
    carbsG: round1(it.food.carbsPer100g * mult),
    fatG: round1(it.food.fatPer100g * mult),
  };
};

/** Calories and macros of several found foods together. */
export const totalOfItems = (items: ParsedMealItem[]) =>
  items.map(amounts).reduce(
    (s, a) => ({
      calories: s.calories + a.calories,
      proteinG: s.proteinG + a.proteinG,
      carbsG: s.carbsG + a.carbsG,
      fatG: s.fatG + a.fatG,
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );

/** The foods Coach found in a photo or a sentence. Each can be corrected or taken out before logging. */
export const ParsedItems: React.FC<{
  items: ParsedMealItem[];
  editingIdx: number | null;
  onEdit: (idx: number | null) => void;
  onChange: (idx: number, patch: ParsedItemPatch) => void;
  onRemove: (idx: number) => void;
  nameLabel: string;
  disabled?: boolean;
}> = ({ items, editingIdx, onEdit, onChange, onRemove, nameLabel, disabled = false }) => (
  <div className="divide-y divide-ink/10">
    {items.map((it, i) => {
      const a = amounts(it);
      const isEditing = editingIdx === i;
      return (
        <div key={`${it.food.id}_${i}`} className="py-3">
          <div className="flex items-center gap-3">
            <CoreSample item={a} />
            <div className="min-w-0 flex-1">
              <div className="text-[1rem] font-semibold text-ink leading-snug">{it.food.name}</div>
              <div className="mt-0.5 text-[0.875rem] nums text-ink-dim">
                {a.calories} calories, {it.grams}g
              </div>
            </div>
            <button
              type="button"
              disabled={disabled}
              aria-label={isEditing ? undefined : `Edit ${it.food.name}`}
              onClick={() => onEdit(isEditing ? null : i)}
              className={`mf-press mf-chip disabled:opacity-50 ${isEditing ? '' : 'mf-chip-icon'}`}
            >
              {isEditing ? 'Done' : <Pencil className="w-4 h-4" />}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRemove(i)}
              aria-label={`Remove ${it.food.name}`}
              className="mf-press mf-chip mf-chip-icon disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {isEditing && (
            <div className="mt-3 space-y-3 mf-settle-in">
              <input
                type="text"
                aria-label={nameLabel}
                value={it.food.name}
                onChange={(e) => onChange(i, { name: e.target.value })}
                className="mf-field w-full"
              />
              <div className="grid grid-cols-3 big:grid-cols-1 gap-3">
                {(
                  [
                    ['Grams', it.grams, 'grams'],
                    ['Calories', a.calories, 'kcal'],
                    ['Protein (g)', a.proteinG, 'proteinG'],
                    ['Fat (g)', a.fatG, 'fatG'],
                    ['Carbs (g)', a.carbsG, 'carbsG'],
                  ] as const
                ).map(([label, value, key]) => (
                  <label key={key} className="block">
                    <span className="block mb-1.5 text-[0.875rem] text-ink-dim">{label}</span>
                    <ClearableNumberInput
                      min={key === 'grams' ? 1 : 0}
                      emptyFallback={key === 'grams' ? 1 : 0}
                      step={key === 'grams' || key === 'kcal' ? 1 : 0.5}
                      value={value}
                      onValueChange={(next) => onChange(i, { [key]: next })}
                      className="mf-field w-full nums"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    })}
  </div>
);
