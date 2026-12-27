import React, { useMemo } from 'react';
import { EmptyLayers } from '@/components/strata/EmptyLayers';
import { STRATA_WIDTH, between, smoothLine, type Point } from '@/lib/strataShapes';

export interface StreamBand {
  id: string;
  /** Token name, such as `carbs` */
  color: string;
}

export interface StreamDay {
  key: string;
  label: string;
  /** Read out for this day */
  description: string;
  /** One value per band, bottom band first */
  values: number[];
  target?: number;
  /** Shown inside each band, bottom band first */
  texts?: string[];
  /** Shown above the day */
  top?: string;
}

const HEIGHT = 200;

/**
 * Days as one continuous run of layers. A thin stretch of rock is a light day; the dashed line is
 * the target. Used for the week behind (Today) and the week ahead (Plan).
 */
export const StrataStream: React.FC<{
  label: string;
  bands: StreamBand[];
  days: StreamDay[];
  height?: number;
  selectedKey?: string;
  onSelect?: (key: string) => void;
}> = ({ label, bands, days, height = 190, selectedKey, onSelect }) => {
  const hasTop = days.some((d) => d.top);
  const isEmpty = days.every((d) => d.values.every((v) => !v));
  const drawing = useMemo(() => {
    const n = days.length;
    const xOf = (i: number) => ((i + 0.5) / n) * STRATA_WIDTH;
    const peak = Math.max(1, ...days.map((d) => Math.max(d.target ?? 0, d.values.reduce((s, v) => s + v, 0))));
    const yOf = (v: number) => HEIGHT - (v / peak) * (HEIGHT - 16);
    // Hold the first and last day out to the screen edges.
    const crest = (values: number[], wobble: number): Point[] => {
      const ys = values.map((v, i) => yOf(v) + (v > 0 ? Math.sin(i * 1.9 + wobble) * 2.2 : 0));
      return [[0, ys[0]], ...ys.map((y, i) => [xOf(i), y] as const), [STRATA_WIDTH, ys[n - 1]]];
    };
    const crests: Point[][] = [crest(days.map(() => 0), 0)];
    const running = days.map(() => 0);
    bands.forEach((_, b) => {
      days.forEach((d, i) => {
        running[i] += Math.max(0, d.values[b] ?? 0);
      });
      crests.push(crest([...running], b * 1.3 + 1));
    });
    const hasTarget = days.every((d) => typeof d.target === 'number' && d.target > 0);
    const targetY = days.map((d) => yOf(d.target ?? 0));
    return {
      paths: bands.map((band, b) => ({ ...band, d: between(crests[b + 1], crests[b]) })),
      target: hasTarget
        ? smoothLine([[0, targetY[0]], ...targetY.map((y, i) => [xOf(i), y] as const), [STRATA_WIDTH, targetY[n - 1]]])
        : '',
      middles: days.map((d) => {
        let base = 0;
        return bands.map((_, b) => {
          const v = Math.max(0, d.values[b] ?? 0);
          const mid = (yOf(base + v / 2) / HEIGHT) * 100;
          base += v;
          return mid;
        });
      }),
    };
  }, [bands, days]);

  // Seven columns of numbers can't grow, so large text gets the same numbers as a list
  const numbered = hasTop || days.some((d) => d.texts);
  const columns = { gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <div role="group" aria-label={label}>
      {hasTop && (
        <div aria-hidden="true" className="grid pb-1 big:hidden" style={columns}>
          {days.map((d) => (
            <span key={d.key} className="text-center text-[0.75rem] font-bold nums tracking-[-0.02em]">
              {d.top}
            </span>
          ))}
        </div>
      )}
      <div className="relative overflow-hidden" style={{ height }}>
        {isEmpty && (
          <div className="absolute inset-x-0 bottom-0 h-3/5">
            <EmptyLayers layers={bands.length} />
          </div>
        )}
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${STRATA_WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          <g className="mf-rise">
            {drawing.paths.map((p) => (
              <path key={p.id} d={p.d} fill={`var(--color-${p.color})`} />
            ))}
          </g>
          {drawing.target && (
            <path
              d={drawing.target}
              fill="none"
              stroke="var(--color-ink)"
              strokeOpacity="0.7"
              strokeWidth="1.75"
              strokeDasharray="2 7"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {days.map((d, i) =>
          d.texts ? (
            <div
              key={d.key}
              aria-hidden="true"
              className="absolute inset-y-0 big:hidden"
              style={{ left: `${(i / days.length) * 100}%`, width: `${100 / days.length}%` }}
            >
              {d.texts.map((text, b) => (
                <span
                  key={bands[b].id}
                  className="absolute inset-x-0 -translate-y-1/2 text-center text-[0.75rem] font-bold nums tracking-[-0.025em] whitespace-nowrap text-on-ink"
                  style={{ top: `${drawing.middles[i][b]}%` }}
                >
                  {text}
                </span>
              ))}
            </div>
          ) : null
        )}
        {selectedKey && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 bg-ink/15"
            style={{
              width: `${100 / days.length}%`,
              transform: `translateX(${Math.max(0, days.findIndex((d) => d.key === selectedKey)) * 100}%)`,
              opacity: days.some((d) => d.key === selectedKey) ? 1 : 0,
              transition: 'transform var(--dur-ui) var(--ease-out-snappy), opacity var(--dur-ui) linear',
            }}
          />
        )}
        {onSelect && (
          <div className="absolute inset-0 grid" style={columns}>
            {days.map((d) => (
              <button
                key={d.key}
                type="button"
                aria-pressed={d.key === selectedKey}
                aria-label={d.description}
                onClick={() => onSelect(d.key)}
                className="cursor-pointer active:!transform-none"
              />
            ))}
          </div>
        )}
      </div>
      {!onSelect && (
        <ul className={`sr-only ${numbered ? 'big:not-sr-only big:px-5 big:pt-4 big:space-y-3 big:text-[0.875rem] big:text-ink-soft' : ''}`}>
          {days.map((d) => (
            <li key={d.key}>{d.description}</li>
          ))}
        </ul>
      )}
      <div aria-hidden="true" className="grid pt-2" style={columns}>
        {days.map((d) => (
          <span
            key={d.key}
            className={`text-center text-[0.8125rem] ${
              d.key === selectedKey ? 'font-bold text-ink' : 'font-medium text-ink-dim'
            }`}
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
};
