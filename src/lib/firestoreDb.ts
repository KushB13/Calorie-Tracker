import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getFirebaseServices } from '@/lib/firebase';

let db: Firestore | null = null;

/** The database, kept on this device too so it works offline. Null where Firebase is not set up. */
export function getDb(): Firestore | null {
  if (db) return db;
  const { app } = getFirebaseServices();
  if (!app) return null;
  try {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    try {
      db = getFirestore(app);
    } catch {
      db = initializeFirestore(app, { localCache: memoryLocalCache() });
    }
  }
  return db;
}
