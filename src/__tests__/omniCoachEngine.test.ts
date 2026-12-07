import { describe, expect, it } from 'vitest';
import { executeOmniCoachCommand } from '@/lib/omniCoachEngine';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';

describe('omniCoachEngine', () => {
  const baseUserDoc = build14DayDemoSnapshot().userDoc!;

  it('updates calories and protein targets live while respecting safety floors', () => {
    const res = executeOmniCoachCommand('Set calories to 2350 and protein to 180g', baseUserDoc);
    expect(res.nextUserDoc).toBeDefined();
    expect(res.nextUserDoc!.macroTargets.proteinG).toBe(180);
    expect(res.changes.length).toBeGreaterThanOrEqual(2);

    // Safety floor enforcement
    const lowRes = executeOmniCoachCommand('Set calories to 800', baseUserDoc);
    expect(lowRes.nextUserDoc!.macroTargets.calories).toBeGreaterThanOrEqual(1500);
  });

  it('switches training split, check-in day, goal weight, and pins micronutrients', () => {
    const res = executeOmniCoachCommand(
      'Switch split to Push Pull Legs 5 days a week, change check-in day to Sunday, set goal weight to 168 lb, and pin Vitamin D and Magnesium',
      baseUserDoc
    );
    expect(res.nextUserDoc).toBeDefined();
    expect(res.nextUserDoc!.activePlan.splitName.toLowerCase()).toContain('push');
    expect(res.nextUserDoc!.profile.weeklyLiftingDays).toBe(5);
    expect(res.nextUserDoc!.activePlan.checkInDay).toBe('Sunday');
    expect(res.nextUserDoc!.priorityMicronutrients).toContain('vitamin_d');
    expect(res.nextUserDoc!.priorityMicronutrients).toContain('magnesium');
  });

  it('supports instant logging of weight, steps, water, and quick-add calories', () => {
    const res = executeOmniCoachCommand(
      'Log weight 172.5 lb, log 9500 steps, log 500ml water, quick add 320 kcal 28p 35c 8f',
      baseUserDoc
    );
    expect(res.logActions?.weighInKg).toBeGreaterThan(75);
    expect(res.logActions?.steps).toBe(9500);
    expect(res.logActions?.waterDeltaMl).toBe(500);
    expect(res.logActions?.quickAdd?.calories).toBe(320);
  });
});
