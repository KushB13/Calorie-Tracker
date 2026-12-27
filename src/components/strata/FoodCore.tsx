import React from 'react';
import { Seam } from '@/components/strata/Seam';
import { splitIntoChannels } from '@/lib/strataEngine';

/** Calories at which the band reaches its full height */
const FULL_KCAL = 900;

/**
 * A food or meal before it goes into the day: its calories, and the layer it will add. The layer
 * gets thicker as the amount goes up. Runs to both edges of a sheet with 20px side padding.
 */
export const FoodCore: React.FC<{
  calories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  seed?: number;
  /** Shows the number smaller, for lists of meals */
  compact?: boolean;
}> = ({ calories, proteinG, fatG, carbsG, seed = 2.4, compact = false }) => {
  const kcal = Math.max(0, Math.round(calories));
  const full = compact ? 48 : 72;
  const height = 24 + Math.min(1, kcal / FULL_KCAL) * (full - 24);
  return (
    <div className="nums">
      {!compact && (
        <p className="flex items-baseline gap-2.5">
          <span className="mf-hero text-[clamp(56px,3.5rem,18.6667*var(--frame-vw))]">{kcal.toLocaleString('en-US')}</span>
          <span className="text-[1.0625rem] text-ink-dim">calories</span>
        </p>
      )}
      {/* The room for a full layer is always there, so nothing below moves under a finger */}
      <div className="-mx-5 overflow-hidden" style={{ height: full }}>
        <div
          className="mf-settle h-full origin-bottom"
          style={{ transform: `scaleY(${(height / full).toFixed(3)})` }}
        >
          <Seam channels={splitIntoChannels([{ calories: kcal, proteinG, fatG, carbsG }])} seed={seed} />
        </div>
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem]">
        {(
          [
            ['Protein', proteinG, 'text-protein'],
            ['Fat', fatG, 'text-fat'],
            ['Carbs', carbsG, 'text-carbs'],
          ] as const
        ).map(([name, grams, color]) => (
          <div key={name} className="flex gap-1.5">
            <dt className="text-ink-dim">{name}</dt>
            <dd className={`font-bold ${color}`}>{Math.round(grams)}g</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
