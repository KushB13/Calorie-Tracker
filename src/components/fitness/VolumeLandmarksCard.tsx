import React from 'react';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import type { MuscleVolumeLandmark } from '@/lib/fitnessEngine';

export interface VolumeLandmarksCardProps {
  landmarks: MuscleVolumeLandmark[];
}

export const VolumeLandmarksCard: React.FC<VolumeLandmarksCardProps> = ({ landmarks }) => {
  return (
    <TelemetryCard
      microLabel="HYPERTROPHY VOLUME (7-DAY)"
      title="Weekly Hard Sets vs. MEV / MAV / MRV"
    >
      <div className="flex items-center gap-3 text-[10px] font-mono-telemetry text-[#9E9E9E] mb-3">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#50B87F]" /> Optimal
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#A882F6]" /> MAV–MRV
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#64748B]" /> Base / Cap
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
                  ? '#5C6673'
                  : '#7A7A7A';

          return (
            <div
              key={m.muscle}
              className="p-2.5 rounded-xl bg-[#242424] border border-[#303030] space-y-1.5"
            >
              <div className="flex items-center justify-between text-[12px] tabular-telemetry">
                <span className="font-medium text-[#E5E5E5]">{m.label}</span>
                <span className="font-mono-telemetry text-[#9E9E9E]">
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
