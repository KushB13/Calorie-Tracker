import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Plus, RefreshCw, Sparkles } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { useAppStore } from '@/store/useAppStore';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import { computeMicronutrientReport } from '@/lib/micronutrientEngine';
import { createMealEntryFromFood } from '@/services/foodService';
import {
  GEMINI_MODEL,
  isNutritionGeminiConfigured,
  suggestGapCloserMeals,
  type GapCloserSuggestion,
} from '@/services/aiService';
import { getDayOfWeekIndex } from '@/utils/date';

export interface GapCloserModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Feature #3: One-Tap "Close Today's Gaps" Meal & Micronutrient Builder.
 * Exclusively uses VITE_GEMINI_NUTRITION_API_KEY and strictly obeys docs/design.md.
 */
export const GapCloserModal: React.FC<GapCloserModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const workouts = useAppStore((s) => s.workouts);
  const addMealEntry = useAppStore((s) => s.addMealEntry);

  const [suggestions, setSuggestions] = useState<GapCloserSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [usedGemini, setUsedGemini] = useState(false);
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
    });
    setSuggestions(res.suggestions);
    setUsedGemini(res.usedGemini);
    setApiError(res.apiError || null);
    setLoading(false);
  }, [
    remKcal,
    remP,
    remC,
    remF,
    lowestMicros,
    userDoc.profile.strictNoMeatFishEggs,
    userDoc.profile.allergies,
  ]);

  useEffect(() => {
    if (!open) return;
    void loadSuggestions();
  }, [open, loadSuggestions]);

  const handleLogCombo = (combo: GapCloserSuggestion) => {
    const hour = new Date().getHours();
    const slot = hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 20 ? 'dinner' : 'snack';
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
    window.setTimeout(() => {
      onClose();
    }, 550);
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="AI Gap Closer"
      subtitle={
        isNutritionGeminiConfigured
          ? `Powered by ${GEMINI_MODEL} • Closes remaining macros & 84-micro gaps`
          : 'Closes remaining macros & low-DRI micronutrients in 1 tap'
      }
      headerRight={
        <button
          type="button"
          onClick={() => void loadSuggestions()}
          disabled={loading}
          aria-label="Regenerate meal suggestions"
          className="w-8 h-8 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#50B87F]' : ''}`} />
        </button>
      }
    >
      <div className="space-y-4">
        {/* Remaining Macro Strip */}
        <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#9E9E9E]">
            <span>Remaining Today</span>
            {userDoc.profile.strictNoMeatFishEggs && (
              <span className="text-[#50B87F] font-mono-telemetry">Lacto-Veg Safe</span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2 text-center font-mono-telemetry">
            {[
              { label: 'KCAL', val: `${remKcal}`, color: '#5B9DF9' },
              { label: 'PRO', val: `${remP}g`, color: '#F5805B' },
              { label: 'FAT', val: `${remF}g`, color: '#F8D053' },
              { label: 'CARB', val: `${remC}g`, color: '#50B87F' },
            ].map((m) => (
              <div
                key={m.label}
                className="py-2 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E]"
              >
                <div className="text-[9.5px] text-[#8A8A8A]">{m.label}</div>
                <div className="text-[14px] font-bold mt-0.5" style={{ color: m.color }}>
                  {m.val}
                </div>
              </div>
            ))}
          </div>

          {lowestMicros.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[10.5px] text-[#8A8A8A]">Low DRI:</span>
              {lowestMicros.slice(0, 4).map((m) => (
                <span
                  key={m.key}
                  className="px-2 py-0.5 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[10.5px] font-mono-telemetry text-[#D4D4D4]"
                >
                  {m.name} {m.percentOfDri}%
                </span>
              ))}
            </div>
          )}
        </div>

        {apiError && !loading && (
          <AiErrorBanner
            message={apiError}
            onRetry={() => void loadSuggestions()}
            retrying={loading}
          />
        )}

        {/* AI Meal Suggestions */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-2.5 animate-pulse"
              >
                <div className="h-4 w-2/3 rounded bg-[#2B2B2B]" />
                <div className="h-3 w-full rounded bg-[#2B2B2B]" />
                <div className="h-9 w-full rounded-xl bg-[#2B2B2B]" />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {suggestions.map((combo) => {
              const isLogged = loggedId === combo.id;
              return (
                <div
                  key={combo.id}
                  className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#50B87F] shrink-0" />
                        <h3 className="text-[14.5px] font-semibold text-white truncate">
                          {combo.title}
                        </h3>
                      </div>
                      <p className="text-[12px] text-[#9E9E9E] mt-1 leading-relaxed">
                        {combo.rationale}
                      </p>
                    </div>
                  </div>

                  {/* Exact Macro Summary */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] font-mono-telemetry text-[12px]">
                    <span className="font-bold text-[#5B9DF9]">{combo.totalCalories} kcal</span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[#F5805B]">{combo.totalProteinG}P</span>
                      <span className="text-[#F8D053]">{combo.totalFatG}F</span>
                      <span className="text-[#50B87F]">{combo.totalCarbsG}C</span>
                    </div>
                  </div>

                  {/* Ingredients + Boosted Micros */}
                  <div className="space-y-1">
                    {combo.items.map((it) => (
                      <div
                        key={it.food.id}
                        className="flex items-center justify-between text-[12px] text-[#D4D4D4]"
                      >
                        <span className="truncate">{it.food.name}</span>
                        <span className="font-mono-telemetry text-[#8A8A8A] shrink-0 ml-2">
                          {it.grams}g
                        </span>
                      </div>
                    ))}
                  </div>

                  {combo.microsBoosted.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {combo.microsBoosted.map((m) => (
                        <span
                          key={m}
                          className="px-2 py-0.5 rounded-full bg-[#2B2B2B] text-[10px] font-mono-telemetry text-[#50B87F]"
                        >
                          + {m}
                        </span>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => handleLogCombo(combo)}
                    disabled={Boolean(loggedId)}
                    className={`w-full h-10 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      isLogged
                        ? 'bg-[#50B87F] text-[#121212]'
                        : 'mf-btn-white'
                    }`}
                  >
                    {isLogged ? (
                      <>
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>Logged to Food Log</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Log Entire Meal</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}

            <div className="text-center text-[10.5px] font-mono-telemetry text-[#7A7A7A]">
              {usedGemini
                ? `Generated live with ${GEMINI_MODEL} (Nutrition Key)`
                : 'Generated from verified 84-micronutrient lacto-veg library'}
            </div>
          </div>
        )}
      </div>
    </BottomSheetModal>
  );
};
