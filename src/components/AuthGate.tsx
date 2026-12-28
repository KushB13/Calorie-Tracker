import React, { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { Eye, EyeOff } from 'lucide-react';
import { Crest } from '@/components/strata/Ground';
import { StackingLayers } from '@/components/ui/StackingLayers';
import { Seam } from '@/components/strata/Seam';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import { reloadIfOnline } from '@/lib/onDemand';
import { NotLoaded } from '@/components/ui/OnDemandView';
import { loadFirestore, subscribeToUserWorkspace } from '@/services/firestoreSync';
import { useAppStore } from '@/store/useAppStore';

export interface AuthGateProps {
  renderOnboarding: () => React.ReactNode;
  renderApp: () => React.ReactNode;
}

/** Crisp 4-color official Google 'G' mark for the primary Google Sign-In CTA */
const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.27v3.1A12 12 0 0 0 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4.01-3.1Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.62l4.01 3.1c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

const BRAND_LAYERS = [
  { channel: 'carbs' as const, kcal: 38 },
  { channel: 'fat' as const, kcal: 30 },
  { channel: 'protein' as const, kcal: 32 },
];

const SIGN_IN_NOT_SET_UP = 'Sign-in is not set up on this copy of the app.';

const REDIRECT_PENDING_KEY = 'obsidian_auth_redirect_pending';
const REDIRECT_DROPPED_MESSAGE =
  'Your browser didn’t finish Google sign-in after coming back. Allow popups or third-party cookies for this site and try again, or sign in with your email.';

function setRedirectPending(pending: boolean): void {
  try {
    if (pending) {
      window.sessionStorage.setItem(REDIRECT_PENDING_KEY, '1');
    } else {
      window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    }
  } catch {
    // sessionStorage unavailable — ignore
  }
}

function consumeRedirectPending(): boolean {
  try {
    const pending = window.sessionStorage.getItem(REDIRECT_PENDING_KEY) === '1';
    if (pending) window.sessionStorage.removeItem(REDIRECT_PENDING_KEY);
    return pending;
  } catch {
    return false;
  }
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'That email and password don’t match. Check them and try again.';
    case 'auth/email-already-in-use':
      return 'There is already an account with this email. Choose Sign in above.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a password. Choose Sign in and use your email and password.';
    case 'auth/weak-password':
      return 'Your password needs at least 6 characters.';
    case 'auth/invalid-email':
      return 'Enter a full email address, like you@example.com.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a minute, then try again.';
    case 'auth/popup-closed-by-user':
      return 'The Google window closed before you finished. Try again.';
    case 'auth/cancelled-popup-request':
      return 'Another Google sign-in window is already open. Finish or close it and try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google window. Allow popups for this site and try again.';
    case 'auth/web-storage-unsupported':
      return 'Your browser is blocking storage needed for sign-in. Enable cookies for this site or try another browser.';
    case 'auth/unauthorized-domain':
      return 'Google sign-in is not turned on for this web address yet. Use your email for now.';
    case 'auth/operation-not-allowed':
      return 'This way of signing in is not turned on yet. Try the other one.';
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again.';
    default: {
      const msg = err instanceof Error ? err.message : 'Sign-in did not work. Try again.';
      return msg.replace(/^Firebase:\s*/i, '');
    }
  }
}

