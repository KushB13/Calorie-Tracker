import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import {
  buildUserDocumentFromOnboarding,
  getVisibleOnboardingNodes,
  hydrateVisibleDefaults,
  pruneHiddenAnswers,
  type OnboardingAnswers,
} from '@/lib/onboardingEngine';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { BlueprintSummary } from '@/components/onboarding/BlueprintSummary';
import {
  cmToFeetInches,
  displayWeightValue,
  feetInchesToCm,
  parseWeightInputToKg,
} from '@/utils/units';
import type { UnitSystem, UserDocument } from '@/types';

export interface OnboardingWizardProps {
  uid: string;
  displayName: string;
  email: string;
  initialAnswers?: OnboardingAnswers;
  onComplete: (userDoc: UserDocument) => void;
  onCancel?: () => void;
}

const DOMAIN_LABELS: Record<string, string> = {
  biometrics: 'Biometrics & Baseline',
  goal_pacing: 'Goal & Coaching Mode',
  fitness_split: 'Fitness, Gym & Split',
  cardio_neat: 'Cardio & Daily NEAT',
  nutrition_rules: 'Nutrition & Micronutrients',
};

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  uid,
  displayName,
  email,
  initialAnswers,
  onComplete,
  onCancel,
}) => {
  const [answers, setAnswers] = useState<OnboardingAnswers>(() =>
    hydrateVisibleDefaults(initialAnswers || {})
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [showBlueprint, setShowBlueprint] = useState(false);

  const visibleNodes = useMemo(() => getVisibleOnboardingNodes(answers), [answers]);
  const safeIdx = Math.min(stepIdx, Math.max(0, visibleNodes.length - 1));
  const currentNode = visibleNodes[safeIdx];
  const unitSystem = (answers.unitSystem as UnitSystem) || 'imperial';

  const setAnswer = (id: string, value: unknown) => {
    setAnswers((prev) => {
      const merged = { ...prev, [id]: value };
      // Immediately prune newly hidden branch values and fill defaults for newly revealed branches
      return hydrateVisibleDefaults(pruneHiddenAnswers(merged));
    });
  };

  const blueprint = useMemo(
    () => buildUserDocumentFromOnboarding(uid, displayName, email, answers),
    [uid, displayName, email, answers]
  );

  if (showBlueprint) {
    return (
      <BlueprintSummary
        blueprint={blueprint}
        onBack={() => setShowBlueprint(false)}
        onConfirm={() => onComplete(blueprint)}
      />
    );
  }

  if (!currentNode) return null;

  const currentVal =
    answers[currentNode.id] !== undefined ? answers[currentNode.id] : currentNode.getDefault(answers);
  const options = currentNode.getOptions ? currentNode.getOptions(answers) : [];
  const contextPillText = currentNode.contextPill ? currentNode.contextPill(answers) : null;
  const progressPct = Math.round(((safeIdx + 1) / visibleNodes.length) * 100);

  const handleNext = () => {
    if (safeIdx + 1 >= visibleNodes.length) {
      setShowBlueprint(true);
    } else {
      setStepIdx(safeIdx + 1);
    }
  };

  const handleBack = () => {
    if (safeIdx > 0) {
      setStepIdx(safeIdx - 1);
    } else if (onCancel) {
      onCancel();
    }
  };

  return (
    <div className="min-h-dvh bg-[#050507] flex flex-col">
      {/* Top Sticky Progress Bar */}
      <header className="sticky top-0 z-20 obsidian-glass border-b border-white/[0.07] px-4 py-3.5">
        <div className="max-w-xl mx-auto space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBack}
              disabled={safeIdx === 0 && !onCancel}
              className="inline-flex items-center gap-1.5 text-[12px] text-[#8E95A2] hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{safeIdx === 0 && onCancel ? 'Cancel' : 'Back'}</span>
            </button>

            <span className="type-micro-label text-[#94A3B8]">
              {DOMAIN_LABELS[currentNode.domain]}
            </span>

            <span className="font-mono-telemetry text-[12px] text-[#00D2FF]">
              Step {safeIdx + 1} of ~{visibleNodes.length}
            </span>
          </div>

          <div className="w-full h-1.5 rounded-full bg-[#161920] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#00D2FF] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      {/* Main Question Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-xl space-y-5">
          {contextPillText && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#161920] border border-[#00D2FF]/25 text-[11px] font-medium text-[#00D2FF]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{contextPillText}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-tight text-[#F9FAFB]">
              {currentNode.title(answers)}
            </h1>
            <p className="text-[13px] text-[#8E95A2] leading-relaxed">
              {currentNode.subtitle(answers)}
            </p>
          </div>

          {/* Input Renderer by Type */}
          <div className="obsidian-card p-4 sm:p-5">
            {currentNode.inputType === 'single_select' && (
              <div className="space-y-2.5">
                {options.map((opt) => {
                  const selected = String(currentVal) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAnswer(currentNode.id, opt.value)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                        selected
                          ? 'bg-[#1F232D] border-[#00D2FF]/60 shadow-[0_0_0_1px_rgba(0,210,255,0.25)]'
                          : 'bg-[#161920] border-white/[0.06] hover:bg-[#1F232D]/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-medium text-[#F3F4F6]">{opt.label}</span>
                          {opt.badge && (
                            <span className="text-[10px] font-mono-telemetry px-1.5 py-0.5 rounded-full bg-[#00D2FF]/15 text-[#00D2FF]">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        {opt.description && (
                          <p className="text-[12px] text-[#8E95A2] mt-0.5">{opt.description}</p>
                        )}
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                          selected
                            ? 'bg-[#00D2FF] border-[#00D2FF] text-[#050507]'
                            : 'border-white/20'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {currentNode.inputType === 'body_fat_cards' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {options.map((opt) => {
                  const selected = String(currentVal) === opt.value;
                  const pct = opt.bodyFatPct;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAnswer(currentNode.id, opt.value)}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                        selected
                          ? 'bg-[#1F232D] border-[#00D2FF]/65'
                          : 'bg-[#161920] border-white/[0.06] hover:bg-[#1F232D]/70'
                      }`}
                    >
                      {/* Visual BF% Telemetry Band */}
                      <div className="w-full h-10 rounded-lg bg-[#0E1014] border border-white/[0.05] flex items-center justify-center px-2">
                        {pct ? (
                          <div className="w-full space-y-1">
                            <div className="flex justify-between text-[10px] font-mono-telemetry text-[#8E95A2]">
                              <span>LEAN</span>
                              <span>{opt.label}</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-[#1F232D] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#00D2FF]"
                                style={{ width: `${Math.min(100, (pct / 40) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] font-mono-telemetry text-[#A78BFA]">
                            Mifflin-St Jeor
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-[14px] font-semibold text-[#F3F4F6]">{opt.label}</div>
                        <div className="text-[11px] text-[#8E95A2] mt-0.5">{opt.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {currentNode.inputType === 'multi_select' && (
              <div className="flex flex-wrap gap-2">
                {options.map((opt) => {
                  const arr = Array.isArray(currentVal) ? (currentVal as string[]) : [];
                  const selected = arr.includes(opt.value);
                  const toggle = () => {
                    if (opt.value === 'none') {
                      setAnswer(currentNode.id, ['none']);
                      return;
                    }
                    const withoutNone = arr.filter((x) => x !== 'none');
                    const next = selected
                      ? withoutNone.filter((x) => x !== opt.value)
                      : [...withoutNone, opt.value];
                    setAnswer(currentNode.id, next.length > 0 ? next : [opt.value]);
                  };
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={toggle}
                      className={`px-3.5 py-2 rounded-xl border text-[13px] font-medium transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        selected
                          ? 'bg-[#00D2FF]/15 border-[#00D2FF]/60 text-[#F9FAFB]'
                          : 'bg-[#161920] border-white/[0.06] text-[#8E95A2] hover:text-[#E5E7EB]'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-[#00D2FF]" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {currentNode.inputType === 'number' && (() => {
              const isWeightField =
                currentNode.id === 'currentWeightKg' || currentNode.id === 'goalWeightKg';
              const numericVal = Number(currentVal) || 0;
              const displayedVal = isWeightField
                ? displayWeightValue(numericVal, unitSystem, 1)
                : numericVal;
              return (
                <div className="flex flex-col items-center py-3 gap-3">
                  <NumericKeypadStepper
                    value={displayedVal}
                    onChange={(nextDisp) => {
                      const stored = isWeightField
                        ? parseWeightInputToKg(nextDisp, unitSystem)
                        : nextDisp;
                      setAnswer(currentNode.id, stored);
                    }}
                    step={isWeightField ? (unitSystem === 'imperial' ? 1 : 0.5) : currentNode.step || 1}
                    min={isWeightField ? (unitSystem === 'imperial' ? 80 : 38) : currentNode.min || 0}
                    max={isWeightField ? (unitSystem === 'imperial' ? 480 : 220) : currentNode.max || 999}
                    unit={currentNode.unit ? currentNode.unit(answers) : ''}
                    decimals={isWeightField ? 1 : 0}
                  />
                </div>
              );
            })()}

            {currentNode.inputType === 'height' && (() => {
              const cmVal = Number(currentVal) || 175;
              if (unitSystem === 'metric') {
                return (
                  <div className="flex justify-center py-3">
                    <NumericKeypadStepper
                      value={Math.round(cmVal)}
                      onChange={(next) => setAnswer(currentNode.id, next)}
                      step={1}
                      min={130}
                      max={230}
                      unit="cm"
                      decimals={0}
                    />
                  </div>
                );
              }
              const { feet, inches } = cmToFeetInches(cmVal);
              return (
                <div className="flex items-center justify-center gap-4 py-3">
                  <NumericKeypadStepper
                    label="FEET"
                    value={feet}
                    onChange={(nextFt) => setAnswer(currentNode.id, feetInchesToCm(nextFt, inches))}
                    step={1}
                    min={4}
                    max={7}
                    unit="ft"
                    decimals={0}
                  />
                  <NumericKeypadStepper
                    label="INCHES"
                    value={inches}
                    onChange={(nextIn) => setAnswer(currentNode.id, feetInchesToCm(feet, nextIn))}
                    step={1}
                    min={0}
                    max={11}
                    unit="in"
                    decimals={0}
                  />
                </div>
              );
            })()}

            {currentNode.inputType === 'slider' && (() => {
              const val = Number(currentVal) || currentNode.min || 0;
              return (
                <div className="space-y-4 py-2">
                  <div className="text-center">
                    <span className="type-hero text-[#00D2FF]">{val}</span>
                    <span className="text-[14px] text-[#8E95A2] ml-1.5">
                      {currentNode.unit ? currentNode.unit(answers) : ''}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={currentNode.min ?? 0}
                    max={currentNode.max ?? 100}
                    step={currentNode.step ?? 1}
                    value={val}
                    onChange={(e) => setAnswer(currentNode.id, parseFloat(e.target.value))}
                    className="w-full accent-[#00D2FF] cursor-pointer"
                  />
                  <div className="flex justify-between text-[11px] font-mono-telemetry text-[#6B7280]">
                    <span>{currentNode.min}</span>
                    <span>{currentNode.max}</span>
                  </div>
                </div>
              );
            })()}

            {currentNode.inputType === 'toggle' && (
              <div className="grid grid-cols-2 gap-3">
                {[
                  { val: true, label: 'Yes, Enable' },
                  { val: false, label: 'Not Right Now' },
                ].map((opt) => {
                  const selected = Boolean(currentVal) === opt.val;
                  return (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => setAnswer(currentNode.id, opt.val)}
                      className={`h-12 rounded-xl border text-[14px] font-medium transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#00D2FF]/15 border-[#00D2FF]/65 text-[#F9FAFB]'
                          : 'bg-[#161920] border-white/[0.06] text-[#8E95A2] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Primary Continue Button */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowBlueprint(true)}
              className="text-[12px] text-[#6B7280] hover:text-[#94A3B8] transition-colors cursor-pointer"
            >
              Skip to Blueprint Preview
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="h-11 px-6 rounded-xl bg-[#00D2FF] hover:bg-[#19DAFF] text-[#050507] font-semibold text-[14px] inline-flex items-center gap-2 transition-all cyan-action-glow cursor-pointer"
            >
              <span>{safeIdx + 1 >= visibleNodes.length ? 'View Blueprint' : 'Continue'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
