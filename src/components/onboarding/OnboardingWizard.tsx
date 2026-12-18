import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, Heart, Info, MoreHorizontal } from 'lucide-react';
import {
  buildUserDocumentFromOnboarding,
  getVisibleOnboardingNodes,
  hydrateVisibleDefaults,
  pruneHiddenAnswers,
  resolveOnboardingBackTransition,
  type OnboardingAnswers,
  type OnboardingStage,
} from '@/lib/onboardingEngine';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { ScrollWheelPicker } from '@/components/ui/ScrollWheelPicker';
import { ObsidianLogo } from '@/components/ui/ObsidianLogo';
import { ObsidianOptionIcon } from '@/components/ui/ObsidianIcons';
import { BlueprintSummary } from '@/components/onboarding/BlueprintSummary';
import { clampDobDate, getDaysInMonth } from '@/utils/date';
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

const STAGE_TITLES: Record<OnboardingStage, string> = {
  basics: 'Basics',
  goal: 'Set New Goal',
  program: 'Set New Program',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Visual 9-level anatomical torso SVG matching MacroFactor Screenshot 13 */
const BodyFatTorsoIllustration: React.FC<{ levelIndex: number }> = ({ levelIndex }) => {
  const waistWidth = 34 + levelIndex * 3.1;
  const xLeft = 50 - waistWidth / 2;
  const xRight = 50 + waistWidth / 2;
  const showSixPack = levelIndex <= 3;
  const showVLines = levelIndex <= 2;

  return (
    <svg viewBox="0 0 100 95" className="w-full h-24" aria-hidden="true">
      <path
        d="M 22 10 L 8 78 L 19 80 L 29 30 Z M 78 10 L 92 78 L 81 80 L 71 30 Z"
        fill="#9B9B9B"
      />
      <path
        d={`M 24 8 Q 50 4 76 8 L ${Math.min(86, xRight + 6)} 44 Q ${xRight + 2} 70 ${xRight} 92 L ${xLeft} 92 Q ${xLeft - 2} 70 ${Math.max(14, xLeft - 6)} 44 Z`}
        fill="#A4A4A4"
      />
      <path
        d="M 32 30 Q 41 34 48 30 M 52 30 Q 59 34 68 30"
        stroke="#525252"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
      {showSixPack && (
        <g stroke="#555555" strokeWidth="1.5" fill="none" strokeLinecap="round">
          <line x1="50" y1="34" x2="50" y2="70" />
          <path d="M 41 43 H 48 M 52 43 H 59" />
          <path d="M 41 53 H 48 M 52 53 H 59" />
          <path d="M 42 63 H 48 M 52 63 H 58" />
        </g>
      )}
      {showVLines && (
        <path
          d="M 35 66 L 44 80 M 65 66 L 56 80"
          stroke="#555555"
          strokeWidth="1.4"
          fill="none"
        />
      )}
      {levelIndex >= 6 && (
        <path
          d="M 34 64 Q 50 74 66 64"
          stroke="#5E5E5E"
          strokeWidth="1.6"
          fill="none"
        />
      )}
    </svg>
  );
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
    hydrateVisibleDefaults(initialAnswers || { unitSystem: 'imperial' })
  );
  const [stageIntro, setStageIntro] = useState<OnboardingStage | null>('basics');
  const [showGoalSummary, setShowGoalSummary] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  const visibleNodes = useMemo(() => getVisibleOnboardingNodes(answers), [answers]);
  const safeIdx = Math.min(stepIdx, Math.max(0, visibleNodes.length - 1));
  const currentNode = visibleNodes[safeIdx];
  const unitSystem = (answers.unitSystem as UnitSystem) || 'imperial';

  const setAnswer = (id: string, value: unknown) => {
    setAnswers((prev) => {
      const merged = { ...prev, [id]: value };
      return hydrateVisibleDefaults(pruneHiddenAnswers(merged));
    });
  };

  const blueprint = useMemo(
    () => buildUserDocumentFromOnboarding(uid, displayName, email, answers),
    [uid, displayName, email, answers]
  );

  // Precomputed wheel options for Height (canonical cm 90..230; imperial inches 36..90)
  const metricHeightOptions = useMemo(
    () =>
      Array.from({ length: 141 }, (_, idx) => {
        const cm = 90 + idx;
        return { value: cm, label: `${cm} cm` };
      }),
    []
  );

  const imperialHeightOptions = useMemo(
    () =>
      Array.from({ length: 55 }, (_, idx) => {
        const totalIn = 36 + idx;
        return {
          value: totalIn,
          label: `${Math.floor(totalIn / 12)} ft ${totalIn % 12} in`,
        };
      }),
    []
  );

  const monthOptions = useMemo(
    () => MONTHS.map((label, idx) => ({ value: idx + 1, label })),
    []
  );

  const yearOptions = useMemo(() => {
    const nowYear = new Date().getFullYear();
    const maxYear = nowYear - 5;
    const minYear = nowYear - 110;
    return Array.from({ length: maxYear - minYear + 1 }, (_, idx) => {
      const y = maxYear - idx;
      return { value: y, label: String(y) };
    });
  }, []);

  const handleBackNavigation = () => {
    const result = resolveOnboardingBackTransition(
      { stageIntro, showGoalSummary, stepIdx: safeIdx },
      visibleNodes,
      Boolean(onCancel)
    );
    if (result.action === 'cancel') {
      onCancel?.();
    } else if (result.action === 'update') {
      setStageIntro(result.next.stageIntro);
      setShowGoalSummary(result.next.showGoalSummary);
      setStepIdx(result.next.stepIdx);
    }
  };

  // Final Screen: "Your macro program is ready"
  if (showBlueprint) {
    return (
      <BlueprintSummary
        blueprint={blueprint}
        onBack={() => setShowBlueprint(false)}
        onConfirm={() => onComplete(blueprint)}
      />
    );
  }

  // Stage Interstitial Splash: "LET'S GET STARTED"
  if (stageIntro) {
    const activeNum = stageIntro === 'basics' ? 1 : stageIntro === 'goal' ? 2 : 3;
    const stages = [
      {
        num: 1,
        key: 'basics' as const,
        name: 'Basics',
        desc: "We'll start by learning about you and your metabolism. These insights provide the backbone for your personalized program.",
      },
      {
        num: 2,
        key: 'goal' as const,
        name: 'Goal',
        desc: 'Set a goal, and Obsidian will design an adaptive program to help you achieve it.',
      },
      {
        num: 3,
        key: 'program' as const,
        name: 'Program',
        desc: 'Configure your training split, gym equipment, dietary guardrails, and weekly macro targets.',
      },
    ];

    return (
      <div className="mf-mobile-shell flex flex-col bg-[#1B1B1B] text-white">
        <header className="flex items-center justify-between px-4 h-12">
          {stageIntro === 'basics' && !onCancel ? (
            <div className="w-9 h-9" />
          ) : (
            <button
              type="button"
              onClick={handleBackNavigation}
              aria-label="Back"
              className="w-9 h-9 flex items-center justify-start text-white cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowBlueprint(true)}
            aria-label="Preview Blueprint"
            className="w-9 h-9 flex items-center justify-end text-white/80 hover:text-white cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 px-6 pt-5">
          <div className="mb-4">
            <ObsidianLogo size={48} />
          </div>
          <h1 className="mf-display-title text-[25px] leading-[1.16] tracking-[0.02em]">
            LET&apos;S GET
            <br />
            STARTED
          </h1>
          <p className="text-[15px] text-[#DCDCDC] mt-2.5">Your personalized program awaits</p>

          {/* 3-Step Vertical Timeline */}
          <div className="relative mt-9 pl-12 space-y-8">
            <div className="absolute left-[17px] top-4 bottom-4 w-[2px] bg-[#343434]" />
            {activeNum > 1 && (
              <div
                className="absolute left-[17px] top-4 w-[2px] bg-white transition-all"
                style={{ height: activeNum === 2 ? '36%' : '76%' }}
              />
            )}

            {stages.map((st) => {
              const completed = st.num < activeNum;
              const isCurrent = st.num === activeNum;
              return (
                <div key={st.key} className="relative">
                  <div
                    className={`absolute -left-12 top-0 w-9 h-9 rounded-full flex items-center justify-center text-[15px] font-semibold ${
                      completed || isCurrent
                        ? 'bg-white text-[#121212]'
                        : 'bg-[#2B2B2B] border border-[#444444] text-[#B0B0B0]'
                    }`}
                  >
                    {completed ? <Check className="w-4 h-4 stroke-[2.8]" /> : st.num}
                  </div>
                  <div
                    className={`text-[17px] font-semibold ${
                      isCurrent || completed ? 'text-white' : 'text-[#8E8E8E]'
                    }`}
                  >
                    {st.name}
                  </div>
                  {isCurrent && (
                    <p className="text-[14px] text-[#DCDCDC] leading-relaxed mt-1.5">{st.desc}</p>
                  )}
                </div>
              );
            })}
          </div>
        </main>

        <div className="px-5 pb-6 pt-3">
          <button
            type="button"
            onClick={() => setStageIntro(null)}
            className="w-full h-[54px] mf-btn-white text-[16px] cursor-pointer"
          >
            Go to {stageIntro === 'basics' ? 'Basics' : stageIntro === 'goal' ? 'Goal' : 'Program'}
          </button>
        </div>
      </div>
    );
  }

  // Goal Summary Screen
  if (showGoalSummary) {
    const goalLabelMap: Record<string, string> = {
      fat_loss: 'Lose Weight',
      maintenance: 'Maintenance',
      muscle_gain: 'Gain Weight',
      body_recomp: 'Body Recomposition',
      athletic: 'Athletic Performance',
    };
    const curDisp = displayWeightValue(blueprint.profile.currentWeightKg, unitSystem, 1);
    const goalDisp = displayWeightValue(
      blueprint.profile.goalWeightKg || blueprint.profile.currentWeightKg,
      unitSystem,
      1
    );
    const uLbl = unitSystem === 'metric' ? 'kg' : 'lb';

    return (
      <div className="mf-mobile-shell flex flex-col bg-[#1B1B1B] text-white">
        <header className="bg-[#1B1B1B]">
          <div className="flex items-center justify-between px-4 h-12">
            <button
              type="button"
              onClick={handleBackNavigation}
              aria-label="Back"
              className="w-9 h-9 flex items-center justify-start text-white cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="text-[16px] font-semibold">Set New Goal</span>
            <div className="w-8" />
          </div>
          <div className="mx-4 h-[3px] rounded-full bg-white" />
        </header>

        <main className="flex-1 px-5 pt-6 space-y-4">
          <h1 className="text-[24px] font-bold tracking-[-0.02em]">Goal summary</h1>

          <div className="p-4 rounded-2xl bg-[#33274D] flex items-center justify-between">
            <span className="text-[17px] font-semibold text-white">
              {goalLabelMap[blueprint.activePlan.goal]}
            </span>
            <span className="text-[17px] font-bold tabular-telemetry text-white">
              {goalDisp} {uLbl}
            </span>
          </div>

          <div className="rounded-2xl bg-[#222222] border border-[#2A2A2A] overflow-hidden">
            <div className="px-4 py-3 bg-[#2B2B2B] flex items-center justify-between">
              <span className="text-[15.5px] font-semibold text-white">Target Range</span>
              <span className="text-[15px] tabular-telemetry font-semibold text-white">
                {(goalDisp - 1.5).toFixed(1)} – {(goalDisp + 1.5).toFixed(1)} {uLbl}
              </span>
            </div>
            <p className="p-4 text-[13.5px] text-[#DCDCDC] leading-relaxed">
              Your coaching engine is dynamic and continuously adjusts weekly targets to guide your
              smoothed EMA trend weight cleanly into your target zone without punitive penalties.
            </p>
          </div>

          <div className="rounded-2xl bg-[#222222] border border-[#2A2A2A] overflow-hidden">
            <div className="px-4 py-3 bg-[#2B2B2B] flex items-center justify-between">
              <span className="text-[15.5px] font-semibold text-white">Initial Approach</span>
              <span className="text-[14.5px] font-semibold text-[#5B9DF9]">
                {blueprint.activePlan.goal === 'fat_loss'
                  ? `-${blueprint.activePlan.weeklyRatePctBW}% BW/wk`
                  : blueprint.activePlan.goal === 'muscle_gain'
                    ? `+${blueprint.activePlan.weeklyRatePctBW}% BW/wk`
                    : 'Dynamic Adaptive'}
              </span>
            </div>
            <p className="p-4 text-[13.5px] text-[#DCDCDC] leading-relaxed">
              Starting trend weight is {curDisp} {uLbl}. Initial energy target is{' '}
              {blueprint.macroTargets.calories.toLocaleString()} kcal/day (TDEE ~
              {blueprint.activePlan.initialTDEE.toLocaleString()} kcal), updated every{' '}
              {blueprint.activePlan.checkInDay}.
            </p>
          </div>
        </main>

        <div className="px-5 pb-6 pt-3">
          <button
            type="button"
            onClick={() => {
              setShowGoalSummary(false);
              setStageIntro('program');
            }}
            className="w-full h-[54px] mf-btn-white text-[16px] cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    );
  }

  if (!currentNode) return null;

  const stageNodes = visibleNodes.filter((n) => n.stage === currentNode.stage);
  const idxInStage = Math.max(0, stageNodes.findIndex((n) => n.id === currentNode.id));
  const stageProgressPct = Math.round(((idxInStage + 1) / Math.max(1, stageNodes.length)) * 100);

  const currentVal =
    answers[currentNode.id] !== undefined ? answers[currentNode.id] : currentNode.getDefault(answers);
  const options = currentNode.getOptions ? currentNode.getOptions(answers) : [];
  const infoBox = currentNode.infoCallout ? currentNode.infoCallout(answers) : null;

  const handleNext = () => {
    const nextIdx = safeIdx + 1;
    if (nextIdx >= visibleNodes.length) {
      setShowBlueprint(true);
      return;
    }
    const nextNode = visibleNodes[nextIdx];
    setStepIdx(nextIdx);
    if (currentNode.stage === 'basics' && nextNode.stage === 'goal') {
      setStageIntro('goal');
    } else if (currentNode.stage === 'goal' && nextNode.stage === 'program') {
      setShowGoalSummary(true);
    }
  };

  const handleBack = handleBackNavigation;

  return (
    <div className="mf-mobile-shell flex flex-col bg-[#1B1B1B] text-white">
      {/* MacroFactor Top Bar + Stage Progress Track */}
      <header className="sticky top-0 z-20 bg-[#1B1B1B]/95 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="w-9 h-9 flex items-center justify-start text-white cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <span className="text-[16px] font-semibold text-white">
            {STAGE_TITLES[currentNode.stage]}
          </span>
          <span className="text-[12px] tabular-telemetry text-[#B0B0B0] w-12 text-right">
            {safeIdx + 1}/{visibleNodes.length}
          </span>
        </div>
        <div className="mx-4 h-[3px] rounded-full bg-[#3E3E3E] overflow-hidden">
          <div
            className="h-full rounded-full bg-white transition-all duration-300"
            style={{ width: `${stageProgressPct}%` }}
          />
        </div>
      </header>

      {/* Main Question Body */}
      <main className="flex-1 px-5 pt-6 pb-28 space-y-5 overflow-y-auto">
        {/* Dynamic Maintenance Purple Range Banner */}
        {currentNode.id === 'targetTrendWeightKg' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#33274D]">
              <div className="text-[20px] font-bold tabular-telemetry text-white">
                {blueprint.activePlan.initialTDEE - 75} – {blueprint.activePlan.initialTDEE + 75} kcal
              </div>
              <div className="text-[13px] text-white/80 mt-0.5">
                initial dynamic calorie range
              </div>
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-white mb-2">
                What is dynamic maintenance?
              </h2>
              <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] text-[13.5px] text-[#DCDCDC] leading-relaxed">
                {currentNode.subtitle(answers)}
              </div>
            </div>
          </div>
        )}

        <div>
          <h1 className="text-[24px] font-bold leading-[1.22] tracking-[-0.02em] text-white">
            {currentNode.title(answers)}
          </h1>
          {currentNode.subtitle(answers) && currentNode.id !== 'targetTrendWeightKg' && (
            <p className="text-[14px] text-[#B0B0B0] leading-relaxed mt-2">
              {currentNode.subtitle(answers)}
            </p>
          )}
        </div>

        {/* 1. HEALTH SYNC CARD */}
        {currentNode.inputType === 'health_sync' && (
          <div className="p-5 rounded-2xl border-2 border-white bg-[#222222] space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center">
                <Heart className="w-7 h-7 text-[#F5805B] fill-[#F5805B]" />
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(currentVal)}
                onClick={() => setAnswer(currentNode.id, !currentVal)}
                className={`w-14 h-9 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                  currentVal
                    ? 'bg-white justify-end'
                    : 'bg-[#2E2E2E] border border-[#555555] justify-start'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full ${currentVal ? 'bg-[#121212]' : 'bg-white'}`}
                />
              </button>
            </div>
            <div>
              <div className="text-[17px] font-bold text-white">Health</div>
              <p className="text-[14px] text-[#B0B0B0] mt-1 leading-relaxed">
                Sync your steps, weight, calories, macros, and micronutrients with Apple Health /
                Health Connect
              </p>
            </div>
          </div>
        )}

        {/* 2. RADIO SINGLE SELECT CARDS (Duotone MacroFactor SVG badges + crisp design.md borders) */}
        {currentNode.inputType === 'single_select' && (
          <div className="space-y-3">
            {options.map((opt) => {
              const selected = String(currentVal) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAnswer(currentNode.id, opt.value)}
                  className={`w-full text-left px-4 py-3.5 rounded-[14px] transition-all cursor-pointer flex items-center justify-between gap-3.5 ${
                    selected
                      ? 'bg-[#222222] border-2 border-white'
                      : 'bg-[#1B1B1B] border-[1.5px] border-[#444444] hover:border-[#666666] hover:bg-[#202020]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ObsidianOptionIcon name={opt.icon} selected={selected} />
                    <div className="min-w-0">
                      <div className="text-[15.5px] font-semibold text-white leading-snug">
                        {opt.label}
                      </div>
                      {opt.description && (
                        <p className="text-[13px] text-[#B0B0B0] leading-snug mt-0.5">
                          {opt.description}
                        </p>
                      )}
                    </div>
                  </div>
                  {/* MacroFactor Radio Dot */}
                  <div
                    className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center ${
                      selected ? 'bg-white' : 'border-2 border-[#666666]'
                    }`}
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-[#121212]" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* 3. MULTI-SELECT CHIPS (Equipment, Allergies, Joints, Supplements, Priority Micronutrients) */}
        {currentNode.inputType === 'multi_select' && (
          <div className="grid grid-cols-2 gap-2.5">
            {options.map((opt) => {
              const arr = Array.isArray(currentVal) ? (currentVal as string[]) : [];
              const selected = arr.includes(opt.value);
              const toggle = () => {
                const next = selected ? arr.filter((x) => x !== opt.value) : [...arr, opt.value];
                setAnswer(currentNode.id, next.length > 0 ? next : [opt.value]);
              };
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={toggle}
                  className={`px-3.5 py-3 rounded-[14px] text-left text-[13.5px] transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-[#222222] text-white border-2 border-white font-semibold'
                      : 'bg-[#1B1B1B] border-[1.5px] border-[#444444] text-[#DCDCDC] hover:border-[#666666]'
                  }`}
                >
                  <span className="leading-snug">{opt.label}</span>
                  <span
                    className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center ${
                      selected ? 'bg-white text-[#121212]' : 'border border-[#666666]'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* 4. DOB 3-COLUMN GESTURE-ISOLATED DRUM WHEEL (All ages 5–110 + dynamic leap-year day clamping) */}
        {currentNode.inputType === 'dob_wheel' && (() => {
          const [yStr, mStr, dStr] = String(currentVal || '1999-06-15').split('-');
          const clamped = clampDobDate(
            Number(yStr) || 1999,
            Number(mStr) || 6,
            Number(dStr) || 15
          );
          const maxDays = getDaysInMonth(clamped.year, clamped.month);
          const dayOptions = Array.from({ length: maxDays }, (_, idx) => ({
            value: idx + 1,
            label: String(idx + 1),
          }));

          const updateDob = (ny: number, nm: number, nd: number) => {
            const nextDob = clampDobDate(ny, nm, nd);
            setAnswer(currentNode.id, nextDob.iso);
          };

          return (
            <div className="py-4 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <ScrollWheelPicker<number>
                  ariaLabel="Birth Month"
                  options={monthOptions}
                  value={clamped.month}
                  onChange={(m) => updateDob(clamped.year, m, clamped.day)}
                  compact
                />
                <ScrollWheelPicker<number>
                  ariaLabel="Birth Day"
                  options={dayOptions}
                  value={clamped.day}
                  onChange={(d) => updateDob(clamped.year, clamped.month, d)}
                  compact
                />
                <ScrollWheelPicker<number>
                  ariaLabel="Birth Year"
                  options={yearOptions}
                  value={clamped.year}
                  onChange={(y) => updateDob(y, clamped.month, clamped.day)}
                  compact
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-[#222222] border border-[#2A2A2A] flex items-center justify-between text-[13px]">
                <span className="text-[#B0B0B0]">Calculated Age</span>
                <span className="tabular-telemetry font-semibold text-white">
                  {clamped.age} years
                  {clamped.age < 18
                    ? ' • Youth growth-safe mode'
                    : clamped.age >= 60
                      ? ' • Healthy-aging protein floor'
                      : ''}
                </span>
              </div>
              <p className="text-center text-[12px] text-[#B0B0B0]">
                Drag wheels up/down or tap adjacent values
              </p>
            </div>
          );
        })()}

        {/* 5. HEIGHT GESTURE-ISOLATED VERTICAL DRUM WHEEL (Canonical cm storage — zero rounding drift) */}
        {currentNode.inputType === 'height_wheel' && (() => {
          const canonicalCm = Number(currentVal) || 175;
          const roundedCm = Math.max(90, Math.min(230, Math.round(canonicalCm)));
          const { feet, inches } = cmToFeetInches(canonicalCm);
          const totalIn = Math.max(36, Math.min(90, feet * 12 + inches));

          return (
            <div className="space-y-6 pt-2">
              <div className="flex justify-center">
                <SegmentedControl<UnitSystem>
                  value={unitSystem}
                  onChange={(u) => setAnswer('unitSystem', u)}
                  options={[
                    { value: 'imperial', label: 'Feet and Inches' },
                    { value: 'metric', label: 'Centimeters' },
                  ]}
                />
              </div>

              {unitSystem === 'metric' ? (
                <ScrollWheelPicker<number>
                  ariaLabel="Height in centimeters"
                  options={metricHeightOptions}
                  value={roundedCm}
                  onChange={(nextCm) => setAnswer(currentNode.id, nextCm)}
                />
              ) : (
                <ScrollWheelPicker<number>
                  ariaLabel="Height in feet and inches"
                  options={imperialHeightOptions}
                  value={totalIn}
                  onChange={(nextIn) =>
                    setAnswer(currentNode.id, feetInchesToCm(Math.floor(nextIn / 12), nextIn % 12))
                  }
                />
              )}

              <p className="text-center text-[12px] text-[#B0B0B0]">
                Drag wheel up/down or tap to adjust
              </p>
            </div>
          );
        })()}

        {/* 6. HORIZONTAL WEIGHT RULER DIAL (Direct Hold-and-Swipe, Canonical kg — zero rounding drift) */}
        {currentNode.inputType === 'weight_ruler' && (() => {
          const canonicalKg = Number(currentVal) || 75;
          const dispVal = displayWeightValue(canonicalKg, unitSystem, 1);
          const isPurple = currentNode.stage === 'goal';
          return (
            <div className="space-y-4 pt-2">
              {currentNode.id === 'currentWeightKg' && (
                <div className="flex justify-center">
                  <SegmentedControl<UnitSystem>
                    value={unitSystem}
                    onChange={(u) => setAnswer('unitSystem', u)}
                    options={[
                      { value: 'imperial', label: 'Pounds' },
                      { value: 'metric', label: 'Kilograms' },
                    ]}
                  />
                </div>
              )}

              <HorizontalRulerDial
                value={dispVal}
                onChange={(nextDisp) =>
                  setAnswer(currentNode.id, parseWeightInputToKg(nextDisp, unitSystem))
                }
                min={unitSystem === 'imperial' ? 45 : 20}
                max={unitSystem === 'imperial' ? 450 : 205}
                step={unitSystem === 'imperial' ? 0.5 : 0.2}
                unit={unitSystem === 'imperial' ? 'lb' : 'kg'}
                accentColor={isPurple ? '#A882F6' : '#65C486'}
              />
            </div>
          );
        })()}

        {/* 7. 3x3 VISUAL BODY FAT TORSO GRID (#222222 matte surfaces per docs/design.md) */}
        {currentNode.inputType === 'body_fat_grid' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              {options.map((opt, idx) => {
                const selected = String(currentVal) === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setAnswer(currentNode.id, opt.value)}
                    className={`relative rounded-xl overflow-hidden bg-[#222222] pt-2 pb-1.5 transition-all cursor-pointer flex flex-col items-center ${
                      selected
                        ? 'border-2 border-white'
                        : 'border-[1.5px] border-[#444444] hover:border-[#666666]'
                    }`}
                  >
                    <BodyFatTorsoIllustration levelIndex={idx} />
                    <span
                      className={`-mt-4 mb-0.5 px-2.5 py-0.5 rounded-lg text-[12px] tabular-telemetry font-semibold border ${
                        selected
                          ? 'bg-white text-[#121212] border-white'
                          : 'bg-[#1B1B1B] text-white border-[#444444]'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setAnswer(currentNode.id, 'unknown')}
              className={`w-full py-3.5 rounded-[14px] border text-[13.5px] font-semibold cursor-pointer transition-colors ${
                currentVal === 'unknown'
                  ? 'border-2 border-white bg-[#222222] text-white'
                  : 'border-[1.5px] border-[#444444] bg-[#1B1B1B] text-[#B0B0B0] hover:border-[#666666]'
              }`}
            >
              I don&apos;t know (Use Mifflin-St Jeor equation)
            </button>
          </div>
        )}

        {/* 8. NUMERIC RULER DIAL (Replaces all white range sliders with gesture-isolated HorizontalRulerDial) */}
        {currentNode.inputType === 'slider' && (() => {
          const val = Number(currentVal) ?? currentNode.min ?? 0;
          const unitStr = currentNode.unit ? currentNode.unit(answers) : '';
          const accent =
            currentNode.stage === 'goal'
              ? '#A882F6'
              : currentNode.domain === 'cardio_neat'
                ? '#50B87F'
                : '#5B9DF9';

          return (
            <div className="pt-2">
              <HorizontalRulerDial
                value={val}
                onChange={(nextVal) => setAnswer(currentNode.id, nextVal)}
                min={currentNode.min ?? 0}
                max={currentNode.max ?? 100}
                step={currentNode.step ?? 1}
                unit={unitStr}
                accentColor={accent}
              />
            </div>
          );
        })()}

        {/* 9. TOGGLE */}
        {currentNode.inputType === 'toggle' && (
          <div className="space-y-3">
            {[
              { val: true, label: 'Yes, Enable', icon: 'check' },
              { val: false, label: 'No, Not Right Now', icon: 'x' },
            ].map((opt) => {
              const selected = Boolean(currentVal) === opt.val;
              return (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => setAnswer(currentNode.id, opt.val)}
                  className={`w-full px-4 py-3.5 rounded-[14px] flex items-center justify-between cursor-pointer transition-all ${
                    selected
                      ? 'border-2 border-white bg-[#222222]'
                      : 'border-[1.5px] border-[#444444] bg-[#1B1B1B] hover:border-[#666666]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <ObsidianOptionIcon name={opt.icon} selected={selected} />
                    <span className="text-[15.5px] font-semibold text-white">{opt.label}</span>
                  </div>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center ${
                      selected ? 'bg-white' : 'border-2 border-[#666666]'
                    }`}
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-[#121212]" />}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Deep Navy Info Callout Box (#163360) */}
        {infoBox && (
          <div className="p-4 rounded-2xl bg-[#163360] text-white text-[13.5px] leading-relaxed flex items-start gap-3">
            <Info className="w-5 h-5 shrink-0 mt-0.5 text-white" />
            <p>{infoBox}</p>
          </div>
        )}
      </main>

      {/* Pinned Full-Width Pure-White "Next" Button */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-gradient-to-t from-[#1B1B1B] via-[#1B1B1B] to-transparent px-5 pt-4 pb-6 z-20">
        <button
          type="button"
          onClick={handleNext}
          className="w-full h-[54px] mf-btn-white text-[16px] cursor-pointer"
        >
          {safeIdx === visibleNodes.length - 1 ? 'Review Program' : 'Next'}
        </button>
      </div>
    </div>
  );
};
