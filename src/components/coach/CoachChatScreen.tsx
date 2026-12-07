import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  User,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { executeOmniCoachCommand, type OmniChangeDiff } from '@/lib/omniCoachEngine';
import { computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import { CARDIO_MODALITIES, estimateCardioCalories } from '@/lib/fitnessEngine';
import { askGeminiWorkoutCoach } from '@/services/aiService';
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
    id: 'diet',
    label: 'Diet & Micros',
    prompts: [
      'Pin Vitamin D, Magnesium, Iron, and B12',
      'Add allergy peanuts',
      'Switch to metric units',
      'Toggle cycle tracking',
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
  const biometrics = useAppStore((s) => s.biometrics);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);
  const saveBiometricEntry = useAppStore((s) => s.saveBiometricEntry);
  const updateSteps = useAppStore((s) => s.updateSteps);
  const updateWaterMl = useAppStore((s) => s.updateWaterMl);
  const addQuickAddEntry = useAppStore((s) => s.addQuickAddEntry);
  const addCardioSession = useAppStore((s) => s.addCardioSession);

  const [activeCategory, setActiveCategory] = useState<string>('macros');
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<OmniChatBubble[]>(() => [
    {
      id: 'omni-welcome',
      role: 'assistant',
      text: `Hey ${userDoc.profile.displayName.split(' ')[0]} — I'm your Omni-Coach & App Customizer. Tell me to change **anything** in the app (calories, macros, goal, target weight, split, gym gear, check-in day, dietary guardrails, pinned micronutrients, units) or log weight, steps, water, cardio, and meals in plain English.`,
      timestamp: Date.now(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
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
    const result = executeOmniCoachCommand(trimmed, userDoc);

    // Apply UserDocument mutations immediately
    if (result.nextUserDoc) {
      saveUserDocument(result.nextUserDoc);
    }

    // Apply live daily logging mutations immediately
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
    // If no direct mutation matched, optionally enrich with live Gemini coaching if configured
    if (result.changes.length === 0) {
      const aiReply = await askGeminiWorkoutCoach(
        trimmed,
        `User: ${userDoc.profile.displayName}, Goal: ${userDoc.activePlan.goal}, Targets: ${userDoc.macroTargets.calories} kcal (${userDoc.macroTargets.proteinG}P/${userDoc.macroTargets.carbsG}C/${userDoc.macroTargets.fatG}F), Split: ${userDoc.activePlan.splitName}, Strict Lacto-Vegetarian: ${userDoc.profile.strictNoMeatFishEggs}`
      );
      if (aiReply) {
        replyText = aiReply;
      }
    }

    const botBubble: OmniChatBubble = {
      id: `a_${Date.now()}`,
      role: 'assistant',
      text: replyText,
      changes: result.changes,
      undoSnapshot: result.nextUserDoc ? beforeSnapshot : undefined,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, botBubble]);
    setThinking(false);
  };

  const handleUndo = (bubbleId: string, snapshot: UserDocument) => {
    saveUserDocument(snapshot);
    setMessages((prev) =>
      prev.map((m) => (m.id === bubbleId ? { ...m, undone: true } : m))
    );
  };

  const currentCat =
    CUSTOMIZE_CATEGORIES.find((c) => c.id === activeCategory) || CUSTOMIZE_CATEGORIES[0];

  return (
    <div className="min-h-dvh flex flex-col bg-[#121212]">
      {/* Sticky MacroFactor Header (#1B1B1B) */}
      <header className="sticky top-0 z-20 bg-[#1B1B1B] border-b border-[#2A2A2A] px-4 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-8 h-8 rounded-full bg-[#262626] hover:bg-[#323232] flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#A882F6] shrink-0" />
              <h1 className="mf-display-title text-[17px] truncate">AI COACH</h1>
            </div>
            <p className="text-[11px] text-[#9E9E9E] truncate">
              Customize anything • Live app control
            </p>
          </div>
        </div>

        {onOpenProfile && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="h-8 px-3 rounded-full bg-[#262626] hover:bg-[#323232] border border-[#343434] text-[11.5px] font-medium text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#5B9DF9]" />
            <span>Profile</span>
          </button>
        )}
      </header>

      {/* Live Target Status Strip */}
      <div className="bg-[#181818] border-b border-[#262626] px-4 py-2 flex items-center justify-between text-[11px] font-mono-telemetry overflow-x-auto no-scrollbar gap-3">
        <span className="text-[#5B9DF9] shrink-0">{userDoc.macroTargets.calories} kcal</span>
        <span className="text-[#F5805B] shrink-0">{userDoc.macroTargets.proteinG}P</span>
        <span className="text-[#50B87F] shrink-0">{userDoc.macroTargets.carbsG}C</span>
        <span className="text-[#F8D053] shrink-0">{userDoc.macroTargets.fatG}F</span>
        <span className="text-[#A882F6] truncate">{userDoc.activePlan.splitName}</span>
      </div>

      {/* Chat Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3 pb-44">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-3 text-[13px] leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-[#163360] border border-[#5B9DF9]/35 text-white rounded-br-md'
                  : 'bg-[#1E1E1E] border border-[#2E2E2E] text-[#EAEAEA] rounded-bl-md'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-mono-telemetry uppercase text-[#9E9E9E] mb-1">
                {msg.role === 'assistant' ? (
                  <>
                    <Bot className="w-3 h-3 text-[#A882F6]" />
                    <span>Omni-Coach</span>
                  </>
                ) : (
                  <>
                    <User className="w-3 h-3 text-[#5B9DF9]" />
                    <span>You</span>
                  </>
                )}
              </div>

              <div>{msg.text}</div>

              {/* Applied Live Diff Cards */}
              {msg.changes && msg.changes.length > 0 && (
                <div className="mt-2.5 pt-2.5 border-t border-[#303030] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#50B87F]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {msg.undone ? 'Reverted' : 'Applied Live'}
                    </span>
                    {msg.undoSnapshot && !msg.undone && (
                      <button
                        type="button"
                        onClick={() => handleUndo(msg.id, msg.undoSnapshot!)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2B2B2B] hover:bg-[#363636] text-[10.5px] text-[#D4D4D4] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Undo
                      </button>
                    )}
                  </div>
                  {msg.changes.map((c, idx) => (
                    <div
                      key={idx}
                      className={`px-2.5 py-1.5 rounded-xl bg-[#262626] border border-[#343434] flex items-center justify-between gap-2 text-[11.5px] ${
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
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-[#1E1E1E] border border-[#2E2E2E] text-[12px] font-mono-telemetry text-[#A882F6] animate-pulse">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Applying customization...</span>
          </div>
        )}
      </div>

      {/* Pinned Bottom Quick-Customize Chips + Input Composer */}
      <div className="fixed bottom-[66px] left-1/2 -translate-x-1/2 w-full max-w-[430px] z-25 bg-[#161616]/95 backdrop-blur-lg border-t border-[#282828] px-3 pt-2.5 pb-3 space-y-2">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {CUSTOMIZE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                activeCategory === cat.id
                  ? 'bg-white text-[#121212]'
                  : 'bg-[#262626] text-[#9E9E9E] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* One-Tap Customization Prompts */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {currentCat.prompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void handleSend(p)}
              className="shrink-0 px-2.5 py-1.5 rounded-xl bg-[#242424] hover:bg-[#2F2F2F] border border-[#343434] text-[11px] text-[#E5E5E5] cursor-pointer transition-colors"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Message Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Customize anything (macros, goal, split, log...)"
            className="flex-1 h-11 px-3.5 rounded-full bg-[#242424] border border-[#353535] text-[13px] text-white placeholder:text-[#7A7A7A]"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            aria-label="Send message"
            className="w-11 h-11 rounded-full mf-btn-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
