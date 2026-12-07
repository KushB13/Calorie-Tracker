import React, { useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { Cloud, Lock, Mail, Sparkles } from 'lucide-react';
import { ObsidianLogo } from '@/components/ui/ObsidianLogo';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import { loadDemoSnapshot, subscribeToUserWorkspace } from '@/services/firestoreSync';
import { useAppStore } from '@/store/useAppStore';

export interface AuthGateProps {
  onLaunchDemoSandbox: (startWithOnboarding?: boolean) => void;
  renderOnboarding: () => React.ReactNode;
  renderApp: () => React.ReactNode;
}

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
      setFeedback('Firebase keys are not configured in .env — use Demo Sandbox above.');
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

  if (authMode === 'initializing' || !workspaceReady) {
    return (
      <div className="mf-mobile-shell flex flex-col items-center justify-center p-6 bg-[#1B1B1B]">
        <div className="mb-4 animate-pulse">
          <ObsidianLogo size={54} />
        </div>
        <div className="mf-display-title text-[12px] text-[#9E9E9E]">SYNCING</div>
      </div>
    );
  }

  if (authMode === 'unauthenticated') {
    return (
      <div className="mf-mobile-shell flex flex-col justify-between bg-[#1B1B1B] px-5 py-8 text-white">
        {/* Top Brand Hero */}
        <div className="space-y-4 pt-3">
          <div className="flex items-center gap-3.5">
            <ObsidianLogo size={56} />
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#242424] border border-[#343434]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5B9DF9]" />
                <span className="text-[10.5px] font-medium text-[#D4D4D4]">
                  Nutrition • Strength • 84 Micros
                </span>
              </div>
              <h1 className="mf-display-title text-[22px] leading-[1.12]">
                OBSIDIAN
              </h1>
            </div>
          </div>

          <p className="text-[14px] text-[#B5B5B5] leading-relaxed">
            Adherence-neutral expenditure coaching, precision strength logging, and complete
            84-micronutrient telemetry—crafted mobile-first.
          </p>

          {/* Mini 4-Color Macro Bar Preview */}
          <div className="grid grid-cols-4 gap-1.5 pt-2">
            {[
              { label: 'KCAL', color: '#5B9DF9' },
              { label: 'PRO', color: '#F5805B' },
              { label: 'FAT', color: '#F8D053' },
              { label: 'CARB', color: '#50B87F' },
            ].map((m) => (
              <div
                key={m.label}
                className="py-1.5 rounded-lg text-center text-[10px] font-mono-telemetry font-bold text-[#121212]"
                style={{ backgroundColor: m.color }}
              >
                {m.label}
              </div>
            ))}
          </div>
        </div>

        {/* Auth Actions */}
        <div className="space-y-4 pt-6">
          <button
            type="button"
            onClick={() => onLaunchDemoSandbox(false)}
            className="w-full h-[52px] mf-btn-white text-[15px] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Try Demo Sandbox (14-Day Telemetry)</span>
          </button>

          <button
            type="button"
            onClick={() => onLaunchDemoSandbox(true)}
            className="w-full h-[48px] rounded-xl border-2 border-white/85 bg-transparent hover:bg-white/5 text-white text-[14px] font-semibold cursor-pointer"
          >
            Start Fresh Onboarding Questionnaire
          </button>

          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-[#323232]" />
            <span className="text-[11px] uppercase tracking-wider text-[#8A8A8A]">Cloud Sync</span>
            <div className="h-px flex-1 bg-[#323232]" />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full h-11 rounded-xl bg-[#242424] hover:bg-[#2D2D2D] border border-[#3A3A3A] text-white text-[13.5px] font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Cloud className="w-4 h-4 text-[#5B9DF9]" />
            <span>Continue with Google</span>
          </button>

          <form onSubmit={handleEmailAuth} className="space-y-2.5">
            {emailMode === 'signup' && (
              <input
                type="text"
                placeholder="Display Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-[#222222] border border-[#363636] text-[13px] text-white placeholder:text-[#7A7A7A]"
              />
            )}
            <div className="relative">
              <Mail className="w-4 h-4 text-[#7A7A7A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#222222] border border-[#363636] text-[13px] text-white placeholder:text-[#7A7A7A]"
              />
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#7A7A7A] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                placeholder="Password (6+ chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-[#222222] border border-[#363636] text-[13px] text-white placeholder:text-[#7A7A7A]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-10 rounded-xl bg-[#2C2C2C] hover:bg-[#363636] border border-[#424242] text-white text-[13px] font-medium cursor-pointer disabled:opacity-60"
            >
              {emailMode === 'signin' ? 'Email Sign-In' : 'Create Account'}
            </button>
          </form>

          <div className="flex items-center justify-between text-[12px] text-[#8E8E8E]">
            <button
              type="button"
              onClick={() => setEmailMode(emailMode === 'signin' ? 'signup' : 'signin')}
              className="hover:text-white cursor-pointer"
            >
              {emailMode === 'signin' ? 'Need an account? Sign up' : 'Have an account? Sign in'}
            </button>
            <span className="font-mono-telemetry text-[11px]">
              {isFirebaseConfigured ? 'Firebase Ready' : 'Offline Demo Mode'}
            </span>
          </div>

          {feedback && (
            <div className="p-3 rounded-xl bg-[#163360] text-[12px] text-white">{feedback}</div>
          )}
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
