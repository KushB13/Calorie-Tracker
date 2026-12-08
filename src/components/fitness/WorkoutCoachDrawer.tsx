import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowRightLeft, Bot, CheckCircle2, RotateCcw, Send, Sparkles } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { useAppStore } from '@/store/useAppStore';
import { buildRuleBasedCoachReply, type MuscleVolumeLandmark } from '@/lib/fitnessEngine';
import { buildLiveAppTelemetry, type OmniChangeDiff } from '@/lib/omniCoachEngine';
import {
  executeCoachActions,
  restoreCoachUndoSnapshot,
  type CoachUndoSnapshot,
} from '@/lib/coachActionExecutor';
import {
  askGeminiOmniCoachWithActions,
  GEMINI_MODEL,
  getLastGeminiChannelError,
  isChatGeminiConfigured,
} from '@/services/aiService';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import type { EquipmentId, ExerciseDefinition } from '@/types';

export interface WorkoutCoachDrawerProps {
  open: boolean;
  onClose: () => void;
  gymEquipment: EquipmentId[];
  weeklyVolume: MuscleVolumeLandmark[];
  onApplySwap?: (fromExerciseId: string, toExercise: ExerciseDefinition) => void;
}

const QUICK_PROMPTS = [
  'Start today’s scheduled workout now',
  'Swap my first exercise for a dumbbell alternative',
  'Drop all active workout weights by 10% for recovery',
  'Audit my weekly MEV / MAV / MRV volume',
];

