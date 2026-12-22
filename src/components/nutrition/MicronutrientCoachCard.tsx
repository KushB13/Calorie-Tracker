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
    const allRows = rep.categories.flatMap((c) => c.rows).filter((r) => r.target > 0);
    const pctByName = new Map<string, number>();
    for (const r of allRows) {
      pctByName.set(r.definition.name.toLowerCase(), Math.round(r.percentOfDri));
      if (r.definition.shortName) {
        pctByName.set(r.definition.shortName.toLowerCase(), Math.round(r.percentOfDri));
      }
    }
    const lowest = [...allRows]
      .sort((a, b) => a.percentOfDri - b.percentOfDri)
      .slice(0, 5)
      .map((r) => ({
        name: r.definition.shortName || r.definition.name,
        percentOfDri: Math.round(r.percentOfDri),
      }));
    return {
      overallCoveragePct: Math.round(rep.overallCoveragePct),
      lowestMicros: lowest,
      pctByName,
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

  const resolveGapPct = (nutrient: string, fallbackIdx: number): number => {
    const key = nutrient.trim().toLowerCase();
    const exact = microSummary.pctByName.get(key);
    if (typeof exact === 'number') return exact;
    for (const [name, pct] of microSummary.pctByName.entries()) {
      if (name.includes(key) || key.includes(name)) return pct;
    }
    return microSummary.lowestMicros[fallbackIdx]?.percentOfDri ?? 25;
  };

  const overallBarColor =
    microSummary.overallCoveragePct >= 75
      ? 'var(--color-carbs)'
      : microSummary.overallCoveragePct >= 45
        ? 'var(--color-fat)'
        : 'var(--color-trend)';

  return (
    <section className="obsidian-card p-4 space-y-3.5 mf-card-enter">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <ObsidianOptionIcon name="micronutrients" />
          <h3 className="text-[16px] font-semibold text-ink leading-snug line-clamp-2 min-w-0">
            {brief ? brief.headline : 'Auditing 84 micronutrient DRIs...'}
          </h3>
        </div>

        <button
          type="button"
          onClick={() => void loadBrief(true)}
          disabled={loading}
          aria-label="Refresh Micronutrient Audit"
          className="mf-press w-9 h-9 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge flex items-center justify-center text-ink-soft hover:text-ink cursor-pointer disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-carbs' : ''}`} />
        </button>
      </div>

      {/* 7-Day Overall DRI Coverage Bar */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-medium text-ink-dim">7-Day DRI Coverage</span>
          <span
            className="text-[15px] nums font-bold"
            style={{ color: overallBarColor }}
          >
            {microSummary.overallCoveragePct}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
          <div
            className="h-full rounded-full mf-bar-grow transition-all duration-300"
            style={{
              width: `${Math.max(4, Math.min(100, microSummary.overallCoveragePct))}%`,
              backgroundColor: overallBarColor,
            }}
          />
        </div>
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

          {brief.priorityGaps.length > 0 && (
            <div className="space-y-2">
              {brief.priorityGaps.map((g, i) => {
                const pct = Math.min(100, Math.max(0, resolveGapPct(g.nutrient, i)));
                const barColor = pct >= 60 ? 'var(--color-carbs)' : pct >= 30 ? 'var(--color-fat)' : 'var(--color-trend)';
                return (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-canvas-alt border border-hairline space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[14px] font-semibold text-ink truncate">
                        {g.nutrient}
                      </span>
                      <span
                        className="text-[13px] nums font-bold shrink-0"
                        style={{ color: barColor }}
                      >
                        {pct}% DRI
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-surface-inset overflow-hidden">
                      <div
                        className="h-full rounded-full mf-bar-grow transition-all duration-300"
                        style={{ width: `${Math.max(5, pct)}%`, backgroundColor: barColor }}
                      />
                    </div>
                    <div className="text-[13px] text-carbs font-medium leading-snug">
                      Add: {g.bestFoodFix}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="px-3.5 py-2.5 rounded-xl bg-canvas-alt border border-hairline flex items-start gap-2.5">
            <span className="w-2 h-2 rounded-full bg-fat shrink-0 mt-1.5" aria-hidden="true" />
            <span className="text-[13.5px] text-ink leading-snug">{brief.synergyTip}</span>
          </div>
        </>
      )}
    </section>
  );
};
