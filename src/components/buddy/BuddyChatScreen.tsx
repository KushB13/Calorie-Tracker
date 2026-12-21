import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Footprints,
  Pause,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { BUDDY_SPRITES, type BuddySpecies } from '@/components/buddy/buddySprites';
import { PixelBuddy, type BuddyMood } from '@/components/buddy/PixelBuddy';
import { BuddyPickerGrid } from '@/components/buddy/BuddyPickerGrid';
import {
  BUDDY_DESTINATIONS,
  inferBuddyVisualCard,
  routeBuddyIntent,
  type BuddyDestination,
  type BuddyLiveSnapshot,
  type BuddyVisualCardKind,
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
import {
  askObsidianBuddy,
  type CoachHistoryTurn,
} from '@/services/aiService';
import { useAppStore } from '@/store/useAppStore';
import { useBuddyStore, type BuddyChatMessage } from '@/store/useBuddyStore';
import { resolveDailyWaterTargetMl } from '@/lib/hydrationEngine';
import { formatWater, formatWeight } from '@/utils/units';

export interface BuddyChatScreenProps {
  onBack: () => void;
  onNavigateDestination: (dest: BuddyDestination) => void;
}

type BuddyMessage = BuddyChatMessage;

function getBuddyQuickPrompts(unitSystem: 'metric' | 'imperial'): string[] {
  return [
    "How's my day looking?",
    'What should I eat next?',
    'Set protein to 170g',
    'Switch split to Upper/Lower 4 days',
    unitSystem === 'imperial' ? 'Log 16 oz water' : 'Log 500ml water',
    'How are my 84 micros?',
  ];
}

/** Compact visual telemetry block embedded directly inside buddy chat bubbles (docs/design.md §10). */
const BuddyInlineVisualCard: React.FC<{
  kind: BuddyVisualCardKind;
  snapshot: BuddyLiveSnapshot;
}> = ({ kind, snapshot }) => {
  if (kind === 'macros') {
    const channels = [
      {
        label: 'Calories',
        val: snapshot.calories,
        target: Math.max(1, snapshot.calorieTarget),
        unit: ' kcal',
        color: '#5B9DF9',
      },
      {
        label: 'Protein',
        val: snapshot.proteinG,
        target: Math.max(1, snapshot.proteinTarget),
        unit: 'g',
        color: '#F5805B',
      },
      {
        label: 'Fat',
        val: snapshot.fatG,
        target: Math.max(1, snapshot.fatTarget || 70),
        unit: 'g',
        color: '#F8D053',
      },
      {
        label: 'Carbs',
        val: snapshot.carbsG,
        target: Math.max(1, snapshot.carbsTarget || 220),
        unit: 'g',
        color: '#50B87F',
      },
    ];
    return (
      <div className="mt-3 p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-2">
        {channels.map((c) => {
          const pct = Math.min(100, Math.round((c.val / c.target) * 100));
          return (
            <div key={c.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                <span className="text-[#B0B0B0] font-medium">{c.label}</span>
                <span className="tabular-telemetry text-white font-semibold">
                  {c.val}
                  <span className="text-[#8E8E8E] font-normal">
                    /{c.target}
                    {c.unit}
                  </span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#262626] overflow-hidden">
                <div
                  className="h-full rounded-full mf-bar-grow transition-all duration-300"
                  style={{ width: `${Math.max(pct > 0 ? 5 : 0, pct)}%`, backgroundColor: c.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (kind === 'micros') {
    const pct = Math.max(0, Math.min(100, Math.round(snapshot.microCoveragePct)));
    const barColor = pct >= 75 ? '#50B87F' : pct >= 45 ? '#F8D053' : '#A882F6';
    return (
      <div className="mt-3 p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-medium text-[#B0B0B0]">84-Micro DRI Coverage</span>
          <span className="text-[15px] tabular-telemetry font-bold" style={{ color: barColor }}>
            {pct}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#262626] overflow-hidden">
          <div
            className="h-full rounded-full mf-bar-grow"
            style={{ width: `${Math.max(5, pct)}%`, backgroundColor: barColor }}
          />
        </div>
        {snapshot.lowestMicros.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            {snapshot.lowestMicros.slice(0, 3).map((m) => (
              <span
                key={m}
                className="px-2.5 py-1 rounded-lg bg-[#222222] border border-[#343434] text-[12px] font-medium text-[#F8D053]"
              >
                {m}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (kind === 'fitness') {
    const targetSets = Math.max(12, snapshot.targetWeeklySets ?? 40);
    const pct = Math.min(100, Math.round((snapshot.weeklyHardSets / targetSets) * 100));
    return (
      <div className="mt-3 p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-medium text-[#B0B0B0]">Weekly Hard Sets</span>
          <span className="text-[15px] tabular-telemetry font-bold text-[#A882F6]">
            {snapshot.weeklyHardSets} / {targetSets} sets
          </span>
        </div>
        <div className="h-2 rounded-full bg-[#262626] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#A882F6] mf-bar-grow"
            style={{ width: `${Math.max(snapshot.weeklyHardSets > 0 ? 8 : 0, pct)}%` }}
          />
        </div>
        <div className="text-[12px] tabular-telemetry text-[#B0B0B0]">
          Steps today: {snapshot.steps.toLocaleString()}
        </div>
      </div>
    );
  }

  // 'trend'
  const waterGoal = Math.max(1, snapshot.waterTargetMl ?? 2500);
  const waterPct = Math.min(100, Math.round((snapshot.waterMl / waterGoal) * 100));
  const unitSystem = snapshot.unitSystem ?? 'metric';
  return (
    <div className="mt-3 p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-0.5">
          <div className="text-[12px] text-[#B0B0B0]">Trend Weight</div>
          <div className="text-[16px] tabular-telemetry font-bold text-[#A882F6]">
            {snapshot.trendLabel}
          </div>
        </div>
        <div className="space-y-0.5">
          <div className="text-[12px] text-[#B0B0B0]">Est. Expenditure</div>
          <div className="text-[16px] tabular-telemetry font-bold text-[#E87E5D]">
            {snapshot.estimatedTDEE ? `${snapshot.estimatedTDEE} kcal` : `${snapshot.calorieTarget} kcal`}
          </div>
        </div>
      </div>
      <div className="space-y-1">
        <div className="flex items-baseline justify-between text-[12px] text-[#B0B0B0]">
          <span>Hydration</span>
          <span className="tabular-telemetry text-white font-semibold">
            {formatWater(snapshot.waterMl, unitSystem)} / {formatWater(waterGoal, unitSystem)}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-[#262626] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#5B9DF9] mf-bar-grow"
            style={{ width: `${Math.max(waterPct > 0 ? 6 : 0, waterPct)}%` }}
          />
        </div>
      </div>
    </div>
  );
};

/**
 * Personalized Pixel Buddy Chat View (strictly docs/design.md):
 * - Upper #1B1B1B hero stage with wide Unbounded header, animated Buddy Showcase, 4-channel macro strip, and 5-avatar switcher
 * - Lower #121212 chat stage powered exclusively by the Coach AI key (VITE_GEMINI_CHAT_API_KEY)
 * - Natural English conversation, selective visual telemetry cards, and full live plan control with 1-tap Undo
 */
export const BuddyChatScreen: React.FC<BuddyChatScreenProps> = ({
  onBack,
  onNavigateDestination,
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

  const saveUserDocument = useAppStore((s) => s.saveUserDocument);
  const saveBiometricEntry = useAppStore((s) => s.saveBiometricEntry);
  const updateSteps = useAppStore((s) => s.updateSteps);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);
  const addQuickAddEntry = useAppStore((s) => s.addQuickAddEntry);
  const addCardioSession = useAppStore((s) => s.addCardioSession);

  const species = useBuddyStore((s) => s.species);
  const roamEnabled = useBuddyStore((s) => s.roamEnabled);
  const messages = useBuddyStore((s) => s.messages);
  const setSpecies = useBuddyStore((s) => s.setSpecies);
  const setRoamEnabled = useBuddyStore((s) => s.setRoamEnabled);
  const setMessages = useBuddyStore((s) => s.setMessages);
  const announce = useBuddyStore((s) => s.announce);

  const def = BUDDY_SPRITES[species];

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

  const firstName = (userDoc.profile.displayName || 'Athlete').split(' ')[0];
  const quickPrompts = useMemo(() => getBuddyQuickPrompts(live.unitSystem), [live.unitSystem]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [stageMood, setStageMood] = useState<BuddyMood>('happy');
  const [stageFacing, setStageFacing] = useState<'left' | 'right'>('right');
  const [keyboardOffsetPx, setKeyboardOffsetPx] = useState(0);

  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const updateOffset = () => {
      const occluded = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setKeyboardOffsetPx(occluded > 80 ? occluded : 0);
    };
    updateOffset();
    vv.addEventListener('resize', updateOffset);
    vv.addEventListener('scroll', updateOffset);
    return () => {
      vv.removeEventListener('resize', updateOffset);
      vv.removeEventListener('scroll', updateOffset);
    };
  }, []);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: 'buddy-welcome',
          role: 'buddy',
          text: `Hey ${firstName}! I'm ${def.name}. Talk to me about your nutrition or training anytime, or tell me what to change in your plan — calories, macros, workout split, meals, or weigh-ins — and I'll update it live.`,
          timestamp: Date.now(),
        },
      ]);
    }
  }, [messages.length, setMessages, firstName, def.name]);

  const bottomAnchorRef = useRef<HTMLDivElement>(null);

  // Brief welcome hop when entering chat
  useEffect(() => {
    const id = window.setTimeout(() => setStageMood('idle'), 500);
    return () => window.clearTimeout(id);
  }, []);

  // Gentle curious glance on the showcase stage every few seconds while idle
  useEffect(() => {
    if (thinking) return;
    const id = window.setInterval(() => {
      setStageFacing((f) => (f === 'right' ? 'left' : 'right'));
    }, 5200);
    return () => window.clearInterval(id);
  }, [thinking]);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    window.requestAnimationFrame(() => {
      bottomAnchorRef.current?.scrollIntoView({ behavior, block: 'end' });
      const docHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      );
      window.scrollTo({ top: docHeight, behavior });
    });
  };

  useEffect(() => {
    scrollToBottom('smooth');
  }, [messages, thinking]);

  const handleSelectSpecies = (nextSpecies: BuddySpecies) => {
    setSpecies(nextSpecies);
    setStageMood('happy');
    window.setTimeout(() => setStageMood('idle'), 500);
    const nextDef = BUDDY_SPRITES[nextSpecies];
    setMessages((prev) => [
      ...prev,
      {
        id: `swap_${Date.now()}`,
        role: 'buddy',
        text: `Hi ${firstName}! ${nextDef.name} here. What would you like to chat about or update in your plan?`,
        timestamp: Date.now(),
      },
    ]);
  };

  const handleUndo = (msgId: string, snapshot: CoachUndoSnapshot) => {
    restoreCoachUndoSnapshot(snapshot);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, undone: true } : m))
    );
    announce('Changes reverted');
  };

  const handleSend = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || thinking) return;

    setInput('');
    const userMsg: BuddyMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };
    const nextHistory: CoachHistoryTurn[] = messages
      .filter((m) => m.id !== 'buddy-welcome' && !m.id.startsWith('swap_') && !m.apiError)
      .slice(-8)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);
    setStageMood('thinking');

    try {
      const res = await askObsidianBuddy({
        prompt: trimmed,
        buddyName: def.name,
        buddyKind: def.kind,
        buddyTagline: def.tagline,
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

      const botMsg: BuddyMessage = {
        id: `b_${Date.now()}`,
        role: 'buddy',
        text: replyText,
        changes: appliedChanges.length > 0 ? appliedChanges : undefined,
        undoSnapshot,
        destination,
        visualCard,
        apiError,
        retryPrompt: apiError ? trimmed : undefined,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error while answering.';
      setMessages((prev) => [
        ...prev,
        {
          id: `b_err_${Date.now()}`,
          role: 'buddy',
          text: 'I hit a snag trying to respond just now. Tap Retry and I will try again.',
          apiError: msg,
          retryPrompt: trimmed,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setThinking(false);
      setStageMood('happy');
      window.setTimeout(() => setStageMood('idle'), 520);
    }
  };

  const handleFollowDestination = (dest: BuddyDestination) => {
    const meta = BUDDY_DESTINATIONS[dest];
    announce(`Right here: ${meta.label}!`);
    onNavigateDestination(dest);
  };

  const heroMacros = [
    {
      label: 'Calories',
      val: liveSnapshot.calories,
      target: Math.max(1, liveSnapshot.calorieTarget),
      unit: '',
      color: '#5B9DF9',
    },
    {
      label: 'Protein',
      val: liveSnapshot.proteinG,
      target: Math.max(1, liveSnapshot.proteinTarget),
      unit: 'g',
      color: '#F5805B',
    },
    {
      label: 'Fat',
      val: liveSnapshot.fatG,
      target: Math.max(1, liveSnapshot.fatTarget || 70),
      unit: 'g',
      color: '#F8D053',
    },
    {
      label: 'Carbs',
      val: liveSnapshot.carbsG,
      target: Math.max(1, liveSnapshot.carbsTarget || 220),
      unit: 'g',
      color: '#50B87F',
    },
  ];

  return (
    <div className="min-h-dvh flex flex-col">
      {/* UPPER MATTE CHARCOAL HERO (#181818 — exact MacroFactor two-tone split) */}
      <div className="bg-[var(--bg-canvas)] px-4 pt-5 pb-5 space-y-4">
        <header className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="mf-display-title text-[21px] truncate">{def.name.toUpperCase()}</h1>
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: def.accent }}
              aria-hidden="true"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setRoamEnabled(!roamEnabled)}
              aria-pressed={roamEnabled}
              title={roamEnabled ? 'Pause screen roaming' : 'Enable screen roaming'}
              className={`mf-press h-9 px-3 rounded-full border text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                roamEnabled
                  ? 'bg-[#2B2B2B] border-[#444444] text-white'
                  : 'bg-[var(--bg-canvas-alt)] border-[#343434] text-[#B0B0B0]'
              }`}
            >
              {roamEnabled ? (
                <>
                  <Footprints className="w-3.5 h-3.5 text-[#50B87F]" />
                  <span>Roam</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#B0B0B0]" />
                  <span>Docked</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className={`mf-press h-9 px-3 rounded-full text-[13px] font-semibold cursor-pointer ${
                pickerOpen
                  ? 'bg-white text-[#121212]'
                  : 'bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-white'
              }`}
            >
              {pickerOpen ? 'Done' : '5 Avatars'}
            </button>

            <button
              type="button"
              onClick={onBack}
              aria-label="Close Buddy Chat"
              className="mf-press w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#343434] flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Pixel Buddy Live Showcase Card */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3.5 mf-card-enter">
          <div className="flex items-center gap-4">
            {/* Interactive Pixel Stage — tapping the buddy gives a happy hop */}
            <button
              type="button"
              onClick={() => {
                setStageMood('happy');
                window.setTimeout(() => setStageMood('idle'), 500);
              }}
              aria-label={`Pet ${def.name}`}
              className="relative w-[84px] h-[84px] rounded-2xl bg-[#161616] border border-[#2A2A2A] flex items-center justify-center shrink-0 overflow-hidden cursor-pointer active:scale-95 transition-transform"
            >
              {/* Subtle pixel habitat floor line */}
              <div
                aria-hidden="true"
                className="absolute bottom-2.5 inset-x-3 h-[2px] rounded-full opacity-35"
                style={{ backgroundColor: def.accent }}
              />
              <PixelBuddy
                species={species}
                scale={4}
                walking={thinking}
                facing={stageFacing}
                mood={stageMood}
                blink
                bob
                shadow
              />
            </button>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[17px] font-bold text-white">{def.name}</span>
                <span className="text-[12.5px] font-medium text-[#B0B0B0]">{def.kind}</span>
              </div>
              <p className="text-[13.5px] text-[#B0B0B0] leading-snug">{def.tagline}</p>
            </div>
          </div>

          {/* 4-Channel Visual Macro Progress Strip */}
          <div className="grid grid-cols-4 gap-2 pt-0.5">
            {heroMacros.map((m) => {
              const pct = Math.min(100, Math.round((m.val / m.target) * 100));
              return (
                <div key={m.label} className="space-y-1">
                  <div className="text-[12px] font-medium text-[#B0B0B0] truncate">{m.label}</div>
                  <div className="text-[12.5px] tabular-telemetry font-semibold text-white truncate">
                    {m.val}
                    {m.unit}
                  </div>
                  <div className="h-2 rounded-full bg-[#2B2B2B] overflow-hidden">
                    <div
                      className="h-full rounded-full mf-bar-grow transition-all duration-300"
                      style={{ width: `${Math.max(pct > 0 ? 6 : 0, pct)}%`, backgroundColor: m.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Inline 5-Avatar Strip / Full Selector */}
          {pickerOpen ? (
            <div className="pt-2.5 border-t border-[#2A2A2A] space-y-2.5 mf-card-enter">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-[#DCDCDC]">
                  Choose Your Partner (5 Avatars)
                </span>
                <span className="text-[12px] text-[#8E8E8E]">Saved</span>
              </div>
              <BuddyPickerGrid selected={species} onSelect={handleSelectSpecies} />
            </div>
          ) : (
            <div className="pt-2.5 border-t border-[#2A2A2A]">
              <BuddyPickerGrid selected={species} onSelect={handleSelectSpecies} compact />
            </div>
          )}
        </div>
      </div>

      {/* LOWER DEEP DARK CHAT STAGE (#121212) */}
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-5 pb-52 space-y-4">
        <div className="px-0.5">
          <h2 className="text-[19px] font-bold text-white">Chat with {def.name}</h2>
        </div>

        <div className="space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col mf-bubble-in ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-3.5 text-[14px] leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-[#2B2B2B] border border-[#444444] text-white rounded-br-md'
                    : 'bg-[#222222] border border-[#2A2A2A] text-[#F5F5F5] rounded-bl-md'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#B0B0B0] mb-1.5">
                  {msg.role === 'buddy' ? (
                    <>
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: def.accent }}
                      />
                      <span>{def.name}</span>
                    </>
                  ) : (
                    <>
                      <User className="w-3.5 h-3.5 text-[#B0B0B0]" />
                      <span>You</span>
                    </>
                  )}
                </div>

                {msg.apiError && (
                  <div className="mb-2.5">
                    <AiErrorBanner
                      compact
                      message={msg.apiError}
                      onRetry={msg.retryPrompt ? () => void handleSend(msg.retryPrompt!) : undefined}
                      retrying={thinking}
                    />
                  </div>
                )}

                <div>{msg.text}</div>

                {/* Applied Live Plan Diff Card with 1-Tap Undo */}
                {msg.changes && msg.changes.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-[#2A2A2A] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#50B87F]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{msg.undone ? 'Reverted' : 'Applied Live'}</span>
                      </span>
                      {msg.undoSnapshot && !msg.undone && (
                        <button
                          type="button"
                          onClick={() => handleUndo(msg.id, msg.undoSnapshot!)}
                          className="mf-press inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-full bg-white text-[#121212] text-[13px] font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Undo</span>
                        </button>
                      )}
                    </div>
                    {msg.changes.map((c, idx) => (
                      <div
                        key={idx}
                        className={`px-3 py-2 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] flex items-center justify-between gap-2 text-[12.5px] ${
                          msg.undone ? 'opacity-50 line-through' : ''
                        }`}
                      >
                        <span className="text-[#B0B0B0] shrink-0">{c.label}</span>
                        <span className="tabular-telemetry text-white flex items-center gap-1.5 truncate">
                          <span className="text-[#8E8E8E] truncate max-w-[90px]">{c.before}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[#50B87F] shrink-0" />
                          <span className="text-[#50B87F] font-semibold truncate">{c.after}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Visual Telemetry Card (shown selectively only when checking telemetry) */}
                {msg.role === 'buddy' && msg.visualCard && (
                  <BuddyInlineVisualCard kind={msg.visualCard} snapshot={liveSnapshot} />
                )}

                {/* 1-Tap "Walk me there" navigation pill when buddy locates a screen/tool */}
                {msg.destination && BUDDY_DESTINATIONS[msg.destination] && (
                  <div className="mt-3 pt-2.5 border-t border-[#2A2A2A]">
                    <button
                      type="button"
                      onClick={() => handleFollowDestination(msg.destination!)}
                      className="mf-btn-white h-10 px-4 text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Compass className="w-4 h-4" />
                      <span>Go to {BUDDY_DESTINATIONS[msg.destination].label}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {thinking && (
            <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#222222] border border-[#2A2A2A] text-[13px] tabular-telemetry text-[#B0B0B0] mf-bubble-in">
              <Sparkles className="w-4 h-4" style={{ color: def.accent }} />
              <span>{def.name} is thinking...</span>
            </div>
          )}
          <div ref={bottomAnchorRef} className="h-1 scroll-mb-[210px]" />
        </div>
      </div>

      {/* Pinned MacroFactor-Style Bottom Prompt & Chat Pill Bar */}
      <div
        className="fixed left-1/2 -translate-x-1/2 w-full max-w-[430px] z-25 bg-gradient-to-t from-[#121212] via-[#121212]/95 to-transparent px-3.5 pt-3 pb-2.5 space-y-2"
        style={{ bottom: keyboardOffsetPx > 0 ? `${keyboardOffsetPx}px` : '66px' }}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {quickPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void handleSend(p)}
              className="mf-press shrink-0 min-h-[36px] px-3.5 py-1.5 inline-flex items-center rounded-full bg-[#222222] hover:bg-[#2B2B2B] border border-[#343434] text-[12.5px] text-[#F5F5F5] cursor-pointer"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend(input);
          }}
          className="flex items-center gap-2.5"
        >
          <input
            type="text"
            aria-label={`Message ${def.name}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask ${def.name} anything or update your plan...`}
            className="flex-1 h-[46px] px-4 rounded-full bg-[#2A2A2A] border border-[#343434] text-[14px] text-white placeholder:text-[#B0B0B0]"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            aria-label="Send message to buddy"
            className="w-[46px] h-[46px] rounded-full mf-btn-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
