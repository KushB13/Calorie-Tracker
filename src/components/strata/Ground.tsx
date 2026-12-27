import React, { useId } from 'react';
import { STRATA_WIDTH, crestPoints, filledBelow } from '@/lib/strataShapes';

/** Ground tones from just under the day's layers down to bedrock (docs/design.md). */
export type GroundTone = 'canvas' | 'surface-2' | 'surface-1' | 'canvas-alt' | 'deep';

/** Tones used by single rows: the choices in setup, and the chosen one */
export type RowTone = 'surface-3' | 'surface-inset' | 'ink';

/** Data layers that also stand as whole rows, such as exercises and finished sets. */
export type LayerTone = 'strength' | 'strength-alt' | 'trend' | 'water';

const TONE_CLASS: Record<GroundTone, string> = {
  canvas: 'bg-canvas',
  'surface-2': 'bg-surface-2',
  'surface-1': 'bg-surface-1',
  'canvas-alt': 'bg-canvas-alt',
  deep: 'bg-deep',
};

const CREST_HEIGHT = 18;

/** The wavy top edge of a layer of ground. Sits above its parent, so the parent must be relative. */
export const Crest: React.FC<{ tone: GroundTone | RowTone | LayerTone; seed?: number; height?: number }> = ({
  tone,
  seed = 1,
  height = CREST_HEIGHT,
}) => (
  <svg
    aria-hidden="true"
    viewBox={`0 0 ${STRATA_WIDTH} ${CREST_HEIGHT}`}
    preserveAspectRatio="none"
    className="pointer-events-none absolute inset-x-0 bottom-full block w-full"
    style={{ height, marginBottom: -1 }}
  >
    <path
      d={filledBelow(
        crestPoints(seed).map(([x, y]) => [x, y + CREST_HEIGHT / 2] as const),
        CREST_HEIGHT + 1
      )}
      fill={`var(--color-${tone})`}
      style={{ transition: 'fill var(--dur-tap) var(--ease-out-snappy)' }}
    />
  </svg>
);

/**
 * One layer of ground: a full-width section with a wavy top edge. Sections go from lighter to
 * darker down the screen, so scrolling feels like going deeper. This replaces cards.
 */
export const Ground: React.FC<{
  tone: GroundTone;
  /** Changes the shape of the top edge */
  seed?: number;
  title?: string;
  /** Read out instead of the title, or when there is none */
  label?: string;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  /** The last layer on a screen fills the rest of it */
  last?: boolean;
  /** Lets drawings touch both edges of the screen */
  bleed?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ tone, seed = 1, title, label, subtitle, action, last, bleed, className = '', children }) => {
  const id = useId();
  return (
    <section
      aria-label={label}
      aria-labelledby={!label && title ? id : undefined}
      className={`relative ${TONE_CLASS[tone]} pt-6 ${last ? 'flex-1 pb-10' : 'pb-11'} ${className}`}
    >
      <Crest tone={tone} seed={seed} />
      {(title || action) && (
        <div className="px-5 mb-4 flex items-center justify-between gap-3 min-h-10 big:flex-wrap">
          <div className="min-w-0">
            {title && (
              <h2 id={id} className="mf-bed-title">
                {title}
              </h2>
            )}
            {subtitle && <p className="mt-1 text-[0.875rem] leading-snug text-ink-dim">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={bleed ? '' : 'px-5'}>{children}</div>
    </section>
  );
};
