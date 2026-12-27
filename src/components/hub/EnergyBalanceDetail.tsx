import React, { useMemo, useState } from 'react';
import {
  InteractiveTelemetryChart,
  type TelemetryDataPoint,
} from '@/components/ui/InteractiveTelemetryChart';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { getTargetMacrosForDate } from '@/lib/adaptiveEngine';
import type { DailyLog, UserDocument } from '@/types';
import { formatShortDate, getLocalDateWindow } from '@/utils/date';

/** Two weeks of eating next to the plan or the estimated burn, both on one honest scale. */
export const EnergyBalanceDetail: React.FC<{
  dailyLogs: Record<string, DailyLog>;
  userDoc: UserDocument;
  endDateKey: string;
  isTrainingDate: (dateKey: string) => boolean;
  tdeeSeries: { date: string; estimatedTDEE: number }[];
  currentTdee: number;
}> = ({ dailyLogs, userDoc, endDateKey, isTrainingDate, tdeeSeries, currentTdee }) => {
  const [against, setAgainst] = useState<'targets' | 'expenditure'>('expenditure');

  const { points, average } = useMemo(() => {
    const burned = new Map(tdeeSeries.map((p) => [p.date, p.estimatedTDEE]));
    const gaps: number[] = [];
    const days: TelemetryDataPoint[] = getLocalDateWindow(endDateKey, 14).map((date) => {
      const log = dailyLogs[date];
      const eaten = log?.dayQuickEstimateKcal ?? log?.dailyTotals.calories ?? 0;
      const line =
        against === 'targets'
          ? getTargetMacrosForDate(userDoc, isTrainingDate(date)).calories
          : (burned.get(date) ?? currentTdee);
      if (eaten > 0) gaps.push(eaten - line);
      return {
        date,
        label: formatShortDate(date),
        barValue: eaten > 0 ? Math.round(eaten) : null,
        secondary: Math.round(line),
      };
    });
    return {
      points: days,
      average: gaps.length ? Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length) : null,
    };
  }, [against, currentTdee, dailyLogs, endDateKey, isTrainingDate, tdeeSeries, userDoc]);

  return (
    <div className="space-y-4">
      <SegmentedControl
        size="sm"
        fullWidth
        value={against}
        onChange={setAgainst}
        options={[
          { value: 'expenditure', label: 'Against burn' },
          { value: 'targets', label: 'Against target' },
        ]}
      />
      <p className="text-[0.9375rem] leading-snug text-ink-soft">
        {average === null ? (
          'Log a few days of food to see your balance.'
        ) : (
          <>
            On days you logged, you ate{' '}
            <span className="font-bold text-ink nums">
              {Math.abs(average).toLocaleString('en-US')} calories {average < 0 ? 'less' : 'more'}
            </span>{' '}
            than {against === 'targets' ? 'your target' : 'you burned'} on average.
          </>
        )}
      </p>
      <InteractiveTelemetryChart
        data={points}
        height={170}
        mode="combo"
        barColor="var(--color-calories)"
        secondaryColor="var(--color-expenditure)"
        barLabel="Eaten"
        secondaryLabel={against === 'targets' ? 'Target' : 'Burned'}
        unit=" calories"
        secondaryAsLine
        secondaryDashed
        barsSharePrimaryScale
        hidePrimaryLine
        yAxisRight
        emptyMessage="Log meals to see your balance."
      />
    </div>
  );
};
