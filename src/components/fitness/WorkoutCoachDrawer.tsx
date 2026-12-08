import React, { useState } from 'react';
import { ArrowRightLeft, Bot, Send, Sparkles } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { useAppStore } from '@/store/useAppStore';
import { buildRuleBasedCoachReply, type MuscleVolumeLandmark } from '@/lib/fitnessEngine';
import {
  askGeminiWorkoutCoach,
  GEMINI_MODEL,
  isChatGeminiConfigured,
} from '@/services/aiService';
import type { EquipmentId, ExerciseDefinition } from '@/types';

export interface WorkoutCoachDrawerProps {
  open: boolean;
  onClose: () => void;
  gymEquipment: EquipmentId[];
  weeklyVolume: MuscleVolumeLandmark[];
  onApplySwap?: (fromExerciseId: string, toExercise: ExerciseDefinition) => void;
}

const QUICK_PROMPTS = [
  'Suggest progressive overload targets for today',
  'Swap my first exercise for missing equipment or joint comfort',
  'Audit my weekly MEV / MAV / MRV volume & recovery',
];

export const WorkoutCoachDrawer: React.FC<WorkoutCoachDrawerProps> = ({
  open,
  onClose,
  gymEquipment,
  weeklyVolume,
  onApplySwap,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const activeWorkout = useAppStore((s) => s.activeWorkout);
  const customExercises = useAppStore((s) => s.customExercises);
  const coachMessages = useAppStore((s) => s.coachMessages);
  const appendCoachMessage = useAppStore((s) => s.appendCoachMessage);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);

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

    const activeExerciseSummary = activeWorkout
      ? activeWorkout.exercises
          .map((ex) => {
            const done = ex.sets.filter((s) => s.completed).length;
            return `${ex.name} (${done}/${ex.sets.length} sets done, target ${ex.targetRepRange[0]}-${ex.targetRepRange[1]} reps)`;
          })
          .join('; ')
      : 'No active session started yet';

    const volumeSummary = weeklyVolume
      .map((v) => `${v.label}: ${v.completedSets} sets (MEV ${v.mev}, MAV ${v.mav}, MRV ${v.mrv})`)
      .join('; ');

    const workoutContext = [
      `Athlete: ${userDoc.profile.displayName} (${userDoc.profile.age}y, goal: ${userDoc.activePlan.goal}, split: ${userDoc.activePlan.splitName}, units: ${userDoc.profile.unitSystem})`,
      `Daily Targets: ${userDoc.macroTargets.calories} kcal (${userDoc.macroTargets.proteinG}P / ${userDoc.macroTargets.carbsG}C / ${userDoc.macroTargets.fatG}F), Diet: ${userDoc.profile.strictNoMeatFishEggs ? 'Strict lacto-vegetarian (dairy OK, zero meat/fish/eggs)' : userDoc.profile.dietaryPattern}`,
      `Active Workout: ${activeWorkout?.splitDayName || 'None'} — Exercises: ${activeExerciseSummary}`,
      `Available Gym Equipment: ${gymEquipment.join(', ')}`,
      `7-Day Volume Landmarks: ${volumeSummary}`,
      localReply.suggestedSwap
        ? `Recommended Equipment Swap Ready: ${localReply.suggestedSwap.toExercise.name}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    // Live Gemini Flash-Lite coaching with full workout telemetry & multi-turn memory
    const aiText = await askGeminiWorkoutCoach(trimmed, workoutContext, history);

    appendCoachMessage({
      id: `c_${Date.now()}`,
      role: 'coach',
      content: aiText || localReply.content,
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
    setThinking(false);
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Workout Coach"
      subtitle={
        isChatGeminiConfigured
          ? `Powered by ${GEMINI_MODEL} • Live workout & MEV/MAV telemetry`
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
        <div className="max-h-[320px] overflow-y-auto space-y-2.5 pr-1">
          {coachMessages.map((msg) => (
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
              <div>{msg.content}</div>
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
          ))}
          {thinking && (
            <div className="text-[12px] font-mono-telemetry text-[#A882F6] animate-pulse px-2">
              Analyzing telemetry & progression...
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
            placeholder="Ask about overload, swaps, warm-ups, or recovery..."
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
