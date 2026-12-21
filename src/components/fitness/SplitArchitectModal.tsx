import React, { useMemo, useState } from 'react';
import { Check, Dumbbell, RotateCcw, Sparkles } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { useAppStore } from '@/store/useAppStore';
import { EXERCISE_LIBRARY } from '@/data/exercises';
import { resolveExerciseById } from '@/lib/fitnessEngine';
import {
  generateDynamicSplitPlan,
  type DynamicSplitResult,
} from '@/services/aiService';
import type { SplitDayPlan } from '@/types';

export interface SplitArchitectModalProps {
  open: boolean;
  onClose: () => void;
}

const FOCUS_OPTIONS = [
  'Balanced',
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Quads',
  'Glutes & Hams',
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Feature #1: Dynamic AI Program & Split Architect.
 * Exclusively uses VITE_GEMINI_INTELLIGENCE_API_KEY, gesture-isolated HorizontalRulerDial controls
 * (ZERO native range sliders), and validates every exercise ID against EXERCISE_LIBRARY.
 */
export const SplitArchitectModal: React.FC<SplitArchitectModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const customExercises = useAppStore((s) => s.customExercises);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const undoKey = `obsidian_split_undo_${userDoc.uid}`;

  const [daysPerWeek, setDaysPerWeek] = useState<number>(
    Math.max(2, Math.min(6, userDoc.profile.weeklyLiftingDays || 4))
  );
  const [sessionMinutes, setSessionMinutes] = useState<number>(
    Math.max(30, Math.min(90, userDoc.activePlan.splitDays[0]?.estimatedMinutes || 60))
  );
  const [focusMuscles, setFocusMuscles] = useState<string[]>(['Balanced']);
  const [injuryNotes, setInjuryNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [proposal, setProposal] = useState<DynamicSplitResult | null>(null);
  const [previousPlan, setPreviousPlan] = useState<{
    splitName: string;
    splitDays: SplitDayPlan[];
    weeklyLiftingDays: number;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(undoKey);
      return raw ? (JSON.parse(raw) as { splitName: string; splitDays: SplitDayPlan[]; weeklyLiftingDays: number }) : null;
    } catch {
      return null;
    }
  });
  const [applied, setApplied] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDaysPerWeek(Math.max(2, Math.min(6, userDoc.profile.weeklyLiftingDays || 4)));
      setSessionMinutes(
        Math.max(30, Math.min(90, userDoc.activePlan.splitDays[0]?.estimatedMinutes || 60))
      );
      setApplied(false);
      if (typeof window !== 'undefined') {
        try {
          const raw = window.sessionStorage.getItem(undoKey);
          setPreviousPlan(
            raw
              ? (JSON.parse(raw) as {
                  splitName: string;
                  splitDays: SplitDayPlan[];
                  weeklyLiftingDays: number;
                })
              : null
          );
        } catch {
          // ignore storage errors
        }
      }
    }
  }

  const activeGym = useMemo(
    () =>
      userDoc.gymProfiles.find((g) => g.id === userDoc.activeGymProfileId) ||
      userDoc.gymProfiles[0],
    [userDoc.activeGymProfileId, userDoc.gymProfiles]
  );

  const allExercises = useMemo(
    () => [...Object.values(customExercises), ...EXERCISE_LIBRARY],
    [customExercises]
  );

  const toggleFocus = (item: string) => {
    if (item === 'Balanced') {
      setFocusMuscles(['Balanced']);
      return;
    }
    setFocusMuscles((prev) => {
      const withoutBalanced = prev.filter((x) => x !== 'Balanced');
      const exists = withoutBalanced.includes(item);
      const next = exists
        ? withoutBalanced.filter((x) => x !== item)
        : [...withoutBalanced, item].slice(0, 3);
      return next.length === 0 ? ['Balanced'] : next;
    });
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setApplied(false);
    const res = await generateDynamicSplitPlan({
      goal: userDoc.activePlan.goal,
      daysPerWeek,
      sessionMinutes,
      focusMuscles: focusMuscles.filter((m) => m !== 'Balanced'),
      injuryNotes,
      gymEquipment: activeGym?.equipment || ['bodyweight', 'dumbbells', 'barbell_rack'],
      availableExercises: allExercises,
    });
    setProposal(res);
    setGenerating(false);
  };

  const handleApply = () => {
    if (!proposal) return;
    const backup = {
      splitName: userDoc.activePlan.splitName,
      splitDays: userDoc.activePlan.splitDays,
      weeklyLiftingDays: userDoc.profile.weeklyLiftingDays,
    };
    setPreviousPlan(backup);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(undoKey, JSON.stringify(backup));
      } catch {
        // ignore storage errors
      }
    }
    saveUserDocument({
      ...userDoc,
      profile: {
        ...userDoc.profile,
        weeklyLiftingDays: proposal.splitDays.length,
      },
      activePlan: {
        ...userDoc.activePlan,
        splitName: proposal.splitName,
        splitDays: proposal.splitDays,
      },
    });
    setApplied(true);
  };

  const handleUndo = () => {
    if (!previousPlan) return;
    saveUserDocument({
      ...userDoc,
      profile: {
        ...userDoc.profile,
        weeklyLiftingDays: previousPlan.weeklyLiftingDays,
      },
      activePlan: {
        ...userDoc.activePlan,
        splitName: previousPlan.splitName,
        splitDays: previousPlan.splitDays,
      },
    });
    setApplied(false);
    setPreviousPlan(null);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(undoKey);
      } catch {
        // ignore storage errors
      }
    }
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Split Architect"
      subtitle={`Filtered to ${activeGym?.name || 'Active Gym'} equipment`}
    >
      <div className="space-y-4">
        {/* Controls Card */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-4">
          <div className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A]">
            <HorizontalRulerDial
              compact
              label="TRAINING DAYS / WEEK"
              value={daysPerWeek}
              onChange={setDaysPerWeek}
              min={2}
              max={6}
              step={1}
              unit="days"
              accentColor="#A882F6"
            />
          </div>

          <div className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A]">
            <HorizontalRulerDial
              compact
              label="SESSION LENGTH"
              value={sessionMinutes}
              onChange={setSessionMinutes}
              min={30}
              max={90}
              step={5}
              unit="min"
              accentColor="#5B9DF9"
            />
          </div>

          {/* Focus Muscles */}
          <div className="space-y-2">
            <div className="type-micro-label">PRIORITY FOCUS (UP TO 3)</div>
            <div className="flex flex-wrap gap-1.5">
              {FOCUS_OPTIONS.map((opt) => {
                const active = focusMuscles.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleFocus(opt)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-full text-[13px] font-medium border cursor-pointer transition-colors ${
                      active
                        ? 'bg-white text-[#121212] border-white font-semibold'
                        : 'bg-[#1B1B1B] border-[#343434] text-[#B0B0B0] hover:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Joint / Injury Notes */}
          <div className="space-y-1.5">
            <label htmlFor="split-injury-notes" className="type-micro-label block">
              JOINT / EQUIPMENT PREFERENCES
            </label>
            <input
              id="split-injury-notes"
              type="text"
              placeholder="e.g., shoulder-friendly pressing, avoid heavy axial loading"
              value={injuryNotes}
              onChange={(e) => setInjuryNotes(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl bg-[#1B1B1B] border border-[#343434] text-[13px] text-white placeholder:text-[#9E9E9E]"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="w-full h-11 mf-btn-white text-[13.5px] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Architecting Custom Split...' : 'Generate Dynamic Split'}</span>
          </button>
        </div>

        {/* Generated Split Preview */}
        {proposal && (
          <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3.5">
            {proposal.apiError && (
              <AiErrorBanner
                compact
                message={proposal.apiError}
                onRetry={() => void handleGenerate()}
                retrying={generating}
              />
            )}
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[#A882F6]">
                  {proposal.usedGemini ? 'Custom Blueprint' : 'Structured Blueprint'}
                </div>
                <div className="text-[16px] font-bold text-white mt-0.5">{proposal.splitName}</div>
                <p className="text-[12px] text-[#B0B0B0] mt-1 leading-relaxed">
                  {proposal.rationale}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {proposal.splitDays.map((day) => (
                <div
                  key={day.id}
                  className="p-3 rounded-xl bg-[#1B1B1B] border border-[#2A2A2A] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Dumbbell className="w-3.5 h-3.5 text-[#A882F6] shrink-0" />
                      <span className="text-[13px] font-semibold text-white truncate">
                        {day.name}
                      </span>
                    </div>
                    <span className="text-[12px] tabular-telemetry text-[#B0B0B0] shrink-0">
                      {day.dayOfWeek !== undefined ? WEEKDAY_NAMES[day.dayOfWeek] ?? 'Flex' : 'Flex'} • ~{day.estimatedMinutes}m
                    </span>
                  </div>
                  <div className="text-[12px] text-[#B0B0B0]">{day.focus}</div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {day.targetExerciseIds.map((id) => (
                      <span
                        key={id}
                        className="px-2 py-0.5 rounded-md bg-[#222222] border border-[#2A2A2A] text-[12px] text-[#F5F5F5]"
                      >
                        {resolveExerciseById(id, customExercises)?.name || id}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {applied ? (
              <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#163360] text-white text-[12.5px]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Check className="w-4 h-4 text-[#50B87F]" />
                  Split applied live across Fitness &amp; Dashboard
                </span>
                <button
                  type="button"
                  onClick={handleUndo}
                  className="px-3.5 py-1.5 min-h-[36px] rounded-full bg-white text-[#121212] text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Undo
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleApply}
                className="w-full h-11 mf-btn-white text-[14px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Apply Custom Split</span>
              </button>
            )}
          </div>
        )}
      </div>
    </BottomSheetModal>
  );
};
