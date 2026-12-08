import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pill, RefreshCw, Sparkles } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useAppStore } from '@/store/useAppStore';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import {
  generateMicronutrientCoachBrief,
  GEMINI_MODEL,
  isIntelligenceGeminiConfigured,
  type MicronutrientCoachBrief,
} from '@/services/aiService';

/**
 * Intelligence Add-On B: 84-Micronutrient Deep-Dive & Deficiency Coach (docs/design.md).
 * Exclusively uses VITE_GEMINI_INTELLIGENCE_API_KEY and caches once per local YYYY-MM-DD.
 */
export const MicronutrientCoachCard: React.FC = () => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);

  const [brief, setBrief] = useState<MicronutrientCoachBrief | null>(null);
  const [loading, setLoading] = useState(false);

  const microSummary = useMemo(() => {
    const rep = computeMicronutrientReport({
      dailyLogs,
      dateKey: selectedDate,
      mode: '7day_avg',
      profile: userDoc.profile,
    });
    const lowest = rep.categories
      .flatMap((c) => c.rows)
      .filter((r) => r.target > 0)
      .sort((a, b) => a.percentOfDri - b.percentOfDri)
      .slice(0, 5)
      .map((r) => ({
        name: r.definition.shortName || r.definition.name,
        percentOfDri: r.percentOfDri,
      }));
    return {
      overallCoveragePct: rep.overallCoveragePct,
      lowestMicros: lowest,
    };
  }, [dailyLogs, selectedDate, userDoc.profile]);

  const latestRef = React.useRef({ userDoc, microSummary });
  latestRef.current = { userDoc, microSummary };

  const loadBrief = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      const { userDoc: doc, microSummary: summary } = latestRef.current;
      const res = await generateMicronutrientCoachBrief({
        uid: doc.uid,
        dateKey: selectedDate,
        overallCoveragePct: summary.overallCoveragePct,
        lowestMicros: summary.lowestMicros,
        strictNoMeatFishEggs: doc.profile.strictNoMeatFishEggs,
        allergies: doc.profile.allergies,
        goal: doc.activePlan.goal,
        forceRefresh,
      });
      setBrief(res);
      setLoading(false);
    },
    [selectedDate]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    const { userDoc: doc, microSummary: summary } = latestRef.current;
    void generateMicronutrientCoachBrief({
      uid: doc.uid,
      dateKey: selectedDate,
      overallCoveragePct: summary.overallCoveragePct,
      lowestMicros: summary.lowestMicros,
      strictNoMeatFishEggs: doc.profile.strictNoMeatFishEggs,
      allergies: doc.profile.allergies,
      goal: doc.activePlan.goal,
      forceRefresh: false,
    }).then((res) => {
      if (active) {
        setBrief(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [userDoc.uid, selectedDate]);

  return (
    <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center shrink-0">
            <Pill className="w-4 h-4 text-[#50B87F]" />
          </div>
          <div className="min-w-0">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9E9E9E]">
              AI Micronutrient Coach (7-Day Avg)
            </div>
            <div className="text-[14.5px] font-semibold text-white truncate">
              {brief ? brief.headline : 'Auditing 84 micronutrient DRIs...'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadBrief(true)}
          disabled={loading}
          aria-label="Refresh Micronutrient Coach"
          className="w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#50B87F]' : ''}`} />
        </button>
      </div>

      {brief && (
        <>
          {brief.apiError && (
            <AiErrorBanner
              compact
              message={brief.apiError}
              onRetry={() => void loadBrief(true)}
              retrying={loading}
            />
          )}
          <p className="text-[12.5px] text-[#CFCFCF] leading-relaxed">{brief.summary}</p>

          {brief.priorityGaps.length > 0 && (
            <div className="space-y-2">
              {brief.priorityGaps.map((g, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] space-y-1"
                >
                  <div className="text-[12px] font-semibold text-white">{g.nutrient}</div>
                  <div className="text-[11px] text-[#9E9E9E]">{g.whyItMatters}</div>
                  <div className="text-[11.5px] text-[#50B87F] font-medium">
                    Best fix: {g.bestFoodFix}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-start justify-between gap-2 px-3 py-2 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] text-[11.5px]">
            <div className="flex items-start gap-1.5 text-[#E5E5E5]">
              <Sparkles className="w-3.5 h-3.5 text-[#F8D053] shrink-0 mt-0.5" />
              <span>{brief.synergyTip}</span>
            </div>
            {isIntelligenceGeminiConfigured && (
              <span className="text-[9.5px] font-mono-telemetry text-[#7A7A7A] shrink-0">
                {GEMINI_MODEL}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
};
