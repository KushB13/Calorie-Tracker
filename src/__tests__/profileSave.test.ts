import { setDoc } from 'firebase/firestore';
import { expect, it, vi } from 'vitest';
import { syncUserDocument } from '@/services/firestoreSync';
import type { UserDocument } from '@/types';

vi.mock('@/lib/firebase', () => ({ getFirebaseServices: () => ({ db: {} }) }));
vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  setDoc: vi.fn(),
  collection: vi.fn(),
  onSnapshot: vi.fn(),
  deleteDoc: vi.fn(),
}));

it('saves each part of the profile whole, so an answer that was taken out stays out (LL-041)', async () => {
  await syncUserDocument('u', {
    uid: 'u',
    onboardingAnswers: { athleticSport: 'none' },
    cycleTrackingEnabled: undefined,
  } as unknown as UserDocument);
  // `merge: true` would keep a removed answer on the server. `mergeFields` replaces the named parts.
  expect(vi.mocked(setDoc).mock.calls[0].slice(1)).toEqual([
    { uid: 'u', onboardingAnswers: { athleticSport: 'none' } },
    { mergeFields: ['uid', 'onboardingAnswers'] },
  ]);
});
