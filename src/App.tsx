import React, { useState } from 'react';
import { AuthGate } from '@/components/AuthGate';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { AppShell } from '@/components/layout/AppShell';
import { QuickActionDock, type QuickActionType } from '@/components/layout/QuickActionDock';
import { HubScreen } from '@/components/hub/HubScreen';
import { NutritionScreen } from '@/components/nutrition/NutritionScreen';
import type { LoggerTab } from '@/components/nutrition/FoodLoggerSheet';
import { WeighInModal } from '@/components/profile/WeighInModal';
import { useAppStore } from '@/store/useAppStore';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { toLocalDateKey } from '@/utils/date';

export const App: React.FC = () => {
  const authUid = useAppStore((s) => s.authUid);
  const authDisplayName = useAppStore((s) => s.authDisplayName);
  const authEmail = useAppStore((s) => s.authEmail);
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
    if (
      action === 'start_workout_coach' ||
      action === 'solo_workout' ||
      action === 'log_cardio'
    ) {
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
          onComplete={(doc) => saveUserDocument(doc)}
        />
      )}
      renderApp={() => (
        <AppShell>
          {activeTab === 'hub' && <HubScreen onQuickAction={handleQuickAction} />}
          {activeTab === 'nutrition' && (
            <NutritionScreen
              externalLoggerTab={nutritionLoggerTab}
              onClearExternalLoggerTab={() => setNutritionLoggerTab(null)}
            />
          )}
          {activeTab !== 'hub' && activeTab !== 'nutrition' && (
            <div className="obsidian-card p-6 text-center">
              <div className="type-micro-label mb-1">{activeTab.toUpperCase()} WING</div>
              <p className="type-subtext">Connected in Milestone 5.</p>
            </div>
          )}

          <QuickActionDock
            open={quickDockOpen}
            onClose={closeQuickDock}
            onSelectAction={handleQuickAction}
          />
          <WeighInModal open={weighInOpen} onClose={() => setWeighInOpen(false)} />
        </AppShell>
      )}
    />
  );
};

export default App;
