import React, { useMemo } from 'react';
import { Crest } from '@/components/strata/Ground';
import { GoldVein } from '@/components/strata/GoldVein';
import { recordWords, summarizeWorkout } from '@/lib/workoutSummary';
import { useAppStore } from '@/store/useAppStore';
import { formatVolume } from '@/utils/units';
import type { UnitSystem, WorkoutSession } from '@/types';

/** All layers together get about this much room, so the numbers stay on the first screen */
const STACK_PX = 280;
const MIN_LAYER_PX = 36;
const MAX_SET_PX = 16;
/** The last layer has started by now, and the last number soon after. All done in under two seconds */
const LAYERS_MS = 450;

const stagger = (ms: number) => ({ '--stagger': `${ms}ms` }) as React.CSSProperties;

/**
 * A finished workout: the session as layers, one for each exercise and as thick as its sets, then
 * the numbers. `play` builds it up once; without it everything is simply there.
 */
export const WorkoutSummary: React.FC<{
  workout: WorkoutSession;
  unitSystem: UnitSystem;
  play?: boolean;
}> = ({ workout, unitSystem, play = false }) => {
  const workouts = useAppStore((s) => s.workouts);
  const { layers, sets, minutes, volumeKg, records, moreKg } = useMemo(
    () => summarizeWorkout(workout, workouts),
    [workout, workouts]
  );
  const setPx = Math.min(MAX_SET_PX, Math.max(4, (STACK_PX - layers.length * MIN_LAYER_PX) / Math.max(1, sets)));
  const gap = Math.min(90, LAYERS_MS / Math.max(1, layers.length - 1));
  const enter = play ? 'mf-settle-in' : '';
  const facts = [
    { name: minutes === 1 ? 'minute' : 'minutes', value: minutes.toLocaleString('en-US') },
    ...(sets > 0 ? [{ name: sets === 1 ? 'set' : 'sets', value: sets.toLocaleString('en-US') }] : []),
    ...(volumeKg > 0 ? [{ name: 'lifted', value: formatVolume(volumeKg, unitSystem) }] : []),
  ];

  return (
    <div>
      {/* The first exercise is the ground the rest was built on */}
      <ol aria-label="Exercises done" className="flex flex-col-reverse overflow-hidden pt-4">
        {layers.map((layer, i) => {
          const tone = i % 2 ? 'strength-alt' : 'strength';
          return (
            <li
              key={layer.id}
              className={`relative flex items-center text-on-ink ${i % 2 ? 'bg-strength-alt' : 'bg-strength'} ${
                play ? 'mf-pour [--from:-420px]' : ''
              }`}
              style={{
                height: Math.round(MIN_LAYER_PX + layer.sets * setPx),
                zIndex: layers.length - i,
                ...stagger(i * gap),
              }}
            >
              <Crest tone={tone} seed={i * 1.7 + 0.6} height={12} />
              {layer.record && <GoldVein seed={i * 1.3} draw={play} delayMs={900} />}
              <span className="relative flex-1 min-w-0 px-5 flex items-center justify-between gap-3 text-[1rem]">
                <span className="font-bold truncate">{layer.name}</span>
                <span className="shrink-0 font-semibold nums">
                  {layer.sets} {layer.sets === 1 ? 'set' : 'sets'}
                </span>
              </span>
            </li>
          );
        })}
      </ol>

      <dl className="px-5 pt-6 grid gap-3" style={{ gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))` }}>
        {facts.map((fact, i) => (
          <div key={fact.name} className={`min-w-0 flex flex-col-reverse justify-end ${enter}`} style={stagger(800 + i * 80)}>
            <dt className="text-[0.875rem] text-ink-dim">{fact.name}</dt>
            <dd className="text-[clamp(28px,1.75rem,10.7692*var(--frame-vw))] max-[359px]:text-[1.4375rem] leading-tight font-extrabold tracking-[-0.02em] nums text-ink whitespace-nowrap">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
      {moreKg !== null && (
        <p className={`px-5 pt-4 text-[1rem] text-ink nums ${enter}`} style={stagger(1060)}>
          {formatVolume(moreKg, unitSystem)} more than last time
        </p>
      )}

      {records.length > 0 && (
        <ul aria-label="Records" className={`px-5 pt-5 space-y-3 ${enter}`} style={stagger(1140)}>
          {records.map((pr, i) => {
            const { name, now, before } = recordWords(pr, unitSystem);
            return (
              <li key={`${pr.exerciseId}_${i}`} className="flex items-stretch gap-3">
                <span aria-hidden="true" className="w-1 shrink-0 rounded-full bg-pr" />
                <span className="min-w-0">
                  <span className="block text-[1rem] font-bold text-ink leading-snug">{pr.exerciseName}</span>
                  <span className="block text-[0.9375rem] text-ink-soft nums">
                    {name} <span className="font-bold text-pr">{now}</span>, was {before}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
