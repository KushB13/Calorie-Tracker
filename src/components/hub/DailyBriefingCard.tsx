import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useAppStore } from '@/store/useAppStore';
import { buildLiveAppTelemetry } from '@/lib/omniCoachEngine';
import {
  generateDailyBriefing,
  GEMINI_MODEL,
  isIntelligenceGeminiConfigured,
  type DailyBriefingData,
} from '@/services/aiService';

export interface DailyBriefingCardProps {
  compact?: boolean;
  onOpenCoachChat?: () => void;
}

/**
 * Feature #5: Daily Cross-Domain AI Briefing Card (strictly docs/design.md #222222 / #2E2E2E).
 * Uses VITE_GEMINI_INTELLIGENCE_API_KEY exclusively and caches once per local YYYY-MM-DD day.
 */
export const DailyBriefingCard: React.FC<DailyBriefingCardProps> = ({
  compact = false,
  onOpenCoachChat,
}) => {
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
    <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-[#A882F6]" />
          </div>
          <div className="min-w-0">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9E9E9E]">
              Daily AI Overview
            </div>
            <div className="text-[14.5px] font-semibold text-white truncate">
              {brief ? brief.headline : 'Synthesizing live telemetry...'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchBrief(true)}
          disabled={loading}
          aria-label="Refresh Daily AI Overview"
          className="w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#A882F6]' : ''}`} />
        </button>
      </div>

      {loading && !brief ? (
        <div className="space-y-1.5 py-1 animate-pulse">
          <div className="h-3 rounded bg-[#2B2B2B] w-full" />
          <div className="h-3 rounded bg-[#2B2B2B] w-4/5" />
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
          <p className="text-[12.5px] text-[#CFCFCF] leading-relaxed">{brief.insight}</p>

          <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[11px] text-[#E5E5E5] min-w-0 max-w-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#50B87F] shrink-0" />
              <span className="truncate">{brief.focusAction}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!compact && isIntelligenceGeminiConfigured && (
                <span className="text-[10px] font-mono-telemetry text-[#7A7A7A]">
                  {GEMINI_MODEL}
                </span>
              )}
              {onOpenCoachChat && (
                <button
                  type="button"
                  onClick={onOpenCoachChat}
                  className="text-[11.5px] font-medium text-[#5B9DF9] hover:text-white cursor-pointer transition-colors"
                >
                  Ask Coach →
                </button>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
