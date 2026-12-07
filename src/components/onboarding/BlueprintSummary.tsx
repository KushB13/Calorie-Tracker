import React from 'react';
import { ChevronLeft, ShieldCheck } from 'lucide-react';
import type { UserDocument } from '@/types';
import { MacroColumnsGrid } from '@/components/ui/MacroColumnsGrid';
import { kgToLbs } from '@/utils/units';

export interface BlueprintSummaryProps {
  blueprint: UserDocument;
  onBack: () => void;
  onConfirm: () => void;
}

/**
 * Exact MacroFactor "Your macro program is ready" summary screen (Screenshots 24 & 26):
 * 7-day stacked colored macro columns (blue kcal pill, coral P, yellow F, mint C)
 * followed by the numbered "How was your program designed?" vertical timeline & white "Done" CTA.
 */
export const BlueprintSummary: React.FC<BlueprintSummaryProps> = ({
  blueprint,
  onBack,
  onConfirm,
}) => {
  const { profile, activePlan, macroTargets } = blueprint;
  const weightLbs = Math.max(1, kgToLbs(profile.currentWeightKg));
  const proteinPerLb = (macroTargets.proteinG / weightLbs).toFixed(2);

  const dietLabelMap: Record<string, string> = {
    balanced: 'Balanced',
    higher_carb: 'Low-fat',
    higher_fat: 'Low-carb',
    keto: 'Keto',
  };
  const dietName = dietLabelMap[String(blueprint.onboardingAnswers.carbFatRatio || 'balanced')] || 'Balanced';

  const goalPhraseMap: Record<string, string> = {
    fat_loss: 'losing weight steadily',
    maintenance: 'maintaining your starting weight',
    muscle_gain: 'gaining lean muscle',
    body_recomp: 'recomposition (muscle gain + fat loss)',
    athletic: 'peak athletic performance',
  };

  return (
    <div className="mf-mobile-shell flex flex-col bg-[#1B1B1B] text-white">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-[#1B1B1B]/95 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-8 h-8 flex items-center justify-start text-white cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <span className="text-[16px] font-medium text-white">Set New Program</span>
          <div className="w-8" />
        </div>
        {/* 100% Full White Progress Bar */}
        <div className="mx-4 h-[3px] rounded-full bg-white" />
      </header>

      {/* Scrollable Body */}
      <main className="flex-1 px-5 pt-6 pb-28 space-y-7">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-white mb-5">
            Your macro program is ready
          </h1>

          {/* 7-Day Stacked Colored Macro Columns */}
          <MacroColumnsGrid
            macroTargets={macroTargets}
            calorieCyclingEnabled={activePlan.calorieCyclingEnabled}
            splitDays={activePlan.splitDays}
          />
        </div>

        {/* Guardrails Note */}
        {(activePlan.safetyNote || profile.strictNoMeatFishEggs) && (
          <div className="p-3.5 rounded-xl bg-[#163360] text-white text-[13px] leading-relaxed flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-white" />
            <div className="space-y-1">
              {activePlan.safetyNote && <p>{activePlan.safetyNote}</p>}
              {profile.strictNoMeatFishEggs && (
                <p className="text-white/90">
                  Lacto-vegetarian guardrail active: dairy allowed; zero meat, fish, or eggs across
                  food search & AI meal parsers.
                </p>
              )}
            </div>
          </div>
        )}

        {/* "How was your program designed?" Vertical Numbered Timeline (Screenshots 24 & 26) */}
        <div className="space-y-5">
          <h2 className="text-[18px] font-medium text-white">How was your program designed?</h2>

          <div className="relative pl-12 space-y-6">
            {/* Vertical Line */}
            <div className="absolute left-[15px] top-3 bottom-3 w-[1.5px] bg-[#3E3E3E]" />

            {/* Step 1: Estimated Expenditure */}
            <div className="relative">
              <div className="absolute -left-12 top-0 w-8 h-8 rounded-full bg-white text-[#121212] text-[14px] font-semibold flex items-center justify-center">
                1
              </div>
              <div className="text-[16px] font-medium text-white">Estimated Expenditure</div>
              <div className="text-[16px] font-semibold font-mono-telemetry text-[#5B9DF9] mt-0.5">
                {activePlan.initialTDEE.toLocaleString()} kcal
              </div>
              <p className="text-[13.5px] text-[#C8C8C8] leading-relaxed mt-1.5">
                As you log meals and weigh-ins, your estimated energy expenditure will be
                continuously refined. Based on your onboarding data (
                {activePlan.bmrFormula === 'katch_mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor'}),
                we determined your daily expenditure is approximately{' '}
                {activePlan.initialTDEE.toLocaleString()} kcal.
              </p>
            </div>

            {/* Step 2: Average Target */}
            <div className="relative">
              <div className="absolute -left-12 top-0 w-8 h-8 rounded-full bg-white text-[#121212] text-[14px] font-semibold flex items-center justify-center">
                2
              </div>
              <div className="text-[16px] font-medium text-white">Average Target</div>
              <div className="text-[16px] font-semibold font-mono-telemetry text-[#50B87F] mt-0.5">
                {macroTargets.calories.toLocaleString()} kcal
              </div>
              <p className="text-[13.5px] text-[#C8C8C8] leading-relaxed mt-1.5">
                Your goal is {goalPhraseMap[activePlan.goal] || 'steady progression'}, so your daily
                average Calorie target is {macroTargets.calories.toLocaleString()} kcal
                {activePlan.calorieCyclingEnabled
                  ? ` (${macroTargets.trainingDayCalories} kcal on training days, ${macroTargets.restDayCalories} kcal on rest days)`
                  : ''}
                .
              </p>
            </div>

            {/* Step 3: Target Protein */}
            <div className="relative">
              <div className="absolute -left-12 top-0 w-8 h-8 rounded-full bg-white text-[#121212] text-[14px] font-semibold flex items-center justify-center">
                3
              </div>
              <div className="text-[16px] font-medium text-white">Target Protein</div>
              <div className="text-[16px] font-semibold font-mono-telemetry text-[#F5805B] mt-0.5">
                {proteinPerLb} g/lb ({macroTargets.proteinG}g/day)
              </div>
              <p className="text-[13.5px] text-[#C8C8C8] leading-relaxed mt-1.5">
                Given your goal and training profile, consuming {proteinPerLb} g/lb of body weight
                in protein supports muscle retention, hypertrophy, and satiety.
              </p>
            </div>

            {/* Step 4: Diet Type & Training Split */}
            <div className="relative">
              <div className="absolute -left-12 top-0 w-8 h-8 rounded-full bg-white text-[#121212] text-[14px] font-semibold flex items-center justify-center">
                4
              </div>
              <div className="text-[16px] font-medium text-white">Diet Type & Training Split</div>
              <div className="text-[16px] font-semibold text-[#F8D053] mt-0.5">
                {dietName} • {activePlan.splitName}
              </div>
              <p className="text-[13.5px] text-[#C8C8C8] leading-relaxed mt-1.5">
                We distributed your remaining Calorie budget between carbs ({macroTargets.carbsG}g)
                and fat ({macroTargets.fatG}g) in accordance with the {dietName} diet, paired with{' '}
                {activePlan.splitDays.length > 0
                  ? `${activePlan.splitDays.length} weekly split workouts`
                  : 'daily NEAT & step telemetry'}{' '}
                and full 84-micronutrient tracking.
              </p>
            </div>
          </div>
        </div>

        {/* What's Next */}
        <div className="space-y-1.5 pt-2">
          <h3 className="text-[20px] font-semibold text-white">What's Next</h3>
          <p className="text-[13.5px] text-[#BDBDBD] leading-relaxed">
            We'll monitor your Calorie intake and changes in body weight to refine and improve your
            estimated expenditure each {activePlan.checkInDay}—completely adherence-neutral, never
            punitive.
          </p>
        </div>
      </main>

      {/* Fixed Bottom Pure-White "Done" CTA */}
      <div className="sticky bottom-0 left-0 right-0 px-5 pt-3 pb-6 bg-gradient-to-t from-[#1B1B1B] via-[#1B1B1B] to-transparent">
        <button
          type="button"
          onClick={onConfirm}
          className="w-full h-[54px] mf-btn-white text-[16px] cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
