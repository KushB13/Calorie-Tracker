import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CheckInCountdownHero } from '@/components/strategy/CheckInCountdownHero';
import { build14DaySampleWorkspace } from './fixtures/sampleWorkspace';
import { computeCheckInCountdown } from '@/lib/strategyEngine';
import type { WeeklyCheckIn } from '@/types';

function makeCheckIn(date: string, status: WeeklyCheckIn['status'] = 'accepted'): WeeklyCheckIn {
  const base = build14DaySampleWorkspace().userDoc!;
  return {
    date,
    previousTDEE: 2400,
    newTDEE: 2450,
    deltaCalories: 50,
    previousMacroTargets: base.macroTargets,
    newMacroTargets: base.macroTargets,
    confidenceScore: 80,
    loggedDaysCount: 7,
    weighInDaysCount: 6,
    safetyFloorClamped: false,
    rationale: 'Test check-in',
    status,
    updatedAt: Date.now(),
  };
}

describe('strategyEngine and CheckInCountdownHero', () => {
  it('marks check-in ready when no check-ins exist or latest is 7+ days old', () => {
    const base = build14DaySampleWorkspace().userDoc!;
    const none = computeCheckInCountdown({
      userDoc: base,
      checkIns: {},
      biometrics: {},
      todayKey: '2026-12-18', // Friday
    });
    expect(none.isCheckInReady).toBe(true);
    expect(none.daysUntilCheckIn).toBe(0);
    expect(none.checkInProgressPct).toBe(100);

    const old = computeCheckInCountdown({
      userDoc: base,
      checkIns: { '2026-12-11': makeCheckIn('2026-12-11') },
      biometrics: {},
      todayKey: '2026-12-18',
    });
    expect(old.isCheckInReady).toBe(true);
    expect(old.daysUntilCheckIn).toBe(0);
  });

  it('computes exact days until next checkInDay after checking in today or earlier this week', () => {
    const base = build14DaySampleWorkspace().userDoc!;
    const fridayDoc = {
      ...base,
      activePlan: { ...base.activePlan, checkInDay: 'Monday' },
    };

    // Checked in on Friday (today), checkInDay is Monday -> 3 days until Monday
    const afterToday = computeCheckInCountdown({
      userDoc: fridayDoc,
      checkIns: { '2026-12-18': makeCheckIn('2026-12-18') },
      biometrics: {},
      todayKey: '2026-12-18', // Friday
    });
    expect(afterToday.isCheckInReady).toBe(false);
    expect(afterToday.daysUntilCheckIn).toBe(3);
    expect(afterToday.nextCheckInDateKey).toBe('2026-12-21');

    // Checked in today ON Monday checkInDay -> 7 days until next Monday
    const onCheckInDay = computeCheckInCountdown({
      userDoc: fridayDoc,
      checkIns: { '2026-12-21': makeCheckIn('2026-12-21') },
      biometrics: {},
      todayKey: '2026-12-21', // Monday
    });
    expect(onCheckInDay.isCheckInReady).toBe(false);
    expect(onCheckInDay.daysUntilCheckIn).toBe(7);

    // Checked in 2 days ago (Saturday) when today is Saturday? Let's test Thu -> Sat (2 days away)
    const satDoc = {
      ...base,
      activePlan: { ...base.activePlan, checkInDay: 'Sunday' },
    };
    const twoDaysOut = computeCheckInCountdown({
      userDoc: satDoc,
      checkIns: { '2026-12-16': makeCheckIn('2026-12-16') }, // Wednesday
      biometrics: {},
      todayKey: '2026-12-18', // Friday (2 days before Sunday)
    });
    expect(twoDaysOut.isCheckInReady).toBe(false);
    expect(twoDaysOut.daysUntilCheckIn).toBe(2);
    expect(twoDaysOut.nextCheckInDateKey).toBe('2026-12-20');
  });

  it('computes goal progress percentages for fat_loss, muscle_gain, and maintenance', () => {
    const base = build14DaySampleWorkspace().userDoc!;

    const fatLoss = computeCheckInCountdown({
      userDoc: {
        ...base,
        activePlan: { ...base.activePlan, goal: 'fat_loss' },
        profile: { ...base.profile, startingWeightKg: 80, currentWeightKg: 75, goalWeightKg: 70 },
      },
      checkIns: {},
      biometrics: {},
      todayKey: '2026-12-18',
    });
    expect(fatLoss.goalProgressPct).toBe(50);

    const muscleGain = computeCheckInCountdown({
      userDoc: {
        ...base,
        activePlan: { ...base.activePlan, goal: 'muscle_gain' },
        profile: { ...base.profile, startingWeightKg: 70, currentWeightKg: 73, goalWeightKg: 80 },
      },
      checkIns: {},
      biometrics: {},
      todayKey: '2026-12-18',
    });
    expect(muscleGain.goalProgressPct).toBe(30);

    const maintenance = computeCheckInCountdown({
      userDoc: {
        ...base,
        activePlan: { ...base.activePlan, goal: 'maintenance' },
        profile: { ...base.profile, startingWeightKg: 75, currentWeightKg: 75, goalWeightKg: undefined },
      },
      checkIns: {},
      biometrics: {},
      todayKey: '2026-12-18',
    });
    expect(maintenance.goalProgressPct).toBe(75);
  });

  it('renders CheckInCountdownHero in both ready and countdown states', () => {
    const readyHtml = renderToStaticMarkup(
      React.createElement(CheckInCountdownHero, {
        countdown: {
          isCheckInReady: true,
          daysUntilCheckIn: 0,
          nextCheckInDateKey: '2026-12-18',
          latestCheckInDateKey: null,
          checkInProgressPct: 100,
          goalProgressPct: 50,
        },
        checkInDay: 'Monday',
        onOpenCheckIn: () => {},
      })
    );
    expect(readyHtml).toContain('Check in</span>');
    expect(readyHtml).toContain('aria-label="Check in, it&#x27;s time"');
    expect(readyHtml).toContain('it&#x27;s time');

    const countdownHtml = renderToStaticMarkup(
      React.createElement(CheckInCountdownHero, {
        countdown: {
          isCheckInReady: false,
          daysUntilCheckIn: 2,
          nextCheckInDateKey: '2026-12-20',
          latestCheckInDateKey: '2026-12-18',
          checkInProgressPct: 71,
          goalProgressPct: 50,
        },
        checkInDay: 'Sunday',
        onOpenCheckIn: () => {},
      })
    );
    expect(countdownHtml).toContain('2 days');
    expect(countdownHtml).toContain('until check-in');
    expect(countdownHtml).toContain('aria-label="2 days until check-in"');
    // The sun sits as high as the week is done: 71% here
    expect(countdownHtml).toContain('translateY(40px)');
    expect(countdownHtml).toContain('Sunday');
  });
});
