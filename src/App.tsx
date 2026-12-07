import React, { useState } from 'react';
import { AuthGate } from '@/components/AuthGate';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { AppShell } from '@/components/layout/AppShell';
import { QuickActionDock, type QuickActionType } from '@/components/layout/QuickActionDock';
import { HubScreen } from '@/components/hub/HubScreen';
import { NutritionScreen } from '@/components/nutrition/NutritionScreen';
import type { LoggerTab } from '@/components/nutrition/FoodLoggerSheet';
import { FitnessScreen } from '@/components/fitness/FitnessScreen';
import { StrategyScreen } from '@/components/strategy/StrategyScreen';
import { AnalyticsScreen } from '@/components/analytics/AnalyticsScreen';
import { ProfileLabScreen } from '@/components/profile/ProfileLabScreen';
import { CoachChatScreen } from '@/components/coach/CoachChatScreen';
import { WeighInModal } from '@/components/profile/WeighInModal';
import { useAppStore } from '@/store/useAppStore';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { toLocalDateKey } from '@/utils/date';

export const App: React.FC = () => {
  const authUid = useAppStore((s) => s.authUid);
  const authDisplayName = useAppStore((s) => s.authDisplayName);
  const authEmail = useAppStore((s) => s.authEmail);
  const userDoc = useAppStore((s) => s.userDoc);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const quickDockOpen = useAppStore((s) => s.quickDockOpen);
  const closeQuickDock = useAppStore((s) => s.closeQuickDock);
  const setAuthSession = useAppStore((s) => s.setAuthSession);
  const hydrateFullDemoWorkspace = useAppStore((s) => s.hydrateFullDemoWorkspace);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);
  const setSelectedDate = useAppStore((s) => s.setSelectedDate);

  const [weighInOpen, setWeighInOpen] = useState(false);
  const [nutritionLoggerTab, setNutritionLoggerTab] = useState<LoggerTab | null>(null);
  const [fitnessTrigger, setFitnessTrigger] = useState<'start_coach' | 'solo' | 'cardio' | null>(
    null
  );
  const [rerunningOnboarding, setRerunningOnboarding] = useState(false);
  // Dedicated drill-in sub-views ("< Weight Trend", "< Profile & Preferences", "< AI Coach")
  const [drillInView, setDrillInView] = useState<'none' | 'weight_trend' | 'profile' | 'coach'>(
    'none'
  );

  const handleLaunchDemoSandbox = (startWithOnboarding = false) => {
    setAuthSession({
      authMode: 'demo',
      uid: 'demo-obsidian-user',
      email: 'demo@obsidian-os.local',
      displayName: 'Kush (Demo)',
      syncStatus: 'demo_local',
    });
    setSelectedDate(toLocalDateKey());
    if (!startWithOnboarding) {
      hydrateFullDemoWorkspace(build14DayDemoSnapshot());
    }
  };

  const handleQuickAction = (action: QuickActionType) => {
    setDrillInView('none');
    if (action === 'log_weight') {
      setWeighInOpen(true);
      return;
    }
    if (action === 'start_workout_coach') {
      setFitnessTrigger('start_coach');
      setActiveTab('fitness');
      return;
    }
    if (action === 'solo_workout') {
      setFitnessTrigger('solo');
      setActiveTab('fitness');
      return;
    }
    if (action === 'log_cardio') {
      setFitnessTrigger('cardio');
      setActiveTab('fitness');
      return;
    }
    const map: Partial<Record<QuickActionType, LoggerTab>> = {
      search_usda: 'search',
      scan_barcode: 'barcode',
      ai_text_log: 'ai_text',
      ai_meal_photo: 'ai_photo',
      label_scan: 'ai_photo',
      recipe_import: 'recipe',
      quick_add: 'quick_add',
      quick_edit_day: 'quick_add',
    };
    setNutritionLoggerTab(map[action] || 'search');
    setActiveTab('nutrition');
  };

  // Clear drill-in whenever the user switches primary bottom tab
  React.useEffect(() => {
    setDrillInView('none');
  }, [activeTab]);

  return (
    <AuthGate
      onLaunchDemoSandbox={handleLaunchDemoSandbox}
      renderOnboarding={() => (
        <OnboardingWizard
          uid={authUid || 'demo-obsidian-user'}
          displayName={authDisplayName || 'Athlete'}
          email={authEmail || 'athlete@obsidian-os.local'}
          initialAnswers={userDoc?.onboardingAnswers}
          onComplete={(doc) => saveUserDocument(doc)}
        />
      )}
      renderApp={() =>
        rerunningOnboarding ? (
          <OnboardingWizard
            uid={userDoc?.uid || authUid || 'demo-obsidian-user'}
            displayName={userDoc?.profile.displayName || authDisplayName}
            email={userDoc?.profile.email || authEmail}
            initialAnswers={userDoc?.onboardingAnswers}
            onCancel={() => setRerunningOnboarding(false)}
            onComplete={(doc) => {
              saveUserDocument(doc);
              setRerunningOnboarding(false);
            }}
          />
        ) : (
          <AppShell
            onQuickAction={handleQuickAction}
            onOpenCoachChat={() => setDrillInView('coach')}
            hideSearchPillBar={drillInView !== 'none'}
          >
            {drillInView === 'weight_trend' ? (
              <AnalyticsScreen onBack={() => setDrillInView('none')} />
            ) : drillInView === 'coach' ? (
              <CoachChatScreen
                onBack={() => setDrillInView('none')}
                onOpenProfile={() => setDrillInView('profile')}
              />
            ) : drillInView === 'profile' ? (
              <ProfileLabScreen
                onBack={() => setDrillInView('none')}
                onRerunOnboarding={() => {
                  setDrillInView('none');
                  setRerunningOnboarding(true);
                }}
                onOpenWeighIn={() => setWeighInOpen(true)}
                onOpenCoachChat={() => setDrillInView('coach')}
              />
            ) : (
              <>
                {activeTab === 'hub' && (
                  <HubScreen
                    onQuickAction={handleQuickAction}
                    onOpenAnalytics={() => setDrillInView('weight_trend')}
                    onOpenProfile={() => setDrillInView('profile')}
                    onOpenCoachChat={() => setDrillInView('coach')}
                  />
                )}
                {activeTab === 'nutrition' && (
                  <NutritionScreen
                    externalLoggerTab={nutritionLoggerTab}
                    onClearExternalLoggerTab={() => setNutritionLoggerTab(null)}
                  />
                )}
                {activeTab === 'fitness' && (
                  <FitnessScreen
                    externalTrigger={fitnessTrigger}
                    onClearExternalTrigger={() => setFitnessTrigger(null)}
                  />
                )}
                {activeTab === 'analytics' && (
                  <StrategyScreen
                    onOpenProfile={() => setDrillInView('profile')}
                    onOpenAnalytics={() => setDrillInView('weight_trend')}
                  />
                )}
                {activeTab === 'profile' && (
                  <ProfileLabScreen
                    onBack={() => setActiveTab('hub')}
                    onRerunOnboarding={() => setRerunningOnboarding(true)}
                    onOpenWeighIn={() => setWeighInOpen(true)}
                    onOpenCoachChat={() => setDrillInView('coach')}
                  />
                )}
              </>
            )}

            <QuickActionDock
              open={quickDockOpen}
              onClose={closeQuickDock}
              onSelectAction={handleQuickAction}
            />
            <WeighInModal open={weighInOpen} onClose={() => setWeighInOpen(false)} />
          </AppShell>
        )
      }
    />
  );
};

export default App;
