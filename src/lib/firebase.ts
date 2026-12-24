import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, type Analytics } from 'firebase/analytics';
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

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDUakesCVXi_9W020ZLptcmFHHp9fACH_k',
  authDomain: 'obsidian-e69d8.firebaseapp.com',
  projectId: 'obsidian-e69d8',
  storageBucket: 'obsidian-e69d8.firebasestorage.app',
  messagingSenderId: '630372289039',
  appId: '1:630372289039:web:117015893313e7dbfb717a',
  measurementId: 'G-TDQHL90196',
};

const SAME_ORIGIN_AUTH_HOSTS = new Set(['calorie-tracker-murex-seven.vercel.app']);

export function resolveAuthDomain(
  configuredAuthDomain: string | undefined,
  hostname?: string,
  useSameOriginAuth?: boolean
): string {
  const fallback = configuredAuthDomain || DEFAULT_FIREBASE_CONFIG.authDomain;
  if (useSameOriginAuth === false) {
    return fallback;
  }
  if (
    hostname &&
    hostname !== 'localhost' &&
    hostname !== '127.0.0.1' &&
    !hostname.endsWith('.firebaseapp.com') &&
    !hostname.endsWith('.web.app') &&
    (useSameOriginAuth === true || SAME_ORIGIN_AUTH_HOSTS.has(hostname))
  ) {
    return hostname;
  }
  return fallback;
}

const sameOriginAuthEnv = import.meta.env.VITE_FIREBASE_SAME_ORIGIN_AUTH as string | undefined;
const sameOriginAuthOverride =
  sameOriginAuthEnv === 'true' ? true : sameOriginAuthEnv === 'false' ? false : undefined;

const firebaseConfig = {
  apiKey:
    (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || DEFAULT_FIREBASE_CONFIG.apiKey,
  authDomain: resolveAuthDomain(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
    typeof window !== 'undefined' ? window.location.hostname : undefined,
    sameOriginAuthOverride
  ),
  projectId:
    (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ||
    DEFAULT_FIREBASE_CONFIG.projectId,
  storageBucket:
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
    DEFAULT_FIREBASE_CONFIG.storageBucket,
  messagingSenderId:
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ||
    DEFAULT_FIREBASE_CONFIG.messagingSenderId,
  appId:
    (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || DEFAULT_FIREBASE_CONFIG.appId,
  measurementId:
    (import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined) ||
    DEFAULT_FIREBASE_CONFIG.measurementId,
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
let googleProviderInstance: GoogleAuthProvider | null = null;
let analyticsInstance: Analytics | null = null;
let analyticsInitStarted = false;
let persistenceMode: 'indexeddb' | 'memory' | 'demo_local' = isFirebaseConfigured
  ? 'indexeddb'
  : 'demo_local';

export function getFirebaseServices(): {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  googleProvider: GoogleAuthProvider | null;
  analytics: Analytics | null;
  isConfigured: boolean;
  persistenceMode: 'indexeddb' | 'memory' | 'demo_local';
} {
  if (!isFirebaseConfigured) {
    return {
      app: null,
      auth: null,
      db: null,
      googleProvider: null,
      analytics: null,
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
            measurementId: firebaseConfig.measurementId,
          });

    authInstance = getAuth(appInstance);
    googleProviderInstance = new GoogleAuthProvider();
    googleProviderInstance.setCustomParameters({ prompt: 'select_account' });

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

    if (!analyticsInitStarted && firebaseConfig.measurementId && typeof window !== 'undefined') {
      analyticsInitStarted = true;
      void isAnalyticsSupported()
        .then((supported) => {
          if (supported && appInstance) {
            analyticsInstance = getAnalytics(appInstance);
          }
        })
        .catch(() => {
          // Analytics blocked or unavailable in browser context — safe to ignore
        });
    }
  }

  return {
    app: appInstance,
    auth: authInstance,
    db: dbInstance,
    googleProvider: googleProviderInstance,
    analytics: analyticsInstance,
    isConfigured: true,
    persistenceMode,
  };
}
