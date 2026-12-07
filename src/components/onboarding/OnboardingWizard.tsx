import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Droplets,
  Dumbbell,
  Footprints,
  Heart,
  HelpCircle,
  Info,
  Leaf,
  Minus,
  Moon,
  MoreHorizontal,
  Scale,
  Sliders,
  Sofa,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import {
  buildUserDocumentFromOnboarding,
  getVisibleOnboardingNodes,
  hydrateVisibleDefaults,
  pruneHiddenAnswers,
  type OnboardingAnswers,
  type OnboardingStage,
} from '@/lib/onboardingEngine';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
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

const STAGE_TITLES: Record<OnboardingStage, string> = {
  basics: 'Basics',
  goal: 'Set New Goal',
  program: 'Set New Program',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Renders clean MacroFactor-style crisp white monochrome left icon for radio option cards */
function renderOptionIcon(icon?: string) {
  const cls = 'w-6 h-6 text-white shrink-0';
  switch (icon) {
    case 'female':
      return <span className="text-[24px] leading-none text-white w-6 text-center">♀</span>;
    case 'male':
      return <span className="text-[24px] leading-none text-white w-6 text-center">♂</span>;
    case 'check':
      return <Check className={cls} />;
    case 'x':
      return <X className={cls} />;
    case 'help':
      return <HelpCircle className={cls} />;
    case 'down':
      return <ArrowDown className={cls} />;
    case 'up':
      return <ArrowUp className={cls} />;
    case 'minus':
      return <Minus className={cls} />;
    case 'couch':
      return <Sofa className={cls} />;
    case 'footprints':
      return <Footprints className={cls} />;
    case 'active':
      return <Activity className={cls} />;
    case 'cal0':
    case 'cal1':
    case 'cal2':
    case 'cal3':
      return <Calendar className={cls} />;
    case 'sig0':
    case 'sig1':
    case 'sig2':
    case 'sig3': {
      const bars = Number(icon.slice(3));
      return (
        <div className="w-7 h-7 rounded-full bg-white flex items-end justify-center gap-[2px] pb-1.5 shrink-0">
          {[1, 2, 3].map((b) => (
            <span
              key={b}
              className="w-[3px] rounded-full"
              style={{
                height: b === 1 ? 5 : b === 2 ? 9 : 13,
                backgroundColor: b <= bars ? '#121212' : 'transparent',
              }}
            />
          ))}
        </div>
      );
    }
    case 'scale_minus':
    case 'scale_eq':
    case 'scale_plus':
      return <Scale className={cls} />;
    case 'recomp':
    case 'athletic':
      return <Activity className={cls} />;
    case 'dumbbell':
      return <Dumbbell className={cls} />;
    case 'runner':
      return <Footprints className={cls} />;
    case 'checks':
      return <Check className={cls} />;
    case 'leaf':
      return <Leaf className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'alert':
      return <AlertCircle className={cls} />;
    case 'moon':
      return <Moon className={cls} />;
    case 'droplet':
      return <Droplets className={cls} />;
    case 'clock':
      return <Clock className={cls} />;
    case 'bars_even':
      return (
        <div className="w-6 flex flex-col gap-1 shrink-0" aria-hidden="true">
          <span className="h-[2.5px] w-full bg-white rounded-full" />
          <span className="h-[2.5px] w-full bg-white rounded-full" />
          <span className="h-[2.5px] w-full bg-white rounded-full" />
        </div>
      );
    case 'bars_wave':
      return (
        <div className="w-6 flex flex-col gap-1 shrink-0" aria-hidden="true">
          <span className="h-[2.5px] w-4 bg-white rounded-full" />
          <span className="h-[2.5px] w-6 bg-white rounded-full" />
          <span className="h-[2.5px] w-5 bg-white rounded-full" />
        </div>
      );
    case 'sliders':
      return <Sliders className={cls} />;
    case 'balance':
    case 'bowl':
    case 'plate':
    case 'avocado':
    case 'peanut':
    case 'prot_med':
    case 'prot_high':
    case 'prot_max':
      return <Utensils className={cls} />;
    default:
      return null;
  }
}

/** Visual 9-level anatomical torso SVG matching Screenshot 13 */
const BodyFatTorsoIllustration: React.FC<{ levelIndex: number }> = ({ levelIndex }) => {
  // Progressively widen waist/soften abs definition across the 9 tiles (0 = 3-4%, 8 = 40%+)
  const waistWidth = 34 + levelIndex * 3.1;
  const xLeft = 50 - waistWidth / 2;
  const xRight = 50 + waistWidth / 2;
  const showSixPack = levelIndex <= 3;
  const showVLines = levelIndex <= 2;

  return (
    <svg viewBox="0 0 100 95" className="w-full h-24" aria-hidden="true">
      {/* Arms */}
      <path
        d={`M 22 10 L 8 78 L 19 80 L 29 30 Z M 78 10 L 92 78 L 81 80 L 71 30 Z`}
        fill="#9B9B9B"
      />
      {/* Torso */}
      <path
        d={`M 24 8 Q 50 4 76 8 L ${Math.min(86, xRight + 6)} 44 Q ${xRight + 2} 70 ${xRight} 92 L ${xLeft} 92 Q ${xLeft - 2} 70 ${Math.max(14, xLeft - 6)} 44 Z`}
        fill="#A4A4A4"
      />
      {/* Pecs */}
      <path
        d="M 32 30 Q 41 34 48 30 M 52 30 Q 59 34 68 30"
        stroke="#525252"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
      {/* Abs Definition */}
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
  // Show MacroFactor's "LET'S GET STARTED" 3-step interstitial before each stage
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

  // Final Screen: "Your macro program is ready" (Screenshots 24 & 26)
  if (showBlueprint) {
    return (
      <BlueprintSummary
        blueprint={blueprint}
        onBack={() => setShowBlueprint(false)}
        onConfirm={() => onComplete(blueprint)}
      />
    );
  }

  // Stage Interstitial Splash: "LET'S GET STARTED" (Screenshots 03 & 16)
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
          <button
            type="button"
            onClick={() => {
              if (stageIntro === 'basics' && onCancel) {
                onCancel();
              } else {
                setStageIntro(null);
              }
            }}
            aria-label="Back"
            className="w-8 h-8 flex items-center justify-start text-white cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => setShowBlueprint(true)}
            aria-label="Preview Blueprint"
            className="w-8 h-8 flex items-center justify-end text-white/80 hover:text-white cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </header>

        <main className="flex-1 px-6 pt-6">
          <h1 className="mf-display-title text-[26px] leading-[1.15] tracking-[0.02em]">
            LET&apos;S GET
            <br />
            STARTED
          </h1>
          <p className="text-[16px] text-[#D0D0D0] mt-3">Your personalized program awaits</p>

          {/* 3-Step Vertical Timeline */}
          <div className="relative mt-10 pl-12 space-y-8">
            <div className="absolute left-[17px] top-4 bottom-4 w-[2px] bg-[#3A3A3A]" />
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
                        : 'bg-[#363636] text-[#B0B0B0]'
                    }`}
                  >
                    {completed ? <Check className="w-4 h-4 stroke-[2.8]" /> : st.num}
                  </div>
                  <div
                    className={`text-[17px] font-semibold ${
                      isCurrent || completed ? 'text-white' : 'text-[#8A8A8A]'
                    }`}
                  >
                    {st.name}
                  </div>
                  {isCurrent && (
                    <p className="text-[14px] text-[#C8C8C8] leading-relaxed mt-1.5">{st.desc}</p>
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

  // Goal Summary Screen (MacroFactor Screenshot 14)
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
              onClick={() => setShowGoalSummary(false)}
              className="w-8 h-8 flex items-center justify-start text-white cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <span className="text-[16px] font-medium">Set New Goal</span>
            <div className="w-8" />
          </div>
          <div className="mx-4 h-[3px] rounded-full bg-white" />
        </header>

        <main className="flex-1 px-5 pt-6 space-y-4">
          <h1 className="text-[24px] font-bold">Goal summary</h1>

          {/* Deep Purple Goal Header Card (#33274D) */}
          <div className="p-4 rounded-xl bg-[#33274D] flex items-center justify-between">
            <span className="text-[17px] font-semibold text-white">
              {goalLabelMap[blueprint.activePlan.goal]}
            </span>
            <span className="text-[17px] font-mono-telemetry text-white">
              {goalDisp} {uLbl}
            </span>
          </div>

          {/* Target Range Card */}
          <div className="rounded-xl bg-[#222222] border border-[#2F2F2F] overflow-hidden">
            <div className="px-4 py-3 bg-[#292929] flex items-center justify-between">
              <span className="text-[16px] font-semibold text-white">Target Range</span>
              <span className="text-[15px] font-mono-telemetry text-[#E5E5E5]">
                {(goalDisp - 1.5).toFixed(1)} – {(goalDisp + 1.5).toFixed(1)} {uLbl}
              </span>
            </div>
            <p className="p-4 text-[13.5px] text-[#C8C8C8] leading-relaxed">
              Your coaching engine is dynamic and continuously adjusts weekly targets to guide your
              smoothed EMA trend weight cleanly into your target zone without punitive penalties.
            </p>
          </div>

          {/* Initial Approach Card */}
          <div className="rounded-xl bg-[#222222] border border-[#2F2F2F] overflow-hidden">
            <div className="px-4 py-3 bg-[#292929] flex items-center justify-between">
              <span className="text-[16px] font-semibold text-white">Initial Approach</span>
              <span className="text-[15px] text-[#E5E5E5]">
                {blueprint.activePlan.goal === 'fat_loss'
                  ? `-${blueprint.activePlan.weeklyRatePctBW}% BW/wk`
                  : blueprint.activePlan.goal === 'muscle_gain'
                    ? `+${blueprint.activePlan.weeklyRatePctBW}% BW/wk`
                    : 'Dynamic Adaptive'}
              </span>
            </div>
            <p className="p-4 text-[13.5px] text-[#C8C8C8] leading-relaxed">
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

  // Stage-specific progress bar (matching MacroFactor's per-stage white bar!)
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
    // Show Stage Interstitial / Goal Summary cleanly when transitioning between stages
    if (currentNode.stage === 'basics' && nextNode.stage === 'goal') {
      setStageIntro('goal');
    } else if (currentNode.stage === 'goal' && nextNode.stage === 'program') {
      setShowGoalSummary(true);
    }
  };

  const handleBack = () => {
    if (safeIdx > 0) {
      setStepIdx(safeIdx - 1);
    } else {
      setStageIntro('basics');
    }
  };

  return (
    <div className="mf-mobile-shell flex flex-col bg-[#1B1B1B] text-white">
      {/* MacroFactor Top Bar + Stage Progress Track */}
      <header className="sticky top-0 z-20 bg-[#1B1B1B]/95 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="w-8 h-8 flex items-center justify-start text-white cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <span className="text-[16px] font-medium text-white">
            {STAGE_TITLES[currentNode.stage]}
          </span>
          <span className="text-[11px] font-mono-telemetry text-[#7A7A7A] w-10 text-right">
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
        {/* Dynamic Maintenance Purple Range Banner (Screenshot 19) */}
        {currentNode.id === 'targetTrendWeightKg' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#33274D]">
              <div className="text-[20px] font-bold font-mono-telemetry text-white">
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
              <div className="p-4 rounded-xl bg-[#242424] border border-[#323232] text-[13.5px] text-[#C8C8C8] leading-relaxed">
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
            <p className="text-[14px] text-[#B5B5B5] leading-relaxed mt-2">
              {currentNode.subtitle(answers)}
            </p>
          )}
        </div>

        {/* 1. HEALTH SYNC CARD (Screenshot 05) */}
        {currentNode.inputType === 'health_sync' && (
          <div className="p-5 rounded-2xl border-2 border-white bg-[#1B1B1B] space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center">
                <Heart className="w-7 h-7 text-[#FF2D55] fill-[#FF2D55]" />
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(currentVal)}
                onClick={() => setAnswer(currentNode.id, !currentVal)}
                className={`w-14 h-8 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                  currentVal ? 'bg-white justify-end' : 'bg-[#2E2E2E] border border-[#555555] justify-start'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full ${currentVal ? 'bg-[#121212]' : 'bg-white'}`}
                />
              </button>
            </div>
            <div>
              <div className="text-[17px] font-semibold text-white">Health</div>
              <p className="text-[14px] text-[#BDBDBD] mt-1 leading-relaxed">
                Sync your steps, weight, calories, macros, and micronutrients with Apple Health /
                Health Connect
              </p>
            </div>
          </div>
        )}

        {/* 2. RADIO SINGLE SELECT CARDS (Screenshots 02, 07, 08, 11, 12, 15, 17, 18, 20, 22, 23, 25, 28) */}
        {currentNode.inputType === 'single_select' && (
          <div className="space-y-3">
            {options.map((opt) => {
              const selected = String(currentVal) === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAnswer(currentNode.id, opt.value)}
                  className={`w-full text-left px-4 py-4 rounded-[14px] transition-all cursor-pointer flex items-center justify-between gap-3.5 ${
                    selected
                      ? 'bg-[#1B1B1B] border-2 border-white'
                      : 'bg-[#1B1B1B] border-[1.5px] border-[#424242] hover:border-[#666666]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {renderOptionIcon(opt.icon)}
                    <div className="min-w-0">
                      <div className="text-[16px] font-medium text-white leading-snug">
                        {opt.label}
                      </div>
                      {opt.description && (
                        <p className="text-[13px] text-[#A8A8A8] leading-snug mt-0.5">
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

        {/* 3. MULTI-SELECT CHIPS (Equipment & Priority Micronutrients) */}
        {currentNode.inputType === 'multi_select' && (
          <div className="flex flex-wrap gap-2">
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
                  className={`px-3.5 py-2.5 rounded-xl border text-[13.5px] font-medium transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    selected
                      ? 'bg-white text-[#121212] border-white font-semibold'
                      : 'bg-[#222222] border-[#424242] text-[#D4D4D4] hover:border-[#666666]'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* 4. DOB 3-COLUMN SCROLL WHEEL — Supports ALL ages (5–110) with exact month lengths */}
        {currentNode.inputType === 'dob_wheel' && (() => {
          const nowYear = new Date().getFullYear();
          const maxYear = nowYear - 5;
          const minYear = nowYear - 110;
          const [yStr, mStr, dStr] = String(currentVal || '1999-06-15').split('-');
          const year = Math.max(minYear, Math.min(maxYear, Number(yStr) || 1999));
          const month = Math.max(1, Math.min(12, Number(mStr) || 6));
          const maxDaysInMonth = new Date(year, month, 0).getDate();
          const day = Math.max(1, Math.min(maxDaysInMonth, Number(dStr) || 15));

          const updateDob = (ny: number, nm: number, nd: number) => {
            const monthMax = new Date(ny, nm, 0).getDate();
            const safeDay = Math.min(monthMax, Math.max(1, nd));
            setAnswer(
              currentNode.id,
              `${ny}-${String(nm).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
            );
          };

          const computedAge = (() => {
            const now = new Date();
            let a = now.getFullYear() - year;
            const md = now.getMonth() + 1 - month;
            if (md < 0 || (md === 0 && now.getDate() < day)) a--;
            return Math.max(5, Math.min(110, a));
          })();

          return (
            <div className="py-8 space-y-4">
              <div className="relative rounded-xl border-y border-[#363636] py-3 px-2 grid grid-cols-3 gap-2 text-center">
                <select
                  aria-label="Birth Month"
                  value={month}
                  onChange={(e) => updateDob(year, Number(e.target.value), day)}
                  className="bg-[#222222] text-white text-[18px] font-semibold rounded-lg py-2.5 px-2 text-center cursor-pointer"
                >
                  {MONTHS.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Birth Day"
                  value={day}
                  onChange={(e) => updateDob(year, month, Number(e.target.value))}
                  className="bg-[#222222] text-white text-[18px] font-semibold font-mono-telemetry rounded-lg py-2.5 px-2 text-center cursor-pointer"
                >
                  {Array.from({ length: maxDaysInMonth }).map((_, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      {idx + 1}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Birth Year"
                  value={year}
                  onChange={(e) => updateDob(Number(e.target.value), month, day)}
                  className="bg-[#222222] text-white text-[18px] font-semibold font-mono-telemetry rounded-lg py-2.5 px-2 text-center cursor-pointer"
                >
                  {Array.from({ length: maxYear - minYear + 1 }).map((_, idx) => {
                    const y = maxYear - idx;
                    return (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="p-3 rounded-xl bg-[#222222] border border-[#2E2E2E] flex items-center justify-between text-[12.5px]">
                <span className="text-[#9E9E9E]">Calculated Age</span>
                <span className="font-mono-telemetry font-semibold text-white">
                  {computedAge} years
                  {computedAge < 18
                    ? ' • Youth growth-safe mode'
                    : computedAge >= 60
                      ? ' • Healthy-aging protein floor'
                      : ''}
                </span>
              </div>
            </div>
          );
        })()}

        {/* 5. HEIGHT WHEEL PICKER + UNIT TOGGLE (Screenshots 06 & 10) */}
        {currentNode.inputType === 'height_wheel' && (() => {
          const cmVal = Math.round(Number(currentVal) || 175);
          const { feet, inches } = cmToFeetInches(cmVal);
          const totalIn = feet * 12 + inches;

          return (
            <div className="space-y-8 pt-2">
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

              <div className="space-y-1 text-center select-none">
                {[-2, -1, 0, 1, 2].map((offset) => {
                  const isCenter = offset === 0;
                  const label =
                    unitSystem === 'metric'
                      ? `${cmVal + offset} cm`
                      : (() => {
                          const targetIn = totalIn + offset;
                          return `${Math.floor(targetIn / 12)} ft ${targetIn % 12} in`;
                        })();
                  return (
                    <button
                      key={offset}
                      type="button"
                      onClick={() => {
                        if (unitSystem === 'metric') {
                          setAnswer(currentNode.id, Math.min(225, Math.max(130, cmVal + offset)));
                        } else {
                          const targetIn = Math.min(88, Math.max(50, totalIn + offset));
                          setAnswer(
                            currentNode.id,
                            feetInchesToCm(Math.floor(targetIn / 12), targetIn % 12)
                          );
                        }
                      }}
                      className={`w-full py-2.5 transition-all cursor-pointer font-mono-telemetry ${
                        isCenter
                          ? 'text-[20px] font-semibold text-white border-y border-[#3A3A3A] bg-[#222222]/50'
                          : Math.abs(offset) === 1
                            ? 'text-[17px] text-[#7A7A7A]'
                            : 'text-[15px] text-[#4C4C4C]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <input
                type="range"
                min={130}
                max={220}
                step={1}
                value={cmVal}
                onChange={(e) => setAnswer(currentNode.id, Number(e.target.value))}
                aria-label="Height slider"
                className="w-full accent-white cursor-pointer"
              />
            </div>
          );
        })()}

        {/* 6. HORIZONTAL WEIGHT RULER DIAL + POUNDS/KILOGRAMS TOGGLE (Screenshots 04, 09, 19) */}
        {currentNode.inputType === 'weight_ruler' && (() => {
          const kgVal = Number(currentVal) || 75;
          const dispVal = displayWeightValue(kgVal, unitSystem, 1);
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
                  setAnswer(currentNode.id, Math.round(parseWeightInputToKg(nextDisp, unitSystem) * 10) / 10)
                }
                min={unitSystem === 'imperial' ? 80 : 36}
                max={unitSystem === 'imperial' ? 400 : 185}
                step={unitSystem === 'imperial' ? 0.5 : 0.2}
                unit={unitSystem === 'imperial' ? 'lb' : 'kg'}
                accentColor={isPurple ? '#A882F6' : '#65C486'}
              />
            </div>
          );
        })()}

        {/* 7. 3x3 VISUAL BODY FAT TORSO GRID (Screenshot 13) */}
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
                    className={`relative rounded-xl overflow-hidden bg-[#141414] pt-2 pb-1 transition-all cursor-pointer flex flex-col items-center ${
                      selected ? 'border-2 border-white' : 'border-[1.5px] border-[#3E3E3E] hover:border-[#666666]'
                    }`}
                  >
                    <BodyFatTorsoIllustration levelIndex={idx} />
                    <span
                      className={`-mt-4 mb-1 px-2.5 py-0.5 rounded-lg text-[12px] font-mono-telemetry font-semibold border ${
                        selected
                          ? 'bg-white text-[#121212] border-white'
                          : 'bg-[#1F1F1F] text-white border-[#444444]'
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
              className={`w-full py-3 rounded-xl border text-[13px] font-medium cursor-pointer ${
                currentVal === 'unknown'
                  ? 'border-2 border-white bg-[#242424] text-white'
                  : 'border-[#3E3E3E] bg-[#1B1B1B] text-[#9E9E9E]'
              }`}
            >
              I don&apos;t know (Use Mifflin-St Jeor equation)
            </button>
          </div>
        )}

        {/* 8. SLIDER */}
        {currentNode.inputType === 'slider' && (() => {
          const val = Number(currentVal) || currentNode.min || 0;
          return (
            <div className="py-6 space-y-5">
              <div className="text-center">
                <span className="text-[32px] font-bold font-mono-telemetry text-white">{val}</span>
                <span className="text-[15px] text-[#9E9E9E] ml-1.5">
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
                className="w-full accent-white cursor-pointer"
              />
            </div>
          );
        })()}

        {/* 9. TOGGLE */}
        {currentNode.inputType === 'toggle' && (
          <div className="space-y-3">
            {[
              { val: true, label: 'Yes, Enable' },
              { val: false, label: 'No, Not Right Now' },
            ].map((opt) => {
              const selected = Boolean(currentVal) === opt.val;
              return (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => setAnswer(currentNode.id, opt.val)}
                  className={`w-full px-4 py-4 rounded-[14px] flex items-center justify-between cursor-pointer ${
                    selected
                      ? 'border-2 border-white bg-[#1B1B1B]'
                      : 'border-[1.5px] border-[#424242] bg-[#1B1B1B]'
                  }`}
                >
                  <span className="text-[16px] font-medium text-white">{opt.label}</span>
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

        {/* Deep Navy Info Callout Box (#163360, Screenshot 07) */}
        {infoBox && (
          <div className="p-4 rounded-xl bg-[#163360] text-white text-[13.5px] leading-relaxed flex items-start gap-3">
            <Info className="w-5 h-5 shrink-0 mt-0.5 text-white" />
            <span>{infoBox}</span>
          </div>
        )}
      </main>

      {/* Fixed Bottom Pure-White "Next" CTA */}
      <div className="sticky bottom-0 left-0 right-0 px-5 pt-3 pb-6 bg-gradient-to-t from-[#1B1B1B] via-[#1B1B1B] to-transparent">
        <button
          type="button"
          onClick={handleNext}
          className="w-full h-[54px] mf-btn-white text-[16px] cursor-pointer"
        >
          {safeIdx + 1 >= visibleNodes.length ? 'Review Program' : 'Next'}
        </button>
      </div>
    </div>
  );
};
