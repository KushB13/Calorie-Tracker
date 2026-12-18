import React from 'react';
import type { TargetMuscleSummary } from '@/lib/fitnessEngine';
import { MuscleSilhouette } from '@/components/fitness/MuscleSilhouette';

function formatSets(sets: number): string {
  return Number.isInteger(sets) ? String(sets) : sets.toFixed(1);
}

/**
 * Target Muscles horizontal card strip (docs/design.md §8 FITNESS): one card per muscle trained
 * this week, with a body silhouette, exercise count and weekly hard sets.
 */
export const TargetMusclesStrip: React.FC<{ muscles: TargetMuscleSummary[] }> = ({ muscles }) => (
  <section aria-label="Target Muscles" className="space-y-3">
    <h2 className="px-0.5 text-[18px] font-bold tracking-[-0.015em] text-white">Target Muscles</h2>
    {muscles.length === 0 ? (
      <p className="px-0.5 text-[14px] text-[#B0B0B0]">
        No training logged in the last 7 days.
      </p>
    ) : (
      <ul className="flex gap-2.5 overflow-x-auto -mx-4 px-4 scroll-px-4 pb-1 snap-x">
        {muscles.map((m) => (
          <li
            key={m.muscle}
            data-testid="target-muscle-card"
            className="snap-start shrink-0 flex items-center gap-3 pl-2.5 pr-4 py-2.5 rounded-2xl bg-[var(--bg-surface-1)] border border-[var(--border-hairline)]"
          >
            <MuscleSilhouette muscle={m.muscle} />
            <div className="min-w-[88px]">
              <div className="text-[15px] font-semibold text-white">{m.label}</div>
              <div className="text-[12.5px] text-[#B0B0B0] tabular-telemetry">
                {m.exerciseCount} {m.exerciseCount === 1 ? 'exercise' : 'exercises'}
              </div>
              <div className="text-[12.5px] text-[#B0B0B0] tabular-telemetry">
                {formatSets(m.weeklySets)} sets
              </div>
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>
);
