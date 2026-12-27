import React, { useMemo } from 'react';
import { DayFace } from '@/components/strata/DayFace';
import { useDayLanding } from '@/components/hub/useDayLanding';
import type { DayFood } from '@/lib/landing';
import type { NextLayer } from '@/lib/nextLayerEngine';
import { buildMealStrata } from '@/lib/strataEngine';

/** The day's rock face, with food landing in it. On its own, so each step redraws nothing else. */
export const TodayFace = React.memo<{
  dateKey: string;
  log: DayFood | undefined;
  targetKcal: number;
  suggestion: NextLayer | null;
  /** Foods that came from Coach's idea */
  solidIds: React.RefObject<ReadonlySet<string>>;
  onOpenSuggestion: () => void;
}>(function TodayFace({ dateKey, log, targetKcal, suggestion, solidIds, onOpenSuggestion }) {
  const landing = useDayLanding(dateKey, log, solidIds);
  const meals = useMemo(() => buildMealStrata(landing.log), [landing.log]);
  // The next idea waits until this food has landed
  const idea = landing.pours.length > 0 ? null : suggestion;
  return (
    <DayFace
      className="mt-4 flex-1 min-h-[260px] big:min-h-[20rem]"
      meals={meals}
      targetKcal={targetKcal}
      pours={landing.pours}
      merging={landing.merging}
      ghost={
        idea && {
          title: idea.title,
          detail: `${Math.round(idea.calories).toLocaleString('en-US')} calories, ${idea.proteinG}g protein`,
          kcal: idea.calories,
          onOpen: onOpenSuggestion,
        }
      }
    />
  );
});
