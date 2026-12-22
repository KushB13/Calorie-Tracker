import React, { useMemo, useState } from 'react';
import { CoachFineTune, usePlanFineTune } from '@/components/fitness/CoachFineTune';
import { PlanReasons } from '@/components/fitness/PlanReasons';
import { MultiChips, SingleChips } from '@/components/onboarding/AnswerChips';
import { Crest } from '@/components/strata/Ground';
import { FoldRow, Rows } from '@/components/strata/Rows';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import { resolveExerciseById } from '@/lib/fitnessEngine';
import {
  answeredQuestionIds,
  getVisibleOnboardingNodes,
  needsTrainingAnswers,
  rebuildTrainingWeek,
  setOnboardingAnswer,
  trainingAnswersFromDoc,
  TRAINING_QUESTION_IDS,
  type OnboardingAnswers,
  type OnboardingNode,
} from '@/lib/onboardingEngine';
import { useAppStore } from '@/store/useAppStore';
import type { UserDocument } from '@/types';

const ROW_TITLE: Record<string, string> = {
  trainingPlace: 'Where you train',
  equipmentList: 'What you have',
  dumbbellMax: 'Heaviest dumbbell',
  athleticSport: 'Sport',
  customSport: 'Your sport',
  sportDemand: 'What it asks of you',
  sportPosition: 'Position',
  athleticSeasonPhase: 'Season',
  sportPracticeDays: 'Practice days',
  sportGameDays: 'Game days',
  weeklyLiftingDays: 'Days a week',
  sessionDurationMinutes: 'Time for a workout',
  preferredSplit: 'Split',
  trainingEmphasis: 'Work on most',
  liftingExperience: 'Lifting experience',
  typicalRir: 'How hard you push',
  jointConsiderations: 'Anything that hurts',
};

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function answerInWords(node: OnboardingNode, answers: OnboardingAnswers): string {
  const value = answers[node.id];
  const options = node.getOptions?.(answers) ?? [];
  const labels = (Array.isArray(value) ? value : [value]).flatMap(
    (v) => options.find((o) => o.value === String(v))?.label ?? []
  );
  if (labels.length > 0) return labels.join(', ');
  if (node.inputType === 'slider') return `${value} ${node.unit?.(answers) ?? ''}`.trim();
  if (node.inputType === 'text' && value) return String(value);
  return node.id === 'equipmentList' ? 'Nothing yet, so just your body' : 'Not set';
}

const Question: React.FC<{
  node: OnboardingNode;
  answers: OnboardingAnswers;
  onAnswer: (value: unknown) => void;
}> = ({ node, answers, onAnswer }) => {
  const label = node.title(answers);
  const value = answers[node.id];
  const options = node.getOptions?.(answers) ?? [];
  if (node.inputType === 'slider') {
    return (
      <HorizontalRulerDial
        compact
        label={label}
        value={Number(value) || node.min || 0}
        onChange={onAnswer}
        min={node.min ?? 0}
        max={node.max ?? 100}
        step={node.step ?? 1}
        unit={node.unit?.(answers) ?? ''}
        accentColor="var(--color-strength)"
      />
    );
  }
  if (node.inputType === 'text') {
    return (
      <input
        type="text"
        aria-label={label}
        value={String(value ?? '')}
        maxLength={40}
        autoComplete="off"
        onChange={(e) => onAnswer(e.target.value)}
        className="mf-field w-full"
      />
    );
  }
  if (node.inputType === 'multi_select') {
    return <MultiChips label={label} options={options} value={(value as string[]) ?? []} onChange={onAnswer} />;
  }
  const why = options.find((o) => o.value === String(value))?.description;
  return (
    <>
      <SingleChips label={label} options={options} value={String(value)} onChange={onAnswer} />
      {why && <p className="mt-3 text-[15px] text-ink-soft leading-[1.45]">{why}</p>}
    </>
  );
};

/** Takes over the training parts only, so food or weight logged in between stays. */
const withTrainingFrom = (doc: UserDocument, source: UserDocument): UserDocument => ({
  ...doc,
  profile: {
    ...doc.profile,
    weeklyLiftingDays: source.profile.weeklyLiftingDays,
    trainingMode: source.profile.trainingMode,
  },
  onboardingAnswers: source.onboardingAnswers,
  gymProfiles: source.gymProfiles,
  activeGymProfileId: source.activeGymProfileId,
  activePlan: {
    ...doc.activePlan,
    splitName: source.activePlan.splitName,
    splitDays: source.activePlan.splitDays,
    trainingReasons: source.activePlan.trainingReasons,
    coachTips: source.activePlan.coachTips,
  },
});

