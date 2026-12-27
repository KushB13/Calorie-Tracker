import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EmptyLayers } from '@/components/strata/EmptyLayers';
import { CoachMark } from '@/components/coach/CoachMark';
import { useTextSize } from '@/components/ui/useTextSize';
import { useFoldingList } from '@/components/ui/useFoldingList';
import type { Pour } from '@/lib/landing';
import { MOTION_MS } from '@/lib/motion';
import { MEAL_LABELS, splitIntoChannels, type MealStratum, type StrataChannel } from '@/lib/strataEngine';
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

const MEAL_KEYS = Object.keys(MEAL_LABELS);
/** A meal keeps its shape when others come and go */
const mealSeed = (key: string) => (MEAL_KEYS.indexOf(key) + 1) * 1.7;
const layerColor = (channel: StrataChannel, order: number) =>
  `var(--color-${channel}${order % 2 ? '-alt' : ''})`;

const kcalText = (n: number) => Math.round(n).toLocaleString('en-US');

export interface GhostLayer {
  title: string;
  detail: string;
  kcal: number;
  onOpen: () => void;
}

/**
 * The day as a rock face: every meal is a group of layers rising toward the dashed target line.
 * Each layer is one crest filled down to the bottom and drawn behind the layer below it, so a
 * layer that grows pushes up from inside the stack. Food for the top of the day pours in from above.
 */
