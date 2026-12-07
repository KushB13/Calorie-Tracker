import React, { useState } from 'react';
import { ArrowRightLeft, Bot, Send, Sparkles } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { useAppStore } from '@/store/useAppStore';
import { buildRuleBasedCoachReply, type MuscleVolumeLandmark } from '@/lib/fitnessEngine';
import { askGeminiWorkoutCoach } from '@/services/aiService';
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
    if (!trimmed) return;
    setInput('');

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

    // Optional live Gemini enrichment when VITE_GEMINI_API_KEY is configured
    const aiText = await askGeminiWorkoutCoach(
      trimmed,
      `Goal: ${userDoc.activePlan.goal}, Active workout: ${activeWorkout?.splitDayName || 'None'}, Equipment: ${gymEquipment.join(', ')}`
    );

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
      title="Workout Coach Bot"
      subtitle="Rule-based progressive overload + AI assistant • Solo override anytime"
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
              className="px-2.5 py-1.5 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-[#818CF8]/30 text-[11px] text-[#E5E7EB] inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#818CF8]" />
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
                  ? 'ml-8 bg-[#00D2FF]/15 border border-[#00D2FF]/30 text-[#F9FAFB]'
                  : 'mr-4 bg-[#161920] border border-white/[0.07] text-[#E5E7EB]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[10px] font-mono-telemetry uppercase text-[#8E95A2] mb-1">
                {msg.role === 'coach' && <Bot className="w-3 h-3 text-[#818CF8]" />}
                <span>{msg.role === 'coach' ? 'Obsidian Coach Bot' : 'You'}</span>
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
                  className="mt-2.5 px-3 py-1.5 rounded-lg bg-[#818CF8] text-[#050507] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>{msg.suggestedAction.label}</span>
                </button>
              )}
            </div>
          ))}
          {thinking && (
            <div className="text-[12px] font-mono-telemetry text-[#818CF8] animate-pulse px-2">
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
            className="flex-1 h-10 px-3.5 rounded-xl bg-[#161920] border border-white/[0.08] text-[13px] text-[#F9FAFB]"
          />
          <button
            type="submit"
            disabled={thinking}
            className="h-10 px-4 rounded-xl bg-[#818CF8] hover:bg-[#939DFA] text-[#050507] font-semibold text-[13px] inline-flex items-center gap-1 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </BottomSheetModal>
  );
};
