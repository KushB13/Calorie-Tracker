import { describe, expect, it } from 'vitest';
import {
  buildOfflineBuddyReply,
  isBuddyDestination,
  routeBuddyIntent,
  type BuddyLiveSnapshot,
} from '@/lib/buddyEngine';

const live: BuddyLiveSnapshot = {
  displayName: 'Kush B',
  calories: 1450,
  calorieTarget: 2400,
  proteinG: 90,
  proteinTarget: 160,
  carbsG: 150,
  fatG: 50,
  remainingKcal: 950,
  remainingProteinG: 70,
  weeklyHardSets: 42,
  microCoveragePct: 71,
  lowestMicros: ['Vit D', 'Iodine'],
  waterMl: 1500,
  steps: 6000,
  trendLabel: '170.2 lb',
};

describe('buddyEngine routing', () => {
  it('routes find/where requests to the right destination', () => {
    expect(routeBuddyIntent('where is my weight trend?')).toBe('weight_trend');
    expect(routeBuddyIntent('take me to the check in')).toBe('strategy');
    expect(routeBuddyIntent('I want to start a workout')).toBe('start_workout');
    expect(routeBuddyIntent('how do I scan a barcode')).toBe('scan_barcode');
    expect(routeBuddyIntent('open settings')).toBe('profile');
  });

  it('does not navigate on plain questions', () => {
    expect(routeBuddyIntent('how much protein today')).toBeUndefined();
  });

  it('validates destinations', () => {
    expect(isBuddyDestination('food_log')).toBe(true);
    expect(isBuddyDestination('nope')).toBe(false);
  });
});

describe('buddyEngine offline replies', () => {
  it('answers protein questions from live telemetry', () => {
    const r = buildOfflineBuddyReply('how is my protein?', live, 'Byte');
    expect(r.reply).toContain('90g of 160g');
  });

  it('never uses shame language when over target', () => {
    const r = buildOfflineBuddyReply('what should I eat', { ...live, remainingKcal: -300 }, 'Byte');
    expect(r.reply.toLowerCase()).not.toMatch(/over|bad|fail|exceed/);
  });

  it('offers to navigate when it finds something', () => {
    const r = buildOfflineBuddyReply('where can I log a meal', live, 'Mochi');
    expect(r.destination).toBe('search_food');
  });
});
