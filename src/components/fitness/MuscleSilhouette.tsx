import React from 'react';
import type { MuscleGroup } from '@/types';

/** Muscles drawn on the back view; every other muscle uses the front view. */
const BACK_VIEW_MUSCLES = new Set<MuscleGroup>([
  'back',
  'triceps',
  'glutes',
  'hamstrings',
  'calves',
]);

const BODY = 'var(--color-hairline)';
const REGION = 'var(--color-surface-3)';
const HIGHLIGHT = 'var(--color-calories)';

type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number };

const rect = (x: number, y: number, w: number, h: number, r = 2): Shape => ({ kind: 'rect', x, y, w, h, r });
const ellipse = (cx: number, cy: number, rx: number, ry: number): Shape => ({ kind: 'ellipse', cx, cy, rx, ry });

// Left/right pairs on a 56 × 68 canvas, centred on x = 28.
const DELTS = [ellipse(17.5, 15.5, 3.6, 3.4), ellipse(38.5, 15.5, 3.6, 3.4)];
const UPPER_ARMS = [rect(12.6, 18.5, 4.6, 10.5), rect(38.8, 18.5, 4.6, 10.5)];
const FOREARMS = [rect(11.4, 30, 4.6, 10.5), rect(40, 30, 4.6, 10.5)];
const THIGHS = [rect(19.6, 44.5, 7.6, 11), rect(28.8, 44.5, 7.6, 11)];
const LOWER_LEGS = [rect(20.4, 56.5, 6, 10), rect(29.6, 56.5, 6, 10)];

/** Regions per view: which muscle each shape belongs to. */
const FRONT_REGIONS: [MuscleGroup, Shape[]][] = [
  ['shoulders', DELTS],
  ['chest', [rect(20.2, 15, 7.3, 7.5), rect(28.5, 15, 7.3, 7.5)]],
  ['core', [rect(22, 23.5, 12, 13.5)]],
  ['biceps', UPPER_ARMS],
  ['forearms', FOREARMS],
  ['quads', THIGHS],
  ['calves', LOWER_LEGS],
];

const BACK_REGIONS: [MuscleGroup, Shape[]][] = [
  ['shoulders', DELTS],
  ['back', [rect(20.2, 15, 15.6, 17, 3)]],
  ['triceps', UPPER_ARMS],
  ['forearms', FOREARMS],
  ['glutes', [ellipse(24, 40.5, 4.4, 3.6), ellipse(32, 40.5, 4.4, 3.6)]],
  ['hamstrings', THIGHS],
  ['calves', LOWER_LEGS],
];

function renderShape(shape: Shape, fill: string, key: string) {
  return shape.kind === 'rect' ? (
    <rect key={key} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.r} fill={fill} />
  ) : (
    <ellipse key={key} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} fill={fill} />
  );
}

/**
 * Simplified anatomical body silhouette (56 × 68px) with one muscle group highlighted
 * in sky blue. Back-of-body muscles switch to a back view.
 */
export const MuscleSilhouette: React.FC<{ muscle: MuscleGroup; className?: string }> = ({
  muscle,
  className,
}) => {
  const regions = BACK_VIEW_MUSCLES.has(muscle) ? BACK_REGIONS : FRONT_REGIONS;
  return (
    <svg
      aria-hidden="true"
      width={56}
      height={68}
      viewBox="0 0 56 68"
      className={className}
      data-muscle={muscle}
    >
      {/* Body outline: head, neck, torso, hips, hands */}
      <circle cx={28} cy={6} r={4.6} fill={BODY} />
      <rect x={26} y={10} width={4} height={3.5} fill={BODY} />
      <rect x={19} y={12.5} width={18} height={26} rx={4} fill={BODY} />
      <rect x={19.2} y={36.5} width={17.6} height={8.5} rx={3} fill={BODY} />
      <circle cx={13.7} cy={42.5} r={2} fill={BODY} />
      <circle cx={42.3} cy={42.5} r={2} fill={BODY} />
      {regions.map(([group, shapes]) =>
        shapes.map((shape, i) =>
          renderShape(shape, group === muscle ? HIGHLIGHT : REGION, `${group}-${i}`)
        )
      )}
    </svg>
  );
};
