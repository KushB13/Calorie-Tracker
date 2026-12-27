import React from 'react';
import { RIR_BLOCK_TAPER } from '@/lib/fitnessEngine';
import { STRATA_WIDTH, filledBelow } from '@/lib/strataShapes';

const HEIGHT = 130;
const TOPS = [62, 40, 18];
/** The drawing grows with the words on it */
const rem = (px: number) => `${px / 16}rem`;

/** The planned climb: every week you leave fewer reps in reserve. The same for every exercise. */
export const TrainingBlock: React.FC = () => {
  const third = STRATA_WIDTH / RIR_BLOCK_TAPER.length;
  const crest = [
    [0, TOPS[0] + 6],
    ...TOPS.map((y, i) => [third * (i + 0.5), y] as const),
    [STRATA_WIDTH, TOPS[2] - 8],
  ] as const;
  return (
    <div className="relative" style={{ height: rem(HEIGHT + 40) }}>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${STRATA_WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full"
        style={{ height: rem(HEIGHT) }}
      >
        <path d={filledBelow(crest, HEIGHT)} fill="var(--color-strength)" />
      </svg>
      <ol className="absolute inset-0 grid grid-cols-3">
        {RIR_BLOCK_TAPER.map((rir, i) => (
          <li key={rir} data-testid="block-week" className="relative text-center">
            <span
              className="absolute inset-x-0 text-[0.875rem] font-semibold text-ink"
              style={{ top: rem(TOPS[i] + 8) }}
            >
              Week {i + 1}
            </span>
            <span className="absolute inset-x-1 bottom-3 text-on-ink" aria-label={`Stop ${rir} ${rir === 1 ? 'rep' : 'reps'} early`}>
              <span className="block text-[clamp(24px,1.5rem,9.2308*var(--frame-vw))] leading-none font-extrabold nums">{rir}</span>
              <span className="block mt-1 text-[0.75rem] font-semibold leading-tight">
                {rir === 1 ? 'rep' : 'reps'} early
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};
