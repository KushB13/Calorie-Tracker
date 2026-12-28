import React, { useMemo, useRef, useState } from 'react';
import { AuthGate } from '@/components/AuthGate';
import { AppShell } from '@/components/layout/AppShell';
import { scrollToTop, useScreenScroll } from '@/components/layout/useScreenScroll';
import type { FitnessScreenProps } from '@/components/fitness/FitnessScreen';
import { QuickActionDock, type QuickActionType } from '@/components/layout/QuickActionDock';
import type { LoggerTab } from '@/components/nutrition/FoodLoggerSheet';
import type { AnalyticsSubScreen } from '@/lib/analyticsEngine';
import type { BuddyDestination } from '@/lib/buddyEngine';
import { ScreenOnDemand, SheetOnDemand } from '@/components/ui/OnDemandView';
import { AppErrorBoundary } from '@/components/ui/AppErrorBoundary';
import { onDemand, preloadWhenIdle } from '@/lib/onDemand';
import { useAppStore } from '@/store/useAppStore';
import { useCoachStore } from '@/store/useCoachStore';
import { useToastStore } from '@/store/useToastStore';
import { formatShortDate, toLocalDateKey } from '@/utils/date';
import { computeCheckInCountdown } from '@/lib/strategyEngine';

// Each of these downloads on its own. AuthGate and the bottom bar are all that comes first.
const HubScreen = onDemand(() => import('@/components/hub/HubScreen').then((m) => m.HubScreen));
const FoodLoggerSheet = onDemand(() => import('@/components/nutrition/FoodLoggerSheet').then((m) => m.FoodLoggerSheet));
const NutritionScreen = onDemand(() => import('@/components/nutrition/NutritionScreen').then((m) => m.NutritionScreen));
const FitnessScreen = onDemand(() => import('@/components/fitness/FitnessScreen').then((m) => m.FitnessScreen));
const StrategyScreen = onDemand(() => import('@/components/strategy/StrategyScreen').then((m) => m.StrategyScreen));
const CoachSheet = onDemand(() => import('@/components/coach/CoachSheet').then((m) => m.CoachSheet));
const AnalyticsScreen = onDemand(() => import('@/components/analytics/AnalyticsScreen').then((m) => m.AnalyticsScreen));
const ProfileLabScreen = onDemand(() => import('@/components/profile/ProfileLabScreen').then((m) => m.ProfileLabScreen));
const WeighInModal = onDemand(() => import('@/components/profile/WeighInModal').then((m) => m.WeighInModal));
const WhyPlanScreen = onDemand(() => import('@/components/strategy/WhyPlanScreen').then((m) => m.WhyPlanScreen));
const CustomizeDashboardScreen = onDemand(() => import('@/components/hub/CustomizeDashboardScreen').then((m) => m.CustomizeDashboardScreen));
const HabitsScreen = onDemand(() => import('@/components/habits/HabitsScreen').then((m) => m.HabitsScreen));
const OnboardingWizard = onDemand(() => import('@/components/onboarding/OnboardingWizard').then((m) => m.OnboardingWizard));

// Today is what opens, so it doesn't wait for sign-in to be checked first
if (typeof window !== 'undefined') void HubScreen.preload();

/** Most likely to be opened first */
const LATER = [
  FoodLoggerSheet,
  NutritionScreen,
  FitnessScreen,
  StrategyScreen,
  CoachSheet,
  AnalyticsScreen,
  ProfileLabScreen,
  WeighInModal,
  WhyPlanScreen,
  CustomizeDashboardScreen,
  HabitsScreen,
];

/** Foods on the day being logged to, for telling how many were added while the sheet was open */
const loggedIds = () => {
  const { dailyLogs, selectedDate } = useAppStore.getState();
  const log = dailyLogs[selectedDate];
  return [...(log?.meals ?? []), ...(log?.quickAdds ?? [])].map((x) => x.id);
};

