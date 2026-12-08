import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Footprints, Pause, Send, Sparkles, User, X } from 'lucide-react';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { BUDDY_SPRITES, type BuddySpecies } from '@/components/buddy/buddySprites';
import { PixelBuddy, type BuddyMood } from '@/components/buddy/PixelBuddy';
import { BuddyPickerGrid } from '@/components/buddy/BuddyPickerGrid';
import {
  BUDDY_DESTINATIONS,
  type BuddyDestination,
  type BuddyLiveSnapshot,
} from '@/lib/buddyEngine';
import { buildLiveAppTelemetry } from '@/lib/omniCoachEngine';
import {
  askObsidianBuddy,
  GEMINI_MODEL,
  isIntelligenceGeminiConfigured,
  type CoachHistoryTurn,
} from '@/services/aiService';
import { useAppStore } from '@/store/useAppStore';
import { useBuddyStore } from '@/store/useBuddyStore';
import { formatWeight } from '@/utils/units';

export interface BuddyChatScreenProps {
  onBack: () => void;
  onNavigateDestination: (dest: BuddyDestination) => void;
}

interface BuddyMessage {
  id: string;
  role: 'user' | 'buddy';
  text: string;
  destination?: BuddyDestination;
  apiError?: string;
  retryPrompt?: string;
  timestamp: number;
}

const BUDDY_QUICK_PROMPTS = [
  "How's my day looking?",
  'What should I eat next?',
  "Where's my weight trend?",
  'Take me to Check-In',
  'How are my 84 micros?',
  'Start a workout',
];

