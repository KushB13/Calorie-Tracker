import React from 'react';
import type { BuddyLiveSnapshot, BuddyVisualCardKind } from '@/lib/buddyEngine';
import { formatWater } from '@/utils/units';

/** The numbers behind an answer, shown only when they were asked for (docs/design.md §10). */
export const CoachTelemetryCard: React.FC<{
  kind: BuddyVisualCardKind;
  snapshot: BuddyLiveSnapshot;
}> = ({ kind, snapshot }) => {
  if (kind === 'macros') {
    const channels = [
      {
        label: 'Calories',
        val: snapshot.calories,
        target: Math.max(1, snapshot.calorieTarget),
        unit: ' kcal',
        color: 'var(--color-calories)',
      },
      {
        label: 'Protein',
        val: snapshot.proteinG,
        target: Math.max(1, snapshot.proteinTarget),
        unit: 'g',
        color: 'var(--color-protein)',
      },
      {
        label: 'Fat',
        val: snapshot.fatG,
        target: Math.max(1, snapshot.fatTarget || 70),
        unit: 'g',
        color: 'var(--color-fat)',
      },
      {
        label: 'Carbs',
        val: snapshot.carbsG,
        target: Math.max(1, snapshot.carbsTarget || 220),
        unit: 'g',
        color: 'var(--color-carbs)',
      },
    ];
    return (
      <div className="w-full p-4 rounded-[20px] bg-surface-1 space-y-2">
        {channels.map((c) => {
          const pct = Math.min(100, Math.round((c.val / c.target) * 100));
          return (
            <div key={c.label} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                <span className="text-ink-dim font-medium">{c.label}</span>
                <span className="nums text-ink font-semibold">
                  {c.val}
                  <span className="text-ink-faint font-normal">
                    /{c.target}
                    {c.unit}
                  </span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-surface-inset overflow-hidden">
                <div
                  className="h-full rounded-full mf-bar-grow transition-all duration-300"
                  style={{ width: `${Math.max(pct > 0 ? 5 : 0, pct)}%`, backgroundColor: c.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (kind === 'micros') {
    const pct = Math.max(0, Math.min(100, Math.round(snapshot.microCoveragePct)));
    const barColor = pct >= 75 ? 'var(--color-carbs)' : pct >= 45 ? 'var(--color-fat)' : 'var(--color-trend)';
    return (
      <div className="w-full p-4 rounded-[20px] bg-surface-1 space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-medium text-ink-dim">84 micronutrients covered</span>
          <span className="text-[15px] nums font-bold" style={{ color: barColor }}>
            {pct}%
          </span>
        </div>
        <div className="h-2 rounded-full bg-surface-inset overflow-hidden">
          <div
            className="h-full rounded-full mf-bar-grow"
            style={{ width: `${Math.max(5, pct)}%`, backgroundColor: barColor }}
          />
        </div>
        {snapshot.lowestMicros.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            {snapshot.lowestMicros.slice(0, 3).map((m) => (
              <span
                key={m}
                className="px-2.5 py-1 rounded-lg bg-surface-2 text-[12px] font-medium text-ink-soft"
              >
                {m}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (kind === 'fitness') {
    const targetSets = Math.max(12, snapshot.targetWeeklySets ?? 40);
    const pct = Math.min(100, Math.round((snapshot.weeklyHardSets / targetSets) * 100));
    return (
      <div className="w-full p-4 rounded-[20px] bg-surface-1 space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[13px] font-medium text-ink-dim">Hard sets this week</span>
          <span className="text-[15px] nums font-bold text-trend">
            {snapshot.weeklyHardSets} / {targetSets} sets
          </span>
        </div>
        <div className="h-2 rounded-full bg-surface-inset overflow-hidden">
          <div
            className="h-full rounded-full bg-trend mf-bar-grow"
            style={{ width: `${Math.max(snapshot.weeklyHardSets > 0 ? 8 : 0, pct)}%` }}
          />
        </div>
        <div className="text-[12px] nums text-ink-dim">
          Steps today: {snapshot.steps.toLocaleString()}
        </div>
      </div>
    );
  }

  // 'trend'
  const waterGoal = Math.max(1, snapshot.waterTargetMl ?? 2500);
  const waterPct = Math.min(100, Math.round((snapshot.waterMl / waterGoal) * 100));
  const unitSystem = snapshot.unitSystem ?? 'metric';
  return (
    <div className="w-full p-4 rounded-[20px] bg-surface-1 space-y-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-0.5">
          <div className="text-[12px] text-ink-dim">Trend weight</div>
          <div className="text-[16px] nums font-bold text-trend">
            {snapshot.trendLabel}
          </div>
        </div>
        <div className="space-y-0.5">
          <div className="text-[12px] text-ink-dim">Burned per day</div>
          <div className="text-[16px] nums font-bold text-expenditure">
            {snapshot.estimatedTDEE ? `${snapshot.estimatedTDEE} kcal` : `${snapshot.calorieTarget} kcal`}
          </div>
        </div>
      </div>
      <div className="space-y-1">
        <div className="flex items-baseline justify-between text-[12px] text-ink-dim">
          <span>Hydration</span>
          <span className="nums text-ink font-semibold">
            {formatWater(snapshot.waterMl, unitSystem)} / {formatWater(waterGoal, unitSystem)}
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-surface-inset overflow-hidden">
          <div
            className="h-full rounded-full bg-calories mf-bar-grow"
            style={{ width: `${Math.max(waterPct > 0 ? 6 : 0, waterPct)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
