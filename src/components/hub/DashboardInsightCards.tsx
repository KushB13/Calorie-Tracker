import React from 'react';
import { Footprints, Ruler } from 'lucide-react';
import type {
  CloserLookMacroRow,
  StepsDayPoint,
  TapeMeasurementGroup,
} from '@/lib/dashboardConfig';
import { formatShortDate } from '@/utils/date';

export const Steps7DayCard: React.FC<{
  days: StepsDayPoint[];
  averageSteps: number;
  stepGoal: number;
  onLogSteps: () => void;
}> = ({ days, averageSteps, stepGoal, onLogSteps }) => {
  const maxVal = Math.max(stepGoal, ...days.map((d) => d.steps), 1000);
  const goalPct = Math.min(100, Math.round((stepGoal / maxVal) * 100));

  return (
    <section
      aria-label="7-Day Steps"
      className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[15.5px] font-semibold text-ink">7-Day Steps</div>
          <div className="text-[12.5px] nums text-ink-dim mt-0.5">
            Avg {averageSteps.toLocaleString()} / day • Goal {stepGoal.toLocaleString()}
          </div>
        </div>
        <button
          type="button"
          onClick={onLogSteps}
          className="mf-press min-h-[36px] px-3.5 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Footprints className="w-3.5 h-3.5 text-expenditure" aria-hidden="true" />
          <span>Log</span>
        </button>
      </div>

      <div className="relative pt-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 border-t border-dashed border-expenditure/60"
          style={{ bottom: `calc(24px + ${(goalPct / 100) * 80}px)` }}
        />
        <div className="grid grid-cols-7 gap-2 items-end h-[108px]">
          {days.map((d) => {
            const hPct = Math.max(4, Math.min(100, Math.round((d.steps / maxVal) * 100)));
            return (
              <div key={d.date} className="flex flex-col items-center gap-1.5">
                <div className="w-full h-[80px] flex items-end justify-center">
                  <div
                    title={`${d.steps.toLocaleString()} steps`}
                    className="w-4 rounded-t-[4px] bg-expenditure transition-all duration-300"
                    style={{
                      height: d.steps > 0 ? `${hPct}%` : '4px',
                      opacity: d.steps > 0 ? 0.92 : 0.25,
                    }}
                  />
                </div>
                <span className="text-[12px] font-medium text-ink-dim">{d.dayLetter}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export const CloserLookMacrosCard: React.FC<{ rows: CloserLookMacroRow[] }> = ({ rows }) => (
  <section
    aria-label="Closer Look at Your Macros"
    className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-3"
  >
    <div className="text-[15.5px] font-semibold text-ink">Closer Look at Your Macros</div>
    {rows.length === 0 ? (
      <div className="text-[13px] text-ink-dim">Log meals to compare daily macro splits.</div>
    ) : (
      <div className="space-y-3">
        {rows.map((row) => (
          <div key={row.date} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[12.5px] nums">
              <span className="font-medium text-ink">{row.label}</span>
              <span className="text-ink-dim">
                {row.proteinPct}% P • {row.fatPct}% F • {row.carbsPct}% C
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-surface-2">
              <div
                style={{ width: `${row.proteinPct}%`, backgroundColor: 'var(--color-protein)' }}
                title={`Protein ${row.proteinPct}%`}
              />
              <div
                style={{ width: `${row.fatPct}%`, backgroundColor: 'var(--color-fat)' }}
                title={`Fat ${row.fatPct}%`}
              />
              <div
                style={{ width: `${row.carbsPct}%`, backgroundColor: 'var(--color-carbs)' }}
                title={`Carbs ${row.carbsPct}%`}
              />
            </div>
          </div>
        ))}
      </div>
    )}
  </section>
);

export const TapeMeasurementsCard: React.FC<{
  groups: TapeMeasurementGroup[];
  latestDate: string | null;
  onLogMeasurement: () => void;
}> = ({ groups, latestDate, onLogMeasurement }) => (
  <section
    aria-label="Tape Measurements"
    className="p-4 rounded-2xl bg-surface-1 border border-hairline space-y-3"
  >
    <div className="flex items-center justify-between gap-2">
      <div>
        <div className="text-[15.5px] font-semibold text-ink">Tape Measurements</div>
        <div className="text-[12px] text-ink-dim">
          {latestDate ? `Updated ${formatShortDate(latestDate)}` : 'No tape logs yet'}
        </div>
      </div>
      <button
        type="button"
        onClick={onLogMeasurement}
        className="mf-press min-h-[36px] px-3.5 rounded-full bg-surface-2 hover:bg-surface-3 border border-edge text-[13px] font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer shrink-0"
      >
        <Ruler className="w-3.5 h-3.5 text-carbs" aria-hidden="true" />
        <span>Log</span>
      </button>
    </div>

    <div className="grid grid-cols-3 gap-2">
      {groups.map((g) => (
        <div key={g.id} className="p-2.5 rounded-xl bg-canvas border border-hairline">
          <div className="text-[12px] font-medium text-ink-dim">{g.label}</div>
          <div className="text-[14px] font-bold nums text-ink mt-0.5">
            {g.latestText}
          </div>
          <div className="text-[12px] nums text-ink-dim mt-0.5">
            {g.deltaText ?? '—'}
          </div>
        </div>
      ))}
    </div>
  </section>
);
