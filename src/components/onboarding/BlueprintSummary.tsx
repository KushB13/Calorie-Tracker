import React from 'react';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Dumbbell,
  Flame,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { UserDocument } from '@/types';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { MICRONUTRIENT_BY_KEY } from '@/data/micronutrients';
import { formatHeight, formatWeight } from '@/utils/units';

export interface BlueprintSummaryProps {
  blueprint: UserDocument;
  onBack: () => void;
  onConfirm: () => void;
}

export const BlueprintSummary: React.FC<BlueprintSummaryProps> = ({
  blueprint,
  onBack,
  onConfirm,
}) => {
  const { profile, activePlan, macroTargets, priorityMicronutrients, programMode } = blueprint;

  return (
    <div className="min-h-dvh bg-[#050507] px-4 py-6 sm:py-10 flex justify-center">
      <div className="w-full max-w-3xl space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0E1014] border border-white/[0.08] mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#00D2FF]" />
              <span className="type-micro-label text-[#00D2FF]">
                UNIFIED NUTRITION & STRENGTH BLUEPRINT
              </span>
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[#F9FAFB]">
              Your Obsidian Telemetry Plan is Ready
            </h1>
            <p className="type-subtext mt-1">
              Calibrated from {Object.keys(blueprint.onboardingAnswers).length} responses •{' '}
              {activePlan.bmrFormula === 'katch_mcardle' ? 'Katch-McArdle' : 'Mifflin-St Jeor'} BMR •{' '}
              <span className="capitalize">{programMode}</span> mode
            </p>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="self-start inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.07] text-[12px] text-[#E5E7EB] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Adjust Answers
          </button>
        </div>

        {/* Safety / Dietary Guardrail Notice */}
        {(activePlan.safetyNote || profile.strictNoMeatFishEggs) && (
          <div className="p-3.5 rounded-2xl bg-[#0E1014] border border-[#10B981]/25 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            <div className="space-y-1 text-[12px] text-[#E5E7EB]">
              {activePlan.safetyNote && <p>{activePlan.safetyNote}</p>}
              {profile.strictNoMeatFishEggs && (
                <p className="text-[#8E95A2]">
                  Dietary guardrail active: Lacto-vegetarian / plant-based filtering enabled (dairy
                  {profile.dietaryPattern === 'vegan' ? ' excluded' : ' allowed'}; zero meat, fish,
                  or eggs across food search & AI meal parsers).
                </p>
              )}
            </div>
          </div>
        )}

        {/* Dual Blueprint Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Nutrition Targets */}
          <TelemetryCard microLabel="NUTRITION ENGINE" title="Daily Energy & Macro Targets">
            <div className="flex items-baseline justify-between mb-4">
              <div>
                <div className="type-hero text-[#00D2FF]">
                  {macroTargets.calories.toLocaleString()}
                  <span className="text-[14px] font-medium text-[#8E95A2] ml-1.5">kcal/day</span>
                </div>
                <div className="type-subtext mt-1 tabular-telemetry">
                  Initial TDEE: {activePlan.initialTDEE.toLocaleString()} kcal • BMR:{' '}
                  {activePlan.bmrKcal.toLocaleString()} kcal
                </div>
              </div>
              <Flame className="w-6 h-6 text-[#00D2FF]/80" />
            </div>

            <div className="grid grid-cols-3 gap-2 mb-4">
              {[
                { label: 'Protein', val: `${macroTargets.proteinG}g`, color: '#10B981' },
                { label: 'Carbs', val: `${macroTargets.carbsG}g`, color: '#F59E0B' },
                { label: 'Fat', val: `${macroTargets.fatG}g`, color: '#F43F5E' },
              ].map((m) => (
                <div
                  key={m.label}
                  className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.06] text-center"
                >
                  <div className="type-micro-label mb-1">{m.label}</div>
                  <div
                    className="text-[17px] font-bold font-mono-telemetry"
                    style={{ color: m.color }}
                  >
                    {m.val}
                  </div>
                </div>
              ))}
            </div>

            {activePlan.calorieCyclingEnabled && (
              <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.06] text-[12px] flex items-center justify-between tabular-telemetry">
                <span className="text-[#8E95A2]">Calorie Cycling</span>
                <span className="font-mono-telemetry text-[#F3F4F6]">
                  Train {macroTargets.trainingDayCalories} • Rest {macroTargets.restDayCalories}
                </span>
              </div>
            )}
          </TelemetryCard>

          {/* Strength & Movement Blueprint */}
          <TelemetryCard microLabel="FITNESS & NEAT ENGINE" title={activePlan.splitName}>
            <div className="flex items-center justify-between mb-3">
              <div className="type-subtext tabular-telemetry">
                {formatWeight(profile.currentWeightKg, profile.unitSystem)} •{' '}
                {formatHeight(profile.heightCm, profile.unitSystem)} • Steps:{' '}
                {profile.dailyStepBracket}
              </div>
              <Dumbbell className="w-5 h-5 text-[#818CF8]" />
            </div>

            {activePlan.splitDays.length > 0 ? (
              <div className="space-y-2">
                {activePlan.splitDays.map((day) => (
                  <div
                    key={day.id}
                    className="p-2.5 rounded-xl bg-[#161920] border border-white/[0.05] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="type-row-title truncate">{day.name}</div>
                      <div className="text-[11px] text-[#8E95A2] truncate">{day.focus}</div>
                    </div>
                    <span className="text-[11px] font-mono-telemetry text-[#818CF8] shrink-0">
                      ~{day.estimatedMinutes}m
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#161920] border border-white/[0.05] text-[12px] text-[#8E95A2]">
                Structured lifting is disabled—your Hub highlights daily NEAT steps, cardio
                expenditure, and adaptive nutrition coaching.
              </div>
            )}
          </TelemetryCard>
        </div>

        {/* Priority Micronutrients */}
        <TelemetryCard
          microLabel="84-MICRONUTRIENT TELEMETRY"
          title="Pinned Priority Micronutrients"
          rightSlot={
            <span className="text-[11px] font-mono-telemetry text-[#10B981]">
              All 84 tracked daily
            </span>
          }
        >
          <div className="flex flex-wrap gap-2">
            {priorityMicronutrients.map((key) => {
              const def = MICRONUTRIENT_BY_KEY[key];
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#161920] border border-white/[0.07] text-[12px] text-[#E5E7EB]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>{def?.name || key}</span>
                </span>
              );
            })}
          </div>
        </TelemetryCard>

        {/* Confirm CTA */}
        <button
          type="button"
          onClick={onConfirm}
          className="w-full h-12 rounded-2xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] font-semibold text-[15px] flex items-center justify-center gap-2 transition-all cyan-action-glow cursor-pointer"
        >
          <Activity className="w-4 h-4" />
          <span>Save Blueprint & Launch Central Command Hub</span>
        </button>
      </div>
    </div>
  );
};
