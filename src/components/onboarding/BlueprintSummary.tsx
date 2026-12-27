import React, { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { UserDocument } from '@/types';
import { Ground } from '@/components/strata/Ground';
import { Row, Rows } from '@/components/strata/Rows';
import { CoachFineTune, usePlanFineTune } from '@/components/fitness/CoachFineTune';
import { PlanReasons } from '@/components/fitness/PlanReasons';
import { WeekPlan } from '@/components/strata/WeekPlan';
import { kgToLbs } from '@/utils/units';

export interface BlueprintSummaryProps {
  blueprint: UserDocument;
  onBack: () => void;
  /** Gets the plan as shown, with Coach's changes when they are switched on */
  onConfirm: (plan: UserDocument) => void;
}

const DIET_NAME: Record<string, string> = {
  balanced: 'A normal mix',
  higher_carb: 'Less fat',
  higher_fat: 'Fewer carbs',
  keto: 'Keto',
};

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const kcal = (n: number) => n.toLocaleString('en-US');

/** End of setup: the plan drawn as the week it will become, then where each number comes from. */
export const BlueprintSummary: React.FC<BlueprintSummaryProps> = ({ blueprint, onBack, onConfirm }) => {
  const fineTune = usePlanFineTune(blueprint);
  const { start } = fineTune;
  useEffect(() => {
    void start();
  }, [start]);
  const { profile, activePlan, macroTargets } = fineTune.plan;
  const metric = profile.unitSystem === 'metric';
  const perUnit =
    macroTargets.proteinG / Math.max(1, metric ? profile.currentWeightKg : kgToLbs(profile.currentWeightKg));
  const gap = macroTargets.calories - activePlan.initialTDEE;

  return (
    <div className="mf-mobile-shell flex flex-col bg-canvas text-ink">
      <header className="px-5 pt-5">
        <button type="button" onClick={onBack} aria-label="Back" className="mf-press mf-chip mf-chip-icon">
          <ArrowLeft className="w-[18px] h-[18px]" />
        </button>
      </header>

      <main className="flex-1 flex flex-col mf-screen-enter">
        <div className="px-5 pt-6 pb-7">
          <h1 className="text-[1.0625rem] text-ink-dim">Your plan is ready</h1>
          <p className="mt-3 mf-hero nums text-[clamp(64px,22vw,96px)]">{kcal(macroTargets.calories)}</p>
          <p className="mt-3 text-[1.0625rem] text-ink-soft">
            calories a day{activePlan.calorieCyclingEnabled ? ', on average' : ''}
          </p>
        </div>
        <WeekPlan
          macroTargets={macroTargets}
          calorieCyclingEnabled={activePlan.calorieCyclingEnabled}
          splitDays={activePlan.splitDays}
        />

        <Ground tone="surface-2" seed={2.1} title="Where the numbers come from" className="mt-12">
          <Rows>
            <Row
              title="You burn, about"
              detail="This gets more exact as you log food and weight"
              value={kcal(activePlan.initialTDEE)}
            />
            {Math.abs(gap) >= 25 && (
              <Row
                title={gap < 0 ? 'You eat less than that by' : 'You eat more than that by'}
                detail={gap < 0 ? 'So your weight goes down' : 'So there is something to build with'}
                value={kcal(Math.abs(gap))}
              />
            )}
            <Row
              title="Protein"
              detail={`${perUnit.toFixed(metric ? 1 : 2)}g for each ${metric ? 'kilo' : 'pound'} you weigh`}
              value={`${macroTargets.proteinG}g`}
            />
            <Row
              title="Fat and carbs"
              detail={DIET_NAME[String(blueprint.onboardingAnswers.carbFatRatio || 'balanced')] ?? DIET_NAME.balanced}
              value={`${macroTargets.fatG}g, ${macroTargets.carbsG}g`}
            />
          </Rows>
        </Ground>

        <Ground tone="surface-1" seed={4.4} title="Your training week">
          {activePlan.splitDays.length > 0 ? (
            <Rows>
              {activePlan.splitDays.map((day) => (
                <Row
                  key={day.id}
                  title={day.name}
                  detail={`${day.targetExerciseIds.length} exercises, about ${day.estimatedMinutes} minutes`}
                  value={day.dayOfWeek === undefined ? 'Any day' : WEEKDAY[day.dayOfWeek]}
                />
              ))}
            </Rows>
          ) : (
            <p className="text-[0.9375rem] text-ink-soft leading-[1.45]">
              No lifting for now. Your steps and cardio still count. You can add training in Train later.
            </p>
          )}
        </Ground>

        {fineTune.state !== 'off' && (
          <Ground tone="surface-2" seed={3.7} title="Fine-tuned by Coach" subtitle="AI read your answers and looked over the plan">
            <CoachFineTune fineTune={fineTune} />
          </Ground>
        )}

        {(blueprint.activePlan.trainingReasons?.length ?? 0) > 0 && (
          <Ground tone="canvas-alt" seed={5.3} title="Why this training" subtitle="Each part comes from an answer you gave">
            <PlanReasons reasons={blueprint.activePlan.trainingReasons!} />
          </Ground>
        )}

        <Ground tone="deep" seed={6.2} title="Good to know" last>
          <div className="space-y-3 text-[1rem] text-ink-soft leading-[1.45]">
            {activePlan.safetyNote && <p>{activePlan.safetyNote}</p>}
            {profile.strictNoMeatFishEggs && (
              <p>Meat, fish and eggs stay out of food search and meal ideas.</p>
            )}
            <p>
              Every {activePlan.checkInDay} Coach looks at what you ate and how your weight moved, and
              suggests new numbers. Days you miss don’t count against you.
            </p>
          </div>
        </Ground>
      </main>

      <div className="sticky bottom-0 z-20 bg-deep px-5 pt-3 pb-8">
        <button type="button" onClick={() => onConfirm(fineTune.plan)} className="mf-press mf-btn-white w-full min-h-[54px]">
          Start
        </button>
      </div>
    </div>
  );
};
