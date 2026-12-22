import React from 'react';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import type { MuscleVolumeLandmark } from '@/lib/fitnessEngine';

export interface VolumeLandmarksCardProps {
  landmarks: MuscleVolumeLandmark[];
}

export const VolumeLandmarksCard: React.FC<VolumeLandmarksCardProps> = ({ landmarks }) => {
  return (
    <TelemetryCard
      title="Weekly Hard Sets vs. MEV / MAV / MRV"
    >
      <div className="flex items-center gap-3 text-[12px] nums text-ink-dim mb-3">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-carbs" /> Optimal
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-trend" /> MAV–MRV
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[var(--color-overflow-accent)]" /> Base / Cap
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2.5">
        {landmarks.map((m) => {
          const maxScale = Math.max(m.mrv + 2, m.completedSets);
          const pct = Math.min(100, (m.completedSets / maxScale) * 100);
          const mevPct = (m.mev / maxScale) * 100;
          const mavPct = (m.mav / maxScale) * 100;

          const barColor =
            m.zone === 'mev_to_mav'
              ? 'var(--color-carbs)'
              : m.zone === 'mav_to_mrv'
                ? 'var(--color-trend)'
                : m.zone === 'above_mrv'
                  ? 'var(--color-overflow-accent)'
                  : 'var(--color-ink-faint)';

          return (
            <div
              key={m.muscle}
              className="p-2.5 rounded-xl bg-surface-inset border border-hairline space-y-1.5"
            >
              <div className="flex items-center justify-between text-[12px] nums">
                <span className="font-medium text-ink">{m.label}</span>
                <span className="nums text-ink-dim">
                  <strong className="text-ink">{m.completedSets}</strong> / {m.mev}–{m.mrv} sets
                </span>
              </div>
              <div className="relative w-full h-2 rounded-full bg-canvas overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: barColor }}
                />
                {/* MEV and MAV Landmark Ticks */}
                <div
                  className="absolute top-0 bottom-0 w-[1.5px] bg-ink/30"
                  style={{ left: `${mevPct}%` }}
                  title={`MEV: ${m.mev}`}
                />
                <div
                  className="absolute top-0 bottom-0 w-[1.5px] bg-calories/65"
                  style={{ left: `${mavPct}%` }}
                  title={`MAV: ${m.mav}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </TelemetryCard>
  );
};
