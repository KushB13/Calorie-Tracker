import { beforeEach, expect, it, vi } from 'vitest';
import type { DailyLog } from '@/types';

const state = vi.hoisted(() => ({ online: true, saved: [] as string[], stopped: 0 }));

beforeEach(() => {
  state.online = true;
  state.saved = [];
  state.stopped = 0;
  vi.resetModules();
  vi.doMock('@/services/firestoreData', () => {
    if (!state.online) throw new Error('offline');
    return {
      syncDailyLog: async (_uid: string, log: DailyLog) => void state.saved.push(log.date),
      subscribeToUserWorkspace: () => () => (state.stopped += 1),
    };
  });
});

const day = (date: string) => ({ date }) as DailyLog;
const handlers = (onLoadFailed = vi.fn()) => ({ onLoadFailed }) as never;

it('keeps saves in order while the database code is still loading', async () => {
  const { syncDailyLog } = await import('@/services/firestoreSync');
  await Promise.all([syncDailyLog('u', day('1')), syncDailyLog('u', day('2'))]);
  expect(state.saved).toEqual(['1', '2']);
});

it('saves in the same moment once it has loaded', async () => {
  const { loadFirestore, syncDailyLog } = await import('@/services/firestoreSync');
  await loadFirestore();
  void syncDailyLog('u', day('1'));
  expect(state.saved).toEqual(['1']);
});

it('says so when it can’t load, and the next try really tries again', async () => {
  const { loadFirestore, subscribeToUserWorkspace } = await import('@/services/firestoreSync');
  state.online = false;
  const failed = vi.fn();
  subscribeToUserWorkspace('u', handlers(failed));
  await vi.waitFor(() => expect(failed).toHaveBeenCalledTimes(1));
  state.online = true;
  await expect(loadFirestore()).resolves.toBeDefined();
});

it('never starts listening for someone who signed out while it was loading', async () => {
  const { loadFirestore, subscribeToUserWorkspace } = await import('@/services/firestoreSync');
  const early = subscribeToUserWorkspace('u', handlers());
  early();
  await loadFirestore();
  expect(state.stopped).toBe(0);
  const later = subscribeToUserWorkspace('u', handlers());
  await loadFirestore();
  later();
  expect(state.stopped).toBe(1);
});