/** The answers behind the training week. Changing one redraws the week below, and nothing is saved until asked. */
const TrainingSetup: React.FC<{ onClose: () => void; onAskAi: () => void }> = ({ onClose, onAskAi }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const customExercises = useAppStore((s) => s.customExercises);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const [answers, setAnswers] = useState(() => trainingAnswersFromDoc(userDoc));
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => answeredQuestionIds(userDoc));
  const [before, setBefore] = useState<UserDocument | null>(null);
  const [firstTime] = useState(() => needsTrainingAnswers(userDoc));

  const questions = useMemo(() => {
    const visible = getVisibleOnboardingNodes(answers);
    return TRAINING_QUESTION_IDS.flatMap((id) => visible.find((n) => n.id === id) ?? []);
  }, [answers]);
  // Built from the plan as it was on opening, so saving it doesn't redraw the week underneath
  const [opened] = useState(userDoc);
  const rebuilt = useMemo(() => rebuildTrainingWeek(opened, answers), [opened, answers]);
  const fineTune = usePlanFineTune(rebuilt);
  const next = fineTune.plan;

  const answer = (id: string, value: unknown) => {
    const nowSeen = new Set([...seen, id]);
    setSeen(nowSeen);
    setAnswers((prev) => setOnboardingAnswer(prev, id, value, nowSeen));
    setBefore(null);
  };

  const apply = () => {
    setBefore(userDoc);
    saveUserDocument(withTrainingFrom(userDoc, next));
  };

  const undo = () => {
    if (!before) return;
    saveUserDocument(withTrainingFrom(userDoc, before));
    setBefore(null);
  };

  return (
    <div>
      <Rows>
        {questions.map((node) => (
          <FoldRow
            key={node.id}
            title={ROW_TITLE[node.id]}
            detail={answerInWords(node, answers)}
            defaultOpen={firstTime && (node.id === 'trainingPlace' || node.id === 'athleticSport')}
          >
            <Question node={node} answers={answers} onAnswer={(v) => answer(node.id, v)} />
          </FoldRow>
        ))}
      </Rows>

      <section aria-label="Your new week" className="mt-10">
        <h3 className="mf-bed-title">Your new week</h3>
        <p className="mt-1.5 text-[15px] text-ink-dim">
          {next.activePlan.splitName}, {next.activePlan.splitDays.length}{' '}
          {next.activePlan.splitDays.length === 1 ? 'workout' : 'workouts'}
        </p>
        <div className="mt-3 -mx-5">
          {next.activePlan.splitDays.map((day, i) => (
            <div key={day.id} className="pb-5">
              <div className={`relative mt-4 px-5 pt-1 pb-3 text-on-ink ${i % 2 ? 'bg-strength-alt' : 'bg-strength'}`}>
                <Crest tone={i % 2 ? 'strength-alt' : 'strength'} seed={i * 1.9 + 0.4} height={14} />
                <div className="flex items-baseline justify-between gap-3">
                  <h4 className="text-[17px] font-bold leading-snug">{day.name}</h4>
                  <span className="text-[14px] font-semibold nums shrink-0">
                    {day.dayOfWeek === undefined ? 'Any day' : WEEKDAY[day.dayOfWeek]}, {day.estimatedMinutes} min
                  </span>
                </div>
              </div>
              <p className="px-5 pt-2.5 text-[15px] text-ink-soft leading-[1.45]">
                {day.targetExerciseIds.map((id) => resolveExerciseById(id, customExercises)?.name ?? id).join(', ')}
              </p>
            </div>
          ))}
        </div>
        <h3 className="mf-bed-title mt-6">Why this plan</h3>
        <div className="mt-2">
          <PlanReasons reasons={rebuilt.activePlan.trainingReasons ?? []} />
        </div>
        {fineTune.state !== 'off' && (
          <>
            <h3 className="mf-bed-title mt-10 mb-3">Fine-tuned by Coach</h3>
            <CoachFineTune fineTune={fineTune} />
          </>
        )}
      </section>

      <button type="button" onClick={onAskAi} className="mf-press mf-chip mt-6 w-full h-12">
        Ask AI for a different week
      </button>

      <div className="sticky -bottom-5 -mx-5 -mb-5 px-5 pt-4 pb-6 bg-surface-1">
        {before ? (
          <div className="flex items-center justify-between gap-3">
            <span role="status" className="text-[16px] font-semibold text-ink">
              This is your plan now
            </span>
            <span className="flex gap-2">
              <button type="button" onClick={undo} className="mf-press mf-chip">
                Undo
              </button>
              <button type="button" onClick={onClose} className="mf-press mf-chip">
                Done
              </button>
            </span>
          </div>
        ) : (
          <button type="button" onClick={apply} className="mf-press mf-btn-white w-full h-[52px]">
            Use this plan
          </button>
        )}
      </div>
    </div>
  );
};

export const TrainingSetupSheet: React.FC<{ open: boolean; onClose: () => void; onAskAi: () => void }> = ({
  open,
  onClose,
  onAskAi,
}) => (
  <BottomSheetModal
    open={open}
    onClose={onClose}
    title="Your training"
    subtitle="Change an answer and your week changes with it"
  >
    {open && <TrainingSetup onClose={onClose} onAskAi={onAskAi} />}
  </BottomSheetModal>
);
