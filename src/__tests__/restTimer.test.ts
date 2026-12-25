import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const disk = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => disk.get(k) ?? null,
  setItem: (k: string, v: string) => void disk.set(k, v),
  removeItem: (k: string) => void disk.delete(k),
});

import { playRestOver, restAlertsOn, setRestAlerts } from '@/lib/restAlert';
import { useAppStore } from '@/store/useAppStore';
import type { WorkoutSession } from '@/types';

const store = () => useAppStore.getState();
const START = new Date('2026-12-25T10:00:00Z').getTime();
/** The clock moves on, but nothing in the page runs. */
const pausePage = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

describe('Rest timer (#77)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
    disk.clear();
    store().stopRestTimer();
  });
  afterEach(() => vi.useRealTimers());

  it('is right after the page was paused', () => {
    store().startRestTimer(90);
    pausePage(40);
    store().tickRestTimer();
    expect(store().restTimerSeconds).toBe(50);
    // Many ticks in one second change nothing
    store().tickRestTimer();
    store().tickRestTimer();
    expect(store().restTimerSeconds).toBe(50);
  });

  it('is over at zero, also when that passed while paused', () => {
    store().startRestTimer(90);
    pausePage(300);
    store().tickRestTimer();
    expect(store().restTimerRunning).toBe(false);
    expect(store().restTimerOverAt).toBe(START + 90_000);
    store().startRestTimer(60);
    expect(store().restTimerOverAt).toBeNull();
  });

  it('adds and takes away 15 seconds, and skips quietly when none are left', () => {
    store().startRestTimer(60);
    store().adjustRestTimer(15);
    expect(store().restTimerSeconds).toBe(75);
    expect(store().restTimerTarget).toBe(75);
    pausePage(50);
    store().adjustRestTimer(-15);
    expect(store().restTimerSeconds).toBe(10);
    store().adjustRestTimer(-15);
    expect(store().restTimerRunning).toBe(false);
    expect(store().restTimerOverAt).toBeNull();
  });

  it('comes back after a reload, unless it ran out or belongs to another account', () => {
    const signIn = (uid: string) => store().setAuthSession({ authMode: 'firebase', uid });
    const reload = () => {
      useAppStore.setState({ authUid: null, activeWorkout: null });
      store().stopRestTimer();
    };
    signIn('ann');
    store().startWorkoutSession({ id: 'w', startedAt: START, exercises: [] } as unknown as WorkoutSession);
    store().startRestTimer(90);
    reload();
    pausePage(30);
    signIn('ann');
    expect(store().restTimerSeconds).toBe(60);
    expect(store().restTimerTarget).toBe(90);
    signIn('bob');
    expect(store().restTimerRunning).toBe(false);
    pausePage(120);
    signIn('ann');
    expect(store().activeWorkout?.id).toBe('w');
    expect(store().restTimerRunning).toBe(false);
    store().discardActiveWorkout();
    store().resetWorkspaceOnSignOut();
  });

  it('gives no vibration when alerts are off', () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    expect(restAlertsOn()).toBe(true);
    playRestOver();
    setRestAlerts(false);
    expect(restAlertsOn()).toBe(false);
    playRestOver();
    expect(vibrate).toHaveBeenCalledTimes(1);
    setRestAlerts(true);
    expect(restAlertsOn()).toBe(true);
  });
});
