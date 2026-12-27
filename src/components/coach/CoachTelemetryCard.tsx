import React from 'react';
import { MacroFigures } from '@/components/hub/MacroFigures';
import { LevelBar } from '@/components/strata/Notes';
import type { BuddyLiveSnapshot, BuddyVisualCardKind } from '@/lib/buddyEngine';
import { formatWater } from '@/utils/units';

const whole = (n: number) => Math.round(n).toLocaleString('en-US');

const Level: React.FC<{ title: string; value: string; pct: number; color: string }> = ({
  title,
  value,
  pct,
  color,
}) => (
  <div>
    <div className="mb-2 flex items-baseline justify-between gap-3 text-[0.9375rem]">
      <span className="text-ink-dim">{title}</span>
      <span className="nums font-bold text-ink">{value}</span>
    </div>
    <LevelBar pct={pct} color={color} label={title} />
  </div>
);

const Figure: React.FC<{ title: string; value: string; className: string }> = ({ title, value, className }) => (
  <div>
    <div className={`text-[clamp(24px,1.5rem,9.2308*var(--frame-vw))] font-bold tracking-[-0.02em] nums ${className}`}>{value}</div>
    <div className="text-[0.875rem] font-medium text-ink">{title}</div>
  </div>
);

/** The numbers behind an answer, shown only when they were asked for (docs/design.md). */
export const CoachTelemetryCard: React.FC<{
  kind: BuddyVisualCardKind;
  snapshot: BuddyLiveSnapshot;
}> = ({ kind, snapshot }) => {
  if (kind === 'macros') {
    return (
      <div className="pt-1">
        <MacroFigures
          figures={[
            { id: 'protein', eaten: snapshot.proteinG, goal: snapshot.proteinTarget },
            { id: 'fat', eaten: snapshot.fatG, goal: snapshot.fatTarget || 70 },
            { id: 'carbs', eaten: snapshot.carbsG, goal: snapshot.carbsTarget || 220 },
          ]}
        />
      </div>
    );
  }

  if (kind === 'micros') {
    const pct = Math.max(0, Math.min(100, Math.round(snapshot.microCoveragePct)));
    return (
      <div className="pt-1 space-y-3">
        <Level title="84 vitamins and minerals" value={`${pct}% covered`} pct={pct} color="carbs" />
        {snapshot.lowestMicros.length > 0 && (
          <p className="text-[0.9375rem] text-ink-dim">
            Lowest: {snapshot.lowestMicros.slice(0, 3).join(', ')}
          </p>
        )}
      </div>
    );
  }

  if (kind === 'fitness') {
    const targetSets = Math.max(12, snapshot.targetWeeklySets ?? 40);
    return (
      <div className="pt-1 space-y-3">
        <Level
          title="Hard sets this week"
          value={`${snapshot.weeklyHardSets} of ${targetSets}`}
          pct={(snapshot.weeklyHardSets / targetSets) * 100}
          color="strength"
        />
        <p className="text-[0.9375rem] text-ink-dim nums">{whole(snapshot.steps)} steps today</p>
      </div>
    );
  }

  // 'trend'
  const waterGoal = Math.max(1, snapshot.waterTargetMl ?? 2500);
  const unitSystem = snapshot.unitSystem ?? 'metric';
  return (
    <div className="pt-1 space-y-4">
      <div className="grid grid-cols-2 big:grid-cols-1 gap-4">
        <Figure title="Trend weight" value={snapshot.trendLabel} className="text-trend" />
        <Figure
          title="Burned a day"
          value={whole(snapshot.estimatedTDEE || snapshot.calorieTarget)}
          className="text-expenditure"
        />
      </div>
      <Level
        title="Water"
        value={`${formatWater(snapshot.waterMl, unitSystem)} of ${formatWater(waterGoal, unitSystem)}`}
        pct={(snapshot.waterMl / waterGoal) * 100}
        color="water"
      />
    </div>
  );
};
