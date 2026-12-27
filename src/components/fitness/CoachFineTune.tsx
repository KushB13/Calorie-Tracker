import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StackingMark } from '@/components/ui/StackingLayers';
import { PlanReasons } from '@/components/fitness/PlanReasons';
import type { PlanRefinement } from '@/lib/planRefinement';
import { isGeminiChannelConfigured, refinePlanWithAi } from '@/services/aiService';
import type { UserDocument } from '@/types';

/** `off` means live AI isn't available, so nothing about it is shown. */
type State = 'off' | 'ready' | 'loading' | 'done' | 'failed';

export interface PlanFineTune {
  /** The plan to show and save: with Coach's changes, or without */
  plan: UserDocument;
  state: State;
  refinement: PlanRefinement | null;
  using: boolean;
  setUsing: (using: boolean) => void;
  start: () => Promise<void>;
}

/** Lets the AI go over a plan the app has built. A plan with other answers starts over. */
export function usePlanFineTune(base: UserDocument): PlanFineTune {
  const [result, setResult] = useState<{ base: UserDocument; state: State; refinement: PlanRefinement | null }>();
  const [using, setUsing] = useState(true);
  const latest = useRef<UserDocument | null>(base);
  useEffect(() => {
    latest.current = base;
    return () => {
      latest.current = null;
    };
  }, [base]);

  const start = useCallback(async () => {
    if (!isGeminiChannelConfigured('intelligence')) return;
    setUsing(true);
    setResult({ base, state: 'loading', refinement: null });
    const { refinement } = await refinePlanWithAi(base);
    // An answer about a plan that has changed since is no use
    if (latest.current !== base) return;
    setResult({ base, state: refinement ? 'done' : 'failed', refinement });
  }, [base]);

  const current = result?.base === base ? result : undefined;
  const refinement = current?.refinement ?? null;
  return {
    plan: refinement && using ? refinement.doc : base,
    state: !isGeminiChannelConfigured('intelligence') ? 'off' : (current?.state ?? 'ready'),
    refinement,
    using,
    setUsing,
    start,
  };
}

const NOTE = 'text-[0.9375rem] text-ink-soft leading-[1.45]';

/** What the AI changed and why, with a way to go back to the app's own plan. */
export const CoachFineTune: React.FC<{ fineTune: PlanFineTune }> = ({ fineTune }) => {
  const { state, refinement, using, setUsing, start } = fineTune;
  if (state === 'off') return null;

  if (state === 'loading') {
    return (
      <p role="status" className={NOTE}>
        <StackingMark className="w-4 mr-2 align-middle" />
        Coach is reading your answers. You don’t have to wait, your plan is ready either way.
      </p>
    );
  }

  if (state === 'done' && refinement) {
    return (
      <div role="status">
        {refinement.changes.length === 0 ? (
          <p className={NOTE}>Coach kept every exercise. The plan already fits you.</p>
        ) : using ? (
          <PlanReasons reasons={refinement.changes} />
        ) : (
          <p className={NOTE}>You’re keeping the plan without Coach’s changes.</p>
        )}
        {refinement.changes.length > 0 && (
          <button type="button" onClick={() => setUsing(!using)} className="mf-press mf-chip mt-4 min-h-11">
            {using ? 'Keep the plan without these' : 'Use Coach’s changes'}
          </button>
        )}
        {using && refinement.tips.length > 0 && (
          <>
            <h3 className="mt-7 text-[1.0625rem] font-bold leading-snug">Tips for you</h3>
            <div className="mt-1">
              <PlanReasons reasons={refinement.tips} />
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      <p role={state === 'failed' ? 'status' : undefined} className={NOTE}>
        {state === 'failed'
          ? 'Coach couldn’t add anything this time. Your plan still uses all your answers.'
          : 'AI can look over this week with your answers and suggest a few swaps and tips.'}
      </p>
      <button type="button" onClick={() => void start()} className="mf-press mf-chip mt-3 min-h-11">
        {state === 'failed' ? 'Try again' : 'Let Coach fine-tune it'}
      </button>
    </div>
  );
};
