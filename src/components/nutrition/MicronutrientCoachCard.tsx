import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { CoachNote, LevelBar } from '@/components/strata/Notes';
import { useAppStore } from '@/store/useAppStore';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import {
  generateMicronutrientCoachBrief,
  type MicronutrientCoachBrief,
} from '@/services/aiService';

/** Coach's notes on the lowest nutrients of the last 7 days, cached once a day. */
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

  return (
    <CoachNote
      title={brief ? brief.headline : 'Reading your last 7 days'}
      loading={loading}
      onRefresh={() => void loadBrief(true)}
      refreshLabel="Refresh nutrient notes"
    >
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
          {brief.priorityGaps.map((g, i) => {
            const pct = Math.min(100, Math.max(0, resolveGapPct(g.nutrient, i)));
            return (
              <div key={g.nutrient}>
                <div className="flex items-baseline justify-between gap-3 text-[0.9375rem]">
                  <span className="font-semibold text-ink truncate">{g.nutrient}</span>
                  <span className="font-bold nums text-ink shrink-0">{pct}%</span>
                </div>
                <LevelBar pct={pct} color="carbs" className="mt-1.5 h-2" />
                <p className="mt-1.5 text-[0.875rem] text-ink-dim leading-snug">Try {g.bestFoodFix}</p>
              </div>
            );
          })}
          <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{brief.synergyTip}</p>
        </>
      )}
    </CoachNote>
  );
};