export const App: React.FC = () => {
  const authUid = useAppStore((s) => s.authUid);
  const authDisplayName = useAppStore((s) => s.authDisplayName);
  const authEmail = useAppStore((s) => s.authEmail);
  const userDoc = useAppStore((s) => s.userDoc);
  const biometrics = useAppStore((s) => s.biometrics);
  const checkIns = useAppStore((s) => s.checkIns);
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const quickDockOpen = useAppStore((s) => s.quickDockOpen);
  const coachOpen = useCoachStore((s) => s.open);
  const closeQuickDock = useAppStore((s) => s.closeQuickDock);
  const saveUserDocument = useAppStore((s) => s.saveUserDocument);

  const [weighInOpen, setWeighInOpen] = useState(false);
  const [logger, setLogger] = useState<{
    open: boolean;
    tab: LoggerTab;
    photoMode: 'meal_photo' | 'nutrition_label';
  }>({ open: false, tab: 'search', photoMode: 'meal_photo' });
  const loggerOpenedWith = useRef(new Set<string>());
  const [fitnessTrigger, setFitnessTrigger] = useState<FitnessScreenProps['externalTrigger']>(
    null
  );
  const [rerunningOnboarding, setRerunningOnboarding] = useState(false);
  const [analyticsInitialView, setAnalyticsInitialView] =
    useState<AnalyticsSubScreen>('weight_trend');
  // Dedicated drill-in sub-views ("< Weight Trend", "< Profile", "< Customize Dashboard")
  const [drillInView, setDrillInView] = useState<
    'none' | 'weight_trend' | 'profile' | 'customize_dashboard' | 'why_plan' | 'habits'
  >('none');

  const openAnalytics = (view: AnalyticsSubScreen = 'weight_trend') => {
    setAnalyticsInitialView(view);
    setDrillInView('weight_trend');
  };

  const checkInDue = useMemo(() => {
    if (!userDoc) return false;
    return computeCheckInCountdown({ userDoc, checkIns, biometrics }).isCheckInReady;
  }, [userDoc, checkIns, biometrics]);

  // Food opens over whatever screen you are on, and leaves you there
  const openLogger = (
    tab: LoggerTab,
    photoMode: 'meal_photo' | 'nutrition_label' = 'meal_photo'
  ) => {
    loggerOpenedWith.current = new Set(loggedIds());
    setLogger({ open: true, tab, photoMode });
  };

  const closeLogger = () => {
    setLogger((l) => ({ ...l, open: false }));
    // Today and Food show the food arriving. Any other screen says it in words.
    const seen = drillInView === 'none' && (activeTab === 'hub' || activeTab === 'nutrition');
    const added = loggedIds().filter((id) => !loggerOpenedWith.current.has(id)).length;
    const { toast, showToast } = useToastStore.getState();
    if (seen || added === 0 || toast) return;
    const { selectedDate } = useAppStore.getState();
    const day = selectedDate === toLocalDateKey() ? 'today' : formatShortDate(selectedDate);
    showToast(`${added === 1 ? '1 food' : `${added} foods`} added to ${day}`);
  };

  const handleQuickAction = (action: QuickActionType) => {
    const loggerTabs: Partial<Record<QuickActionType, LoggerTab>> = {
      search_usda: 'search',
      scan_barcode: 'barcode',
      ai_text_log: 'ai_text',
      ai_meal_photo: 'ai_photo',
      label_scan: 'ai_photo',
      recipe_import: 'recipe',
      quick_add: 'quick_add',
      quick_edit_day: 'quick_add',
    };
    const loggerTab = loggerTabs[action];
    if (loggerTab) {
      openLogger(loggerTab, action === 'label_scan' ? 'nutrition_label' : 'meal_photo');
      return;
    }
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
    if (action === 'search_exercises') {
      setFitnessTrigger('search');
      setActiveTab('fitness');
      return;
    }
  };

  const handleCoachNavigate = (dest: BuddyDestination) => {
    switch (dest) {
      case 'dashboard':
        setDrillInView('none');
        setActiveTab('hub');
        return;
      case 'food_log':
        setDrillInView('none');
        setActiveTab('nutrition');
        return;
      case 'fitness':
        setDrillInView('none');
        setActiveTab('fitness');
        return;
      case 'strategy':
        setDrillInView('none');
        setActiveTab('analytics');
        return;
      case 'weight_trend':
        setDrillInView('weight_trend');
        return;
      case 'profile':
        setDrillInView('profile');
        return;
      case 'search_food':
        handleQuickAction('search_usda');
        return;
      case 'scan_barcode':
        handleQuickAction('scan_barcode');
        return;
      case 'photo_log':
        handleQuickAction('ai_meal_photo');
        return;
      case 'quick_add':
        handleQuickAction('quick_add');
        return;
      case 'log_weight':
        handleQuickAction('log_weight');
        return;
      case 'start_workout':
        handleQuickAction('start_workout_coach');
        return;
      case 'log_cardio':
        handleQuickAction('log_cardio');
        return;
      case 'habits':
        setDrillInView('habits');
        return;
    }
  };

  // The rest arrives while Today is being read, so opening it later shows it straight away
  const setUp = Boolean(userDoc?.onboardingCompleted);
  React.useEffect(() => (setUp ? preloadWhenIdle(LATER) : undefined), [setUp]);

  // Clear drill-in whenever the user switches primary bottom tab
  React.useEffect(() => {
    setDrillInView('none');
  }, [activeTab]);

  const screenKey = drillInView !== 'none' ? `drill_${drillInView}` : `tab_${activeTab}`;
  useScreenScroll(screenKey);

  return (
    <AppErrorBoundary>
      <AuthGate
      renderOnboarding={() => (
        <ScreenOnDemand>
          <OnboardingWizard
            uid={authUid || ''}
            displayName={authDisplayName || 'Athlete'}
            email={authEmail || ''}
            initialAnswers={userDoc?.onboardingAnswers}
            onComplete={(doc) => saveUserDocument(doc)}
          />
        </ScreenOnDemand>
      )}
      renderApp={() =>
        rerunningOnboarding ? (
          <ScreenOnDemand>
            <OnboardingWizard
              uid={userDoc?.uid || authUid || ''}
              displayName={userDoc?.profile.displayName || authDisplayName}
              email={userDoc?.profile.email || authEmail}
              initialAnswers={userDoc?.onboardingAnswers}
              onCancel={() => setRerunningOnboarding(false)}
              onComplete={(doc) => {
                saveUserDocument(doc);
                setRerunningOnboarding(false);
              }}
            />
          </ScreenOnDemand>
        ) : (
          <AppShell
            onQuickAction={handleQuickAction}
            onSelectTab={(tab) => {
              if (drillInView === 'none' && tab === activeTab) scrollToTop();
              setDrillInView('none');
              setActiveTab(tab);
            }}
            hideSearchPillBar={drillInView !== 'none'}
            showStrategyBadge={checkInDue}
          >
            <div key={screenKey} className="mf-screen-enter">
              <ScreenOnDemand>
                {drillInView === 'weight_trend' ? (
                  <AnalyticsScreen
                    initialView={analyticsInitialView}
                    onBack={() => setDrillInView('none')}
                    onQuickLogFood={() => handleQuickAction('search_usda')}
                  />
                ) : drillInView === 'customize_dashboard' ? (
                  <CustomizeDashboardScreen onBack={() => setDrillInView('none')} />
                ) : drillInView === 'habits' ? (
                  <HabitsScreen onBack={() => setDrillInView('none')} />
                ) : drillInView === 'why_plan' ? (
                  <WhyPlanScreen onBack={() => setDrillInView('none')} />
                ) : drillInView === 'profile' ? (
                  <ProfileLabScreen
                    onBack={() => setDrillInView('none')}
                    onRerunOnboarding={() => {
                      setDrillInView('none');
                      setRerunningOnboarding(true);
                    }}
                    onOpenWeighIn={() => setWeighInOpen(true)}
                  />
                ) : (
                  <>
                    {activeTab === 'hub' && (
                      <HubScreen
                        onQuickAction={handleQuickAction}
                        onOpenAnalytics={openAnalytics}
                        onOpenProfile={() => setDrillInView('profile')}
                        onOpenCustomize={() => setDrillInView('customize_dashboard')}
                        onOpenHabits={() => setDrillInView('habits')}
                      />
                    )}
                    {activeTab === 'nutrition' && (
                      <NutritionScreen onOpenLogger={openLogger} />
                    )}
                    {activeTab === 'fitness' && (
                      <FitnessScreen
                        onOpenWhyPlan={() => setDrillInView('why_plan')}
                        onLogFood={() => handleQuickAction('search_usda')}
                        externalTrigger={fitnessTrigger}
                        onClearExternalTrigger={() => setFitnessTrigger(null)}
                      />
                    )}
                    {activeTab === 'analytics' && (
                      <StrategyScreen
                        onOpenWhyPlan={() => setDrillInView('why_plan')}
                        onOpenProfile={() => setDrillInView('profile')}
                        onOpenAnalytics={() => openAnalytics('weight_trend')}
                      />
                    )}
                    {activeTab === 'profile' && (
                      <ProfileLabScreen
                        onBack={() => setActiveTab('hub')}
                        onRerunOnboarding={() => setRerunningOnboarding(true)}
                        onOpenWeighIn={() => setWeighInOpen(true)}
                      />
                    )}
                  </>
                )}
              </ScreenOnDemand>
            </div>

            <QuickActionDock
              open={quickDockOpen}
              onClose={closeQuickDock}
              onSelectAction={handleQuickAction}
            />
            <SheetOnDemand open={logger.open} onClose={closeLogger}>
              <FoodLoggerSheet
                open={logger.open}
                initialTab={logger.tab}
                initialPhotoMode={logger.photoMode}
                onClose={closeLogger}
              />
            </SheetOnDemand>
            <SheetOnDemand open={coachOpen} onClose={() => useCoachStore.getState().closeCoach()}>
              <CoachSheet onNavigate={handleCoachNavigate} />
            </SheetOnDemand>
            <SheetOnDemand open={weighInOpen} onClose={() => setWeighInOpen(false)}>
              <WeighInModal open={weighInOpen} onClose={() => setWeighInOpen(false)} />
            </SheetOnDemand>
          </AppShell>
        )
      }
      />
    </AppErrorBoundary>
  );
};

export default App;