export const DayFace: React.FC<{
  meals: MealStratum[];
  targetKcal: number;
  ghost?: GhostLayer | null;
  /** Foods landing right now (`useDayLanding`) */
  pours?: Pour[];
  merging?: boolean;
  className?: string;
}> = ({ meals, targetKcal, ghost, pours = [], merging = false, className = '' }) => {
  const clip = useId();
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
  const { large, textScale } = useTextSize();
  // Large words need more of the face than two short lines, so Coach's layer is as tall as they are
  const ghostWords = useRef<HTMLSpanElement | null>(null);
  const [wordsPx, setWordsPx] = useState(0);
  useLayoutEffect(() => {
    setWordsPx(large && ghostWords.current ? ghostWords.current.offsetHeight + 24 : 0);
  }, [large, textScale, heightPx, ghost?.title, ghost?.detail]);
  const minGhostPx = Math.max(MIN_GHOST_PX, wordsPx);
  const headroom = large ? (26 * textScale) / px : HEADROOM;

  const settled = useRef(false);
  useEffect(() => {
    settled.current = true;
  }, []);

  const eaten = meals.length ? meals[meals.length - 1].topKcal : 0;
  const target = Math.max(1, targetKcal);
  const roomy = (FACE - headroom) / Math.max(target, eaten + (ghost ? ghost.kcal * 0.4 : 0));
  const scale =
    large && ghost && eaten > 0
      ? Math.min(roomy, Math.max(FACE * 0.3, FACE - headroom - minGhostPx / px) / eaten)
      : roomy;
  const yOf = (kcal: number) => FACE - kcal * scale;
  const crestOf = (seed: number, kcal: number) =>
    crestPoints(seed, Math.min(1, (kcal * scale) / 14));

  const layers = useMemo(
    () =>
      meals.flatMap((meal, m) =>
        meal.layers.map((layer, i) => ({
          ...layer,
          id: layer.key,
          mealKey: meal.key,
          base: layer.topKcal - layer.kcal,
          seed: mealSeed(meal.key) + i * 0.55,
          color: layerColor(layer.channel, m),
        }))
      ),
    [meals]
  );
  const folding = useFoldingList(layers, '', MOTION_MS.data);

  // Only what lands on top of the day comes in from above. Under other meals, the layer grows
  // from where it is and lifts them.
  const topMeal = meals[meals.length - 1];
  const slabs = topMeal ? pours.filter((p) => p.mealKey === topMeal.key) : [];
  const waiting = !merging && slabs.some((p) => p.newMeal) ? topMeal?.key : undefined;
  let slabTop = topMeal?.topKcal ?? 0;
  const placedSlabs = [...slabs]
    .reverse()
    .map((pour) => {
      const channels = splitIntoChannels(pour.items);
      const base = slabTop - channels.reduce((sum, c) => sum + c.kcal, 0);
      slabTop = base;
      return { pour, channels, base };
    })
    .reverse();

  // The dotted layer fades where it is, and a new one comes once the day is still
  const lastGhost = useRef<{ ghost: GhostLayer; bottom: number; height: number } | null>(null);
  useEffect(() => {
    if (ghost) lastGhost.current = { ghost, bottom: ghostBottom, height: ghostHeight };
  });
  const ghostBottom = yOf(eaten);
  const ghostHeight = ghost ? Math.max(minGhostPx / px, ghost.kcal * scale) : 0;
  const dotted = ghost ? { ghost, bottom: ghostBottom, height: ghostHeight } : lastGhost.current;
  const ghostKey = dotted && `${dotted.ghost.title} ${dotted.ghost.kcal}`;
  const ghostCrest = dotted
    ? crestPoints(4.2, 0.8).map(([x, y]) => [x, y - dotted.height] as const)
    : [];
  const ghostEntry = { '--stagger': '320ms' } as React.CSSProperties;

  const over = eaten > target;
  const summary = meals.length
    ? `${meals.map((m) => `${m.label} ${kcalText(m.kcal)}`).join(', ')}. ${kcalText(eaten)} of ${kcalText(targetKcal)} calories.`
    : `Nothing logged yet. Target ${kcalText(targetKcal)} calories.`;

  let staying = 0;
  const drawn = folding.shown.map((layer) => {
    const closing = folding.isClosing(layer.id);
    if (!closing) staying = layer.topKcal;
    // A deleted layer thins out into the one below it
    return { ...layer, y: closing ? yOf(staying) + 16 : yOf(layer.topKcal) };
  });

  return (
    <div ref={faceRef} className={`relative overflow-hidden ${className}`}>
      <svg
        role="img"
        aria-label={`Meals as layers: ${summary}`}
        viewBox={`0 0 ${STRATA_WIDTH} ${FACE}`}
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        {dotted && (
          <g
            key={ghostKey}
            className="mf-settle"
            style={{ transform: `translateY(${dotted.bottom.toFixed(2)}px)`, opacity: ghost ? 1 : 0 }}
          >
            <path
              className="mf-settle-in"
              d={between(ghostCrest, [
                [0, 14],
                [STRATA_WIDTH, 14],
              ])}
              fill="var(--color-ink)"
              fillOpacity="0.08"
              style={ghostEntry}
            />
            <path
              className="mf-settle-in"
              d={smoothLine(ghostCrest)}
              fill="none"
              stroke="var(--color-ink-dim)"
              strokeWidth="1.75"
              strokeDasharray="6 6"
              vectorEffect="non-scaling-stroke"
              style={ghostEntry}
            />
          </g>
        )}
        {[...drawn].reverse().map((layer, i) => (
          <path
            key={layer.key}
            data-layer={layer.key}
            className="mf-pour mf-settle"
            d={filledBelow(crestOf(layer.seed, layer.kcal), FACE + 20)}
            fill={layer.color}
            style={
              {
                transform: `translateY(${layer.y.toFixed(2)}px)`,
                visibility: layer.mealKey === waiting ? 'hidden' : undefined,
                '--spread': 1,
                '--from': `${(settled.current ? yOf(layer.base) : FACE + 10).toFixed(2)}px`,
                '--stagger': settled.current ? '0ms' : `${(drawn.length - 1 - i) * 40}ms`,
              } as React.CSSProperties
            }
          />
        ))}
        {placedSlabs.map(({ pour, channels, base }, n) => {
          const below = drawn.filter((l) => !folding.isClosing(l.id) && l.mealKey !== topMeal.key).pop();
          const first = n === 0 && pour.newMeal;
          let kcal = 0;
          const crests = channels.map((c, i) => {
            kcal += c.kcal;
            return crestOf(mealSeed(pour.mealKey) + (i + n * 3) * 0.55, c.kcal).map(
              ([x, y]) => [x, y - kcal * scale] as const
            );
          });
          const floor = first
            ? below
              ? crestOf(below.seed, below.kcal)
              : crestPoints(0, 0).map(([x]) => [x, 20] as const)
            : crestOf(mealSeed(pour.mealKey) + n * 1.65 - 0.55, channels[0]?.kcal ?? 0);
          const bands = channels.map((c, i) => (
            <path
              key={c.channel}
              d={between(crests[i], i ? crests[i - 1] : floor)}
              fill={layerColor(c.channel, meals.length - 1)}
            />
          ));
          const clipId = `${clip}-${n}`;
          return (
            <g
              key={pour.key}
              data-pour={pour.solidify ? 'solidify' : 'pour'}
              className={`mf-settle ${pour.solidify ? '' : 'mf-pour'}`}
              style={
                {
                  transform: `translateY(${yOf(base).toFixed(2)}px)`,
                  transformOrigin: '50% 0',
                  opacity: merging ? 0 : 1,
                  '--from': '-12px',
                } as React.CSSProperties
              }
            >
              {pour.solidify && crests.length > 0 ? (
                <>
                  <clipPath id={clipId}>
                    <path d={between(crests[crests.length - 1], floor)} />
                  </clipPath>
                  <g clipPath={`url(#${clipId})`}>
                    <g className="mf-solidify [transform-box:fill-box]">{bands}</g>
                  </g>
                </>
              ) : (
                bands
              )}
            </g>
          );
        })}
        <path
          d={`M0 0 H${STRATA_WIDTH}`}
          className="mf-settle"
          stroke={over ? 'var(--color-on-ink)' : 'var(--color-ink)'}
          strokeOpacity={over ? 0.75 : 0.55}
          strokeWidth="1.75"
          strokeDasharray="2 7"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          style={{ transform: `translateY(${yOf(target).toFixed(1)}px)` }}
        />
      </svg>

      <div
        className={`mf-settle absolute right-5 top-0 text-[0.8125rem] font-semibold nums ${
          over && !large ? 'text-on-ink' : 'text-ink-dim'
        }`}
        style={{ transform: `translateY(${(large ? 0 : yOf(target) * px + (over ? 4 : -23)).toFixed(1)}px)` }}
      >
        {kcalText(targetKcal)} target
      </div>

      {meals.length === 0 && !ghost && (
        <div className="absolute inset-x-0 bottom-0 h-1/2">
          <EmptyLayers />
          <p className="absolute inset-x-5 bottom-full pb-1 text-[0.9375rem] leading-snug text-ink-dim">
            Your first food becomes the bottom layer.
          </p>
        </div>
      )}

      {meals.map((meal) =>
        meal.kcal * scale * px < MIN_LABEL_PX * textScale ? null : (
          <div
            key={meal.key}
            aria-hidden="true"
            className="mf-settle absolute inset-x-5 top-0 h-[1.25rem] flex justify-between text-[0.9375rem] leading-[1.25rem] font-bold text-on-ink nums"
            style={{
              transform: `translateY(${(yOf(meal.baseKcal + meal.kcal / 2) * px - 9 * textScale).toFixed(1)}px)`,
            }}
          >
            <span className="mf-settle-in" style={{ '--stagger': '420ms' } as React.CSSProperties}>
              {meal.label}
            </span>
            <span className="mf-settle-in" style={{ '--stagger': '420ms' } as React.CSSProperties}>
              {kcalText(meal.kcal)}
            </span>
          </div>
        )
      )}

      {dotted && (
        <div
          key={`${ghostKey} words`}
          inert={!ghost}
          className="mf-settle absolute inset-x-0 top-0"
          style={{
            transform: `translateY(${((dotted.bottom - dotted.height) * px).toFixed(1)}px)`,
            opacity: ghost ? 1 : 0,
          }}
        >
          <button
            type="button"
            onClick={dotted.ghost.onOpen}
            aria-label={`Coach suggests ${dotted.ghost.title}, ${dotted.ghost.detail}`}
            className="mf-settle-in w-full px-5 flex items-center gap-3.5 text-left text-ink cursor-pointer"
            style={{ height: dotted.height * px, '--stagger': '420ms' } as React.CSSProperties}
          >
            <CoachMark className="w-[26px] h-[26px] shrink-0" />
            <span ref={ghostWords} className="min-w-0">
              <span className="block text-[1rem] leading-[1.3125rem] font-semibold truncate">{dotted.ghost.title}</span>
              <span className="block text-[0.875rem] leading-[1.25rem] text-ink-dim nums truncate">{dotted.ghost.detail}</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
