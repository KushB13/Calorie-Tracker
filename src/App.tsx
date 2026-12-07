import React, { useState } from 'react';
import { AuthGate } from '@/components/AuthGate';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { AppShell } from '@/components/layout/AppShell';
import { QuickActionDock, type QuickActionType } from '@/components/layout/QuickActionDock';
import { HubScreen } from '@/components/hub/HubScreen';
import { NutritionScreen } from '@/components/nutrition/NutritionScreen';
import type { LoggerTab } from '@/components/nutrition/FoodLoggerSheet';
import { FitnessScreen } from '@/components/fitness/FitnessScreen';
import { AnalyticsScreen } from '@/components/analytics/AnalyticsScreen';
import { ProfileLabScreen } from '@/components/profile/ProfileLabScreen';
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
          <AppShell>
            {activeTab === 'hub' && <HubScreen onQuickAction={handleQuickAction} />}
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
            {activeTab === 'analytics' && <AnalyticsScreen />}
            {activeTab === 'profile' && (
              <ProfileLabScreen
                onRerunOnboarding={() => setRerunningOnboarding(true)}
                onOpenWeighIn={() => setWeighInOpen(true)}
              />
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
