import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Pause, ShieldCheck } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { MacroRing } from '@/components/ui/MacroRing';
import { useAppStore } from '@/store/useAppStore';
import { generateWeeklyCheckIn } from '@/lib/adaptiveEngine';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import {
  generateCheckInBrief,
  type CheckInExecutiveBrief,
} from '@/services/aiService';
import { getLocalDateWindow } from '@/utils/date';

export interface WeeklyCheckInModalProps {
  open: boolean;
  onClose: () => void;
}

export const WeeklyCheckInModal: React.FC<WeeklyCheckInModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const saveCheckIn = useAppStore((s) => s.saveCheckIn);

  const [brief, setBrief] = useState<CheckInExecutiveBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefRetryTick, setBriefRetryTick] = useState(0);

  const proposal = useMemo(() => {
    if (!userDoc) return null;
    return generateWeeklyCheckIn({
      userDoc,
      dailyLogs,
      biometrics,
      dateKey: selectedDate,
    });
  }, [userDoc, dailyLogs, biometrics, selectedDate]);

  const weeklyContext = useMemo(() => {
    const win14 = getLocalDateWindow(selectedDate, 14);
    const stepDays = win14
      .map((d) => dailyLogs[d]?.steps || 0)
      .filter((s) => s > 0);
    const avgSteps =
      stepDays.length > 0
        ? Math.round(stepDays.reduce((a, b) => a + b, 0) / stepDays.length)
        : 0;
    const weeklyHardSets = computeWeeklyMuscleVolume(workouts, selectedDate).reduce(
      (sum, m) => sum + m.completedSets,
      0
    );
    return { avgSteps, weeklyHardSets };
  }, [selectedDate, dailyLogs, workouts]);

  const wasOpenRef = React.useRef(false);
  const lastRetryTickRef = React.useRef(briefRetryTick);
  const briefArgsRef = React.useRef({ proposal, userDoc, weeklyContext });
  briefArgsRef.current = { proposal, userDoc, weeklyContext };

  useEffect(() => {
    const openedNow = open && !wasOpenRef.current;
    const retriedNow = open && briefRetryTick !== lastRetryTickRef.current;
    wasOpenRef.current = open;
    lastRetryTickRef.current = briefRetryTick;
    if (!openedNow && !retriedNow) return;

    const { proposal: p, userDoc: u, weeklyContext: ctx } = briefArgsRef.current;
    if (!p || !u) return;
    let active = true;
    setBriefLoading(true);
    void generateCheckInBrief({
      previousTDEE: p.previousTDEE,
      newTDEE: p.newTDEE,
      deltaCalories: p.deltaCalories,
      newCalories: p.newMacroTargets.calories,
      proteinG: p.newMacroTargets.proteinG,
      carbsG: p.newMacroTargets.carbsG,
      fatG: p.newMacroTargets.fatG,
      confidenceScore: p.confidenceScore,
      loggedDaysCount: p.loggedDaysCount,
      weighInDaysCount: p.weighInDaysCount,
      goal: u.activePlan.goal,
      avgSteps: ctx.avgSteps,
      weeklyHardSets: ctx.weeklyHardSets,
      strictNoMeatFishEggs: u.profile.strictNoMeatFishEggs,
    }).then((res) => {
      if (active) {
        setBrief(res);
        setBriefLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, briefRetryTick]);

  if (!proposal || !userDoc) return null;

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Weekly Check-In"
      subtitle={`Adherence-Neutral Review • ${proposal.date}`}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#222222] border border-[#2A2A2A]">
          <MacroRing
            value={proposal.confidenceScore}
            target={100}
            size={96}
            strokeWidth={7}
            color="#A882F6"
            label="confidence"
            showRemaining={false}
          />
          <div className="space-y-1 flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-white">Adaptive Expenditure Update</div>
            <p className="text-[12px] text-[#B0B0B0] leading-relaxed">{proposal.rationale}</p>
            <div className="text-[12px] tabular-telemetry text-[#8E8E8E]">
              {proposal.loggedDaysCount} intake days • {proposal.weighInDaysCount} weigh-ins
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl bg-[#222222] border border-[#2A2A2A]">
            <div className="text-[12px] uppercase text-[#B0B0B0] mb-1">Expenditure</div>
            <div className="flex items-center gap-1.5 tabular-telemetry flex-wrap">
              <span className="text-[13px] text-[#B0B0B0]">{proposal.previousTDEE}</span>
              <ArrowRight className="w-3 h-3 text-[#7A7A7A]" />
              <span className="text-[16px] font-bold text-[#E87E5D]">{proposal.newTDEE} kcal</span>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#222222] border border-[#2A2A2A]">
            <div className="text-[12px] uppercase text-[#B0B0B0] mb-1">Daily Target</div>
            <div className="flex items-center gap-1.5 tabular-telemetry">
              <span className="text-[16px] font-bold text-[#5B9DF9]">
                {proposal.deltaCalories >= 0 ? '+' : ''}
                {proposal.deltaCalories} kcal
              </span>
              <span className="text-[12px] text-[#B0B0B0]">
                ({proposal.newMacroTargets.calories})
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Protein', prev: proposal.previousMacroTargets.proteinG, next: proposal.newMacroTargets.proteinG, color: '#F5805B' },
            { label: 'Fat', prev: proposal.previousMacroTargets.fatG, next: proposal.newMacroTargets.fatG, color: '#F8D053' },
            { label: 'Carbs', prev: proposal.previousMacroTargets.carbsG, next: proposal.newMacroTargets.carbsG, color: '#50B87F' },
          ].map((m) => (
            <div key={m.label} className="p-3 rounded-xl bg-[#222222] border border-[#2A2A2A] text-center">
              <div className="text-[12px] uppercase text-[#B0B0B0]">{m.label}</div>
              <div className="text-[15px] font-bold tabular-telemetry mt-0.5" style={{ color: m.color }}>
                {m.next}g
              </div>
              <div className="text-[12px] tabular-telemetry text-[#8E8E8E]">
                {m.next - m.prev >= 0 ? '+' : ''}
                {m.next - m.prev}g
              </div>
            </div>
          ))}
        </div>

        {/* Executive Brief (deterministic numbers untouched) */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2.5">
          <div className="type-micro-label text-[#A882F6]">Executive Brief</div>
          {briefLoading && !brief ? (
            <div className="space-y-1.5 animate-pulse">
              <div className="h-3 rounded bg-[#2B2B2B] w-full" />
              <div className="h-3 rounded bg-[#2B2B2B] w-4/5" />
            </div>
          ) : brief ? (
            <>
              {brief.apiError && (
                <AiErrorBanner
                  compact
                  message={brief.apiError}
                  onRetry={() => setBriefRetryTick((t) => t + 1)}
                  retrying={briefLoading}
                />
              )}
              <p className="text-[12.5px] text-[#DCDCDC] leading-relaxed">{brief.narrative}</p>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B1B] border border-[#2A2A2A] text-[12px] text-[#F5F5F5]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#50B87F]" />
                <span>Next week: {brief.nextWeekFocus}</span>
              </div>
            </>
          ) : null}
        </div>

        {proposal.safetyFloorClamped && (
          <div className="p-3 rounded-xl bg-[#163360] text-white flex items-center gap-2 text-[12px]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Calorie floor protected at {proposal.newMacroTargets.safetyFloorKcal} kcal/day.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              saveCheckIn({ ...proposal, status: 'held' }, false);
              onClose();
            }}
            className="h-11 rounded-xl bg-[#2B2B2B] hover:bg-[#343434] text-white font-medium text-[13.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Pause className="w-4 h-4" /> Hold
          </button>
          <button
            type="button"
            onClick={() => {
              saveCheckIn({ ...proposal, status: 'accepted' }, true);
              onClose();
            }}
            className="h-11 mf-btn-white text-[13.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[2.5]" /> Accept
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
