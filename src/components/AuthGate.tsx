import React, { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { Activity, Cloud, Dumbbell, FlaskConical, Lock, Mail, Sparkles } from 'lucide-react';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import { loadDemoSnapshot, subscribeToUserWorkspace } from '@/services/firestoreSync';
import { useAppStore } from '@/store/useAppStore';

export interface AuthGateProps {
  onLaunchDemoSandbox: (startWithOnboarding?: boolean) => void;
  renderOnboarding: () => React.ReactNode;
  renderApp: () => React.ReactNode;
}

/**
 * Clean 4-state AuthGate lifecycle:
 * 1. initializing -> Obsidian loading skeleton
 * 2. unauthenticated -> Obsidian Landing (Google Sign-In, Email/Password, Try Demo Sandbox)
 * 3. authenticated + !onboardingCompleted -> Dynamic Onboarding Wizard
 * 4. authenticated + onboardingCompleted -> Central Command Hub
 */
export const AuthGate: React.FC<AuthGateProps> = ({
  onLaunchDemoSandbox,
  renderOnboarding,
  renderApp,
}) => {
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
  const hydrateFullDemoWorkspace = useAppStore((s) => s.hydrateFullDemoWorkspace);
  const resetWorkspaceOnSignOut = useAppStore((s) => s.resetWorkspaceOnSignOut);

  const [emailMode, setEmailMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  const unsubWorkspaceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const { auth } = getFirebaseServices();
    if (!auth) {
      // Check if an existing Demo Sandbox session is saved locally
      const existingDemo = loadDemoSnapshot();
      if (existingDemo?.userDoc) {
        setAuthSession({
          authMode: 'demo',
          uid: existingDemo.userDoc.uid,
          email: existingDemo.userDoc.profile.email,
          displayName: existingDemo.userDoc.profile.displayName,
          syncStatus: 'demo_local',
        });
        hydrateFullDemoWorkspace(existingDemo);
        setWorkspaceReady(true);
      } else {
        setAuthSession({ authMode: 'unauthenticated', uid: null, syncStatus: 'demo_local' });
        setWorkspaceReady(true);
      }
      return;
    }

    const unsubAuth = onAuthStateChanged(auth, (fbUser) => {
      // Always clean up previous workspace listeners before switching accounts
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
        displayName: fbUser.displayName || 'Athlete',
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
    hydrateCustomFoods,
    hydrateCustomRecipes,
    hydrateDailyLogs,
    hydrateFullDemoWorkspace,
    hydrateUserDoc,
    hydrateWorkouts,
    resetWorkspaceOnSignOut,
    setAuthSession,
    setSyncStatus,
  ]);

  const handleGoogleSignIn = async () => {
    const { auth, googleProvider } = getFirebaseServices();
    if (!auth || !googleProvider) {
      setFeedback('Firebase keys are not set in .env — launch Demo Sandbox to explore immediately.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setFeedback(msg.replace('Firebase: ', ''));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const { auth } = getFirebaseServices();
    if (!auth) {
      setFeedback('Firebase keys are not configured in .env — use Demo Sandbox below.');
      return;
    }
    if (!email.trim() || password.length < 6) {
      setFeedback('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      if (emailMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication could not be completed.';
      setFeedback(msg.replace('Firebase: ', ''));
    } finally {
      setBusy(false);
    }
  };

  // State 1: Initializing skeleton
  if (authMode === 'initializing' || !workspaceReady) {
    return (
      <div className="min-h-dvh bg-[#050507] flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 rounded-2xl bg-[#0E1014] border border-white/10 flex items-center justify-center mb-4 animate-pulse">
          <Activity className="w-6 h-6 text-[#00D2FF]" />
        </div>
        <div className="type-micro-label tracking-widest">SYNCING OBSIDIAN TELEMETRY</div>
      </div>
    );
  }

  // State 2: Unauthenticated Landing
  if (authMode === 'unauthenticated') {
    return (
      <div className="min-h-dvh bg-[#050507] relative overflow-hidden flex items-center justify-center p-4 sm:p-6">
        {/* Subtle OLED Ambient Glow */}
        <div
          className="pointer-events-none fixed inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(650px circle at 20% 15%, rgba(0,210,255,0.12), transparent 60%), radial-gradient(600px circle at 80% 85%, rgba(129,140,248,0.12), transparent 60%)',
          }}
        />

        <div className="relative z-10 w-full max-w-[440px] space-y-5">
          {/* Brand Header */}
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0E1014] border border-white/[0.08]">
              <span className="w-2 h-2 rounded-full bg-[#00D2FF]" />
              <span className="type-micro-label text-[#94A3B8]">OBSIDIAN OS • TELEMETRY ENGINE</span>
            </div>
            <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#F9FAFB]">
              Adaptive Nutrition, Strength & 84 Micronutrients
            </h1>
            <p className="text-[13px] text-[#8E95A2] max-w-sm mx-auto leading-relaxed">
              Adherence-neutral expenditure coaching, precision workout logging, and offline-first
              telemetry—built for clarity, never guilt.
            </p>
          </div>

          {/* Feature Telemetry Pills */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { icon: Activity, label: 'Adaptive TDEE', color: '#00D2FF' },
              { icon: Dumbbell, label: 'Coach Bot + PRs', color: '#818CF8' },
              { icon: FlaskConical, label: '84 Micronutrients', color: '#10B981' },
            ].map((item) => (
              <div
                key={item.label}
                className="obsidian-card px-2.5 py-2.5 flex flex-col items-center text-center gap-1.5"
              >
                <item.icon className="w-4 h-4" style={{ color: item.color }} />
                <span className="text-[11px] font-medium text-[#E5E7EB]">{item.label}</span>
              </div>
            ))}
          </div>

          {/* Auth Card */}
          <div className="obsidian-card p-5 sm:p-6 space-y-4">
            {/* Instant Zero-Key Demo Sandbox CTA */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onLaunchDemoSandbox(false)}
                className="w-full h-11 rounded-xl bg-[#00D2FF] hover:bg-[#19DAFF] text-[#050507] font-semibold text-[14px] flex items-center justify-center gap-2 transition-all cyan-action-glow cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Try Demo Sandbox (14-Day Telemetry)</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchDemoSandbox(true)}
                className="w-full h-9 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.07] text-[#E5E7EB] text-[12px] font-medium transition-colors cursor-pointer"
              >
                Start Fresh Demo via 30+ Question Onboarding
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-white/[0.07]" />
              <span className="type-micro-label">OR CLOUD SYNC ACCOUNT</span>
              <div className="h-px flex-1 bg-white/[0.07]" />
            </div>

            {/* Google Sign-In */}
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full h-11 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.08] text-[#F3F4F6] text-[13px] font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Cloud className="w-4 h-4 text-[#00D2FF]" />
              <span>Continue with Google</span>
            </button>

            {/* Email / Password Form */}
            <form onSubmit={handleEmailAuth} className="space-y-2.5">
              {emailMode === 'signup' && (
                <input
                  type="text"
                  placeholder="Display Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#161920] border border-white/[0.07] text-[13px] text-[#F3F4F6] placeholder:text-[#6B7280]"
                />
              )}
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#161920] border border-white/[0.07] text-[13px] text-[#F3F4F6] placeholder:text-[#6B7280]"
                />
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="Password (6+ chars)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#161920] border border-white/[0.07] text-[13px] text-[#F3F4F6] placeholder:text-[#6B7280]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-10 rounded-xl bg-[#1F232D] hover:bg-[#282D3A] border border-white/[0.08] text-[#F3F4F6] text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-60"
              >
                {emailMode === 'signin' ? 'Email Sign-In' : 'Create Account'}
              </button>
            </form>

            <div className="flex items-center justify-between text-[12px] text-[#8E95A2]">
              <button
                type="button"
                onClick={() => setEmailMode(emailMode === 'signin' ? 'signup' : 'signin')}
                className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
              >
                {emailMode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
              </button>
              <span className="font-mono-telemetry text-[11px] text-[#6B7280]">
                {isFirebaseConfigured ? 'Firebase Ready' : 'Offline Demo Mode'}
              </span>
            </div>

            {feedback && (
              <div className="p-3 rounded-xl bg-[#161920] border border-[#475569]/60 text-[12px] text-[#94A3B8]">
                {feedback}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // State 3: Authenticated (Firebase or Demo) but Onboarding not completed
  if (!userDoc || userDoc.onboardingCompleted !== true) {
    return <>{renderOnboarding()}</>;
  }

  // State 4: Ready — Main App Shell
  return <>{renderApp()}</>;
};

export async function performSignOut(): Promise<void> {
  const { auth } = getFirebaseServices();
  if (auth && auth.currentUser) {
    await signOut(auth);
  }
  useAppStore.getState().resetWorkspaceOnSignOut();
}
