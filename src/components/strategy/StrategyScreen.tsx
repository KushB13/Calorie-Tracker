import React, { useMemo, useState } from 'react';
import { Clock, MoreVertical, Pencil, Plus, ShieldCheck } from 'lucide-react';
import { CoachButton } from '@/components/coach/CoachButton';
import { useAppStore } from '@/store/useAppStore';
import { MacroColumnsGrid } from '@/components/ui/MacroColumnsGrid';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { ObsidianOptionIcon } from '@/components/ui/ObsidianIcons';
import { WeeklyCheckInModal } from '@/components/nutrition/WeeklyCheckInModal';
import { SplitArchitectModal } from '@/components/fitness/SplitArchitectModal';
import { CheckInCountdownHero } from '@/components/strategy/CheckInCountdownHero';
import { GoalEditorModal } from '@/components/strategy/GoalEditorModal';
import { computeAdaptiveTDEE, reconcileSafeMacroTargets } from '@/lib/adaptiveEngine';
import { computeCheckInCountdown } from '@/lib/strategyEngine';
import { formatShortDate } from '@/utils/date';
import type { ProgramMode } from '@/types';

export interface StrategyScreenProps {
  onOpenProfile: () => void;
  onOpenAnalytics: () => void;
}

type TuneChannel = 'calories' | 'proteinG' | 'fatG' | 'carbsG';

/**
 * STRATEGY screen:
 * - Wide extended display "STRATEGY" header + circular ⋮ button
 * - Hero centered pure-white circular "CHECK IN / it's time" button
 * - "In Progress" dark section with Coached Program card & 7-day stacked blue/coral/yellow/green macro columns
 * - Direct gesture-isolated HorizontalRulerDial macro adjusters in Collaborative & Manual modes
 */
