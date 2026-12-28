import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribeToUserWorkspace, syncDailyLog, deleteRemoteWorkout } from '@/services/firestoreData';
import type { SnapshotHydrationHandlers } from '@/services/firestoreSync';
import type { DailyLog } from '@/types';

// A server that answers when the test says so
const server = vi.hoisted(() => ({
  listeners: {} as Record<string, (snap: unknown) => void>,
  answers: [] as { ok: () => void; no: (err: Error) => void }[],
}));
vi.mock('@/lib/firestoreDb', () => ({ getDb: () => ({}) }));
vi.mock('firebase/firestore', () => {
  const answer = () => new Promise<void>((ok, no) => server.answers.push({ ok, no }));
  return {
    collection: (_db: unknown, ...path: string[]) => path.at(-1),
    doc: (_db: unknown, ...path: string[]) => path.join('/'),
    deleteField: () => null,
    FieldPath: class {},
    setDoc: answer,
    updateDoc: answer,
    deleteDoc: answer,
    onSnapshot: (name: string, ...args: ((snap: unknown) => void)[]) => {
      server.listeners[name] = args.find((a) => typeof a === 'function')!;
      return () => delete server.listeners[name];
    },
  };
});

const DAY = '2026-12-25';
const water = (waterMl: number) => ({ date: DAY, waterMl }) as DailyLog;
const tell = (name: string, records: Record<string, object>) =>
  server.listeners[name]({
    forEach: (fn: (d: unknown) => void) => Object.entries(records).forEach(([id, r]) => fn({ id, data: () => r })),
  });
const settle = () => new Promise((r) => setTimeout(r));

describe('answers from the server while this device is saving (LL-054)', () => {
  let shown: unknown[];
  let uid = 0;
  let stop: () => void;
  beforeEach(() => {
    uid += 1;
    shown = [];
    server.answers = [];
    const handlers = { onDailyLogs: (logs: Record<string, DailyLog>) => shown.push(logs[DAY]?.waterMl) };
    stop = subscribeToUserWorkspace(`u${uid}`, handlers as unknown as SnapshotHydrationHandlers);
    tell('dailyLogs', { [DAY]: water(100) });
    expect(shown).toEqual([100]);
  });

  it('never undo a quick second tap', async () => {
    void syncDailyLog(`u${uid}`, water(200));
    void syncDailyLog(`u${uid}`, water(300));
    tell('dailyLogs', { [DAY]: water(200) });
    server.answers[0].ok();
    await settle();
    expect(shown).toEqual([100]);
    tell('dailyLogs', { [DAY]: water(300) });
    server.answers[1].ok();
    await settle();
    expect(shown).toEqual([100, 300]);
  });

  it('are used once saving is done, so a change from another device is not missed', async () => {
    void syncDailyLog(`u${uid}`, water(200));
    tell('dailyLogs', { [DAY]: water(200) });
    tell('dailyLogs', { [DAY]: water(900) });
    expect(shown).toEqual([100]);
    server.answers[0].ok();
    await settle();
    expect(shown).toEqual([100, 900]);
  });

  it('come through again after a save was refused', async () => {
    const save = syncDailyLog(`u${uid}`, water(200));
    server.answers[0].no(new Error('refused'));
    await expect(save).rejects.toThrow('refused');
    tell('dailyLogs', { [DAY]: water(100) });
    expect(shown).toEqual([100, 100]);
  });

  it('do not wait for saves of something else, and stop after signing out', async () => {
    void deleteRemoteWorkout(`u${uid}`, 'w');
    tell('dailyLogs', { [DAY]: water(150) });
    expect(shown).toEqual([100, 150]);
    void syncDailyLog(`u${uid}`, water(200));
    tell('dailyLogs', { [DAY]: water(200) });
    stop();
    server.answers[1].ok();
    await settle();
    expect(shown).toEqual([100, 150]);
  });
});
