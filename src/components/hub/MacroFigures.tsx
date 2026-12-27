import React from 'react';
import { CountUp } from '@/components/ui/CountUp';
import type { NutritionBarId } from '@/types';

export interface MacroFigure {
  id: NutritionBarId;
  eaten: number;
  goal: number;
  mode?: 'consumed' | 'remaining';
}

const META: Record<NutritionBarId, { name: string; unit: string }> = {
  calories: { name: 'Calories', unit: '' },
  protein: { name: 'Protein', unit: 'g' },
  fat: { name: 'Fat', unit: 'g' },
  carbs: { name: 'Carbs', unit: 'g' },
};

const whole = (n: number) => Math.round(n).toLocaleString('en-US');

/** The day's macros as numbers in the colour of their layer. */
export const MacroFigures: React.FC<{ figures: MacroFigure[] }> = ({ figures }) => (
  <div
    className="grid gap-3"
    style={{ gridTemplateColumns: `repeat(${Math.max(1, figures.length)}, minmax(0, 1fr))` }}
  >
    {figures.map(({ id, eaten, goal, mode = 'consumed' }) => {
      const left = goal - eaten;
      const { name, unit } = META[id];
      return (
        <div key={id} className="min-w-0">
          <div className="nums whitespace-nowrap text-[14px] max-[359px]:text-[12px] text-ink-dim">
            <span
              className="text-[24px] max-[359px]:text-[20px] font-bold tracking-[-0.02em]"
              style={{ color: `var(--color-${id})` }}
            >
              <CountUp value={mode === 'remaining' ? Math.abs(left) : eaten} />
            </span>
            {mode === 'remaining' ? `${unit} ${left < 0 ? 'above' : 'left'}` : ` / ${whole(goal)}${unit}`}
          </div>
          <div className="text-[14px] font-medium text-ink">{name}</div>
        </div>
      );
    })}
  </div>
);