export const StrategyScreen: React.FC<StrategyScreenProps> = ({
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

  const modeTitle =
    userDoc.programMode === 'coached'
      ? 'Coached Program'
      : userDoc.programMode === 'collaborative'
        ? 'Collaborative Program'
        : 'Manual Program';

  const handleTuneMacro = (field: TuneChannel, val: number) => {
    const { macroTargets, floorCapped, safetyFloorKcal } = reconcileSafeMacroTargets(userDoc, {
      [field]: val,
    });
    setFloorNotice(
      floorCapped
        ? `Physiological safety floor active: minimum ${safetyFloorKcal} kcal/day preserved.`
        : null
    );
    saveUserDocument({ ...userDoc, macroTargets });
  };

  const recentCheckIns = Object.values(checkIns)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);

  const allDates = [
    ...Object.keys(checkIns),
    ...Object.keys(dailyLogs),
    ...Object.keys(biometrics),
  ].sort();
  const programStartDate = allDates[0] || selectedDate;

  const tuneMeta: Record<
    TuneChannel,
    { label: string; unit: string; min: number; max: number; step: number; color: string; val: number }
  > = {
    calories: {
      label: 'Daily Calories',
      unit: 'kcal',
      min: userDoc.macroTargets.safetyFloorKcal || 1200,
      max: 5000,
      step: 10,
      color: 'var(--color-calories)',
      val: userDoc.macroTargets.calories,
    },
    proteinG: {
      label: 'Protein Target',
      unit: 'g',
      min: Math.max(50, Math.round(userDoc.profile.currentWeightKg * 1.1)),
      max: 320,
      step: 2,
      color: 'var(--color-protein)',
      val: userDoc.macroTargets.proteinG,
    },
    fatG: {
      label: 'Fat Target',
      unit: 'g',
      min: 30,
      max: 180,
      step: 2,
      color: 'var(--color-fat)',
      val: userDoc.macroTargets.fatG,
    },
    carbsG: {
      label: 'Carbs Target',
      unit: 'g',
      min: 20,
      max: 650,
      step: 5,
      color: 'var(--color-carbs)',
      val: userDoc.macroTargets.carbsG,
    },
  };

  const activeTune = tuneMeta[activeChannel];

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Upper Matte Charcoal Stage with Goal Action Bar & Dual-Ring Check-In Hero */}
      <div className="bg-canvas px-4 pt-5 pb-7">
        <header className="flex items-center justify-between min-h-[54px] gap-2 mb-4">
          <h1 className="mf-display-title text-[27px] leading-tight">Strategy</h1>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Program & Profile Settings"
              className="mf-press w-9 h-9 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge flex items-center justify-center text-ink cursor-pointer"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
            <CoachButton />
          </div>
        </header>

        {/* Horizontal Scrollable Goal Action Bar (docs/design.md §8) */}
        <div
          role="group"
          aria-label="Goal and check-in actions"
          className="flex items-center gap-2 overflow-x-auto pb-1 mb-5"
        >
          <button
            type="button"
            onClick={() => setCheckInOpen(true)}
            className="mf-press h-[38px] px-3.5 rounded-full bg-surface-inset hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-ink-soft" aria-hidden="true" />
            <span>Check In Early</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setGoalModalMode('new');
              setGoalModalOpen(true);
            }}
            className="mf-press h-[38px] px-3.5 rounded-full bg-surface-inset hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-ink-soft" aria-hidden="true" />
            <span>New Goal</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setGoalModalMode('edit');
              setGoalModalOpen(true);
            }}
            className="mf-press h-[38px] px-3.5 rounded-full bg-surface-inset hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-ink-soft" aria-hidden="true" />
            <span>Edit Goal</span>
          </button>
        </div>

        {/* Dual-Ring Concentric Check-In Countdown Hero / Ready CHECK IN Circle */}
        <CheckInCountdownHero
          countdown={countdown}
          checkInDay={userDoc.activePlan.checkInDay}
          onOpenCheckIn={() => setCheckInOpen(true)}
        />
      </div>

      {/* Lower Deep Dark Section — "In Progress" */}
      <div className="flex-1 bg-deep border-t border-hairline px-4 pt-5 pb-6 space-y-5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[18px] font-bold tracking-[-0.015em] text-ink">In Progress</h2>
          <button
            type="button"
            onClick={onOpenAnalytics}
            className="min-h-[36px] px-1 text-[14px] font-medium text-ink underline underline-offset-4 whitespace-nowrap cursor-pointer"
          >
            Weight Trend
          </button>
        </div>

        {/* Coached Program Card with 7-Day Stacked Macro Columns */}
        <div className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[18px] font-semibold text-ink">{modeTitle}</div>
              <div className="text-[12.5px] text-ink-dim mt-0.5">
                {formatShortDate(programStartDate)} – Active • TDEE{' '}
                <span className="nums text-ink-soft">
                  {adaptive.estimatedTDEE.toLocaleString()} kcal
                </span>
              </div>
            </div>
            <span className="min-h-[36px] inline-flex items-center px-3.5 rounded-full bg-surface-2 text-[13px] font-medium text-ink-soft shrink-0">
              {userDoc.activePlan.checkInDay}s
            </span>
          </div>

          <MacroColumnsGrid
            macroTargets={userDoc.macroTargets}
            calorieCyclingEnabled={userDoc.activePlan.calorieCyclingEnabled}
            splitDays={userDoc.activePlan.splitDays}
          />
        </div>

        {/* Program Mode Switcher (Coached / Collaborative / Manual) + Direct Drag Macro Adjuster */}
        <div className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="text-[14px] font-semibold text-ink">Program Style</div>
            <span className="text-[12px] text-ink-dim">
              {userDoc.programMode === 'coached'
                ? 'Auto weekly check-ins'
                : 'Swipe rulers to tune live'}
            </span>
          </div>
          <SegmentedControl<ProgramMode>
            fullWidth
            size="sm"
            value={userDoc.programMode}
            onChange={updateProgramMode}
            options={[
              { value: 'coached', label: 'Coached' },
              { value: 'collaborative', label: 'Collaborative' },
              { value: 'manual', label: 'Manual' },
            ]}
          />

          {(userDoc.programMode === 'collaborative' || userDoc.programMode === 'manual') && (
            <div className="space-y-3 pt-1">
              {/* 4 Macro Channel Selector Pills */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'calories', short: 'Kcal', val: userDoc.macroTargets.calories, color: 'var(--color-calories)' },
                    { id: 'proteinG', short: 'Pro', val: `${userDoc.macroTargets.proteinG}g`, color: 'var(--color-protein)' },
                    { id: 'fatG', short: 'Fat', val: `${userDoc.macroTargets.fatG}g`, color: 'var(--color-fat)' },
                    { id: 'carbsG', short: 'Carb', val: `${userDoc.macroTargets.carbsG}g`, color: 'var(--color-carbs)' },
                  ] as const
                ).map((ch) => {
                  const selected = activeChannel === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChannel(ch.id)}
                      className={`p-2 rounded-xl border text-center cursor-pointer transition-all ${
                        selected
                          ? 'bg-surface-inset border-2 border-ink'
                          : 'bg-canvas border-edge hover:border-edge-strong'
                      }`}
                    >
                      <div className="text-[12px] text-ink-dim">
                        {ch.short}
                      </div>
                      <div
                        className="text-[13px] font-bold nums mt-0.5"
                        style={{ color: ch.color }}
                      >
                        {ch.val}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Gesture-Isolated Direct Hold-and-Swipe Ruler (Zero White Range Bar) */}
              <div className="p-3 rounded-2xl bg-canvas border border-hairline">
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

              {floorNotice && (
                <div className="p-2.5 rounded-xl bg-info text-[12px] text-ink">
                  {floorNotice}
                </div>
              )}
            </div>
          )}

          {userDoc.macroTargets.safetyFloorKcal && (
            <div className="flex items-center gap-2 text-[12px] text-ink-dim pt-1">
              <ShieldCheck className="w-4 h-4 text-carbs shrink-0" />
              <span>
                Calorie floor protected at {userDoc.macroTargets.safetyFloorKcal} kcal/day
              </span>
            </div>
          )}
        </div>

        {/* Split & Program Architect */}
        <button
          type="button"
          onClick={() => setSplitArchitectOpen(true)}
          className="obsidian-card mf-press w-full p-4 hover:bg-surface-inset flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <ObsidianOptionIcon name="split_architect" />
            <div className="min-w-0">
              <div className="text-[15.5px] font-semibold text-ink truncate">
                Split &amp; Program Architect
              </div>
              <div className="text-[12px] text-ink-dim truncate">
                {userDoc.activePlan.splitName} • Rebuild for equipment &amp; focus
              </div>
            </div>
          </div>
          <span className="min-h-[36px] inline-flex items-center px-3.5 rounded-full bg-ink text-on-ink text-[13px] font-semibold shrink-0">
            Design
          </span>
        </button>

        {/* Recent Check-In Snapshots */}
        {recentCheckIns.length > 0 && (
          <div className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-2.5">
            <div className="text-[14px] font-semibold text-ink">Check-In History</div>
            {recentCheckIns.map((ci) => (
              <div
                key={ci.date}
                className="flex items-center justify-between text-[12px] nums py-1.5 border-b border-hairline last:border-0"
              >
                <span className="text-ink-soft">{formatShortDate(ci.date)}</span>
                <span className="text-trend">
                  {ci.previousTDEE} → {ci.newTDEE} kcal
                </span>
                <span
                  className={`capitalize font-medium ${
                    ci.status === 'accepted' ? 'text-carbs' : 'text-ink-dim'
                  }`}
                >
                  {ci.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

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
