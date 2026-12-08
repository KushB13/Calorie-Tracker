import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { ObsidianOptionIcon } from '@/components/ui/ObsidianIcons';
import { useAppStore } from '@/store/useAppStore';
import { buildLiveAppTelemetry } from '@/lib/omniCoachEngine';
import {
  generateDailyBriefing,
  type DailyBriefingData,
} from '@/services/aiService';

export interface DailyBriefingCardProps {
  compact?: boolean;
}

/**
 * Daily Cross-Domain Overview Card (strictly docs/design.md #222222 / #2E2E2E).
 * Uses VITE_GEMINI_INTELLIGENCE_API_KEY exclusively and caches once per local YYYY-MM-DD day.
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

  const [brief, setBrief] = useState<DailyBriefingData | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchBrief = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      const data = await generateDailyBriefing({
        uid: userDoc.uid,
        dateKey: selectedDate,
        telemetrySummary: summaryRef.current,
        forceRefresh,
      });
      setBrief(data);
      setLoading(false);
    },
    [userDoc.uid, selectedDate]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    void generateDailyBriefing({
      uid: userDoc.uid,
      dateKey: selectedDate,
      telemetrySummary: summaryRef.current,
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
  }, [userDoc.uid, selectedDate]);

  return (
    <section className="obsidian-card p-4 space-y-3 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="daily_overview" />
          <div className="min-w-0">
            <div className="type-micro-label">Daily Overview</div>
            <h3 className="text-[15.5px] font-semibold text-white leading-snug truncate mt-0.5">
              {brief ? brief.headline : 'Synthesizing live telemetry...'}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchBrief(true)}
          disabled={loading}
          aria-label="Refresh Daily Overview"
          className="mf-press w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#A882F6]' : ''}`} />
        </button>
      </div>

      {loading && !brief ? (
        <div className="space-y-2 py-1 animate-pulse">
          <div className="h-3 rounded-full bg-[#2B2B2B] w-full" />
          <div className="h-3 rounded-full bg-[#2B2B2B] w-4/5" />
        </div>
      ) : brief ? (
        <>
          {brief.apiError && (
            <AiErrorBanner
              compact
              message={brief.apiError}
              onRetry={() => void fetchBrief(true)}
              retrying={loading}
            />
          )}
          <p className="text-[13px] text-[#D0D0D0] leading-relaxed">{brief.insight}</p>

          <div className="px-3 py-2 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#50B87F] shrink-0" aria-hidden="true" />
            <span className="text-[12px] font-medium text-[#EFEFEF] leading-snug">
              {brief.focusAction}
            </span>
          </div>
        </>
      ) : null}
    </section>
  );
};
