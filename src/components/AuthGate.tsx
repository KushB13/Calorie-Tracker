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
import { Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { ObsidianLogo } from '@/components/ui/ObsidianLogo';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import { subscribeToUserWorkspace } from '@/services/firestoreSync';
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

function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In above.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in window was closed before finishing.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Enable Email/Password and Google sign-in under Firebase Console → Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network request failed. Check your connection and try again.';
    default: {
      const msg = err instanceof Error ? err.message : 'Unable to complete authentication.';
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
  const resetWorkspaceOnSignOut = useAppStore((s) => s.resetWorkspaceOnSignOut);

  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  const unsubWorkspaceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const { auth } = getFirebaseServices();
    if (!auth) {
      setAuthSession({ authMode: 'unauthenticated', uid: null, syncStatus: 'offline_cached' });
      setWorkspaceReady(true);
      return;
    }

    // Complete any pending redirect sign-in cleanly without breaking popup flow
    void getRedirectResult(auth).catch((err) => {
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
        onSyncStatus: setSyncStatus,
        onInitialReady: () => setWorkspaceReady(true),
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
    hydrateUserDoc,
    hydrateWorkouts,
    resetWorkspaceOnSignOut,
    setAuthSession,
    setSyncStatus,
  ]);

  const handleGoogleSignIn = async () => {
    const { auth, googleProvider } = getFirebaseServices();
    if (!auth || !googleProvider) {
      setFeedback('Firebase environment keys are missing in .env.local.');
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
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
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
      setFeedback('Firebase environment keys are missing in .env.local.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFeedback('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setFeedback('Password must be at least 6 characters.');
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
          `No account matched ${cleanEmail}. We directed you to Create Account — add your name and tap Create Account to get started (or switch back to Sign In if you already have one).`
        );
      } else if (emailMode === 'signup' && code === 'auth/email-already-in-use') {
        setEmailMode('signin');
        setFeedback(
          `An account already exists for ${cleanEmail}. We switched you to Sign In — enter your password or tap Forgot password.`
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
      setFeedback('Firebase environment keys are missing in .env.local.');
      return;
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFeedback('Enter your email address first to receive a password reset link.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setFeedback(`Password reset link sent to ${cleanEmail}. Check your inbox.`);
    } catch (err) {
      setFeedback(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  if (authMode === 'initializing' || !workspaceReady) {
    return (
      <div className="mf-mobile-shell flex flex-col items-center justify-center p-6 bg-[#1B1B1B]">
        <div className="mb-4 animate-pulse">
          <ObsidianLogo size={56} />
        </div>
        <div className="mf-display-title text-[12px] text-[#B0B0B0]">SYNCING</div>
      </div>
    );
  }

  if (authMode === 'unauthenticated') {
    return (
      <div className="mf-mobile-shell flex flex-col min-h-dvh bg-[#121212] text-white">
        {/* UPPER MATTE CHARCOAL HERO STAGE (#1B1B1B — matches DASHBOARD, STRATEGY) */}
        <div className="bg-[#1B1B1B] px-5 pt-8 pb-6 space-y-5 border-b border-[#262626]">
          <div className="flex items-center gap-3.5">
            <ObsidianLogo size={56} />
            <div className="min-w-0">
              <h1 className="mf-display-title text-[24px] leading-[1.12]">OBSIDIAN</h1>
              <p className="text-[14px] text-[#B0B0B0] leading-snug mt-1">
                Nutrition, strength, and 84 micronutrients in one calm system.
              </p>
            </div>
          </div>

          {/* 4-Color MacroFactor Semantic Data Channel Strip */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { label: 'KCAL', color: '#5B9DF9' },
              { label: 'PRO', color: '#F5805B' },
              { label: 'FAT', color: '#F8D053' },
              { label: 'CARB', color: '#50B87F' },
            ].map((m) => (
              <div
                key={m.label}
                className="py-1.5 rounded-lg text-center text-[12px] tabular-telemetry font-bold text-[#121212]"
                style={{ backgroundColor: m.color }}
              >
                {m.label}
              </div>
            ))}
          </div>

          {/* MacroFactor White-Pill Create Account / Sign In Switcher */}
          <SegmentedControl<'signin' | 'signup'>
            fullWidth
            size="md"
            value={emailMode}
            onChange={(mode) => {
              setEmailMode(mode);
              setFeedback(null);
            }}
            options={[
              { value: 'signup', label: 'Create Account' },
              { value: 'signin', label: 'Sign In' },
            ]}
          />
        </div>

        {/* LOWER DEEP DARK AUTH STAGE (#121212) */}
        <div className="flex-1 bg-[#121212] px-5 pt-6 pb-8 flex flex-col gap-5">
          <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-[18px] font-bold text-white">
                {emailMode === 'signin' ? 'Welcome back' : 'Start your program'}
              </h2>
              <p className="text-[13.5px] text-[#B0B0B0]">
                {emailMode === 'signin'
                  ? 'Sign in to access your targets and telemetry.'
                  : 'Create an account to build your macro and training plan.'}
              </p>
            </div>

            {/* Primary Pure-White Google CTA */}
            <button
              type="button"
              disabled={busy || !isFirebaseConfigured}
              onClick={() => void handleGoogleSignIn()}
              className="w-full h-[48px] mf-btn-white text-[14.5px] flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-[#2E2E2E]" />
              <span className="text-[12px] tabular-telemetry uppercase tracking-wider text-[#8E8E8E]">
                or with email
              </span>
              <div className="h-px flex-1 bg-[#2E2E2E]" />
            </div>

            {/* Email & Password Form */}
            <form onSubmit={(e) => void handleEmailAuth(e)} className="space-y-3">
              {emailMode === 'signup' && (
                <div className="space-y-1">
                  <label htmlFor="auth-display-name" className="type-micro-label block">
                    DISPLAY NAME
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8E8E8E] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="auth-display-name"
                      type="text"
                      autoComplete="name"
                      placeholder="Your name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#1B1B1B] border border-[#343434] text-[14px] text-white placeholder:text-[#9E9E9E]"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label htmlFor="auth-email" className="type-micro-label block">
                  EMAIL
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#8E8E8E] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#1B1B1B] border border-[#343434] text-[14px] text-white placeholder:text-[#9E9E9E]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="type-micro-label block">
                    PASSWORD
                  </label>
                  {emailMode === 'signin' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleForgotPassword()}
                      className="text-[12px] text-[#5B9DF9] hover:text-white cursor-pointer transition-colors"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8E8E8E] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={emailMode === 'signin' ? 'current-password' : 'new-password'}
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#1B1B1B] border border-[#343434] text-[14px] text-white placeholder:text-[#9E9E9E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center text-[#8E8E8E] hover:text-white cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || !isFirebaseConfigured}
                className="w-full h-[48px] mf-btn-white text-[14.5px] cursor-pointer mt-1"
              >
                {busy
                  ? emailMode === 'signin'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : emailMode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>

            {feedback && (
              <div
                role="alert"
                aria-live="assertive"
                className="p-3 rounded-xl bg-[#163360] text-[13px] text-white leading-relaxed"
              >
                {feedback}
              </div>
            )}

            {!isFirebaseConfigured && (
              <div
                role="alert"
                aria-live="polite"
                className="p-3 rounded-xl bg-[#163360] text-[13px] text-white leading-relaxed"
              >
                Firebase environment variables are not configured. Add your `VITE_FIREBASE_*` keys
                to `.env.local` and restart the server.
              </div>
            )}
          </div>
        </div>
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
