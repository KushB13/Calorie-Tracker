import React from 'react';
import type { MacroTargets, SplitDayPlan } from '@/types';

export interface MacroColumnsGridProps {
  macroTargets: MacroTargets;
  calorieCyclingEnabled: boolean;
  splitDays: SplitDayPlan[];
}

const WEEKDAYS = [
  { label: 'M', dow: 1 },
  { label: 'T', dow: 2 },
  { label: 'W', dow: 3 },
  { label: 'T', dow: 4 },
  { label: 'F', dow: 5 },
  { label: 'S', dow: 6 },
  { label: 'S', dow: 0 },
];

/**
 * MacroFactor's signature 7-day stacked colored macro columns:
 * Sky Blue pill (#5B9DF9) for calories, Coral (#F5805B) for Protein,
 * Golden Yellow (#F8D053) for Fat, Mint Green (#50B87F) for Carbs.
 */
export const MacroColumnsGrid: React.FC<MacroColumnsGridProps> = ({
  macroTargets,
  calorieCyclingEnabled,
  splitDays,
}) => {
  const trainingDows = new Set(splitDays.map((d) => d.dayOfWeek).filter((d) => d !== undefined));

  const dayColumns = WEEKDAYS.map((day) => {
    const isTrain = calorieCyclingEnabled && trainingDows.has(day.dow);
    const kcal = calorieCyclingEnabled
      ? isTrain
        ? (macroTargets.trainingDayCalories ?? macroTargets.calories)
        : (macroTargets.restDayCalories ?? macroTargets.calories)
      : macroTargets.calories;
    const carbs = calorieCyclingEnabled
      ? isTrain
        ? (macroTargets.trainingDayCarbsG ?? macroTargets.carbsG)
        : (macroTargets.restDayCarbsG ?? macroTargets.carbsG)
      : macroTargets.carbsG;
    const protein = macroTargets.proteinG;
    const fat = macroTargets.fatG;

    const pKcal = protein * 4;
    const fKcal = fat * 9;
    const cKcal = carbs * 4;
    const sum = Math.max(1, pKcal + fKcal + cKcal);

    return {
      ...day,
      kcal,
      protein,
      fat,
      carbs,
      pHeight: Math.max(36, Math.round((pKcal / sum) * 195)),
      fHeight: Math.max(36, Math.round((fKcal / sum) * 195)),
      cHeight: Math.max(46, Math.round((cKcal / sum) * 195)),
    };
  });

  return (
    <div className="grid grid-cols-7 gap-1 select-none">
      {dayColumns.map((col, idx) => (
        <div
          key={idx}
          className="min-w-0 flex flex-col items-center gap-1 mf-card-enter"
          style={{ ['--stagger' as string]: `${idx * 32}ms` }}
        >
          {/* Sky-Blue Calorie Pill */}
          <div className="w-full py-1 px-0.5 rounded-full bg-[#5B9DF9] text-[#121212] tabular-telemetry text-[12px] tracking-[-0.025em] font-bold text-center whitespace-nowrap overflow-hidden">
            {col.kcal}
          </div>

          {/* Protein Block (#F5805B) */}
          <div
            className="w-full px-0.5 rounded-[4px] bg-[#F5805B] text-[#121212] tabular-telemetry text-[12px] tracking-[-0.025em] font-semibold flex items-center justify-center whitespace-nowrap overflow-hidden mf-bar-grow"
            style={{ height: col.pHeight, animationDelay: `${idx * 30}ms` }}
          >
            {col.protein}P
          </div>

          {/* Fat Block (#F8D053) */}
          <div
            className="w-full px-0.5 rounded-[4px] bg-[#F8D053] text-[#121212] tabular-telemetry text-[12px] tracking-[-0.025em] font-semibold flex items-center justify-center whitespace-nowrap overflow-hidden mf-bar-grow"
            style={{ height: col.fHeight, animationDelay: `${idx * 30 + 40}ms` }}
          >
            {col.fat}F
          </div>

          {/* Carbs Block (#50B87F) */}
          <div
            className="w-full px-0.5 rounded-[4px] bg-[#50B87F] text-[#121212] tabular-telemetry text-[12px] tracking-[-0.025em] font-semibold flex items-center justify-center whitespace-nowrap overflow-hidden mf-bar-grow"
            style={{ height: col.cHeight, animationDelay: `${idx * 30 + 80}ms` }}
          >
            {col.carbs}C
          </div>

          {/* Weekday Label */}
          <span className="text-[12px] text-[#B0B0B0] font-medium pt-0.5">{col.label}</span>
        </div>
      ))}
    </div>
  );
};
