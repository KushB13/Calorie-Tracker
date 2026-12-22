import React from 'react';
import { STRATA_WIDTH, crestPoints, filledBelow } from '@/lib/strataShapes';
import type { OnboardingStage } from '@/lib/onboardingEngine';

/** Bottom to top, the order the plan is built in */
const STAGES: { id: OnboardingStage; name: string; channel: 'carbs' | 'fat' | 'protein' }[] = [
  { id: 'basics', name: 'You', channel: 'carbs' },
  { id: 'goal', name: 'Your goal', channel: 'fat' },
  { id: 'program', name: 'Your plan', channel: 'protein' },
];

export const STAGE_COLOR: Record<OnboardingStage, string> = {
  basics: 'var(--color-carbs)',
  goal: 'var(--color-fat)',
  program: 'var(--color-protein)',
};

const shifted = (seed: number, y: number, roughness: number, depth: number) =>
  filledBelow(crestPoints(seed, roughness).map(([x, dy]) => [x, y + dy] as const), depth);

/** The three parts of setup as three layers. Parts you have reached are filled in. */
export const SetupLayers: React.FC<{ stage: OnboardingStage }> = ({ stage }) => {
  const current = STAGES.findIndex((s) => s.id === stage);
  return (
    <div className="relative h-[246px]" role="list" aria-label="Setup, in three parts">
      {[...STAGES].reverse().map((s) => {
        const i = STAGES.indexOf(s);
        const reached = i <= current;
        return (
          <div
            key={s.id}
            role="listitem"
            aria-current={i === current ? 'step' : undefined}
            className="absolute inset-x-0 bottom-0"
            style={{ height: 82 * (i + 1) }}
          >
            <svg
              aria-hidden="true"
              viewBox={`0 0 ${STRATA_WIDTH} ${82 * (i + 1)}`}
              preserveAspectRatio="none"
              className={`absolute inset-x-0 top-[-12px] w-full h-[calc(100%+12px)] ${reached ? 'mf-layer-pour' : ''}`}
              style={{ '--stagger': `${i * 90}ms` } as React.CSSProperties}
            >
              <path
                d={shifted(1.1 + i * 1.6, 12, 1.3, 82 * (i + 1) + 20)}
                fill={reached ? `var(--color-${s.channel})` : `var(--color-surface-${i === 2 ? 3 : 2})`}
              />
            </svg>
            <div
              className={`relative px-5 pt-6 text-[22px] font-[750] tracking-[-0.02em] [font-stretch:114%] ${
                reached ? 'text-on-ink' : 'text-ink-dim'
              }`}
            >
              {s.name}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/** Thickness of one finished part */
const PART = 11;
const PROGRESS_HEIGHT = PART * 3 + 8;

/** How far along setup is: every answer adds a little to the layer of the part you are in. */
export const SetupProgress: React.FC<{ done: Record<OnboardingStage, number> }> = ({ done }) => {
  const total = Math.round((STAGES.reduce((sum, s) => sum + done[s.id], 0) / STAGES.length) * 100);
  let top = PROGRESS_HEIGHT;
  const layers = STAGES.map((s, i) => {
    top -= done[s.id] * PART;
    return { ...s, i, y: done[s.id] > 0 ? top : PROGRESS_HEIGHT + 8 };
  }).reverse();
  return (
    <div
      role="progressbar"
      aria-label="Setup"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={total}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${STRATA_WIDTH} ${PROGRESS_HEIGHT}`}
        preserveAspectRatio="none"
        className="block w-full"
        style={{ height: PROGRESS_HEIGHT }}
      >
        {layers.map(({ id, channel, i, y }) => (
          <path
            key={id}
            d={shifted(0.6 + i * 1.3, 0, 0.55, PROGRESS_HEIGHT)}
            fill={`var(--color-${channel})`}
            style={{
              transform: `translateY(${y}px)`,
              transition: 'transform var(--dur-data) var(--ease-data-flow)',
            }}
          />
        ))}
      </svg>
    </div>
  );
};
