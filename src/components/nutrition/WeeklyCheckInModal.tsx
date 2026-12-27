import React, { useEffect, useMemo, useState } from 'react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { AiErrorBanner } from '@/components/ui/AiErrorBanner';
import { CoachNote } from '@/components/strata/Notes';
import { Row, Rows } from '@/components/strata/Rows';
import { StrataStream } from '@/components/strata/StrataStream';
import { MacroKey, TARGET_BANDS, targetDay } from '@/components/strata/WeekPlan';
import { useAppStore } from '@/store/useAppStore';
import { generateWeeklyCheckIn } from '@/lib/adaptiveEngine';
import { computeWeeklyMuscleVolume } from '@/lib/fitnessEngine';
import {
  generateCheckInBrief,
  type CheckInExecutiveBrief,
} from '@/services/aiService';
import { describePersonForAi } from '@/lib/personForAi';
import { offerUndo } from '@/lib/undo';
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
      person: describePersonForAi(u),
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

  const next = proposal.newMacroTargets;
  const change = proposal.deltaCalories;

  const choose = (accept: boolean) => {
    const { checkIns, undoCheckIn } = useAppStore.getState();
    const { currentTDEE, macroTargets } = userDoc;
    const before = {
      checkIn: checkIns[proposal.date],
      targets: accept ? { currentTDEE, macroTargets } : undefined,
    };
    saveCheckIn({ ...proposal, status: accept ? 'accepted' : 'held' }, accept);
    onClose();
    offerUndo(accept ? 'New targets set' : 'Targets kept', () =>
      undoCheckIn(proposal.date, before)
    );
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Check-in"
      subtitle={`Based on ${proposal.loggedDaysCount} days of food and ${proposal.weighInDaysCount} weigh-ins`}
    >
      <div>
        <div className="mf-hero nums text-[clamp(60px,3.75rem,20*var(--frame-vw))] big:!text-[clamp(36px,2.25rem,20*var(--frame-vw))]">{next.calories.toLocaleString('en-US')}</div>
        <p className="mt-2 text-[1rem] text-ink-dim nums">
          calories a day,{' '}
          {change === 0 ? 'the same as now' : `${Math.abs(change)} ${change > 0 ? 'more' : 'less'} than now`}
        </p>

        <div className="-mx-5 mt-5">
          <StrataStream
            label="Targets now and next"
            bands={TARGET_BANDS}
            days={[
              targetDay('now', 'Now', 'Now', proposal.previousMacroTargets),
              targetDay('next', 'Next', 'Next', next),
            ]}
            height={150}
          />
        </div>
        <div className="mt-3">
          <MacroKey />
        </div>

        <div className="mt-7">
          <CoachNote title={brief ? `Next week: ${brief.nextWeekFocus}` : 'Reading your week'} loading={briefLoading}>
            {brief?.apiError && (
              <AiErrorBanner
                compact
                message={brief.apiError}
                onRetry={() => setBriefRetryTick((t) => t + 1)}
                retrying={briefLoading}
              />
            )}
            <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">{brief?.narrative ?? proposal.rationale}</p>
          </CoachNote>
        </div>

        <Rows className="mt-5">
          <Row
            title="Daily burn"
            detail={`Was ${proposal.previousTDEE.toLocaleString('en-US')}`}
            value={proposal.newTDEE.toLocaleString('en-US')}
          />
          <Row
            title="How sure this is"
            detail="More food logs and weigh-ins make it surer"
            value={`${proposal.confidenceScore}%`}
          />
        </Rows>
        {proposal.safetyFloorClamped && (
          <p className="mt-2 text-[0.875rem] text-ink-dim nums">
            Held at your lowest safe target, {next.safetyFloorKcal} calories.
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 big:grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={() => choose(false)}
            className="mf-press mf-chip px-2 min-h-[52px] !rounded-[14px] !text-[0.9375rem]"
          >
            Keep current
          </button>
          <button
            type="button"
            onClick={() => choose(true)}
            className="min-h-[52px] mf-btn-white text-[0.9375rem] cursor-pointer"
          >
            Use new targets
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
