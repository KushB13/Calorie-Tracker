import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { FoodCore } from '@/components/strata/FoodCore';
import { Crest } from '@/components/strata/Ground';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useAppStore } from '@/store/useAppStore';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import { mealSlotForHour } from '@/lib/nutritionEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { createMealEntryFromFood } from '@/services/foodService';
import {
  suggestGapCloserMeals,
  type GapCloserSuggestion,
} from '@/services/aiService';
import { describePersonForAi } from '@/lib/personForAi';
import { getDayOfWeekIndex } from '@/utils/date';

export interface GapCloserModalProps {
  open: boolean;
  onClose: () => void;
}

/** Three meals that fit the calories, macros and nutrients still open today. One tap logs all of it. */
export const GapCloserModal: React.FC<GapCloserModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);
  const addMealEntry = useAppStore((s) => s.addMealEntry);

  const [suggestions, setSuggestions] = useState<GapCloserSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [loggedId, setLoggedId] = useState<string | null>(null);

  const todayLog = dailyLogs[selectedDate];
  const isTrainingDay = useMemo(() => {
    const hasSplit = userDoc.activePlan.splitDays.some(
      (d) => d.dayOfWeek === getDayOfWeekIndex(selectedDate)
    );
    const hasWorkout = Object.values(workouts).some((w) => w.date === selectedDate);
    return hasSplit || hasWorkout;
  }, [selectedDate, userDoc.activePlan.splitDays, workouts]);

  const targets = getTargetMacrosForDate(userDoc, isTrainingDay);
  const totals = todayLog?.dailyTotals || {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
  };

  const remKcal = Math.max(0, Math.round(targets.calories - totals.calories));
  const remP = Math.max(0, Math.round(targets.proteinG - totals.proteinG));
  const remC = Math.max(0, Math.round(targets.carbsG - totals.carbsG));
  const remF = Math.max(0, Math.round(targets.fatG - totals.fatG));

  const lowestMicros = useMemo(() => {
    const rep = computeMicronutrientReport({
      dailyLogs,
      dateKey: selectedDate,
      mode: 'daily',
      profile: userDoc.profile,
    });
    return rep.categories
      .flatMap((c) => c.rows)
      .filter((r) => r.target > 0)
      .sort((a, b) => a.percentOfDri - b.percentOfDri)
      .slice(0, 5)
      .map((r) => ({
        key: r.definition.key,
        name: r.definition.shortName || r.definition.name,
        percentOfDri: r.percentOfDri,
      }));
  }, [dailyLogs, selectedDate, userDoc.profile]);

  const wasOpenRef = React.useRef(false);
  const closeTimerRef = React.useRef<number | null>(null);
  const loadSuggestionsRef = React.useRef<() => Promise<void>>(async () => {});

  const loadSuggestions = useCallback(async () => {
    setLoading(true);
    setLoggedId(null);
    const res = await suggestGapCloserMeals({
      remainingCalories: remKcal,
      remainingProteinG: remP,
      remainingCarbsG: remC,
      remainingFatG: remF,
      lowestMicros,
      strictNoMeatFishEggs: userDoc.profile.strictNoMeatFishEggs,
      allergies: userDoc.profile.allergies,
      person: describePersonForAi(userDoc),
    });
    setSuggestions(res.suggestions);
    setApiError(res.apiError || null);
    setLoading(false);
  }, [
    remKcal,
    remP,
    remC,
    remF,
    lowestMicros,
    userDoc,
  ]);

  loadSuggestionsRef.current = loadSuggestions;

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      void loadSuggestionsRef.current();
    }
    wasOpenRef.current = open;
    if (!open && closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, []);

  const handleLogCombo = (combo: GapCloserSuggestion) => {
    const hour = new Date().getHours();
    const slot = mealSlotForHour(hour);
    combo.items.forEach((it) => {
      addMealEntry(
        selectedDate,
        createMealEntryFromFood({
          food: it.food,
          grams: it.grams,
          mealSlot: slot,
          loggedHour: hour,
        })
      );
    });
    setLoggedId(combo.id);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 550);
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Meal ideas"
      subtitle="Made to fit what you have left today"
      headerRight={
        <button
          type="button"
          onClick={() => void loadSuggestions()}
          disabled={loading}
          aria-label="Get other ideas"
          className="mf-press mf-chip mf-chip-icon disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      }
    >
      <div className="space-y-6">
        <div>
          <p className="flex items-baseline gap-2.5">
            <span className="mf-hero nums text-[56px]">{remKcal.toLocaleString('en-US')}</span>
            <span className="text-[17px] text-ink-dim">calories left</span>
          </p>
          <p className="mt-2 text-[15px] text-ink-dim nums">
            <span className="font-bold text-protein">{remP}g</span> protein,{' '}
            <span className="font-bold text-fat">{remF}g</span> fat and{' '}
            <span className="font-bold text-carbs">{remC}g</span> carbs to go
          </p>
          {lowestMicros.length > 0 && (
            <p className="mt-1 text-[15px] text-ink-dim">
              Low on {lowestMicros.slice(0, 3).map((m) => m.name).join(', ')}
            </p>
          )}
        </div>

        {apiError && !loading && (
          <AiErrorBanner message={apiError} onRetry={() => void loadSuggestions()} retrying={loading} />
        )}

        {loading ? (
          <div role="status" aria-label="Looking for meals" className="-mx-5 pt-4 space-y-8">
            {[0, 1, 2].map((n) => (
              <div key={n} className="relative h-14 bg-surface-2 animate-pulse">
                <Crest tone="surface-2" seed={n * 2 + 1} height={14} />
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-ink/10">
            {suggestions.map((combo, i) => {
              const isLogged = loggedId === combo.id;
              return (
                <article key={combo.id} className="py-7 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-4 mb-3">
                    <h3 className="text-[19px] font-bold text-ink leading-snug">{combo.title}</h3>
                    <span className="text-[19px] font-extrabold nums text-ink shrink-0">
                      {combo.totalCalories}
                    </span>
                  </div>
                  <FoodCore
                    compact
                    seed={i * 1.8 + 1}
                    calories={combo.totalCalories}
                    proteinG={combo.totalProteinG}
                    fatG={combo.totalFatG}
                    carbsG={combo.totalCarbsG}
                  />
                  <ul className="mt-4 space-y-1.5 text-[15px]">
                    {combo.items.map((it, idx) => (
                      <li key={`${it.food.id}_${idx}`} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate text-ink-soft">{it.food.name}</span>
                        <span className="nums text-ink-dim shrink-0">{it.grams}g</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[15px] text-ink-dim leading-[1.45]">{combo.rationale}</p>
                  <button
                    type="button"
                    onClick={() => handleLogCombo(combo)}
                    disabled={Boolean(loggedId)}
                    className={`mf-press mt-4 w-full h-12 ${
                      isLogged ? 'rounded-full bg-carbs text-on-ink text-[15px] font-bold' : 'mf-chip'
                    }`}
                  >
                    {isLogged ? 'Added to today' : 'Add this meal'}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheetModal>
  );
};
