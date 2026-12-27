import React, { useMemo, useState } from 'react';
import { AnswerRow } from '@/components/onboarding/AnswerRow';
import { Row, Rows } from '@/components/strata/Rows';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { setOnboardingAnswer } from '@/lib/onboardingEngine';
import {
  foodAnswersFromDoc,
  foodQuestions,
  rebuildNumbers,
  targetNumbers,
  withNumbersFrom,
} from '@/lib/planExplanation';
import { useAppStore } from '@/store/useAppStore';
import type { UserDocument } from '@/types';

const ROW_TITLE: Record<string, string> = {
  dailyStepBracket: 'A normal day',
  exerciseFrequency: 'How often you exercise',
  weeklyCardioMinutes: 'Cardio in a week',
  cardioExperience: 'Cardio experience',
  proteinPreference: 'Protein',
  carbFatRatio: 'Carbs or fat',
  calorieFloorPreference: 'The least you want to eat',
  calorieCycling: 'Training days',
  mealsPerDay: 'Meals a day',
  primaryChallenge: 'Hardest part',
  periWorkoutFueling: 'Carbs around training',
  hydrationBaseline: 'Water',
  neatGranularFocus: 'Walking more',
  weighInFrequency: 'Weigh-ins',
};

/** The answers behind the food numbers. Nothing is saved until asked, and it can be undone. */
const FoodSetup: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);
  // Compared with the plan as it was on opening, so saving doesn't move the numbers twice
  const [opened] = useState(userDoc);
  const [answers, setAnswers] = useState(() => foodAnswersFromDoc(userDoc));
  const [before, setBefore] = useState<UserDocument | null>(null);

  const next = useMemo(() => rebuildNumbers(opened, answers), [opened, answers]);
  const old = targetNumbers(opened);

  const answer = (id: string, value: unknown) => {
    setAnswers((prev) => setOnboardingAnswer(prev, id, value, new Set(Object.keys(prev))));
    setBefore(null);
  };

  return (
    <div>
      <Rows>
        {foodQuestions(answers).map((node) => (
          <AnswerRow
            key={node.id}
            title={ROW_TITLE[node.id]}
            node={node}
            answers={answers}
            onAnswer={(v) => answer(node.id, v)}
          />
        ))}
      </Rows>

      <section aria-label="Your new numbers" className="mt-10">
        <h3 className="mf-bed-title mb-2">Your new numbers</h3>
        <Rows>
          {targetNumbers(next).map((n, i) => (
            <Row
              key={n.title}
              title={n.title}
              detail={n.value === old[i].value ? 'The same as before' : `It was ${old[i].value}`}
              value={<span className="whitespace-nowrap">{n.value}</span>}
            />
          ))}
        </Rows>
        <p className="mt-4 text-[0.9375rem] text-ink-dim leading-[1.45]">
          Meals a day and the hardest part change the meals Coach suggests on Today.
        </p>
      </section>

      <div className="sticky -bottom-5 -mx-5 -mb-5 px-5 pt-4 pb-6 bg-surface-1">
        {before ? (
          <div className="flex items-center justify-between gap-3">
            <span role="status" className="text-[1rem] font-semibold text-ink">
              These are your numbers now
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  saveUserDocument(withNumbersFrom(userDoc, before));
                  setBefore(null);
                }}
                className="mf-press mf-chip"
              >
                Undo
              </button>
              <button type="button" onClick={onClose} className="mf-press mf-chip">
                Done
              </button>
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setBefore(userDoc);
              saveUserDocument(withNumbersFrom(userDoc, next));
            }}
            className="mf-press mf-btn-white w-full min-h-[52px]"
          >
            Use these numbers
          </button>
        )}
      </div>
    </div>
  );
};

export const FoodSetupSheet: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <BottomSheetModal
    open={open}
    onClose={onClose}
    title="Your food"
    subtitle="Change an answer and see what it does to your numbers"
  >
    {open && <FoodSetup onClose={onClose} />}
  </BottomSheetModal>
);
