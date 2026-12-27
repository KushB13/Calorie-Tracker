import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  buildUserDocumentFromOnboarding,
  getVisibleOnboardingNodes,
  hydrateVisibleDefaults,
  resolveOnboardingBackTransition,
  setOnboardingAnswer,
  type OnboardingAnswers,
  type OnboardingStage,
} from '@/lib/onboardingEngine';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { ScrollWheelPicker } from '@/components/ui/ScrollWheelPicker';
import { MultiChips, SingleChips } from '@/components/onboarding/AnswerChips';
import { ChoiceLayers } from '@/components/onboarding/ChoiceLayers';
import { Row, Rows } from '@/components/strata/Rows';
import { STAGE_COLOR, SetupLayers, SetupProgress } from '@/components/onboarding/SetupLayers';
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

const STAGE_INTRO: Record<OnboardingStage, { title: string; text: string; button: string }> = {
  basics: {
    title: 'First, you',
    text: 'A few questions about your body and your days. They tell us roughly how much you burn.',
    button: 'Start with the basics',
  },
  goal: {
    title: 'Now, your goal',
    text: 'What you want to reach, and how fast. You can change it whenever you like.',
    button: 'Set my goal',
  },
  program: {
    title: 'Last, your plan',
    text: 'How you train and what you eat. Then your calories, macros and training week are ready.',
    button: 'Make my plan',
  },
};

const GOAL_LABEL: Record<string, string> = {
  fat_loss: 'Lose weight',
  maintenance: 'Stay where you are',
  muscle_gain: 'Gain weight',
  body_recomp: 'Lose fat, keep muscle',
  athletic: 'Perform better',
};

const NextButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className="mf-press mf-btn-white w-full min-h-[54px]">
    {children}
  </button>
);

const BackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button type="button" onClick={onClick} aria-label="Back" className="mf-press mf-chip mf-chip-icon">
    <ArrowLeft className="w-[18px] h-[18px]" />
  </button>
);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A body at one of nine body fat levels */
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
        fill="var(--color-edge-bright)"
      />
      <path
        d={`M 24 8 Q 50 4 76 8 L ${Math.min(86, xRight + 6)} 44 Q ${xRight + 2} 70 ${xRight} 92 L ${xLeft} 92 Q ${xLeft - 2} 70 ${Math.max(14, xLeft - 6)} 44 Z`}
        fill="var(--color-ink-faint)"
      />
      <path
        d="M 32 30 Q 41 34 48 30 M 52 30 Q 59 34 68 30"
        stroke="var(--color-edge-strong)"
        strokeWidth="1.8"
        fill="none"
        strokeLinecap="round"
      />
      {showSixPack && (
        <g stroke="var(--color-edge-strong)" strokeWidth="1.5" fill="none" strokeLinecap="round">
          <line x1="50" y1="34" x2="50" y2="70" />
          <path d="M 41 43 H 48 M 52 43 H 59" />
          <path d="M 41 53 H 48 M 52 53 H 59" />
          <path d="M 42 63 H 48 M 52 63 H 58" />
        </g>
      )}
      {showVLines && (
        <path
          d="M 35 66 L 44 80 M 65 66 L 56 80"
          stroke="var(--color-edge-strong)"
          strokeWidth="1.4"
          fill="none"
        />
      )}
      {levelIndex >= 6 && (
        <path
          d="M 34 64 Q 50 74 66 64"
          stroke="var(--color-edge)"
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

  // Questions already answered keep their answer. The rest follow what has been said so far.
  const answered = useRef(new Set(Object.keys(initialAnswers ?? {})));

  const setAnswer = (id: string, value: unknown) => {
    answered.current.add(id);
    const seen = new Set(answered.current);
    setAnswers((prev) => setOnboardingAnswer(prev, id, value, seen));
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

  // Everything answered: the finished plan
  if (showBlueprint) {
    return (
      <BlueprintSummary
        blueprint={blueprint}
        onBack={() => setShowBlueprint(false)}
        onConfirm={onComplete}
      />
    );
  }

  // Start of a stage: the layers laid so far, and the one that comes next
  if (stageIntro) {
    const intro = STAGE_INTRO[stageIntro];
    return (
      <div className="mf-mobile-shell flex flex-col bg-canvas text-ink">
        <header className="px-5 pt-5 min-h-[60px] shrink-0">
          {!(stageIntro === 'basics' && !onCancel) && <BackButton onClick={handleBackNavigation} />}
        </header>
        <main key={stageIntro} className="flex-1 flex flex-col mf-screen-enter">
          <div className="px-5 pt-3">
            <h1 className="mf-hero text-[clamp(40px,13.5vw,58px)]">{intro.title}</h1>
            <p className="mt-4 text-[1.0625rem] text-ink-soft leading-[1.45] max-w-[34ch]">{intro.text}</p>
          </div>
          <div className="flex-1 min-h-10" />
          <SetupLayers stage={stageIntro} />
        </main>
        <div className="bg-deep px-5 pt-5 pb-8">
          <NextButton onClick={() => setStageIntro(null)}>{intro.button}</NextButton>
        </div>
      </div>
    );
  }

  // Goal answered: say it back in plain words
  if (showGoalSummary) {
    const uLbl = unitSystem === 'metric' ? 'kg' : 'lb';
    const curDisp = displayWeightValue(blueprint.profile.currentWeightKg, unitSystem, 1);
    const goalDisp = displayWeightValue(
      blueprint.profile.goalWeightKg || blueprint.profile.currentWeightKg,
      unitSystem,
      1
    );
    const { goal, weeklyRatePctBW, initialTDEE, checkInDay } = blueprint.activePlan;
    const paced = goal === 'fat_loss' || goal === 'muscle_gain';

    return (
      <div className="mf-mobile-shell flex flex-col bg-canvas text-ink">
        <header className="px-5 pt-5 shrink-0">
          <BackButton onClick={handleBackNavigation} />
        </header>
        <SetupProgress done={{ basics: 1, goal: 1, program: 0 }} />
        <main className="flex-1 px-5 pt-8 pb-10 mf-screen-enter">
          <h1 className="text-[1.0625rem] text-ink-dim">Your goal: {GOAL_LABEL[goal].toLowerCase()}</h1>
          <p className="mt-3 mf-hero nums text-[clamp(56px,19vw,84px)] whitespace-nowrap">
            {goalDisp} <span className="text-[0.45em]">{uLbl}</span>
          </p>
          <div className="mt-8">
            <Rows>
              <Row title="Where you start" value={`${curDisp} ${uLbl}`} />
              {paced && (
                <Row
                  title={goal === 'fat_loss' ? 'You lose' : 'You gain'}
                  detail="Of your body weight"
                  value={`${weeklyRatePctBW}% a week`}
                />
              )}
              <Row title="You burn, about" value={`${initialTDEE.toLocaleString('en-US')} a day`} />
              <Row
                title="You eat"
                detail={`Updated every ${checkInDay}`}
                value={`${blueprint.macroTargets.calories.toLocaleString('en-US')} a day`}
              />
            </Rows>
          </div>
          <p className="mt-6 text-[0.9375rem] text-ink-dim leading-[1.45]">
            Anything within 1.5 {uLbl} of your goal counts as being there. Weight moves around, and that
            is normal.
          </p>
        </main>
        <div className="px-5 pt-3 pb-8">
          <NextButton
            onClick={() => {
              setShowGoalSummary(false);
              setStageIntro('program');
            }}
          >
            Next
          </NextButton>
        </div>
      </div>
    );
  }

  if (!currentNode) return null;

  const stageNodes = visibleNodes.filter((n) => n.stage === currentNode.stage);
  const idxInStage = Math.max(0, stageNodes.findIndex((n) => n.id === currentNode.id));
  const stageDone = (idxInStage + 1) / Math.max(1, stageNodes.length);
  const stageOrder: OnboardingStage[] = ['basics', 'goal', 'program'];
  const progress = Object.fromEntries(
    stageOrder.map((st) => {
      const gap = stageOrder.indexOf(currentNode.stage) - stageOrder.indexOf(st);
      return [st, gap > 0 ? 1 : gap === 0 ? stageDone : 0];
    })
  ) as Record<OnboardingStage, number>;

  const currentVal =
    answers[currentNode.id] !== undefined ? answers[currentNode.id] : currentNode.getDefault(answers);
  const options = currentNode.getOptions ? currentNode.getOptions(answers) : [];
  const infoBox = currentNode.infoCallout ? currentNode.infoCallout(answers) : null;

  const handleNext = () => {
    answered.current.add(currentNode.id);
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

  const subtitle = currentNode.subtitle(answers);
  const layered = currentNode.inputType === 'single_select' || currentNode.inputType === 'toggle';

  return (
    <div className="mf-mobile-shell flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-20 bg-canvas">
        <div className="px-5 pt-5">
          <BackButton onClick={handleBackNavigation} />
        </div>
        <SetupProgress done={progress} />
      </header>

      <main key={currentNode.id} className={`flex-1 flex flex-col pt-7 mf-screen-enter ${layered ? '' : 'pb-32'}`}>
        <div className="px-5">
          <h1 className="text-[clamp(30px,1.875rem,11.5385*var(--frame-vw))] max-[359px]:text-[clamp(26px,1.625rem,10*var(--frame-vw))] leading-[1.08] font-[780] tracking-[-0.025em] [font-stretch:114%]">
            {currentNode.title(answers)}
          </h1>
          {subtitle && <p className="mt-3 text-[1rem] text-ink-dim leading-[1.45]">{subtitle}</p>}
          {infoBox && <p className="mt-3 text-[1rem] text-ink-dim leading-[1.45]">{infoBox}</p>}
        </div>

        {currentNode.inputType === 'single_select' && (
          <ChoiceLayers
            label={currentNode.title(answers)}
            options={options}
            value={String(currentVal)}
            onChange={(v) => setAnswer(currentNode.id, v)}
          />
        )}

        {currentNode.inputType === 'toggle' && (
          <ChoiceLayers
            label={currentNode.title(answers)}
            options={[
              { value: 'true', label: 'Yes' },
              { value: 'false', label: 'Not now' },
            ]}
            value={String(Boolean(currentVal))}
            onChange={(v) => setAnswer(currentNode.id, v === 'true')}
          />
        )}

        {currentNode.inputType === 'multi_select' && (
          <div className="px-5 mt-7">
            <MultiChips
              label={currentNode.title(answers)}
              options={options}
              value={Array.isArray(currentVal) ? (currentVal as string[]) : []}
              onChange={(v) => setAnswer(currentNode.id, v)}
            />
          </div>
        )}

        {currentNode.inputType === 'chip_select' && (
          <div className="px-5 mt-7">
            <SingleChips
              label={currentNode.title(answers)}
              options={options}
              value={String(currentVal)}
              onChange={(v) => setAnswer(currentNode.id, v)}
            />
          </div>
        )}

        {currentNode.inputType === 'text' && (
          <div className="px-5 mt-7">
            <input
              type="text"
              aria-label={currentNode.title(answers)}
              value={String(currentVal ?? '')}
              maxLength={40}
              autoComplete="off"
              onChange={(e) => setAnswer(currentNode.id, e.target.value)}
              className="mf-field w-full"
            />
          </div>
        )}

        {currentNode.inputType === 'dob_wheel' && (() => {
          const [yStr, mStr, dStr] = String(currentVal || '1999-06-15').split('-');
          const clamped = clampDobDate(Number(yStr) || 1999, Number(mStr) || 6, Number(dStr) || 15);
          const dayOptions = Array.from(
            { length: getDaysInMonth(clamped.year, clamped.month) },
            (_, idx) => ({ value: idx + 1, label: String(idx + 1) })
          );
          const updateDob = (ny: number, nm: number, nd: number) =>
            setAnswer(currentNode.id, clampDobDate(ny, nm, nd).iso);

          return (
            <div className="px-5 mt-8">
              <div className="grid grid-cols-3 big:grid-cols-1 gap-2">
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
              <p className="mt-8 text-center text-[1.0625rem] text-ink-dim nums" aria-live="polite">
                You are <span className="font-bold text-ink">{clamped.age}</span>.
                {clamped.age < 18
                  ? ' Your plan leaves room for growing.'
                  : clamped.age >= 60
                    ? ' Your plan has extra protein to keep muscle.'
                    : ''}
              </p>
            </div>
          );
        })()}

        {currentNode.inputType === 'height_wheel' && (() => {
          const canonicalCm = Number(currentVal) || 175;
          const roundedCm = Math.max(90, Math.min(230, Math.round(canonicalCm)));
          const { feet, inches } = cmToFeetInches(canonicalCm);
          const totalIn = Math.max(36, Math.min(90, feet * 12 + inches));

          return (
            <div className="px-5 mt-7 space-y-7">
              <SegmentedControl<UnitSystem>
                fullWidth
                value={unitSystem}
                onChange={(u) => setAnswer('unitSystem', u)}
                options={[
                  { value: 'imperial', label: 'Feet and inches' },
                  { value: 'metric', label: 'Centimeters' },
                ]}
              />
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
            </div>
          );
        })()}

        {currentNode.inputType === 'weight_ruler' && (
          <div className="px-5 mt-7 space-y-8">
            {currentNode.id === 'currentWeightKg' && (
              <SegmentedControl<UnitSystem>
                fullWidth
                value={unitSystem}
                onChange={(u) => setAnswer('unitSystem', u)}
                options={[
                  { value: 'imperial', label: 'Pounds' },
                  { value: 'metric', label: 'Kilograms' },
                ]}
              />
            )}
            <HorizontalRulerDial
              value={displayWeightValue(Number(currentVal) || 75, unitSystem, 1)}
              onChange={(nextDisp) =>
                setAnswer(currentNode.id, parseWeightInputToKg(nextDisp, unitSystem))
              }
              min={unitSystem === 'imperial' ? 45 : 20}
              max={unitSystem === 'imperial' ? 450 : 205}
              step={unitSystem === 'imperial' ? 0.5 : 0.2}
              unit={unitSystem === 'imperial' ? 'lb' : 'kg'}
              accentColor={STAGE_COLOR[currentNode.stage]}
            />
          </div>
        )}

        {currentNode.inputType === 'body_fat_grid' && (
          <div className="px-5 mt-7" role="radiogroup" aria-label={currentNode.title(answers)}>
            <div className="grid grid-cols-3 big:grid-cols-1 gap-2.5">
              {options.map((opt, idx) => {
                const selected = String(currentVal) === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setAnswer(currentNode.id, opt.value)}
                    className={`mf-press overflow-hidden rounded-[18px] pt-3 cursor-pointer transition-colors ${
                      selected ? 'bg-ink text-on-ink' : 'bg-ink/8 text-ink'
                    }`}
                  >
                    <span className="block text-[1rem] nums font-bold">{opt.label}</span>
                    <BodyFatTorsoIllustration levelIndex={idx} />
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              role="radio"
              aria-checked={currentVal === 'unknown'}
              onClick={() => setAnswer(currentNode.id, 'unknown')}
              className={`mf-press mt-3 w-full h-12 rounded-full text-[1rem] font-semibold cursor-pointer transition-colors ${
                currentVal === 'unknown' ? 'bg-ink text-on-ink' : 'bg-ink/11 text-ink'
              }`}
            >
              I don’t know
            </button>
          </div>
        )}

        {currentNode.inputType === 'slider' && (
          <div className="px-5 mt-10">
            <HorizontalRulerDial
              value={Number(currentVal) || currentNode.min || 0}
              onChange={(nextVal) => setAnswer(currentNode.id, nextVal)}
              min={currentNode.min ?? 0}
              max={currentNode.max ?? 100}
              step={currentNode.step ?? 1}
              unit={currentNode.unit ? currentNode.unit(answers) : ''}
              accentColor={STAGE_COLOR[currentNode.stage]}
            />
          </div>
        )}
      </main>

      <div
        className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-20 px-5 pt-8 pb-8 bg-gradient-to-t from-65% to-transparent ${
          layered ? 'from-deep' : 'from-canvas'
        }`}
      >
        <NextButton onClick={handleNext}>
          {safeIdx === visibleNodes.length - 1 ? 'See my plan' : 'Next'}
        </NextButton>
      </div>
    </div>
  );
};
