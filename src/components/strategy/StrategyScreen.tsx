import React, { useMemo, useState } from 'react';
import { TabHeader } from '@/components/layout/ScreenHeader';
import { Ground } from '@/components/strata/Ground';
import { LevelBar } from '@/components/strata/Notes';
import { Row, Rows } from '@/components/strata/Rows';
import { WeekPlan } from '@/components/strata/WeekPlan';
import { useAppStore } from '@/store/useAppStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { WeeklyCheckInModal } from '@/components/nutrition/WeeklyCheckInModal';
import { SplitArchitectModal } from '@/components/fitness/SplitArchitectModal';
import { CheckInCountdownHero } from '@/components/strategy/CheckInCountdownHero';
import { GoalEditorModal } from '@/components/strategy/GoalEditorModal';
import { computeAdaptiveTDEE, reconcileSafeMacroTargets } from '@/lib/adaptiveEngine';
import { computeCheckInCountdown } from '@/lib/strategyEngine';
import { formatShortDate } from '@/utils/date';
import { displayWeightValue, weightUnitLabel } from '@/utils/units';
import type { PrimaryGoal, ProgramMode } from '@/types';

export interface StrategyScreenProps {
  onOpenWhyPlan?: () => void;
  onOpenProfile: () => void;
  onOpenAnalytics: () => void;
}

type TuneChannel = 'calories' | 'proteinG' | 'fatG' | 'carbsG';

const GOAL_NAMES: Record<PrimaryGoal, string> = {
  fat_loss: 'Lose weight',
  maintenance: 'Stay where you are',
  muscle_gain: 'Gain weight',
  body_recomp: 'Lose fat, keep muscle',
  athletic: 'Perform better',
};

const MODE_NOTES: Record<ProgramMode, string> = {
  coached: 'Coach updates them at every check-in',
  collaborative: 'Coach suggests, and you can change them',
  manual: 'Only you change them',
};

