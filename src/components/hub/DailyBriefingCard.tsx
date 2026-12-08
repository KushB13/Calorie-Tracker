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

  const macroBars = [
    {
      label: 'Cal',
      val: Math.round(live.totals.calories),
      target: Math.max(1, Math.round(live.targetMacros.calories)),
      unit: '',
      color: '#5B9DF9',
    },
    {
      label: 'Pro',
      val: Math.round(live.totals.proteinG),
      target: Math.max(1, Math.round(live.targetMacros.proteinG)),
      unit: 'g',
      color: '#F5805B',
    },
    {
      label: 'Fat',
      val: Math.round(live.totals.fatG),
      target: Math.max(1, Math.round(live.targetMacros.fatG)),
      unit: 'g',
      color: '#F8D053',
    },
    {
      label: 'Carb',
      val: Math.round(live.totals.carbsG),
      target: Math.max(1, Math.round(live.targetMacros.carbsG)),
      unit: 'g',
      color: '#50B87F',
    },
  ];

  return (
    <section className="obsidian-card p-4 space-y-3.5 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="daily_overview" />
          <h3 className="text-[16px] font-semibold text-white leading-snug line-clamp-2 min-w-0">
            {brief ? brief.headline : 'Synthesizing today’s overview...'}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => void fetchBrief(true)}
          disabled={loading}
          aria-label="Refresh Daily Overview"
          className="mf-press w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white shrink-0 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#A882F6]' : ''}`} />
        </button>
      </div>

      {/* 4-Channel Visual Macro Progress Strip */}
      <div className="grid grid-cols-4 gap-2 pt-0.5">
        {macroBars.map((m) => {
          const pct = Math.min(100, Math.round((m.val / m.target) * 100));
          return (
            <div key={m.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-[12px] font-medium text-[#A8A8A8]">{m.label}</span>
                <span className="text-[12px] font-mono-telemetry font-semibold text-white">
                  {m.val}
                  {m.unit}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#1B1B1B] overflow-hidden">
                <div
                  className="h-full rounded-full mf-bar-grow transition-all duration-300"
                  style={{ width: `${Math.max(pct > 0 ? 6 : 0, pct)}%`, backgroundColor: m.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {loading && !brief ? (
        <div className="space-y-2 py-1 animate-pulse">
          <div className="h-3.5 rounded-full bg-[#2B2B2B] w-full" />
          <div className="h-3.5 rounded-full bg-[#2B2B2B] w-4/5" />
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
          <p className="text-[14px] text-[#D4D4D4] leading-relaxed">{brief.insight}</p>

          <div className="px-3.5 py-2.5 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#50B87F] shrink-0" aria-hidden="true" />
            <span className="text-[13.5px] font-medium text-[#F5F5F5] leading-snug">
              {brief.focusAction}
            </span>
          </div>
        </>
      ) : null}
    </section>
  );
};
