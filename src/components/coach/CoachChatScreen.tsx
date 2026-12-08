import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import {
  buildLiveAppTelemetry,
  executeOmniCoachCommand,
  type OmniAppContext,
  type OmniChangeDiff,
  type OmniReferencePill,
} from '@/lib/omniCoachEngine';
import { computeEmaWeightSeries, reconcileSafeMacroTargets } from '@/lib/adaptiveEngine';
import { CARDIO_MODALITIES, estimateCardioCalories } from '@/lib/fitnessEngine';
import { buildSplitDays } from '@/lib/onboardingEngine';
import {
  askGeminiOmniCoachWithActions,
  GEMINI_MODEL,
  isChatGeminiConfigured,
  type CoachStructuredAction,
} from '@/services/aiService';
import { formatWeight, parseWeightInputToKg } from '@/utils/units';
import type { UserDocument } from '@/types';

export interface CoachChatScreenProps {
  onBack?: () => void;
  onOpenProfile?: () => void;
}

interface OmniChatBubble {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  changes?: OmniChangeDiff[];
  references?: OmniReferencePill[];
  undoSnapshot?: UserDocument;
  undone?: boolean;
  timestamp: number;
}

const CUSTOMIZE_CATEGORIES: {
  id: string;
  label: string;
  prompts: string[];
}[] = [
  {
    id: 'ask',
    label: 'Ask Live',
    prompts: [
      'How am I doing today?',
      'What did I eat today & macros left?',
      'What micronutrients am I low on?',
      'How is my weight trend & TDEE?',
      'Which muscles need more sets?',
    ],
  },
  {
    id: 'macros',
    label: 'Macros',
    prompts: [
      'Set calories to 2300 and protein to 175g',
      'Drop calories by 150 kcal',
      'Switch to high protein macro split',
      'Enable calorie cycling',
    ],
  },
  {
    id: 'goals',
    label: 'Goals',
    prompts: [
      'Switch goal to lose weight',
      'Switch goal to body recomp',
      'Set goal weight to 170 lb',
      'Change check-in day to Sunday',
    ],
  },
  {
    id: 'training',
    label: 'Training',
    prompts: [
      'Switch split to Push Pull Legs 5 days a week',
      'Switch split to Upper Lower 4 days a week',
      'Switch gym to Home Garage',
      'Set step goal to 10000',
    ],
  },
  {
    id: 'micros',
    label: 'Diet & Micros',
    prompts: [
      'Pin Vitamin D, Magnesium, Iron, and B12',
      'Check my Vitamin B12 intake',
      'Add allergy peanuts',
      'Switch to metric units',
    ],
  },
  {
    id: 'log',
    label: 'Quick Log',
    prompts: [
      'Log weight 173.5 lb',
      'Log 9500 steps',
      'Log 500ml water',
      'Quick add 320 kcal 28p 35c 8f',
    ],
  },
];

