import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CoachMark } from '@/components/coach/CoachMark';
import type { MealStratum } from '@/lib/strataEngine';
import {
  STRATA_WIDTH,
  between,
  crestPoints,
  filledBelow,
  smoothLine,
} from '@/lib/strataShapes';

/** Drawing units from the bottom of the face to its top. The drawing stretches to fit. */
const FACE = 400;
/** Room above the target for its label and for the highest crest */
const HEADROOM = 34;
/** A meal thinner than this many pixels has no room for its name */
const MIN_LABEL_PX = 24;
/** Two lines of text need this much room on the dotted layer */
const MIN_GHOST_PX = 60;

const kcalText = (n: number) => Math.round(n).toLocaleString('en-US');

export interface GhostLayer {
  title: string;
  detail: string;
  kcal: number;
  onOpen: () => void;
}

/**
 * The day as a rock face: every meal is a group of layers rising toward the dashed target line.
 * Each layer is one crest filled down to the bottom and drawn behind the layer below it, so when
 * food is added the new layer pushes up from inside the stack and the ones above it shift.
 */
export const DayFace: React.FC<{
  meals: MealStratum[];
  targetKcal: number;
  ghost?: GhostLayer | null;
  className?: string;
}> = ({ meals, targetKcal, ghost, className = '' }) => {
  const faceRef = useRef<HTMLDivElement | null>(null);
  const [heightPx, setHeightPx] = useState(340);
  useLayoutEffect(() => {
    const el = faceRef.current;
    if (!el) return;
    const measure = () => setHeightPx(el.clientHeight || 340);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const px = heightPx / FACE;

  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);

  const eaten = meals.length ? meals[meals.length - 1].topKcal : 0;
  const target = Math.max(1, targetKcal);
  const scale = (FACE - HEADROOM) / Math.max(target, eaten + (ghost ? ghost.kcal * 0.4 : 0));
  const yOf = (kcal: number) => FACE - kcal * scale;

  const layers = useMemo(
    () =>
      meals.flatMap((meal, m) =>
        meal.layers.map((layer, i) => ({
          ...layer,
          base: layer.topKcal - layer.kcal,
          seed: m * 1.7 + i * 0.55,
          color: `var(--color-${layer.channel}${m % 2 ? '-alt' : ''})`,
        }))
      ),
    [meals]
  );

  const ghostBottom = yOf(eaten);
  const ghostHeight = ghost ? Math.max(MIN_GHOST_PX / px, ghost.kcal * scale) : 0;
  const summary = meals.length
    ? `${meals.map((m) => `${m.label} ${kcalText(m.kcal)}`).join(', ')}. ${kcalText(eaten)} of ${kcalText(targetKcal)} calories.`
    : `Nothing logged yet. Target ${kcalText(targetKcal)} calories.`;

  return (
    <div ref={faceRef} className={`relative overflow-hidden ${className}`}>
      <svg
        role="img"
        aria-label={`Meals as layers: ${summary}`}
        viewBox={`0 0 ${STRATA_WIDTH} ${FACE}`}
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        {ghost && (
          <path
            className="mf-ghost-in"
            d={between(
              crestPoints(4.2, 0.8).map(([x, y]) => [x, y + ghostBottom - ghostHeight] as const),
              [
                [0, ghostBottom + 14],
                [STRATA_WIDTH, ghostBottom + 14],
              ]
            )}
            fill="var(--color-ink)"
            fillOpacity="0.08"
            style={{ '--stagger': '520ms' } as React.CSSProperties}
          />
        )}
        {ghost && (
          <path
            className="mf-ghost-in"
            d={smoothLine(crestPoints(4.2, 0.8).map(([x, y]) => [x, y + ghostBottom - ghostHeight] as const))}
            fill="none"
            stroke="var(--color-ink-dim)"
            strokeWidth="1.75"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
            style={{ '--stagger': '520ms' } as React.CSSProperties}
          />
        )}
        {[...layers].reverse().map((layer, i) => (
          <path
            key={layer.key}
            className="mf-layer-pour"
            d={filledBelow(crestPoints(layer.seed, Math.min(1, (layer.kcal * scale) / 14)), FACE + 20)}
            fill={layer.color}
            style={
              {
                transform: `translateY(${yOf(layer.topKcal).toFixed(2)}px)`,
                transition: 'transform var(--dur-data) var(--ease-data-flow)',
                '--from': `${(settled.current ? yOf(layer.base) : FACE + 10).toFixed(2)}px`,
                '--stagger': settled.current ? '0ms' : `${(layers.length - 1 - i) * 40}ms`,
              } as React.CSSProperties
            }
          />
        ))}
        <path
          d={`M0 ${yOf(target).toFixed(1)} H${STRATA_WIDTH}`}
          stroke={eaten > target ? 'var(--color-on-ink)' : 'var(--color-ink)'}
          strokeOpacity={eaten > target ? 0.75 : 0.55}
          strokeWidth="1.75"
          strokeDasharray="2 7"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div
        className={`absolute right-5 text-[13px] font-semibold nums ${
          eaten > target ? 'text-on-ink' : 'text-ink-dim'
        }`}
        style={{ top: yOf(target) * px + (eaten > target ? 4 : -23) }}
      >
        {kcalText(targetKcal)} target
      </div>

      {meals.map((meal) =>
        meal.kcal * scale * px < MIN_LABEL_PX ? null : (
          <div
            key={meal.key}
            aria-hidden="true"
            className="absolute inset-x-5 top-0 h-5 flex justify-between text-[15px] leading-5 font-bold text-on-ink nums"
            style={{
              transform: `translateY(${(yOf(meal.baseKcal + meal.kcal / 2) * px - 9).toFixed(1)}px)`,
              transition: 'transform var(--dur-data) var(--ease-data-flow)',
            }}
          >
            <span className="mf-ghost-in" style={{ '--stagger': '420ms' } as React.CSSProperties}>
              {meal.label}
            </span>
            <span className="mf-ghost-in" style={{ '--stagger': '420ms' } as React.CSSProperties}>
              {kcalText(meal.kcal)}
            </span>
          </div>
        )
      )}

      {ghost && (
        <button
          type="button"
          onClick={ghost.onOpen}
          aria-label={`Coach suggests ${ghost.title}, ${ghost.detail}`}
          className="mf-ghost-in absolute inset-x-0 px-5 flex items-center gap-3.5 text-left text-ink cursor-pointer"
          style={
            {
              top: (ghostBottom - ghostHeight) * px,
              height: ghostHeight * px,
              '--stagger': '620ms',
            } as React.CSSProperties
          }
        >
          <CoachMark className="w-[26px] h-[26px] shrink-0" />
          <span className="min-w-0">
            <span className="block text-[16px] leading-[21px] font-semibold truncate">{ghost.title}</span>
            <span className="block text-[14px] leading-5 text-ink-dim nums truncate">{ghost.detail}</span>
          </span>
        </button>
      )}
    </div>
  );
};
