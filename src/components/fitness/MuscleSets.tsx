import React, { useState } from 'react';
import { MuscleSilhouette } from '@/components/fitness/MuscleSilhouette';
import type { MuscleVolumeLandmark, TargetMuscleSummary } from '@/lib/fitnessEngine';

const setsText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Hard sets per muscle in the last 7 days, against the range that suits most people. */
export const MuscleSets: React.FC<{
  landmarks: MuscleVolumeLandmark[];
  trained: TargetMuscleSummary[];
}> = ({ landmarks, trained }) => {
  const worked = landmarks.filter((m) => m.completedSets > 0);
  const resting = landmarks.filter((m) => m.completedSets === 0);
  worked.sort((a, b) => b.completedSets - a.completedSets);

  const [showAll, setShowAll] = useState(false);

  return (
    <div>
      {worked.length === 0 ? (
        <p className="text-[15px] text-ink-dim">Nothing trained in the last 7 days.</p>
      ) : (
        <ul className="space-y-4">
          {(showAll ? worked : worked.slice(0, 5)).map((m) => {
            const scale = Math.max(m.mrv + 2, m.completedSets);
            const exercises = trained.find((t) => t.muscle === m.muscle)?.exerciseCount ?? 0;
            return (
              <li key={m.muscle} data-testid="muscle-sets" className="flex items-center gap-3.5">
                <MuscleSilhouette muscle={m.muscle} className="shrink-0 w-10 h-[52px]" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[16px] font-semibold text-ink">{m.label}</span>
                    <span className="text-[16px] font-bold nums text-ink">{setsText(m.completedSets)} sets</span>
                  </div>
                  <div
                    role="img"
                    aria-label={`${m.label}: ${setsText(m.completedSets)} sets, aim for ${m.mev} to ${m.mrv}`}
                    className="relative mt-1.5 h-3 rounded-full bg-ink/10 overflow-hidden"
                  >
                    <div
                      className="absolute inset-y-0 bg-ink/20"
                      style={{ left: `${(m.mev / scale) * 100}%`, width: `${((m.mrv - m.mev) / scale) * 100}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 rounded-full bg-strength"
                      style={{
                        width: `${(m.completedSets / scale) * 100}%`,
                        transition: 'width var(--dur-data) var(--ease-data-flow)',
                      }}
                    />
                  </div>
                  <div className="mt-1.5 text-[14px] text-ink-dim nums">
                    {exercises} {exercises === 1 ? 'exercise' : 'exercises'}, aim for {m.mev} to {m.mrv} sets
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {worked.length > 5 && (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="mf-press mf-chip mt-6"
        >
          {showAll ? 'Show fewer' : `Show all ${worked.length} muscles`}
        </button>
      )}
      {worked.length > 0 && resting.length > 0 && (
        <p className="mt-6 text-[15px] text-ink-dim leading-snug">
          Not trained yet: {resting.map((m) => m.label.toLowerCase()).join(', ')}.
        </p>
      )}
    </div>
  );
};