export const CoachChatScreen: React.FC<CoachChatScreenProps> = ({ onBack, onOpenProfile }) => {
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

  const [activeCategory, setActiveCategory] = useState<string>('ask');
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<OmniChatBubble[]>(() => [
    {
      id: 'omni-welcome',
      role: 'assistant',
      text: `Hey ${userDoc.profile.displayName.split(' ')[0]} — I have live access to your entire app: Food Log (${live.totals.calories}/${live.targetMacros.calories} kcal), 84 Micronutrients (${live.microReport.overallCoveragePct}% DRI), Weight Trend (${formatWeight(live.latestTrendKg, live.unitSystem)}), TDEE (${live.adaptive.estimatedTDEE} kcal), Workouts (${live.weeklyHardSets} hard sets/wk), and Profile.\n\nAsk me about any of your stats, or tell me to customize anything live.`,
      references: [
        { label: 'Today', value: `${live.totals.calories}/${live.targetMacros.calories} kcal`, accent: '#5B9DF9' },
        { label: 'EMA', value: formatWeight(live.latestTrendKg, live.unitSystem), accent: '#A882F6' },
        { label: '84 Micros', value: `${live.microReport.overallCoveragePct}%`, accent: '#50B87F' },
      ],
      timestamp: Date.now(),
    },
  ]);

  const bottomAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, thinking]);

  const handleSend = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || thinking) return;

    setInput('');
    const userBubble: OmniChatBubble = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userBubble]);
    setThinking(true);

    const beforeSnapshot = JSON.parse(JSON.stringify(userDoc)) as UserDocument;
    const result = executeOmniCoachCommand(trimmed, userDoc, appContext);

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

    let replyText = result.reply;
    let appliedChanges: OmniChangeDiff[] = [...result.changes];
    let mutatedDoc = Boolean(result.nextUserDoc);

    // Feature #6: Complex Multi-Step AI Coach Actions + Multi-Turn Conversational Chat (CHAT API Key)
    if (result.changes.length === 0 && !result.logActions && isChatGeminiConfigured) {
      const history = messages
        .filter((m) => m.id !== 'omni-welcome')
        .slice(-8)
        .map((m) => ({
          role: m.role === 'user' ? ('user' as const) : ('model' as const),
          text: m.text,
        }));
      const aiRes = await askGeminiOmniCoachWithActions(trimmed, live.llmSummary, history);
      if (aiRes) {
        replyText = aiRes.reply;
        if (aiRes.actions.length > 0) {
          let workingDoc = JSON.parse(JSON.stringify(userDoc)) as UserDocument;
          const aiDiffs: OmniChangeDiff[] = [];

          const applyAction = (act: CoachStructuredAction) => {
            switch (act.type) {
              case 'set_calories':
              case 'delta_calories':
              case 'set_protein':
              case 'set_carbs':
              case 'set_fat': {
                const patch: Partial<Pick<UserDocument['macroTargets'], 'calories' | 'proteinG' | 'carbsG' | 'fatG'>> = {};
                if (act.type === 'set_calories') patch.calories = act.value;
                if (act.type === 'delta_calories')
                  patch.calories = workingDoc.macroTargets.calories + act.value;
                if (act.type === 'set_protein') patch.proteinG = act.value;
                if (act.type === 'set_carbs') patch.carbsG = act.value;
                if (act.type === 'set_fat') patch.fatG = act.value;
                const beforeCal = workingDoc.macroTargets.calories;
                const beforeP = workingDoc.macroTargets.proteinG;
                const { macroTargets } = reconcileSafeMacroTargets(workingDoc, patch);
                workingDoc = { ...workingDoc, macroTargets };
                if (macroTargets.calories !== beforeCal) {
                  aiDiffs.push({
                    label: 'Daily Calories',
                    before: `${beforeCal} kcal`,
                    after: `${macroTargets.calories} kcal`,
                  });
                }
                if (macroTargets.proteinG !== beforeP) {
                  aiDiffs.push({
                    label: 'Protein Target',
                    before: `${beforeP}g`,
                    after: `${macroTargets.proteinG}g`,
                  });
                }
                mutatedDoc = true;
                break;
              }
              case 'set_goal': {
                const prev = workingDoc.activePlan.goal;
                workingDoc.activePlan.goal = act.value;
                aiDiffs.push({ label: 'Primary Goal', before: prev, after: act.value });
                mutatedDoc = true;
                break;
              }
              case 'set_goal_weight_lb': {
                const prevKg = workingDoc.profile.goalWeightKg || workingDoc.profile.currentWeightKg;
                const nextKg = parseWeightInputToKg(act.value, 'imperial');
                workingDoc.profile.goalWeightKg = nextKg;
                aiDiffs.push({
                  label: 'Goal Weight',
                  before: formatWeight(prevKg, workingDoc.profile.unitSystem),
                  after: formatWeight(nextKg, workingDoc.profile.unitSystem),
                });
                mutatedDoc = true;
                break;
              }
              case 'set_split': {
                const prevName = workingDoc.activePlan.splitName;
                const built = buildSplitDays(act.split, Math.max(2, Math.min(6, Math.round(act.days || 4))));
                workingDoc.profile.weeklyLiftingDays = built.splitDays.length;
                workingDoc.activePlan.splitName = built.splitName;
                workingDoc.activePlan.splitDays = built.splitDays;
                aiDiffs.push({ label: 'Training Split', before: prevName, after: built.splitName });
                mutatedDoc = true;
                break;
              }
              case 'set_steps_goal': {
                const prevSteps = workingDoc.expenditureModifiers.baselineSteps || 8000;
                const nextSteps = Math.max(2000, Math.min(35000, Math.round(act.value)));
                workingDoc.expenditureModifiers.baselineSteps = nextSteps;
                aiDiffs.push({
                  label: 'Daily Step Goal',
                  before: prevSteps.toLocaleString(),
                  after: nextSteps.toLocaleString(),
                });
                mutatedDoc = true;
                break;
              }
              case 'toggle_calorie_cycling': {
                const prev = workingDoc.activePlan.calorieCyclingEnabled ? 'Shifted' : 'Even';
                workingDoc.activePlan.calorieCyclingEnabled = act.enabled;
                workingDoc.activePlan.trainingDayDeltaKcal = act.enabled ? 150 : 0;
                workingDoc.activePlan.restDayDeltaKcal = act.enabled ? -150 : 0;
                aiDiffs.push({
                  label: 'Calorie Cycling',
                  before: prev,
                  after: act.enabled ? 'Shifted' : 'Even',
                });
                mutatedDoc = true;
                break;
              }
              case 'set_checkin_day': {
                const prevDay = workingDoc.activePlan.checkInDay;
                workingDoc.activePlan.checkInDay = act.day;
                aiDiffs.push({ label: 'Check-In Day', before: prevDay, after: act.day });
                mutatedDoc = true;
                break;
              }
              case 'set_unit_system': {
                const prevUnit = workingDoc.profile.unitSystem;
                workingDoc.profile.unitSystem = act.value;
                aiDiffs.push({ label: 'Units', before: prevUnit, after: act.value });
                mutatedDoc = true;
                break;
              }
              case 'log_steps': {
                const nextSteps = Math.max(0, Math.min(80000, Math.round(act.value)));
                updateSteps(selectedDate, nextSteps);
                aiDiffs.push({ label: 'Logged Steps', before: 'Today', after: nextSteps.toLocaleString() });
                break;
              }
              case 'log_water_ml': {
                const delta = Math.max(50, Math.min(4000, Math.round(act.value)));
                updateWaterMl(selectedDate, delta);
                aiDiffs.push({ label: 'Logged Water', before: 'Today', after: `+${delta} ml` });
                break;
              }
              case 'log_weight_lb': {
                const kg = parseWeightInputToKg(act.value, 'imperial');
                const existing = biometrics[selectedDate];
                const draft = {
                  date: selectedDate,
                  scaleWeightKg: kg,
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
                saveBiometricEntry({ ...draft, emaTrendWeightKg: todayEma ?? kg });
                aiDiffs.push({
                  label: 'Logged Weigh-In',
                  before: 'Today',
                  after: formatWeight(kg, workingDoc.profile.unitSystem),
                });
                break;
              }
            }
          };

          aiRes.actions.forEach(applyAction);
          if (mutatedDoc) {
            workingDoc.updatedAt = Date.now();
            saveUserDocument(workingDoc);
          }
          if (aiDiffs.length > 0) {
            appliedChanges = aiDiffs;
          }
        }
      }
    }

    const botBubble: OmniChatBubble = {
      id: `a_${Date.now()}`,
      role: 'assistant',
      text: replyText,
      changes: appliedChanges,
      references: result.references,
      undoSnapshot: mutatedDoc ? beforeSnapshot : undefined,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, botBubble]);
    setThinking(false);
  };

  const handleUndo = (bubbleId: string, snapshot: UserDocument) => {
    saveUserDocument(snapshot);
    setMessages((prev) => prev.map((m) => (m.id === bubbleId ? { ...m, undone: true } : m)));
  };

  const currentCat =
    CUSTOMIZE_CATEGORIES.find((c) => c.id === activeCategory) || CUSTOMIZE_CATEGORIES[0];

  const calPct = Math.min(
    100,
    Math.round((live.totals.calories / Math.max(1, live.targetMacros.calories)) * 100)
  );

  return (
    <div className="min-h-dvh flex flex-col">
      {/* UPPER MATTE CHARCOAL HERO (#1B1B1B — exact same structure as DASHBOARD & STRATEGY) */}
      <div className="bg-[#1B1B1B] px-4 pt-5 pb-5 space-y-4">
        <header className="flex items-center justify-between px-0.5 gap-2">
          <h1 className="mf-display-title text-[21px]">AI COACH</h1>
          <div className="flex items-center gap-2">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="Open Profile & Preferences"
                className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#363636] border border-[#3A3A3A] flex items-center justify-center text-white font-semibold text-[13px] cursor-pointer transition-colors"
              >
                {(userDoc.profile.displayName || 'A').charAt(0).toUpperCase()}
              </button>
            )}
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Close AI Coach"
                className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#363636] flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Live Referenced Context Grid (matches MacroFactor Dashboard 2-column Insights cards) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-[19px] font-bold text-white">Live App Context</h2>
            <span className="text-[11px] font-mono-telemetry text-[#9E9E9E]">Tap card to ask</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Card 1: Today's Nutrition */}
            <button
              type="button"
              onClick={() => void handleSend('What did I eat today & macros left?')}
              className="p-3 rounded-2xl bg-[#222222] hover:bg-[#292929] border border-[#2E2E2E] text-left space-y-2 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-white">Nutrition</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#7A7A7A]" />
              </div>
              <div className="font-mono-telemetry text-[14px] font-bold text-[#5B9DF9]">
                {live.totals.calories}{' '}
                <span className="text-[11px] font-normal text-[#9E9E9E]">
                  / {live.targetMacros.calories}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#2F2F2F] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#5B9DF9]"
                  style={{ width: `${calPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10.5px] font-mono-telemetry">
                <span className="text-[#F5805B]">{Math.round(live.totals.proteinG)}P</span>
                <span className="text-[#50B87F]">{Math.round(live.totals.carbsG)}C</span>
                <span className="text-[#F8D053]">{Math.round(live.totals.fatG)}F</span>
              </div>
            </button>

            {/* Card 2: Weight & Expenditure */}
            <button
              type="button"
              onClick={() => void handleSend('How is my weight trend & TDEE?')}
              className="p-3 rounded-2xl bg-[#222222] hover:bg-[#292929] border border-[#2E2E2E] text-left space-y-1.5 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-white">Trend &amp; TDEE</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#7A7A7A]" />
              </div>
              <div className="font-mono-telemetry text-[14px] font-bold text-[#A882F6]">
                {formatWeight(live.latestTrendKg, live.unitSystem)}
              </div>
              <div className="font-mono-telemetry text-[11.5px] text-[#E87E5D]">
                {live.adaptive.estimatedTDEE} kcal TDEE
              </div>
              <div className="text-[10.5px] text-[#9E9E9E]">
                {live.adaptive.confidenceScore}% conf • {userDoc.activePlan.checkInDay}
              </div>
            </button>

            {/* Card 3: 84 Micronutrients */}
            <button
              type="button"
              onClick={() => void handleSend('What micronutrients am I low on?')}
              className="p-3 rounded-2xl bg-[#222222] hover:bg-[#292929] border border-[#2E2E2E] text-left space-y-1 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-white">84 Micros</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#7A7A7A]" />
              </div>
              <div className="font-mono-telemetry text-[14px] font-bold text-[#50B87F]">
                {live.microReport.overallCoveragePct}%{' '}
                <span className="text-[11px] font-normal text-[#9E9E9E]">DRI</span>
              </div>
              <div className="text-[10.5px] text-[#9E9E9E] truncate">
                {live.pinnedMicroRows.length} pinned •{' '}
                {userDoc.profile.strictNoMeatFishEggs ? 'Lacto-Veg' : userDoc.profile.dietaryPattern}
              </div>
            </button>

            {/* Card 4: Fitness & Volume */}
            <button
              type="button"
              onClick={() => void handleSend('Which muscles need more sets?')}
              className="p-3 rounded-2xl bg-[#222222] hover:bg-[#292929] border border-[#2E2E2E] text-left space-y-1 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-white">Fitness</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#7A7A7A]" />
              </div>
              <div className="font-mono-telemetry text-[14px] font-bold text-white">
                {live.weeklyHardSets}{' '}
                <span className="text-[11px] font-normal text-[#9E9E9E]">sets/wk</span>
              </div>
              <div className="text-[10.5px] font-mono-telemetry text-[#9E9E9E] truncate">
                {live.todaySteps.toLocaleString()} steps • {userDoc.activePlan.splitName}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* LOWER DEEP DARK SECTION (#121212 — clean flat horizontal split matching DASHBOARD & STRATEGY) */}
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-5 pb-48 space-y-4">
        <div className="flex items-center justify-between px-0.5 gap-2">
          <h2 className="text-[19px] font-bold text-white">Coach Assistant</h2>
          <span className="text-[11px] font-mono-telemetry text-[#9E9E9E] truncate">
            {isChatGeminiConfigured ? GEMINI_MODEL : 'Ask or customize anything'}
          </span>
        </div>

        <div className="space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-[#2B2B2B] border border-[#444444] text-white rounded-br-md'
                    : 'bg-[#222222] border border-[#2E2E2E] text-[#F5F5F5] rounded-bl-md'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono-telemetry uppercase text-[#9E9E9E] mb-1.5">
                  {msg.role === 'assistant' ? (
                    <>
                      <Bot className="w-3 h-3 text-white" />
                      <span>Obsidian Coach</span>
                    </>
                  ) : (
                    <>
                      <User className="w-3 h-3 text-[#BDBDBD]" />
                      <span>You</span>
                    </>
                  )}
                </div>

                <div>{msg.text}</div>

                {/* Live App Data Reference Badges */}
                {msg.references && msg.references.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#2E2E2E] flex flex-wrap gap-1.5">
                    {msg.references.map((ref, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[11px] font-mono-telemetry"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: ref.accent }}
                        />
                        <span className="text-[#9E9E9E]">{ref.label}:</span>
                        <span className="text-white font-semibold">{ref.value}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Applied Live Diff Cards */}
                {msg.changes && msg.changes.length > 0 && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#2E2E2E] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#50B87F]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {msg.undone ? 'Reverted' : 'Applied Live'}
                      </span>
                      {msg.undoSnapshot && !msg.undone && (
                        <button
                          type="button"
                          onClick={() => handleUndo(msg.id, msg.undoSnapshot!)}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white text-[#121212] text-[10.5px] font-semibold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Undo
                        </button>
                      )}
                    </div>
                    {msg.changes.map((c, idx) => (
                      <div
                        key={idx}
                        className={`px-2.5 py-1.5 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] flex items-center justify-between gap-2 text-[11.5px] ${
                          msg.undone ? 'opacity-50 line-through' : ''
                        }`}
                      >
                        <span className="text-[#9E9E9E] shrink-0">{c.label}</span>
                        <span className="font-mono-telemetry text-white flex items-center gap-1 truncate">
                          <span className="text-[#7A7A7A] truncate max-w-[80px]">{c.before}</span>
                          <ArrowRight className="w-3 h-3 text-[#50B87F] shrink-0" />
                          <span className="text-[#50B87F] font-semibold truncate">{c.after}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {thinking && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#222222] border border-[#2E2E2E] text-[12px] font-mono-telemetry text-[#BDBDBD] animate-pulse">
              <Sparkles className="w-3.5 h-3.5 text-white" />
              <span>Checking live app data...</span>
            </div>
          )}
          <div ref={bottomAnchorRef} />
        </div>
      </div>

      {/* Pinned MacroFactor-Style Bottom Prompt & Chat Pill Bar (identical geometry to Dashboard Search bar) */}
      <div className="fixed bottom-[66px] left-1/2 -translate-x-1/2 w-full max-w-[430px] z-25 bg-gradient-to-t from-[#121212] via-[#121212]/95 to-transparent px-3.5 pt-3 pb-2.5 space-y-2">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CUSTOMIZE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                activeCategory === cat.id
                  ? 'bg-white text-[#121212]'
                  : 'bg-[#262626] text-[#9E9E9E] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* One-Tap Prompts */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {currentCat.prompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void handleSend(p)}
              className="shrink-0 px-3 py-1.5 rounded-full bg-[#222222] hover:bg-[#2B2B2B] border border-[#343434] text-[11px] text-[#E5E5E5] cursor-pointer transition-colors"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Exact 44px Pill Input + Circular White Send Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend(input);
          }}
          className="flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your data or customize anything..."
            className="flex-1 h-[44px] px-4 rounded-full bg-[#2A2A2A] border border-[#363636] text-[13.5px] text-white placeholder:text-[#9E9E9E]"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            aria-label="Send message"
            className="w-[44px] h-[44px] rounded-full mf-btn-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
