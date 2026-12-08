import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { ObsidianOptionIcon } from '@/components/ui/ObsidianIcons';
import { useAppStore } from '@/store/useAppStore';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import {
  generateMicronutrientCoachBrief,
  type MicronutrientCoachBrief,
} from '@/services/aiService';

/**
 * 84-Micronutrient Deep-Dive & Deficiency Insights Card (docs/design.md).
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
    <section className="obsidian-card p-4 space-y-3 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="micronutrients" />
          <div className="min-w-0">
            <div className="type-micro-label">Micronutrient Audit (7-Day Avg)</div>
            <h3 className="text-[15.5px] font-semibold text-white leading-snug truncate mt-0.5">
              {brief ? brief.headline : 'Auditing 84 micronutrient DRIs...'}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadBrief(true)}
          disabled={loading}
          aria-label="Refresh Micronutrient Audit"
          className="mf-press w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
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
          <p className="text-[13px] text-[#D0D0D0] leading-relaxed">{brief.summary}</p>

          {brief.priorityGaps.length > 0 && (
            <div className="space-y-2">
              {brief.priorityGaps.map((g, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] space-y-1"
                >
                  <div className="text-[12.5px] font-semibold text-white">{g.nutrient}</div>
                  <div className="text-[11.5px] text-[#9E9E9E]">{g.whyItMatters}</div>
                  <div className="text-[12px] text-[#50B87F] font-medium">
                    Best fix: {g.bestFoodFix}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="px-3 py-2 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] flex items-start gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#F8D053] shrink-0 mt-1.5" aria-hidden="true" />
            <span className="text-[12px] text-[#EFEFEF] leading-snug">{brief.synergyTip}</span>
          </div>
        </>
      )}
    </section>
  );
};
