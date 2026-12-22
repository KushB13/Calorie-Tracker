import { useMemo, useState } from 'react';
import {
  inferBuddyVisualCard,
  routeBuddyIntent,
  type BuddyLiveSnapshot,
} from '@/lib/buddyEngine';
import {
  executeCoachActions,
  restoreCoachUndoSnapshot,
  type CoachUndoSnapshot,
} from '@/lib/coachActionExecutor';
import {
  buildLiveAppTelemetry,
  executeOmniCoachCommand,
  type OmniAppContext,
  type OmniChangeDiff,
} from '@/lib/omniCoachEngine';
import { computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import { CARDIO_MODALITIES, estimateCardioCalories } from '@/lib/fitnessEngine';
import { askObsidianBuddy, type CoachHistoryTurn } from '@/services/aiService';
import { useAppStore } from '@/store/useAppStore';
import { useCoachStore, type CoachMessage } from '@/store/useCoachStore';
import { resolveDailyWaterTargetMl } from '@/lib/hydrationEngine';
import { formatWeight } from '@/utils/units';

/**
 * Coach's conversation: builds the live picture of the user's day, asks the AI (or the built-in
 * coach when it can't answer), applies the changes that were asked for, and undoes them.
 */
export function useCoachConversation() {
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

  const saveUserDocument = useAppStore((s) => s.saveUserDocument);
  const saveBiometricEntry = useAppStore((s) => s.saveBiometricEntry);
  const updateSteps = useAppStore((s) => s.updateSteps);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);
  const addQuickAddEntry = useAppStore((s) => s.addQuickAddEntry);
  const addCardioSession = useAppStore((s) => s.addCardioSession);

  const messages = useCoachStore((s) => s.messages);
  const setMessages = useCoachStore((s) => s.setMessages);
  const [thinking, setThinking] = useState(false);

  const appContext: OmniAppContext = useMemo(
    () => ({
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

  const live = useMemo(() => buildLiveAppTelemetry(userDoc, appContext), [userDoc, appContext]);
  const waterTargetMl = useMemo(() => resolveDailyWaterTargetMl(userDoc), [userDoc]);
  const targetWeeklySets = useMemo(
    () => Math.max(20, (userDoc.activePlan.splitDays?.length || 3) * 12),
    [userDoc.activePlan.splitDays]
  );

  const liveSnapshot: BuddyLiveSnapshot = useMemo(
    () => ({
      displayName: userDoc.profile.displayName || 'Athlete',
      calories: Math.round(live.totals.calories),
      calorieTarget: Math.round(live.targetMacros.calories),
      proteinG: Math.round(live.totals.proteinG),
      proteinTarget: Math.round(live.targetMacros.proteinG),
      carbsG: Math.round(live.totals.carbsG),
      carbsTarget: Math.round(live.targetMacros.carbsG),
      fatG: Math.round(live.totals.fatG),
      fatTarget: Math.round(live.targetMacros.fatG),
      remainingKcal: Math.round(live.remCal),
      remainingProteinG: Math.round(live.remP),
      weeklyHardSets: live.weeklyHardSets,
      microCoveragePct: live.microReport.overallCoveragePct,
      lowestMicros: live.lowestMicroRows.slice(0, 3).map((r) => r.definition.shortName || r.definition.name),
      waterMl: live.todayWaterMl,
      waterTargetMl,
      targetWeeklySets,
      unitSystem: live.unitSystem,
      steps: live.todaySteps,
      trendLabel: formatWeight(live.latestTrendKg, live.unitSystem),
      estimatedTDEE: Math.round(live.adaptive.estimatedTDEE),
    }),
    [userDoc.profile.displayName, live, waterTargetMl, targetWeeklySets]
  );

  const undo = (msgId: string, snapshot: CoachUndoSnapshot) => {
    restoreCoachUndoSnapshot(snapshot);
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, undone: true } : m)));
  };

  const send = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || thinking) return;

    const userMsg: CoachMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };
    const nextHistory: CoachHistoryTurn[] = messages
      .filter((m) => !m.apiError)
      .slice(-8)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);

    try {
      const res = await askObsidianBuddy({
        prompt: trimmed,
        telemetrySummary: live.llmSummary,
        liveSnapshot,
        history: nextHistory,
      });

      let replyText = res.reply;
      let appliedChanges: OmniChangeDiff[] = [];
      let undoSnapshot: CoachUndoSnapshot | undefined;
      let destination = res.destination;
      let visualCard = res.visualCard;
      const apiError = res.apiError;

      if (res.usedGemini) {
        if (res.actions.length > 0) {
          const exec = executeCoachActions(res.actions, { deferNavigation: true });
          appliedChanges = exec.diffs;
          if (exec.snapshot) undoSnapshot = exec.snapshot;
          if (!destination && exec.suggestedDestination) {
            destination = exec.suggestedDestination;
          }
          if (!destination && res.actions.some((a) => a.type === 'start_workout')) {
            destination = 'fitness';
          }
          if (exec.mutated) {
            visualCard = undefined;
          }
        }
      } else {
        const curState = useAppStore.getState();
        const beforeSnapshot: CoachUndoSnapshot = {
          dateKey: curState.selectedDate,
          userDoc: JSON.parse(JSON.stringify(curState.userDoc || userDoc)),
          dailyLog: curState.dailyLogs[curState.selectedDate]
            ? JSON.parse(JSON.stringify(curState.dailyLogs[curState.selectedDate]))
            : undefined,
          biometric: curState.biometrics[curState.selectedDate]
            ? JSON.parse(JSON.stringify(curState.biometrics[curState.selectedDate]))
            : undefined,
          activeWorkout: curState.activeWorkout
            ? JSON.parse(JSON.stringify(curState.activeWorkout))
            : null,
          workouts: JSON.parse(JSON.stringify(curState.workouts)),
          customFoods: JSON.parse(JSON.stringify(curState.customFoods)),
          customRecipes: JSON.parse(JSON.stringify(curState.customRecipes)),
          customExercises: JSON.parse(JSON.stringify(curState.customExercises)),
        };

        const result = executeOmniCoachCommand(trimmed, userDoc, appContext);
        if (result.nextUserDoc || result.logActions) {
          replyText = result.reply;
          appliedChanges = [...result.changes];
          undoSnapshot = beforeSnapshot;

          if (result.nextUserDoc) {
            saveUserDocument(result.nextUserDoc);
          }

          if (result.logActions) {
            if (typeof result.logActions.weighInKg === 'number') {
              const existing = biometrics[selectedDate];
              const draft = {
                date: selectedDate,
                scaleWeightKg: result.logActions.weighInKg,
                bodyFatPct: existing?.bodyFatPct,
                measurements: existing?.measurements || {},
                updatedAt: Date.now(),
              };
              const series = computeEmaWeightSeries(
                { ...biometrics, [selectedDate]: draft },
                selectedDate,
                30
              );
              const todayEma = series.find((p) => p.date === selectedDate)?.emaTrendWeightKg;
              saveBiometricEntry({
                ...draft,
                emaTrendWeightKg: todayEma ?? result.logActions.weighInKg,
              });
            }
            if (typeof result.logActions.steps === 'number') {
              updateSteps(selectedDate, result.logActions.steps);
            }
            if (typeof result.logActions.waterDeltaMl === 'number') {
              updateWaterMl(selectedDate, result.logActions.waterDeltaMl);
            }
            if (result.logActions.quickAdd) {
              addQuickAddEntry(selectedDate, {
                id: `qa_${Date.now()}`,
                label: result.logActions.quickAdd.label,
                timestamp: Date.now(),
                loggedHour: new Date().getHours(),
                calories: result.logActions.quickAdd.calories,
                proteinG: result.logActions.quickAdd.proteinG,
                carbsG: result.logActions.quickAdd.carbsG,
                fatG: result.logActions.quickAdd.fatG,
              });
            }
            if (result.logActions.cardio) {
              const preview = estimateCardioCalories({
                modality: result.logActions.cardio.modality,
                intensity: 'moderate',
                durationMinutes: result.logActions.cardio.durationMinutes,
                weightKg: userDoc.profile.currentWeightKg,
              });
              addCardioSession(selectedDate, {
                id: `cardio_${Date.now()}`,
                modality: result.logActions.cardio.modality,
                label: CARDIO_MODALITIES[result.logActions.cardio.modality].label,
                durationMinutes: result.logActions.cardio.durationMinutes,
                intensity: 'moderate',
                metValue: preview.metValue,
                estimatedCaloriesBurned: preview.estimatedCaloriesBurned,
                timestamp: Date.now(),
              });
            }
          }

          destination = undefined;
          visualCard = undefined;
        } else {
          const matchedDest = routeBuddyIntent(trimmed);
          const isGreeting = /\b(hi|hey|hello|yo|sup)\b/i.test(trimmed) || trimmed.length < 3;
          const isGenericFallback = result.reply.startsWith('I have full access');

          if (matchedDest) {
            destination = matchedDest;
          } else if (!isGreeting && !isGenericFallback) {
            replyText = result.reply;
          }
          visualCard = inferBuddyVisualCard(trimmed, destination);
        }
      }

      const coachMsg: CoachMessage = {
        id: `b_${Date.now()}`,
        role: 'coach',
        text: replyText,
        changes: appliedChanges.length > 0 ? appliedChanges : undefined,
        undoSnapshot,
        destination,
        visualCard,
        apiError,
        retryPrompt: apiError ? trimmed : undefined,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, coachMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error while answering.';
      setMessages((prev) => [
        ...prev,
        {
          id: `b_err_${Date.now()}`,
          role: 'coach',
          text: "I couldn't answer that just now.",
          apiError: msg,
          retryPrompt: trimmed,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  return { messages, thinking, liveSnapshot, send, undo, userDoc, selectedDate, dailyLogs };
}
