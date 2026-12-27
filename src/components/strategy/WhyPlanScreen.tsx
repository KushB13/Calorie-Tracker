import React, { useMemo, useState } from 'react';
import { PlanReasons } from '@/components/fitness/PlanReasons';
import { SplitArchitectModal } from '@/components/fitness/SplitArchitectModal';
import { TrainingSetupSheet } from '@/components/fitness/TrainingSetupSheet';
import { DetailHeader } from '@/components/layout/ScreenHeader';
import { Ground } from '@/components/strata/Ground';
import { Row, Rows } from '@/components/strata/Rows';
import { FoodSetupSheet } from '@/components/strategy/FoodSetupSheet';
import { GoalEditorModal } from '@/components/strategy/GoalEditorModal';
import { computeAdaptiveTDEE } from '@/lib/adaptiveEngine';
import { explainPlan, type ExplainedNumber } from '@/lib/planExplanation';
import { useAppStore } from '@/store/useAppStore';

const NumberRows: React.FC<{ rows: ExplainedNumber[] }> = ({ rows }) => (
  <Rows>
    {rows.map((r) => (
      <Row key={r.title} title={r.title} detail={r.detail} value={<span className="whitespace-nowrap">{r.value}</span>} />
    ))}
  </Rows>
);

const ChangeButton: React.FC<{ onClick: () => void; children: string }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="mf-press mf-chip min-h-11">
    {children}
  </button>
);

type Sheet = 'goal' | 'food' | 'training' | 'ai';

/** Where every number and workout comes from, with the answers behind them one tap away. */
export const WhyPlanScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const checkIns = useAppStore((s) => s.checkIns);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const selectedDate = useAppStore((s) => s.selectedDate);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const close = () => setSheet(null);

  // Same call as Today, Plan and Trends, so the burn is the same on every screen (LL-035)
  const burnNow = useMemo(
    () =>
      computeAdaptiveTDEE({ userDoc, dailyLogs, biometrics, endDateKey: selectedDate, lookbackDays: 14 })
        .estimatedTDEE,
    [userDoc, dailyLogs, biometrics, selectedDate]
  );
  const { burn, food, day, goalMoved } = useMemo(
    () => explainPlan(userDoc, checkIns, burnNow),
    [userDoc, checkIns, burnNow]
  );
  const { activePlan } = userDoc;
  const reasons = activePlan.trainingReasons ?? [];
  const tips = activePlan.coachTips ?? [];

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <DetailHeader title="Why this plan" onBack={onBack} backLabel="Back" />

      <div className="px-5 pt-6 pb-8">
        <p className="text-[1rem] text-ink-dim">You burn, about</p>
        <p className="mt-2 mf-hero nums text-[clamp(68px,4.25rem,22.6667*var(--frame-vw))] max-[359px]:text-[clamp(56px,3.5rem,18.6667*var(--frame-vw))]">{burnNow.toLocaleString('en-US')}</p>
        <p className="mt-2 text-[1rem] text-ink-dim">calories a day</p>
      </div>

      <Ground
        tone="surface-2"
        seed={1.1}
        title="How your burn adds up"
        subtitle={burn.length > 0 ? 'Calories a day, from your setup answers and your logs' : undefined}
      >
        {burn.length > 0 ? (
          <NumberRows rows={burn} />
        ) : (
          <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">
            It started from your setup answers. Now it follows what you eat and how your weight moves.
          </p>
        )}
      </Ground>

      <Ground tone="surface-1" seed={2.6} title="What you eat" subtitle="Your targets for a day">
        <NumberRows rows={food} />
        <div className="mt-5 flex flex-wrap gap-2">
          <ChangeButton onClick={() => setSheet('food')}>Change food answers</ChangeButton>
          <ChangeButton onClick={() => setSheet('goal')}>
            {goalMoved ? 'Update calories for your goal' : 'Change goal'}
          </ChangeButton>
        </div>
      </Ground>

      <Ground tone="canvas-alt" seed={4.2} title="Your training" subtitle={activePlan.splitName}>
        {reasons.length > 0 ? (
          <PlanReasons reasons={reasons} />
        ) : (
          <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">
            {activePlan.splitDays.length > 0
              ? 'This week was not built from your setup answers. Change your training answers to get one that is.'
              : 'You chose not to lift for now. Your steps and cardio still count.'}
          </p>
        )}
        <div className="mt-5">
          <ChangeButton onClick={() => setSheet('training')}>Change training answers</ChangeButton>
        </div>
        {tips.length > 0 && (
          <>
            <h3 className="mt-8 text-[1.0625rem] font-bold leading-snug">Tips from Coach</h3>
            <div className="mt-1">
              <PlanReasons reasons={tips} />
            </div>
          </>
        )}
      </Ground>

      <Ground tone="surface-2" seed={5.5} title="Every day">
        <NumberRows rows={day} />
      </Ground>

      <Ground tone="deep" seed={6.7} title="What happens next" last>
        <div className="space-y-3 text-[1rem] text-ink-soft leading-[1.45]">
          <p>
            {userDoc.programMode === 'manual'
              ? 'You set your own targets, so they stay as they are until you change them.'
              : `Every ${activePlan.checkInDay} the app compares what you ate with how your weight moved, and suggests new numbers. You decide if you take them.`}
          </p>
          <p>
            The app works out your numbers with fixed sums, not AI. AI writes tips and suggests exercise swaps,
            and Coach changes a target only when you ask.
          </p>
          {activePlan.safetyNote && <p>{activePlan.safetyNote}</p>}
        </div>
      </Ground>

      <GoalEditorModal open={sheet === 'goal'} mode={goalMoved ? 'new' : 'edit'} onClose={close} />
      <FoodSetupSheet open={sheet === 'food'} onClose={close} />
      <TrainingSetupSheet open={sheet === 'training'} onClose={close} onAskAi={() => setSheet('ai')} />
      <SplitArchitectModal open={sheet === 'ai'} onClose={close} />
    </div>
  );
};