export const WorkoutCoachDrawer: React.FC<WorkoutCoachDrawerProps> = ({
  open,
  onClose,
  gymEquipment,
  weeklyVolume,
  onApplySwap,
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
  const coachMessages = useAppStore((s) => s.coachMessages);
  const appendCoachMessage = useAppStore((s) => s.appendCoachMessage);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [msgMeta, setMsgMeta] = useState<
    Record<
      string,
      {
        diffs?: OmniChangeDiff[];
        snapshot?: CoachUndoSnapshot;
        undone?: boolean;
        apiError?: string;
        retryPrompt?: string;
      }
    >
  >({});
  const threadRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    window.requestAnimationFrame(() => {
      const el = threadRef.current;
      if (el) {
        el.scrollTo({ top: el.scrollHeight, behavior });
      }
    });
  };

  useEffect(() => {
    if (open) {
      scrollToBottom('smooth');
    }
  }, [open, coachMessages, thinking]);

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

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || thinking) return;
    setInput('');

    const history = coachMessages.slice(-8).map((m) => ({
      role: m.role === 'user' ? ('user' as const) : ('model' as const),
      text: m.content,
    }));

    appendCoachMessage({
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    });

    setThinking(true);
    const localReply = buildRuleBasedCoachReply({
      prompt: trimmed,
      activeWorkout,
      gymEquipment,
      weeklyVolume,
      unitSystem: userDoc.profile.unitSystem,
      customExercises: Object.values(customExercises),
    });

    const volumeSummary = weeklyVolume
      .map((v) => `${v.label}: ${v.completedSets} sets (MEV ${v.mev}, MAV ${v.mav}, MRV ${v.mrv})`)
      .join('; ');

    const workoutContext = [
      live.llmSummary,
      `Available Gym Equipment: ${gymEquipment.join(', ')}`,
      `7-Day Volume Landmarks: ${volumeSummary}`,
    ].join('\n');

    const aiRes = await askGeminiOmniCoachWithActions(trimmed, workoutContext, history);
    const msgId = `c_${Date.now()}`;

    if (aiRes) {
      let diffs: OmniChangeDiff[] = [];
      let snapshot: CoachUndoSnapshot | undefined;
      if (aiRes.actions.length > 0) {
        const exec = executeCoachActions(aiRes.actions);
        diffs = exec.diffs;
        if (exec.snapshot) snapshot = exec.snapshot;
      }
      if (diffs.length > 0 || snapshot) {
        setMsgMeta((prev) => ({ ...prev, [msgId]: { diffs, snapshot } }));
      }
      appendCoachMessage({
        id: msgId,
        role: 'coach',
        content: aiRes.reply,
        timestamp: Date.now(),
        suggestedAction:
          diffs.length === 0 && localReply.suggestedSwap
            ? {
                type: 'swap_exercise',
                label: `Swap to ${localReply.suggestedSwap.toExercise.name}`,
                payload: {
                  fromExerciseId: localReply.suggestedSwap.fromExerciseId,
                  toExercise: localReply.suggestedSwap.toExercise,
                },
              }
            : undefined,
      });
    } else {
      const errMsg =
        getLastGeminiChannelError('chat') ||
        (!isChatGeminiConfigured
          ? 'Chat AI key is not configured (missing VITE_GEMINI_CHAT_API_KEY). Using offline workout coach.'
          : 'Chat AI key failed to reply. Using offline workout coach — tap Retry.');
      setMsgMeta((prev) => ({
        ...prev,
        [msgId]: { apiError: errMsg, retryPrompt: trimmed },
      }));
      appendCoachMessage({
        id: msgId,
        role: 'coach',
        content: localReply.content,
        timestamp: Date.now(),
        suggestedAction: localReply.suggestedSwap
          ? {
              type: 'swap_exercise',
              label: `Swap to ${localReply.suggestedSwap.toExercise.name}`,
              payload: {
                fromExerciseId: localReply.suggestedSwap.fromExerciseId,
                toExercise: localReply.suggestedSwap.toExercise,
              },
            }
          : undefined,
      });
    }
    setThinking(false);
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Workout Coach"
      subtitle={
        isChatGeminiConfigured
          ? `Powered by ${GEMINI_MODEL} • Live workout, split & macro control`
          : 'Progressive overload + smart swaps • Solo override anytime'
      }
      maxWidthClass="md:max-w-xl"
    >
      <div className="flex flex-col gap-3">
        {/* Quick Prompt Chips */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => void sendPrompt(qp)}
              className="px-3 py-1.5 rounded-full bg-[#222222] hover:bg-[#2B2B2B] border border-[#343434] text-[11px] text-[#E5E5E5] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3 h-3 text-[#A882F6]" />
              <span>{qp}</span>
            </button>
          ))}
        </div>

        {/* Message Thread */}
        <div ref={threadRef} className="max-h-[340px] overflow-y-auto space-y-2.5 pr-1">
          {coachMessages.map((msg) => {
            const meta = msgMeta[msg.id];
            return (
              <div
                key={msg.id}
                className={`p-3 rounded-2xl text-[13px] leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'ml-8 bg-[#2B2B2B] border border-[#444444] text-white'
                    : 'mr-4 bg-[#222222] border border-[#2E2E2E] text-[#F5F5F5]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono-telemetry uppercase text-[#9E9E9E] mb-1">
                  {msg.role === 'coach' && <Bot className="w-3 h-3 text-white" />}
                  <span>{msg.role === 'coach' ? 'Obsidian Coach' : 'You'}</span>
                </div>
                {meta?.apiError && (
                  <div className="mb-2">
                    <AiErrorBanner
                      compact
                      message={meta.apiError}
                      onRetry={meta.retryPrompt ? () => void sendPrompt(meta.retryPrompt!) : undefined}
                      retrying={thinking}
                    />
                  </div>
                )}
                <div>{msg.content}</div>

                {/* Live Applied Diffs + 1-Tap Undo */}
                {meta?.diffs && meta.diffs.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-[#2E2E2E] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#50B87F]">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{meta.undone ? 'Reverted' : 'Applied Live'}</span>
                      </span>
                      {meta.snapshot && !meta.undone && (
                        <button
                          type="button"
                          onClick={() => {
                            restoreCoachUndoSnapshot(meta.snapshot!);
                            setMsgMeta((prev) => ({
                              ...prev,
                              [msg.id]: { ...prev[msg.id], undone: true },
                            }));
                          }}
                          className="px-2.5 py-0.5 rounded-full bg-white text-[#121212] text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Undo</span>
                        </button>
                      )}
                    </div>
                    {meta.diffs.map((d, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#1B1B1B] border border-[#2E2E2E] text-[11px]"
                      >
                        <span className="text-[#9E9E9E] truncate">{d.label}</span>
                        <span className="inline-flex items-center gap-1 font-mono-telemetry text-white shrink-0">
                          <span className="text-[#8A8A8A]">{d.before}</span>
                          <ArrowRight className="w-2.5 h-2.5 text-[#50B87F]" />
                          <span className="font-semibold">{d.after}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {msg.suggestedAction?.type === 'swap_exercise' && onApplySwap && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = msg.suggestedAction!.payload as {
                        fromExerciseId: string;
                        toExercise: ExerciseDefinition;
                      };
                      onApplySwap(p.fromExerciseId, p.toExercise);
                      onClose();
                    }}
                    className="mt-2.5 px-3 py-1.5 mf-btn-white text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>{msg.suggestedAction.label}</span>
                  </button>
                )}
              </div>
            );
          })}
          {thinking && (
            <div className="text-[12px] font-mono-telemetry text-[#A882F6] animate-pulse px-2">
              Applying live telemetry &amp; coaching...
            </div>
          )}
        </div>

        {/* Prompt Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(input);
          }}
          className="flex gap-2 pt-1"
        >
          <input
            type="text"
            placeholder="Edit sets, swap exercises, log meals, adjust macros..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 h-11 px-4 rounded-full bg-[#2B2B2B] border border-[#363636] text-[13px] text-white placeholder:text-[#8A8A8A]"
          />
          <button
            type="submit"
            disabled={thinking}
            className="w-11 h-11 rounded-full mf-btn-white inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </BottomSheetModal>
  );
};
