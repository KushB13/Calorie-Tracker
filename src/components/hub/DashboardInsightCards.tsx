import React, { useMemo } from 'react';
import { StrataStream, type StreamBand, type StreamDay } from '@/components/strata/StrataStream';
import type {
  CloserLookMacroRow,
  StepsDayPoint,
  TapeMeasurementGroup,
} from '@/lib/dashboardConfig';
import { formatWeekdayShort } from '@/utils/date';

const STEP_BAND: StreamBand[] = [{ id: 'steps', color: 'expenditure' }];

/** What opens under each "Your numbers" row on Today. */
export const StepsDetail: React.FC<{
  days: StepsDayPoint[];
  stepGoal: number;
  onLogSteps: () => void;
}> = ({ days, stepGoal, onLogSteps }) => {
  const stream = useMemo<StreamDay[]>(
    () =>
      days.map((d) => ({
        key: d.date,
        label: d.dayLetter,
        description: `${formatWeekdayShort(d.date)}, ${d.steps.toLocaleString()} steps`,
        values: [d.steps],
        target: stepGoal,
        top: d.steps >= 1000 ? `${(d.steps / 1000).toFixed(1)}k` : String(d.steps),
      })),
    [days, stepGoal]
  );
  return (
    <div className="space-y-4">
      <div className="-mx-5">
        <StrataStream label="Steps by day" bands={STEP_BAND} days={stream} height={110} />
      </div>
      <button type="button" onClick={onLogSteps} className="mf-press mf-chip">
        Log steps
      </button>
    </div>
  );
};

export const MacroSplitDetail: React.FC<{ rows: CloserLookMacroRow[] }> = ({ rows }) =>
  rows.length === 0 ? (
    <p className="text-[0.875rem] text-ink-dim">Log a day of food to see how it splits.</p>
  ) : (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.date} className="grid grid-cols-[92px_minmax(0,1fr)] big:grid-cols-1 items-center gap-3">
          <span className="text-[0.875rem] text-ink-dim whitespace-nowrap">{row.label}</span>
          <div
            role="img"
            aria-label={`Protein ${row.proteinPct}%, fat ${row.fatPct}%, carbs ${row.carbsPct}%`}
            className="h-8 rounded-[8px] overflow-hidden flex text-[0.75rem] font-bold text-on-ink nums"
          >
            {(
              [
                ['protein', row.proteinPct],
                ['fat', row.fatPct],
                ['carbs', row.carbsPct],
              ] as const
            ).map(([macro, pct]) => (
              <span
                key={macro}
                className="flex items-center justify-center overflow-hidden"
                style={{ width: `${pct}%`, backgroundColor: `var(--color-${macro})` }}
              >
                {pct >= 14 ? `${pct}%` : ''}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

export const TapeDetail: React.FC<{
  groups: TapeMeasurementGroup[];
  onLogMeasurement: () => void;
}> = ({ groups, onLogMeasurement }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-3 big:grid-cols-1 gap-3">
      {groups.map((g) => (
        <div key={g.id}>
          <div className="text-[0.875rem] text-ink-dim">{g.label}</div>
          <div className="mt-0.5 text-[1.25rem] font-bold nums text-ink">{g.latestText}</div>
          <div className="text-[0.875rem] nums text-ink-dim">{g.deltaText ?? 'First entry'}</div>
        </div>
      ))}
    </div>
    <button type="button" onClick={onLogMeasurement} className="mf-press mf-chip">
      Log measurements
    </button>
  </div>
);