/** Plan: the next check-in, the goal, and the targets for the week. */
export const StrategyScreen: React.FC<StrategyScreenProps> = ({
  onOpenWhyPlan,
  onOpenProfile,
  onOpenAnalytics,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const checkIns = useAppStore((s) => s.checkIns);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const updateProgramMode = useAppStore((s) => s.updateProgramMode);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const [checkInOpen, setCheckInOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalModalMode, setGoalModalMode] = useState<'new' | 'edit'>('edit');
  const [splitArchitectOpen, setSplitArchitectOpen] = useState(false);
  const [activeChannel, setActiveChannel] = useState<TuneChannel>('calories');
  const [floorNotice, setFloorNotice] = useState<string | null>(null);

  const countdown = useMemo(
    () => computeCheckInCountdown({ userDoc, checkIns, biometrics }),
    [userDoc, checkIns, biometrics]
  );

  const adaptive = useMemo(
    () =>
      computeAdaptiveTDEE({
        userDoc,
        dailyLogs,
        biometrics,
        endDateKey: selectedDate,
        lookbackDays: 14,
      }),
    [userDoc, dailyLogs, biometrics, selectedDate]
  );

  const handleTuneMacro = (field: TuneChannel, val: number) => {
    const { macroTargets, floorCapped, safetyFloorKcal } = reconcileSafeMacroTargets(userDoc, {
      [field]: val,
    });
    setFloorNotice(
      floorCapped
        ? `That is the lowest safe target for you: ${safetyFloorKcal} calories.`
        : null
    );
    saveUserDocument({ ...userDoc, macroTargets });
  };

  const recentCheckIns = Object.values(checkIns)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);

  const tuneMeta: Record<
    TuneChannel,
    { label: string; unit: string; min: number; max: number; step: number; color: string; val: number }
  > = {
    calories: {
      label: 'Calories',
      unit: 'cal',
      min: userDoc.macroTargets.safetyFloorKcal || 1200,
      max: 5000,
      step: 10,
      color: 'var(--color-calories)',
      val: userDoc.macroTargets.calories,
    },
    proteinG: {
      label: 'Protein',
      unit: 'g',
      min: Math.max(50, Math.round(userDoc.profile.currentWeightKg * 1.1)),
      max: 320,
      step: 2,
      color: 'var(--color-protein)',
      val: userDoc.macroTargets.proteinG,
    },
    fatG: {
      label: 'Fat',
      unit: 'g',
      min: 30,
      max: 180,
      step: 2,
      color: 'var(--color-fat)',
      val: userDoc.macroTargets.fatG,
    },
    carbsG: {
      label: 'Carbs',
      unit: 'g',
      min: 20,
      max: 650,
      step: 5,
      color: 'var(--color-carbs)',
      val: userDoc.macroTargets.carbsG,
    },
  };

  const activeTune = tuneMeta[activeChannel];

  const openGoal = (mode: 'new' | 'edit') => {
    setGoalModalMode(mode);
    setGoalModalOpen(true);
  };

  const { profile, activePlan, macroTargets } = userDoc;
  const unit = profile.unitSystem;
  const inUnit = (kg: number) => `${displayWeightValue(kg, unit, 1)} ${weightUnitLabel(unit)}`;

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <TabHeader title="Plan" />

      <div className="pt-3">
        <CheckInCountdownHero
          countdown={countdown}
          checkInDay={activePlan.checkInDay}
          onOpenCheckIn={() => setCheckInOpen(true)}
        />
      </div>

      <Ground tone="surface-2" seed={0.9} title={GOAL_NAMES[activePlan.goal]}>
        {profile.goalWeightKg ? (
          <>
            <LevelBar pct={countdown.goalProgressPct} color="trend" label="Goal progress" className="h-3" />
            <div className="mt-2.5 flex justify-between gap-3 text-[0.875rem] text-ink-dim nums">
              <span>{countdown.goalProgressPct}% of the way</span>
              <span>
                {inUnit(profile.currentWeightKg)} now, {inUnit(profile.goalWeightKg)} goal
              </span>
            </div>
          </>
        ) : (
          <p className="text-[0.9375rem] text-ink-dim nums">{inUnit(profile.currentWeightKg)} now</p>
        )}
        <div role="group" aria-label="Goal and check-in actions" className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => openGoal('edit')} className="mf-press mf-chip px-3.5">
            Edit goal
          </button>
          <button type="button" onClick={() => openGoal('new')} className="mf-press mf-chip px-3.5">
            New goal
          </button>
          {!countdown.isCheckInReady && (
            <button type="button" onClick={() => setCheckInOpen(true)} className="mf-press mf-chip px-3.5">
              Check in early
            </button>
          )}
        </div>
      </Ground>

      <Ground
        tone="surface-1"
        seed={2.3}
        title="Your week of food"
        subtitle={
          activePlan.calorieCyclingEnabled ? 'More on training days, less on rest days' : 'The same every day'
        }
        bleed
      >
        <WeekPlan
          macroTargets={macroTargets}
          calorieCyclingEnabled={activePlan.calorieCyclingEnabled}
          splitDays={activePlan.splitDays}
        />
      </Ground>

      <Ground tone="canvas-alt" seed={3.8} title="Who sets the targets" subtitle={MODE_NOTES[userDoc.programMode]}>
        <SegmentedControl<ProgramMode>
          fullWidth
          size="sm"
          value={userDoc.programMode}
          onChange={updateProgramMode}
          options={[
            { value: 'coached', label: 'Coach' },
            { value: 'collaborative', label: 'Together' },
            { value: 'manual', label: 'Me' },
          ]}
        />

        {userDoc.programMode !== 'coached' && (
          <div className="mt-5 mf-settle-in">
            <div className="grid grid-cols-4 big:grid-cols-2 gap-2" role="group" aria-label="Target to change">
              {(Object.keys(tuneMeta) as TuneChannel[]).map((id) => {
                const selected = activeChannel === id;
                const meta = tuneMeta[id];
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveChannel(id)}
                    className={`mf-press min-h-[60px] rounded-[16px] text-center cursor-pointer ${
                      selected ? 'text-on-ink' : 'bg-ink/8 text-ink'
                    }`}
                    style={selected ? { backgroundColor: meta.color } : undefined}
                  >
                    <span className="block text-[1.0625rem] font-extrabold nums">
                      {meta.val}
                      {id === 'calories' ? '' : 'g'}
                    </span>
                    <span className="block text-[0.8125rem] font-medium">{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-5">
              <HorizontalRulerDial
                compact
                label={activeTune.label}
                value={activeTune.val}
                onChange={(nextVal) => handleTuneMacro(activeChannel, nextVal)}
                min={activeTune.min}
                max={activeTune.max}
                step={activeTune.step}
                unit={activeTune.unit}
                accentColor={activeTune.color}
              />
            </div>
          </div>
        )}
        {(floorNotice || macroTargets.safetyFloorKcal) && (
          <p className="mt-4 text-[0.875rem] text-ink-dim leading-snug nums" role={floorNotice ? 'status' : undefined}>
            {floorNotice ?? `Your target never goes below ${macroTargets.safetyFloorKcal} calories.`}
          </p>
        )}
      </Ground>

      <Ground tone="deep" seed={5.1} last label="More about your plan" className="!pt-3">
        <Rows>
          <Row
            title="Why this plan"
            detail="Where your numbers and workouts come from"
            onClick={onOpenWhyPlan}
          />
          <Row
            title="Weight trend"
            detail={`Daily burn is about ${adaptive.estimatedTDEE.toLocaleString('en-US')} calories`}
            onClick={onOpenAnalytics}
          />
          <Row
            title="Training plan"
            detail={activePlan.splitName}
            ariaLabel={`Change training plan, ${activePlan.splitName}`}
            onClick={() => setSplitArchitectOpen(true)}
          />
          <Row title="Profile and settings" onClick={onOpenProfile} />
        </Rows>

        {recentCheckIns.length > 0 && (
          <>
            <h2 className="mf-bed-title mt-9 mb-2">Past check-ins</h2>
            <Rows>
              {recentCheckIns.map((ci) => (
                <Row
                  key={ci.date}
                  title={formatShortDate(ci.date)}
                  detail={ci.status === 'accepted' ? 'Took the new targets' : 'Kept the same targets'}
                  value={
                    <>
                      {ci.newTDEE.toLocaleString('en-US')}
                      <span className="block text-[0.8125rem] font-medium text-ink-dim">
                        {ci.newTDEE - ci.previousTDEE >= 0 ? '+' : '−'}
                        {Math.abs(ci.newTDEE - ci.previousTDEE)} burn
                      </span>
                    </>
                  }
                />
              ))}
            </Rows>
          </>
        )}
      </Ground>

      <WeeklyCheckInModal open={checkInOpen} onClose={() => setCheckInOpen(false)} />
      <GoalEditorModal
        open={goalModalOpen}
        mode={goalModalMode}
        onClose={() => setGoalModalOpen(false)}
      />
      <SplitArchitectModal
        open={splitArchitectOpen}
        onClose={() => setSplitArchitectOpen(false)}
      />
    </div>
  );
};
