import { describe, expect, it } from 'vitest';
import {
  buildOfflineBuddyReply,
  inferBuddyVisualCard,
  isBuddyDestination,
  isBuddyVisualCard,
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
  carbsTarget: 250,
  fatG: 50,
  fatTarget: 75,
  remainingKcal: 950,
  remainingProteinG: 70,
  weeklyHardSets: 42,
  microCoveragePct: 71,
  lowestMicros: ['Vit D', 'Iodine'],
  waterMl: 1500,
  steps: 6000,
  trendLabel: '170.2 lb',
  estimatedTDEE: 2650,
};

describe('Coach routing', () => {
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

  it('validates destinations and visual card kinds', () => {
    expect(isBuddyDestination('food_log')).toBe(true);
    expect(isBuddyDestination('nope')).toBe(false);
    expect(isBuddyVisualCard('macros')).toBe(true);
    expect(isBuddyVisualCard('micros')).toBe(true);
    expect(isBuddyVisualCard('fitness')).toBe(true);
    expect(isBuddyVisualCard('trend')).toBe(true);
    expect(isBuddyVisualCard('unknown')).toBe(false);
  });

  it('infers visual telemetry cards selectively only for explicit telemetry checks', () => {
    expect(inferBuddyVisualCard("how's my day looking?")).toBe('macros');
    expect(inferBuddyVisualCard('how are my 84 micros?')).toBe('micros');
    expect(inferBuddyVisualCard('how many sets did I lift this week?')).toBe('fitness');
    expect(inferBuddyVisualCard('where is my weight trend?')).toBe('trend');

    expect(inferBuddyVisualCard('hey!')).toBeUndefined();
    expect(inferBuddyVisualCard('explain progressive overload')).toBeUndefined();
    expect(inferBuddyVisualCard('what is a good vegetarian dinner idea?')).toBeUndefined();
    expect(inferBuddyVisualCard('set my calories to 2200')).toBeUndefined();
    expect(inferBuddyVisualCard('switch split to PPL')).toBeUndefined();
  });
});

describe('Coach offline replies', () => {
  it('answers protein questions from live telemetry with macro visual card', () => {
    const r = buildOfflineBuddyReply('how is my protein?', live);
    expect(r.reply).toContain('90g of 160g');
    expect(r.visualCard).toBe('macros');
  });

  it('greets by first name, without a persona or a visual card', () => {
    const r = buildOfflineBuddyReply('hey!', live);
    expect(r.reply).toMatch(/^Hi Kush\./);
    expect(r.reply).not.toMatch(/I'm |my name/i);
    expect(r.visualCard).toBeUndefined();
  });

  it('never uses shame language when over target', () => {
    const r = buildOfflineBuddyReply('what should I eat', { ...live, remainingKcal: -300 });
    expect(r.reply.toLowerCase()).not.toMatch(/over|bad|fail|exceed/);
    expect(r.visualCard).toBeUndefined();
  });

  it('offers to navigate when it finds something', () => {
    const r = buildOfflineBuddyReply('where can I log a meal', live);
    expect(r.destination).toBe('search_food');
  });
});
