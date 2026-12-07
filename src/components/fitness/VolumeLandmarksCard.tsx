import React from 'react';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import type { MuscleVolumeLandmark } from '@/lib/fitnessEngine';

export interface VolumeLandmarksCardProps {
  landmarks: MuscleVolumeLandmark[];
}

export const VolumeLandmarksCard: React.FC<VolumeLandmarksCardProps> = ({ landmarks }) => {
  return (
    <TelemetryCard
      microLabel="HYPERTROPHY VOLUME TELEMETRY (7-DAY ROLLING)"
      title="Weekly Hard Sets vs. MEV / MAV / MRV"
      rightSlot={
        <div className="flex items-center gap-2 text-[10px] font-mono-telemetry text-[#8E95A2]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#818CF8]" /> MEV–MAV
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" /> Optimal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#475569]" /> High/MRV
          </span>
        </div>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {landmarks.map((m) => {
          const maxScale = Math.max(m.mrv + 2, m.completedSets);
          const pct = Math.min(100, (m.completedSets / maxScale) * 100);
          const mevPct = (m.mev / maxScale) * 100;
          const mavPct = (m.mav / maxScale) * 100;

          const barColor =
            m.zone === 'mev_to_mav'
              ? '#10B981'
              : m.zone === 'mav_to_mrv'
                ? '#818CF8'
                : m.zone === 'above_mrv'
                  ? '#475569'
                  : '#64748B';

          return (
            <div
              key={m.muscle}
              className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.05] space-y-1.5"
            >
              <div className="flex items-center justify-between text-[12px] tabular-telemetry">
                <span className="font-medium text-[#E5E7EB]">{m.label}</span>
                <span className="font-mono-telemetry text-[#94A3B8]">
                  <strong className="text-[#F9FAFB]">{m.completedSets}</strong> / {m.mev}–{m.mrv}{' '}
                  sets
                </span>
              </div>
              <div className="relative w-full h-2 rounded-full bg-[#0E1014] overflow-hidden">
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
                  className="absolute top-0 bottom-0 w-[1.5px] bg-[#00D2FF]/50"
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
