import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { CoachNote } from '@/components/strata/Notes';
import { useAppStore } from '@/store/useAppStore';
import { describePersonForAi } from '@/lib/personForAi';
import { buildLiveAppTelemetry } from '@/lib/omniCoachEngine';
import {
  generateDailyBriefing,
  type DailyBriefingData,
} from '@/services/aiService';

export interface DailyBriefingCardProps {
  compact?: boolean;
}

/**
 * Daily Cross-Domain Overview Card (strictly docs/design.md).
 * Uses GEMINI_INTELLIGENCE_API_KEY exclusively and caches once per local YYYY-MM-DD day.
 */
export const DailyBriefingCard: React.FC<DailyBriefingCardProps> = () => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const activeWorkout = useAppStore((s) => s.activeWorkout);
  const checkIns = useAppStore((s) => s.checkIns);
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const customExercises = useAppStore((s) => s.customExercises);

  const live = useMemo(
    () =>
      buildLiveAppTelemetry(userDoc, {
        selectedDate,
        dailyLogs,
        biometrics,
        workouts,
        activeWorkout,
        checkIns,
        customFoods,
        customRecipes,
        customExercises,
      }),
    [
      userDoc,
      selectedDate,
      dailyLogs,
      biometrics,
      workouts,
      activeWorkout,
      checkIns,
      customFoods,
      customRecipes,
      customExercises,
    ]
  );

  const summaryRef = React.useRef(live.llmSummary);
  summaryRef.current = live.llmSummary;

  const person = useMemo(() => describePersonForAi(userDoc), [userDoc]);

  const [brief, setBrief] = useState<DailyBriefingData | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchBrief = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      const data = await generateDailyBriefing({
        uid: userDoc.uid,
        dateKey: selectedDate,
        telemetrySummary: summaryRef.current,
        person,
        forceRefresh,
      });
      setBrief(data);
      setLoading(false);
    },
    [userDoc.uid, selectedDate, person]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    void generateDailyBriefing({
      uid: userDoc.uid,
      dateKey: selectedDate,
      telemetrySummary: summaryRef.current,
      person,
      forceRefresh: false,
    }).then((data) => {
      if (active) {
        setBrief(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [userDoc.uid, selectedDate, person]);

  return (
    <CoachNote
      title={brief ? brief.headline : 'Reading your day so far'}
      loading={loading}
      onRefresh={() => void fetchBrief(true)}
      refreshLabel="Refresh day summary"
    >
      {brief && (
        <>
          {brief.apiError && (
            <AiErrorBanner
              compact
              message={brief.apiError}
              onRetry={() => void fetchBrief(true)}
              retrying={loading}
            />
          )}
          <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{brief.insight}</p>
          <p className="text-[0.9375rem] font-semibold text-ink leading-snug">{brief.focusAction}</p>
        </>
      )}
    </CoachNote>
  );
};