/**
 * Personalized Pixel Buddy Chat View (strictly docs/design.md):
 * - Upper #1B1B1B hero stage with wide Unbounded header, animated Buddy Showcase, and inline 5-avatar switcher
 * - Lower #121212 chat stage powered exclusively by the Intelligence API key (VITE_GEMINI_INTELLIGENCE_API_KEY)
 * - Deterministic offline buddyEngine fallback + 1-tap navigation pills to help you find anything in the app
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

  const species = useBuddyStore((s) => s.species);
  const roamEnabled = useBuddyStore((s) => s.roamEnabled);
  const setSpecies = useBuddyStore((s) => s.setSpecies);
  const setRoamEnabled = useBuddyStore((s) => s.setRoamEnabled);
  const announce = useBuddyStore((s) => s.announce);

  const def = BUDDY_SPRITES[species];

  const live = useMemo(
    () =>
      buildLiveAppTelemetry(userDoc, {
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
      userDoc,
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

  const liveSnapshot: BuddyLiveSnapshot = useMemo(
    () => ({
      displayName: userDoc.profile.displayName || 'Athlete',
      calories: Math.round(live.totals.calories),
      calorieTarget: Math.round(live.targetMacros.calories),
      proteinG: Math.round(live.totals.proteinG),
      proteinTarget: Math.round(live.targetMacros.proteinG),
      carbsG: Math.round(live.totals.carbsG),
      fatG: Math.round(live.totals.fatG),
      remainingKcal: Math.round(live.remCal),
      remainingProteinG: Math.round(live.remP),
      weeklyHardSets: live.weeklyHardSets,
      microCoveragePct: live.microReport.overallCoveragePct,
      lowestMicros: live.lowestMicroRows.slice(0, 3).map((r) => r.definition.shortName || r.definition.name),
      waterMl: live.todayWaterMl,
      steps: live.todaySteps,
      trendLabel: formatWeight(live.latestTrendKg, live.unitSystem),
    }),
    [userDoc.profile.displayName, live]
  );

  const firstName = (userDoc.profile.displayName || 'Athlete').split(' ')[0];

  const [pickerOpen, setPickerOpen] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [stageMood, setStageMood] = useState<BuddyMood>('happy');
  const [stageFacing, setStageFacing] = useState<'left' | 'right'>('right');
  const [messages, setMessages] = useState<BuddyMessage[]>(() => [
    {
      id: 'buddy-welcome',
      role: 'buddy',
      text: `Hey ${firstName}! I'm ${def.name}, your ${def.kind.toLowerCase()} buddy. Ask me how today is tracking (${liveSnapshot.calories}/${liveSnapshot.calorieTarget} kcal), what to eat next, or where anything lives in Obsidian — I can walk you right there.`,
      timestamp: Date.now(),
    },
  ]);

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
        text: `Hi ${firstName}! ${nextDef.name} here — ${nextDef.tagline.charAt(0).toLowerCase()}${nextDef.tagline.slice(1)} What can I help you with?`,
        timestamp: Date.now(),
      },
    ]);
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
      .filter((m) => m.id !== 'buddy-welcome' && !m.id.startsWith('swap_'))
      .slice(-8)
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);
    setStageMood('thinking');

    const res = await askObsidianBuddy({
      prompt: trimmed,
      buddyName: def.name,
      buddyKind: def.kind,
      buddyTagline: def.tagline,
      telemetrySummary: live.llmSummary,
      liveSnapshot,
      history: nextHistory,
    });

    const botMsg: BuddyMessage = {
      id: `b_${Date.now()}`,
      role: 'buddy',
      text: res.reply,
      destination: res.destination,
      apiError: res.apiError,
      retryPrompt: res.apiError ? trimmed : undefined,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, botMsg]);
    setThinking(false);
    setStageMood('happy');
    window.setTimeout(() => setStageMood('idle'), 520);
  };

  const handleFollowDestination = (dest: BuddyDestination) => {
    const meta = BUDDY_DESTINATIONS[dest];
    announce(`Right here: ${meta.label}!`);
    onNavigateDestination(dest);
  };

  return (
    <div className="min-h-dvh flex flex-col">
      {/* UPPER MATTE CHARCOAL HERO (#1B1B1B — exact MacroFactor two-tone split) */}
      <div className="bg-[#1B1B1B] px-4 pt-5 pb-5 space-y-4">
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
              className={`mf-press h-9 px-3 rounded-full border text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                roamEnabled
                  ? 'bg-[#2B2B2B] border-[#3E3E3E] text-white'
                  : 'bg-[#1F1F1F] border-[#343434] text-[#9E9E9E]'
              }`}
            >
              {roamEnabled ? (
                <>
                  <Footprints className="w-3.5 h-3.5 text-[#50B87F]" />
                  <span>Roam</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 text-[#9E9E9E]" />
                  <span>Docked</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className={`mf-press h-9 px-3 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                pickerOpen
                  ? 'bg-white text-[#121212]'
                  : 'bg-[#2B2B2B] hover:bg-[#363636] border border-[#3A3A3A] text-white'
              }`}
            >
              {pickerOpen ? 'Done' : '5 Avatars'}
            </button>

            <button
              type="button"
              onClick={onBack}
              aria-label="Close Buddy Chat"
              className="mf-press w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#363636] flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Pixel Buddy Live Showcase Card */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3.5 mf-card-enter">
          <div className="flex items-center gap-4">
            {/* Interactive Pixel Stage — tapping the buddy gives a happy hop */}
            <button
              type="button"
              onClick={() => {
                setStageMood('happy');
                window.setTimeout(() => setStageMood('idle'), 500);
              }}
              aria-label={`Pet ${def.name}`}
              className="relative w-[84px] h-[84px] rounded-2xl bg-[#161616] border border-[#2E2E2E] flex items-center justify-center shrink-0 overflow-hidden cursor-pointer active:scale-95 transition-transform"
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
                <span className="text-[16px] font-bold text-white">{def.name}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#2B2B2B] border border-[#383838] text-[10.5px] font-mono-telemetry text-[#D4D4D4] inline-flex items-center gap-1">
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: def.accent }}
                  />
                  {def.kind} Buddy
                </span>
              </div>
              <p className="text-[12.5px] text-[#A8A8A8] leading-snug">{def.tagline}</p>
              <div className="flex items-center gap-1.5 pt-0.5 flex-wrap font-mono-telemetry text-[10.5px]">
                <span className="px-2 py-0.5 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[#5B9DF9]">
                  {liveSnapshot.calories}/{liveSnapshot.calorieTarget} kcal
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[#F5805B]">
                  {liveSnapshot.proteinG}/{liveSnapshot.proteinTarget}P
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[#50B87F]">
                  {liveSnapshot.microCoveragePct}% Micros
                </span>
              </div>
            </div>
          </div>

          {/* Inline 5-Avatar Strip / Full Selector */}
          {pickerOpen ? (
            <div className="pt-2 border-t border-[#2E2E2E] space-y-2.5 mf-card-enter">
              <div className="flex items-center justify-between">
                <span className="type-micro-label">Choose Your Pixel Partner (5 Avatars)</span>
                <span className="text-[11px] text-[#8A8A8A]">Saved automatically</span>
              </div>
              <BuddyPickerGrid selected={species} onSelect={handleSelectSpecies} />
            </div>
          ) : (
            <div className="pt-2 border-t border-[#2E2E2E]">
              <BuddyPickerGrid selected={species} onSelect={handleSelectSpecies} compact />
            </div>
          )}
        </div>
      </div>

      {/* LOWER DEEP DARK CHAT STAGE (#121212) */}
      <div className="flex-1 bg-[#121212] border-t border-[#262626] px-4 pt-5 pb-44 space-y-4">
        <div className="flex items-center justify-between px-0.5 gap-2">
          <h2 className="text-[18px] font-bold text-white">Chat with {def.name}</h2>
          <span className="text-[11px] font-mono-telemetry text-[#9E9E9E] truncate">
            {isIntelligenceGeminiConfigured ? `Intelligence • ${GEMINI_MODEL}` : 'Offline Buddy'}
          </span>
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
                className={`max-w-[92%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-[#2B2B2B] border border-[#444444] text-white rounded-br-md'
                    : 'bg-[#222222] border border-[#2E2E2E] text-[#F5F5F5] rounded-bl-md'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono-telemetry uppercase text-[#9E9E9E] mb-1.5">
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
                      <User className="w-3 h-3 text-[#BDBDBD]" />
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

                {/* 1-Tap "Walk me there" navigation pill when buddy locates a screen/tool */}
                {msg.destination && BUDDY_DESTINATIONS[msg.destination] && (
                  <div className="mt-3 pt-2.5 border-t border-[#2E2E2E]">
                    <button
                      type="button"
                      onClick={() => handleFollowDestination(msg.destination!)}
                      className="mf-btn-white h-9 px-3.5 text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      <span>Go to {BUDDY_DESTINATIONS[msg.destination].label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {thinking && (
            <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[#222222] border border-[#2E2E2E] text-[12px] font-mono-telemetry text-[#BDBDBD] mf-bubble-in">
              <Sparkles className="w-3.5 h-3.5" style={{ color: def.accent }} />
              <span>{def.name} is thinking...</span>
            </div>
          )}
          <div ref={bottomAnchorRef} className="h-1 scroll-mb-[190px]" />
        </div>
      </div>

      {/* Pinned MacroFactor-Style Bottom Prompt & Chat Pill Bar */}
      <div className="fixed bottom-[66px] left-1/2 -translate-x-1/2 w-full max-w-[430px] z-25 bg-gradient-to-t from-[#121212] via-[#121212]/95 to-transparent px-3.5 pt-3 pb-2.5 space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {BUDDY_QUICK_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void handleSend(p)}
              className="mf-press shrink-0 px-3 py-1.5 rounded-full bg-[#222222] hover:bg-[#2B2B2B] border border-[#343434] text-[11px] text-[#E5E5E5] cursor-pointer"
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
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask ${def.name} anything or find a screen...`}
            className="flex-1 h-[44px] px-4 rounded-full bg-[#2A2A2A] border border-[#363636] text-[13.5px] text-white placeholder:text-[#9E9E9E]"
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            aria-label="Send message to buddy"
            className="w-[44px] h-[44px] rounded-full mf-btn-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