export const AuthGate: React.FC<AuthGateProps> = ({ renderOnboarding, renderApp }) => {
  const authMode = useAppStore((s) => s.authMode);
  const userDoc = useAppStore((s) => s.userDoc);
  const setAuthSession = useAppStore((s) => s.setAuthSession);
  const setSyncStatus = useAppStore((s) => s.setSyncStatus);
  const hydrateUserDoc = useAppStore((s) => s.hydrateUserDoc);
  const hydrateDailyLogs = useAppStore((s) => s.hydrateDailyLogs);
  const hydrateBiometrics = useAppStore((s) => s.hydrateBiometrics);
  const hydrateWorkouts = useAppStore((s) => s.hydrateWorkouts);
  const hydrateCheckIns = useAppStore((s) => s.hydrateCheckIns);
  const hydrateCustomFoods = useAppStore((s) => s.hydrateCustomFoods);
  const hydrateCustomRecipes = useAppStore((s) => s.hydrateCustomRecipes);
  const hydrateCustomExercises = useAppStore((s) => s.hydrateCustomExercises);
  const hydrateHabits = useAppStore((s) => s.hydrateHabits);
  const resetWorkspaceOnSignOut = useAppStore((s) => s.resetWorkspaceOnSignOut);

  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const unsubWorkspaceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const { auth } = getFirebaseServices();
    if (!auth) {
      setAuthSession({ authMode: 'unauthenticated', uid: null, syncStatus: 'offline_cached' });
      setWorkspaceReady(true);
      return;
    }

    // Needed as soon as someone is signed in, so it comes at the same time as the sign-in check
    loadFirestore().catch(() => {});

    // Complete any pending redirect sign-in cleanly without breaking popup flow
    void getRedirectResult(auth)
      .then((result) => {
        const hadPendingRedirect = consumeRedirectPending();
        if (result?.user || auth.currentUser) return;
        if (hadPendingRedirect) {
          setFeedback(REDIRECT_DROPPED_MESSAGE);
        }
      })
      .catch((err) => {
        consumeRedirectPending();
        setFeedback(formatFirebaseAuthError(err));
      });

    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      if (unsubWorkspaceRef.current) {
        unsubWorkspaceRef.current();
        unsubWorkspaceRef.current = null;
      }
      if (!fbUser) {
        resetWorkspaceOnSignOut();
        setWorkspaceReady(true);
        return;
      }

      setRedirectPending(false);
      setWorkspaceReady(false);
      setAuthSession({
        authMode: 'firebase',
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Athlete',
        syncStatus: 'syncing',
      });

      unsubWorkspaceRef.current = subscribeToUserWorkspace(fbUser.uid, {
        onUserDoc: hydrateUserDoc,
        onDailyLogs: hydrateDailyLogs,
        onBiometrics: hydrateBiometrics,
        onWorkouts: hydrateWorkouts,
        onCheckIns: hydrateCheckIns,
        onCustomFoods: hydrateCustomFoods,
        onCustomRecipes: hydrateCustomRecipes,
        onCustomExercises: hydrateCustomExercises,
        onHabits: hydrateHabits,
        onSyncStatus: setSyncStatus,
        onInitialReady: () => setWorkspaceReady(true),
        onLoadFailed: () => {
          setLoadFailed(true);
          if (attempt > 0) void reloadIfOnline();
        },
      });
    });

    return () => {
      unsubAuth();
      if (unsubWorkspaceRef.current) {
        unsubWorkspaceRef.current();
        unsubWorkspaceRef.current = null;
      }
    };
  }, [
    hydrateBiometrics,
    hydrateCheckIns,
    hydrateCustomExercises,
    hydrateCustomFoods,
    hydrateCustomRecipes,
    hydrateDailyLogs,
    hydrateHabits,
    hydrateUserDoc,
    hydrateWorkouts,
    resetWorkspaceOnSignOut,
    setAuthSession,
    setSyncStatus,
    attempt,
  ]);

  const handleGoogleSignIn = async () => {
    const { auth, googleProvider } = getFirebaseServices();
    if (!auth || !googleProvider) {
      setFeedback(SIGN_IN_NOT_SET_UP);
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        try {
          setRedirectPending(true);
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setRedirectPending(false);
          setFeedback(formatFirebaseAuthError(redirectErr));
        }
      } else {
        setFeedback(formatFirebaseAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const { auth } = getFirebaseServices();
    if (!auth) {
      setFeedback(SIGN_IN_NOT_SET_UP);
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFeedback('Enter a full email address, like you@example.com.');
      return;
    }
    if (password.length < 6) {
      setFeedback('Your password needs at least 6 characters.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      if (emailMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
          setAuthSession({
            authMode: 'firebase',
            uid: cred.user.uid,
            email: cred.user.email || cleanEmail,
            displayName: displayName.trim(),
            syncStatus: 'syncing',
          });
        }
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        emailMode === 'signin' &&
        (code === 'auth/user-not-found' || code === 'auth/invalid-credential')
      ) {
        setEmailMode('signup');
        setFeedback(
          `We found no account for ${cleanEmail} with that password. Add your name to create one, or go back to Sign in and try again.`
        );
      } else if (emailMode === 'signup' && code === 'auth/email-already-in-use') {
        setEmailMode('signin');
        setFeedback(
          `You already have an account for ${cleanEmail}. Enter its password to sign in.`
        );
      } else {
        setFeedback(formatFirebaseAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    const { auth } = getFirebaseServices();
    const cleanEmail = email.trim();
    if (!auth) {
      setFeedback(SIGN_IN_NOT_SET_UP);
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFeedback('Enter your email first, then we can send you a link.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setFeedback(`We sent a link to ${cleanEmail}. Open it to choose a new password.`);
    } catch (err) {
      setFeedback(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  // Without its data code the app could not save anything, so it does not open
  if (loadFailed) {
    return (
      <div className="mf-mobile-shell flex flex-col justify-end bg-canvas text-ink px-5 pb-16">
        <NotLoaded
          onRetry={() => {
            setLoadFailed(false);
            setAttempt((n) => n + 1);
          }}
        />
      </div>
    );
  }

  if (authMode === 'initializing' || !workspaceReady) {
    return (
      <div className="mf-mobile-shell flex flex-col justify-end bg-canvas text-ink">
        <p className="px-5 pb-8 mf-hero text-[clamp(48px,16.5vw,72px)]">Obsidian</p>
        <div className="h-[46dvh]">
          <StackingLayers label="Loading your data" fill />
        </div>
      </div>
    );
  }

  if (authMode === 'unauthenticated') {
    const signIn = emailMode === 'signin';
    return (
      <div className="mf-mobile-shell flex flex-col min-h-dvh bg-canvas text-ink">
        <div className="px-5 pt-14 max-[359px]:pt-8 pb-7">
          <h1 className="mf-hero text-[clamp(48px,16.5vw,72px)]">Obsidian</h1>
          <p className="mt-4 text-[1.1875rem] text-ink-soft leading-snug max-w-[26ch]">
            Your food and training, one layer at a time.
          </p>
        </div>
        <div aria-hidden="true" className="h-[24dvh] min-h-[120px] overflow-hidden">
          <Seam channels={BRAND_LAYERS} seed={0.9} className="mf-rise" />
        </div>

        <main className="relative flex-1 bg-surface-1 px-5 pt-6 pb-10 space-y-6">
          <Crest tone="surface-1" seed={3.3} />
          <SegmentedControl<'signin' | 'signup'>
            fullWidth
            value={emailMode}
            onChange={(mode) => {
              setEmailMode(mode);
              setFeedback(null);
            }}
            options={[
              { value: 'signup', label: 'Create account' },
              { value: 'signin', label: 'Sign in' },
            ]}
          />

          {(feedback || !isFirebaseConfigured) && (
            <p
              role="alert"
              aria-live="assertive"
              className="rounded-[14px] bg-ink/10 px-4 py-3 text-[0.9375rem] text-ink leading-[1.4]"
            >
              {feedback || SIGN_IN_NOT_SET_UP}
            </p>
          )}

          <button
            type="button"
            disabled={busy || !isFirebaseConfigured}
            onClick={() => void handleGoogleSignIn()}
            className="mf-press mf-btn-white w-full min-h-[52px] flex items-center justify-center gap-2.5"
          >
            <GoogleMark />
            Continue with Google
          </button>

          <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-4">
            <h2 className="text-[1rem] font-semibold text-ink">
              {signIn ? 'Or sign in with your email' : 'Or use your email'}
            </h2>
            {!signIn && (
              <div>
                <label htmlFor="auth-display-name" className="block mb-1.5 text-[0.875rem] text-ink-dim">
                  Your name
                </label>
                <input
                  id="auth-display-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mf-field w-full"
                />
              </div>
            )}
            <div>
              <label htmlFor="auth-email" className="block mb-1.5 text-[0.875rem] text-ink-dim">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mf-field w-full"
              />
            </div>
            <div>
              <label htmlFor="auth-password" className="block mb-1.5 text-[0.875rem] text-ink-dim">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={signIn ? 'current-password' : 'new-password'}
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mf-field w-full !pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center text-ink-dim hover:text-ink cursor-pointer active:!transform-none"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || !isFirebaseConfigured}
              className="mf-press mf-chip w-full min-h-[52px] !text-[1rem] disabled:opacity-50"
            >
              {busy
                ? signIn
                  ? 'Signing in'
                  : 'Creating your account'
                : signIn
                  ? 'Sign in'
                  : 'Create account'}
            </button>
            {signIn && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleForgotPassword()}
                className="mx-auto flex h-11 items-center text-[0.9375rem] font-semibold text-ink-soft underline underline-offset-4 cursor-pointer"
              >
                Forgot your password?
              </button>
            )}
          </form>
        </main>
      </div>
    );
  }

  if (!userDoc || userDoc.onboardingCompleted !== true) {
    return <>{renderOnboarding()}</>;
  }

  return <>{renderApp()}</>;
};

export async function performSignOut(): Promise<void> {
  const { auth } = getFirebaseServices();
  if (auth && auth.currentUser) {
    await signOut(auth);
  }
  useAppStore.getState().resetWorkspaceOnSignOut();
}
