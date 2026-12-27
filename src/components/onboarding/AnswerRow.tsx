import React from 'react';
import { MultiChips, SingleChips } from '@/components/onboarding/AnswerChips';
import { FoldRow } from '@/components/strata/Rows';
import { HorizontalRulerDial } from '@/components/ui/HorizontalRulerDial';
import type { OnboardingAnswers, OnboardingNode } from '@/lib/onboardingEngine';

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
      {why && <p className="mt-3 text-[0.9375rem] text-ink-soft leading-[1.45]">{why}</p>}
    </>
  );
};

/** One setup answer that opens in place to change it. */
export const AnswerRow: React.FC<{
  title: string;
  node: OnboardingNode;
  answers: OnboardingAnswers;
  onAnswer: (value: unknown) => void;
  defaultOpen?: boolean;
}> = ({ title, node, answers, onAnswer, defaultOpen }) => (
  <FoldRow title={title} detail={answerInWords(node, answers)} defaultOpen={defaultOpen}>
    <Question node={node} answers={answers} onAnswer={onAnswer} />
  </FoldRow>
);
