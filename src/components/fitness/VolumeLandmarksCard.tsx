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
      <div className="flex items-center gap-3 text-[12px] tabular-telemetry text-[#B0B0B0] mb-3">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#50B87F]" /> Optimal
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#A882F6]" /> MAV–MRV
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
              ? '#50B87F'
              : m.zone === 'mav_to_mrv'
                ? '#A882F6'
                : m.zone === 'above_mrv'
                  ? 'var(--color-overflow-accent)'
                  : '#7A7A7A';

          return (
            <div
              key={m.muscle}
              className="p-2.5 rounded-xl bg-[#262626] border border-[#2A2A2A] space-y-1.5"
            >
              <div className="flex items-center justify-between text-[12px] tabular-telemetry">
                <span className="font-medium text-[#F5F5F5]">{m.label}</span>
                <span className="tabular-telemetry text-[#B0B0B0]">
                  <strong className="text-white">{m.completedSets}</strong> / {m.mev}–{m.mrv} sets
                </span>
              </div>
              <div className="relative w-full h-2 rounded-full bg-[#181818] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: barColor }}
                />
                {/* MEV and MAV Landmark Ticks */}
                <div
                  className="absolute top-0 bottom-0 w-[1.5px] bg-white/30"
                  style={{ left: `${mevPct}%` }}
                  title={`MEV: ${m.mev}`}
                />
                <div
                  className="absolute top-0 bottom-0 w-[1.5px] bg-[#5B9DF9]/65"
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
