import React, { useMemo } from 'react';
import { StrataStream, type StreamBand } from '@/components/strata/StrataStream';
import type { MacroTargets, SplitDayPlan } from '@/types';

const BANDS: StreamBand[] = [
  { id: 'carbs', color: 'carbs' },
  { id: 'fat', color: 'fat' },
  { id: 'protein', color: 'protein' },
];

const WEEKDAYS = [
  { label: 'M', name: 'Monday', dow: 1 },
  { label: 'T', name: 'Tuesday', dow: 2 },
  { label: 'W', name: 'Wednesday', dow: 3 },
  { label: 'T', name: 'Thursday', dow: 4 },
  { label: 'F', name: 'Friday', dow: 5 },
  { label: 'S', name: 'Saturday', dow: 6 },
  { label: 'S', name: 'Sunday', dow: 0 },
];

/** One set of macro targets as a day for StrataStream, with the grams written in the layers. */
export function targetDay(
  key: string,
  label: string,
  name: string,
  t: { calories: number; proteinG: number; fatG: number; carbsG: number }
) {
  return {
    key,
    label,
    description: `${name}: ${t.calories} calories, ${t.proteinG}g protein, ${t.fatG}g fat, ${t.carbsG}g carbs`,
    values: [t.carbsG * 4, t.fatG * 9, t.proteinG * 4],
    texts: [`${t.carbsG}g`, `${t.fatG}g`, `${t.proteinG}g`],
    top: t.calories.toLocaleString('en-US'),
  };
}

export const MacroKey: React.FC = () => (
  <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[0.875rem] text-ink-dim">
    {(['protein', 'fat', 'carbs'] as const).map((id) => (
      <li key={id} className="flex items-center gap-2 capitalize">
        <span className="w-3 h-3 rounded-[4px]" style={{ backgroundColor: `var(--color-${id})` }} aria-hidden="true" />
        {id}
      </li>
    ))}
  </ul>
);

export const TARGET_BANDS = BANDS;

/** The week ahead: every day's targets as layers. Training days stand taller when cycling is on. */
export const WeekPlan: React.FC<{
  macroTargets: MacroTargets;
  calorieCyclingEnabled: boolean;
  splitDays: SplitDayPlan[];
}> = ({ macroTargets: t, calorieCyclingEnabled, splitDays }) => {
  const days = useMemo(() => {
    const trainingDays = new Set(splitDays.map((d) => d.dayOfWeek));
    return WEEKDAYS.map(({ label, name, dow }) => {
      const training = trainingDays.has(dow);
      const cycled = calorieCyclingEnabled
        ? training
          ? { calories: t.trainingDayCalories, carbsG: t.trainingDayCarbsG }
          : { calories: t.restDayCalories, carbsG: t.restDayCarbsG }
        : {};
      return targetDay(name, label, name, {
        calories: cycled.calories ?? t.calories,
        carbsG: cycled.carbsG ?? t.carbsG,
        proteinG: t.proteinG,
        fatG: t.fatG,
      });
    });
  }, [calorieCyclingEnabled, splitDays, t]);

  return (
    <div>
      <StrataStream label="Targets by day" bands={BANDS} days={days} height={236} />
      <div className="px-5 mt-4">
        <MacroKey />
      </div>
    </div>
  );
};
