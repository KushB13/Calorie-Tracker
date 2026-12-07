import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  type Auth,
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let persistenceMode: 'indexeddb' | 'memory' | 'demo_local' = isFirebaseConfigured
  ? 'indexeddb'
  : 'demo_local';

export function getFirebaseServices(): {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  googleProvider: GoogleAuthProvider | null;
  isConfigured: boolean;
  persistenceMode: 'indexeddb' | 'memory' | 'demo_local';
} {
  if (!isFirebaseConfigured) {
    return {
      app: null,
      auth: null,
      db: null,
      googleProvider: null,
      isConfigured: false,
      persistenceMode: 'demo_local',
    };
  }

  if (!appInstance) {
    appInstance =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            apiKey: firebaseConfig.apiKey!,
            authDomain: firebaseConfig.authDomain!,
            projectId: firebaseConfig.projectId!,
            storageBucket: firebaseConfig.storageBucket,
            messagingSenderId: firebaseConfig.messagingSenderId,
            appId: firebaseConfig.appId!,
          });

    authInstance = getAuth(appInstance);

    try {
      dbInstance = initializeFirestore(appInstance, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
      persistenceMode = 'indexeddb';
    } catch {
      try {
        dbInstance = getFirestore(appInstance);
      } catch {
        dbInstance = initializeFirestore(appInstance, {
          localCache: memoryLocalCache(),
        });
        persistenceMode = 'memory';
      }
    }
  }

  return {
    app: appInstance,
    auth: authInstance,
    db: dbInstance,
    googleProvider: new GoogleAuthProvider(),
    isConfigured: true,
    persistenceMode,
  };
}
