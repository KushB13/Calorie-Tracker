import React, { useState } from 'react';
import {
  Bot,
  Camera,
  Check,
  ChevronLeft,
  Cloud,
  Download,
  Dumbbell,
  LogOut,
  Plus,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  User,
  X,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useBuddyStore } from '@/store/useBuddyStore';
import { BuddyPickerGrid } from '@/components/buddy/BuddyPickerGrid';
import { BUDDY_SPRITES } from '@/components/buddy/buddySprites';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { performSignOut } from '@/components/AuthGate';
import { reconcileSafeMacroTargets } from '@/lib/adaptiveEngine';
import { buildSplitDays } from '@/lib/onboardingEngine';
import { MICRONUTRIENTS } from '@/data/micronutrients';
import { compressImageToJpeg1024 } from '@/services/aiService';
import {
  displayWeightValue,
  formatHeight,
  formatMeasurement,
  formatWeight,
  parseWeightInputToKg,
  weightUnitLabel,
} from '@/utils/units';
import type {
  DietaryPattern,
  PrimaryGoal,
  ProgramMode,
  ShortcutsConfig,
  UnitSystem,
} from '@/types';

export interface ProfileLabScreenProps {
  onBack?: () => void;
  onRerunOnboarding: () => void;
  onOpenWeighIn: () => void;
  onOpenCoachChat?: () => void;
}

type ProfileSection = 'goals' | 'preferences' | 'training' | 'data';

const GOAL_OPTIONS: { id: PrimaryGoal; label: string }[] = [
  { id: 'fat_loss', label: 'Lose Weight' },
  { id: 'maintenance', label: 'Maintain' },
  { id: 'muscle_gain', label: 'Gain Weight' },
  { id: 'body_recomp', label: 'Body Recomp' },
  { id: 'athletic', label: 'Athletic' },
];

const DIET_OPTIONS: { id: DietaryPattern; label: string }[] = [
  { id: 'vegetarian_dairy', label: 'Lacto-Veg (Dairy OK)' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'omnivore', label: 'Omnivore' },
  { id: 'custom', label: 'Custom' },
];

const CHECKIN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const FEATURED_MICRO_KEYS = [
  'vitamin_d',
  'vitamin_b12',
  'iron',
  'magnesium',
  'calcium',
  'zinc',
  'potassium',
  'omega_3_ala',
  'dietary_fiber',
  'vitamin_c',
  'folate',
  'choline',
];

export const ProfileLabScreen: React.FC<ProfileLabScreenProps> = ({
  onBack,
  onRerunOnboarding,
  onOpenWeighIn,
  onOpenCoachChat,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const syncStatus = useAppStore((s) => s.syncStatus);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const checkIns = useAppStore((s) => s.checkIns);
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const customExercises = useAppStore((s) => s.customExercises);
  const selectedDate = useAppStore((s) => s.selectedDate);

  const saveUserDocument = useAppStore((s) => s.saveUserDocument);
  const updateProgramMode = useAppStore((s) => s.updateProgramMode);
  const updateUnitSystem = useAppStore((s) => s.updateUnitSystem);
  const updateShortcutsConfig = useAppStore((s) => s.updateShortcutsConfig);
  const buddySpecies = useBuddyStore((s) => s.species);
  const buddyRoamEnabled = useBuddyStore((s) => s.roamEnabled);
  const setBuddySpecies = useBuddyStore((s) => s.setSpecies);
  const setBuddyRoamEnabled = useBuddyStore((s) => s.setRoamEnabled);
  const toggleCycleTracking = useAppStore((s) => s.toggleCycleTracking);
  const setActiveGymProfile = useAppStore((s) => s.setActiveGymProfile);
  const saveBiometricEntry = useAppStore((s) => s.saveBiometricEntry);

  const [section, setSection] = useState<ProfileSection>('goals');
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [allergyDraft, setAllergyDraft] = useState('');

  const unitSystem = userDoc.profile.unitSystem;
  const wtUnit = weightUnitLabel(unitSystem);

  // Editable local fields synced with store
  const [nameDraft, setNameDraft] = useState(userDoc.profile.displayName);
  const [ageDraft, setAgeDraft] = useState(String(userDoc.profile.age));
  const [goalWeightDraft, setGoalWeightDraft] = useState(
    userDoc.profile.goalWeightKg
      ? String(displayWeightValue(userDoc.profile.goalWeightKg, unitSystem, 1))
      : ''
  );
  const [calDraft, setCalDraft] = useState(String(userDoc.macroTargets.calories));
  const [protDraft, setProtDraft] = useState(String(userDoc.macroTargets.proteinG));
  const [carbDraft, setCarbDraft] = useState(String(userDoc.macroTargets.carbsG));
  const [fatDraft, setFatDraft] = useState(String(userDoc.macroTargets.fatG));
  const [stepGoalDraft, setStepGoalDraft] = useState(
    String(userDoc.expenditureModifiers.baselineSteps || 8000)
  );

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 2200);
  };

  const patchUserDoc = (updater: (draft: typeof userDoc) => typeof userDoc, toastMsg: string) => {
    const cloned = JSON.parse(JSON.stringify(userDoc)) as typeof userDoc;
    const updated = updater(cloned);
    updated.updatedAt = Date.now();
    saveUserDocument(updated);
    flashSaved(toastMsg);
  };

  const handleSaveIdentityAndMacros = (e: React.FormEvent) => {
    e.preventDefault();
    const nextAge = Math.max(5, Math.min(110, parseInt(ageDraft, 10) || userDoc.profile.age));
    const parsedGoalWt = parseFloat(goalWeightDraft);
    const nextP = parseInt(protDraft, 10) || userDoc.macroTargets.proteinG;
    const nextC = parseInt(carbDraft, 10) || userDoc.macroTargets.carbsG;
    const nextF = parseInt(fatDraft, 10) || userDoc.macroTargets.fatG;
    const parsedCal = parseInt(calDraft, 10) || nextP * 4 + nextC * 4 + nextF * 9;

    const previewDoc = {
      ...userDoc,
      profile: { ...userDoc.profile, age: nextAge },
    };
    const { macroTargets, floorCapped, safetyFloorKcal } = reconcileSafeMacroTargets(previewDoc, {
      calories: parsedCal,
      proteinG: nextP,
      carbsG: nextC,
      fatG: nextF,
    });

    setCalDraft(String(macroTargets.calories));
    setProtDraft(String(macroTargets.proteinG));
    setCarbDraft(String(macroTargets.carbsG));
    setFatDraft(String(macroTargets.fatG));

    patchUserDoc(
      (d) => {
        d.profile.displayName = nameDraft.trim() || d.profile.displayName;
        d.profile.age = nextAge;
        if (!Number.isNaN(parsedGoalWt) && parsedGoalWt > 20) {
          d.profile.goalWeightKg = parseWeightInputToKg(parsedGoalWt, unitSystem);
        }
        d.macroTargets = macroTargets;
        return d;
      },
      floorCapped
        ? `Saved (protected at ${safetyFloorKcal} kcal floor)`
        : 'Goals & macro targets saved'
    );
  };

  const handleSelectGoal = (goal: PrimaryGoal) => {
    const rateMap: Record<PrimaryGoal, number> = {
      fat_loss: -0.6,
      maintenance: 0,
      muscle_gain: 0.35,
      body_recomp: -0.15,
      athletic: 0.1,
    };
    patchUserDoc(
      (d) => {
        d.activePlan.goal = goal;
        d.activePlan.weeklyRatePctBW = rateMap[goal];
        return d;
      },
      `Goal updated to ${GOAL_OPTIONS.find((g) => g.id === goal)?.label}`
    );
  };

  const handleSelectSplit = (splitKey: 'upper_lower' | 'ppl' | 'full_body', days: number) => {
    const built = buildSplitDays(splitKey, days);
    patchUserDoc(
      (d) => {
        d.profile.weeklyLiftingDays = days;
        d.activePlan.splitName = built.splitName;
        d.activePlan.splitDays = built.splitDays;
        return d;
      },
      `Split switched to ${built.splitName}`
    );
  };

  const handleTogglePriorityMicro = (key: string) => {
    patchUserDoc(
      (d) => {
        const exists = d.priorityMicronutrients.includes(key);
        d.priorityMicronutrients = exists
          ? d.priorityMicronutrients.filter((k) => k !== key)
          : [...d.priorityMicronutrients, key];
        return d;
      },
      'Pinned micronutrients updated'
    );
  };

  const handleAddAllergy = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = allergyDraft.trim();
    if (!trimmed) return;
    setAllergyDraft('');
    patchUserDoc(
      (d) => {
        d.profile.allergies = Array.from(new Set([...d.profile.allergies, trimmed]));
        return d;
      },
      `Added exclusion: ${trimmed}`
    );
  };

  const handleRemoveAllergy = (item: string) => {
    patchUserDoc(
      (d) => {
        d.profile.allergies = d.profile.allergies.filter((a) => a !== item);
        return d;
      },
      `Removed exclusion: ${item}`
    );
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      userDoc,
      dailyLogs,
      biometrics,
      workouts,
      checkIns,
      customFoods,
      customRecipes,
      customExercises,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `obsidian-telemetry-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadProgressPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToJpeg1024(file);
    const existing = biometrics[selectedDate] || {
      date: selectedDate,
      measurements: {},
      updatedAt: Date.now(),
    };
    saveBiometricEntry({ ...existing, progressPhotoRef: compressed.dataUrl });
  };

  const photoBiometrics = Object.values(biometrics)
    .filter((b) => Boolean(b.progressPhotoRef))
    .sort((a, b) => b.date.localeCompare(a.date));

  const latestMeas = Object.values(biometrics)
    .filter((b) => Object.keys(b.measurements || {}).length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  const shortcutMeta: { key: keyof ShortcutsConfig; label: string }[] = [
    { key: 'showBarcode', label: 'Barcode' },
    { key: 'showAiPhoto', label: 'AI Photo' },
    { key: 'showAiText', label: 'AI Text' },
    { key: 'showQuickAdd', label: 'Quick Add' },
    { key: 'showWorkout', label: 'Workout' },
    { key: 'showCardio', label: 'Cardio' },
    { key: 'showWeight', label: 'Weigh-In' },
  ];

  const syncLabel =
    syncStatus === 'synced'
      ? 'Cloud Synced'
      : syncStatus === 'syncing'
        ? 'Syncing...'
        : 'Offline Cached';
  const syncColor =
    syncStatus === 'synced'
      ? '#50B87F'
      : syncStatus === 'syncing'
        ? '#5B9DF9'
        : '#A882F6';

  return (
    <div className="min-h-dvh flex flex-col bg-[#121212]">
      {/* Sticky Top Header (#1B1B1B — matches DASHBOARD, STRATEGY, AI COACH) */}
      <header className="sticky top-0 z-20 bg-[#1B1B1B]/95 backdrop-blur-md border-b border-[#262626] px-4 h-16 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#363636] flex items-center justify-center text-white cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="mf-display-title text-[20px]">PROFILE</h1>
        <button
          type="button"
          onClick={() => void performSignOut()}
          aria-label="Sign Out"
          className="w-9 h-9 rounded-full bg-[#2B2B2B] hover:bg-[#363636] flex items-center justify-center text-[#D4D4D4] hover:text-white cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      {/* Saved Confirmation Toast */}
      {savedToast && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-full bg-[#50B87F] text-[#121212] text-[12px] font-semibold shadow-xl inline-flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Upper Identity & Quick AI Customizer Banner (#1B1B1B) */}
      <div className="bg-[#1B1B1B] px-4 pt-4 pb-4 space-y-3 border-b border-[#262626]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-full bg-[#2B2B2B] border border-[#3E3E3E] flex items-center justify-center text-white font-bold text-[18px] shrink-0">
              {(userDoc.profile.displayName || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-[17px] font-bold text-white truncate">
                {userDoc.profile.displayName}
              </div>
              <div className="text-[11.5px] text-[#9E9E9E] truncate">{userDoc.profile.email}</div>
              <div className="text-[11px] font-mono-telemetry text-[#BDBDBD] mt-0.5">
                {formatWeight(userDoc.profile.currentWeightKg, unitSystem)} •{' '}
                {formatHeight(userDoc.profile.heightCm, unitSystem)} • {userDoc.profile.age}y
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#222222] border border-[#2E2E2E] text-[10.5px] font-mono-telemetry text-white shrink-0">
            <Cloud className="w-3 h-3" style={{ color: syncColor }} />
            <span>{syncLabel}</span>
          </div>
        </div>

        {/* One-Tap AI Customizer Banner */}
        {onOpenCoachChat && (
          <button
            type="button"
            onClick={onOpenCoachChat}
            className="w-full p-3 rounded-2xl bg-[#222222] hover:bg-[#2B2B2B] border border-[#2E2E2E] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#2B2B2B] border border-[#343434] flex items-center justify-center text-[#A882F6] shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-white">
                  Customize Anything with AI Coach
                </div>
                <div className="text-[11px] text-[#9E9E9E] truncate">
                  Chat to change calories, goals, splits, micros &amp; more
                </div>
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-[#A882F6] shrink-0" />
          </button>
        )}

        {/* Section Switcher */}
        <SegmentedControl<ProfileSection>
          fullWidth
          size="sm"
          value={section}
          onChange={setSection}
          options={[
            { value: 'goals', label: 'Goals' },
            { value: 'preferences', label: 'Prefs' },
            { value: 'training', label: 'Training' },
            { value: 'data', label: 'Data' },
          ]}
        />
      </div>

      {/* Main Editable Content */}
      <div className="p-4 space-y-4 pb-24">
        {/* ================================================================= */}
        {/* TAB 1: GOALS, TARGETS & BIOMETRICS                                */}
        {/* ================================================================= */}
        {section === 'goals' && (
          <>
            {/* Primary Goal Selector */}
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <Target className="w-4 h-4 text-[#5B9DF9]" />
                <span>Primary Goal</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {GOAL_OPTIONS.map((g) => {
                  const active = userDoc.activePlan.goal === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleSelectGoal(g.id)}
                      className={`h-10 px-3 rounded-xl text-[12.5px] font-medium border text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-white text-[#121212] border-white font-semibold'
                          : 'bg-[#242424] border-[#333333] text-[#D4D4D4] hover:text-white'
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-[#2A2A2A] space-y-3">
                <div>
                  <div className="text-[11.5px] text-[#9E9E9E] mb-1.5">Coaching Mode</div>
                  <SegmentedControl<ProgramMode>
                    fullWidth
                    size="sm"
                    value={userDoc.programMode}
                    onChange={updateProgramMode}
                    options={[
                      { value: 'coached', label: 'Coached' },
                      { value: 'collaborative', label: 'Collaborative' },
                      { value: 'manual', label: 'Manual' },
                    ]}
                  />
                </div>

                <div>
                  <div className="text-[11.5px] text-[#9E9E9E] mb-1.5">Weekly Check-In Day</div>
                  <div className="grid grid-cols-7 gap-1">
                    {CHECKIN_DAYS.map((day) => {
                      const active =
                        userDoc.activePlan.checkInDay.toLowerCase() === day.toLowerCase();
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() =>
                            patchUserDoc(
                              (d) => {
                                d.activePlan.checkInDay = day;
                                return d;
                              },
                              `Check-in day set to ${day}`
                            )
                          }
                          className={`py-1.5 rounded-full text-[11px] font-medium text-center cursor-pointer ${
                            active
                              ? 'bg-white text-[#121212] font-semibold'
                              : 'bg-[#262626] text-[#9E9E9E] hover:text-white'
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div>
                    <div className="text-[13px] font-medium text-white">Calorie Cycling</div>
                    <div className="text-[11px] text-[#9E9E9E]">
                      {userDoc.activePlan.calorieCyclingEnabled
                        ? '+150 kcal training / -150 kcal rest'
                        : 'Even daily calorie distribution'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchUserDoc(
                        (d) => {
                          const nextVal = !d.activePlan.calorieCyclingEnabled;
                          d.activePlan.calorieCyclingEnabled = nextVal;
                          d.activePlan.trainingDayDeltaKcal = nextVal ? 150 : 0;
                          d.activePlan.restDayDeltaKcal = nextVal ? -150 : 0;
                          return d;
                        },
                        'Calorie cycling updated'
                      )
                    }
                    className={`px-3 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer ${
                      userDoc.activePlan.calorieCyclingEnabled
                        ? 'bg-white text-[#121212]'
                        : 'bg-[#2B2B2B] text-[#9E9E9E]'
                    }`}
                  >
                    {userDoc.activePlan.calorieCyclingEnabled ? 'Shifted' : 'Even'}
                  </button>
                </div>
              </div>
            </div>

            {/* Direct Identity, Goal Weight & Macro Editor */}
            <form
              onSubmit={handleSaveIdentityAndMacros}
              className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3.5"
            >
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <User className="w-4 h-4 text-[#A882F6]" />
                <span>Profile &amp; Daily Macro Targets</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="type-micro-label block mb-1">DISPLAY NAME</label>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="type-micro-label block mb-1">AGE</label>
                  <input
                    type="number"
                    value={ageDraft}
                    onChange={(e) => setAgeDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] font-mono-telemetry text-[13px] text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="type-micro-label block mb-1">
                    GOAL WEIGHT ({wtUnit.toUpperCase()})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Optional"
                    value={goalWeightDraft}
                    onChange={(e) => setGoalWeightDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] font-mono-telemetry text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="type-micro-label block mb-1">CALORIES (KCAL)</label>
                  <input
                    type="number"
                    value={calDraft}
                    onChange={(e) => setCalDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] font-mono-telemetry text-[13px] text-[#5B9DF9] font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="type-micro-label block mb-1 text-[#F5805B]">PROTEIN (G)</label>
                  <input
                    type="number"
                    value={protDraft}
                    onChange={(e) => setProtDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] font-mono-telemetry text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="type-micro-label block mb-1 text-[#50B87F]">CARBS (G)</label>
                  <input
                    type="number"
                    value={carbDraft}
                    onChange={(e) => setCarbDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] font-mono-telemetry text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="type-micro-label block mb-1 text-[#F8D053]">FAT (G)</label>
                  <input
                    type="number"
                    value={fatDraft}
                    onChange={(e) => setFatDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] font-mono-telemetry text-[13px] text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-10 mf-btn-white text-[13px] cursor-pointer"
              >
                Save Goals &amp; Macros
              </button>
            </form>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 2: DIETARY, LIFESTYLE & MICRONUTRIENT PREFERENCES             */}
        {/* ================================================================= */}
        {section === 'preferences' && (
          <>
            {/* Units & Cycle Tracking */}
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-4">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <Sliders className="w-4 h-4 text-[#5B9DF9]" />
                <span>Units &amp; App Preferences</span>
              </div>

              <div>
                <div className="text-[11.5px] text-[#9E9E9E] mb-1.5">Measurement Units</div>
                <SegmentedControl<UnitSystem>
                  fullWidth
                  size="sm"
                  value={unitSystem}
                  onChange={updateUnitSystem}
                  options={[
                    { value: 'imperial', label: 'Imperial (lb, ft)' },
                    { value: 'metric', label: 'Metric (kg, cm)' },
                  ]}
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#2A2A2A]">
                <div>
                  <div className="text-[13px] font-medium text-white">Cycle Phase Tagging</div>
                  <div className="text-[11px] text-[#9E9E9E]">Optional neutral daily tags</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCycleTracking(!userDoc.cycleTrackingEnabled)}
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold cursor-pointer ${
                    userDoc.cycleTrackingEnabled
                      ? 'bg-white text-[#121212]'
                      : 'bg-[#2B2B2B] text-[#9E9E9E]'
                  }`}
                >
                  {userDoc.cycleTrackingEnabled ? 'On' : 'Off'}
                </button>
              </div>

              {/* Quick-Action Dock Shortcuts */}
              <div className="pt-2 border-t border-[#2A2A2A] space-y-2">
                <div className="text-[11.5px] text-[#9E9E9E]">Quick-Capture Dock Shortcuts</div>
                <div className="flex flex-wrap gap-1.5">
                  {shortcutMeta.map((item) => {
                    const enabled = userDoc.shortcutsConfig[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          updateShortcutsConfig({
                            ...userDoc.shortcutsConfig,
                            [item.key]: !enabled,
                          })
                        }
                        className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium border cursor-pointer ${
                          enabled
                            ? 'bg-white text-[#121212] border-white font-semibold'
                            : 'bg-[#242424] border-[#333333] text-[#9E9E9E]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Pixel Buddy Companion (5 Avatars + Roaming Toggle) */}
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                  <Sparkles
                    className="w-4 h-4"
                    style={{ color: BUDDY_SPRITES[buddySpecies].accent }}
                  />
                  <span>Pixel Buddy Partner</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBuddyRoamEnabled(!buddyRoamEnabled)}
                  className={`px-3 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                    buddyRoamEnabled
                      ? 'bg-white text-[#121212]'
                      : 'bg-[#2B2B2B] text-[#9E9E9E]'
                  }`}
                >
                  {buddyRoamEnabled ? 'Roaming On' : 'Docked'}
                </button>
              </div>
              <p className="text-[12px] text-[#9E9E9E]">
                Choose your 2D pixel companion. Tap your buddy on any screen to chat or get help
                finding tools (powered by the Intelligence AI key).
              </p>
              <BuddyPickerGrid selected={buddySpecies} onSelect={setBuddySpecies} />
            </div>

            {/* Dietary Guardrails & Allergies */}
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3.5">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-[#50B87F]" />
                <span>Dietary Guardrails &amp; Exclusions</span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-[#242424] border border-[#323232]">
                <div className="pr-2">
                  <div className="text-[13px] font-medium text-white">
                    Strict No Meat, Fish, or Eggs
                  </div>
                  <div className="text-[11px] text-[#9E9E9E]">
                    Dairy allowed • filters food search &amp; AI logs
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    patchUserDoc(
                      (d) => {
                        d.profile.strictNoMeatFishEggs = !d.profile.strictNoMeatFishEggs;
                        return d;
                      },
                      'Dietary guardrail updated'
                    )
                  }
                  className={`px-3 py-1.5 rounded-full text-[12px] font-semibold shrink-0 cursor-pointer ${
                    userDoc.profile.strictNoMeatFishEggs
                      ? 'bg-[#50B87F] text-[#121212]'
                      : 'bg-[#2B2B2B] text-[#9E9E9E]'
                  }`}
                >
                  {userDoc.profile.strictNoMeatFishEggs ? 'Active' : 'Off'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DIET_OPTIONS.map((opt) => {
                  const active = userDoc.profile.dietaryPattern === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        patchUserDoc(
                          (d) => {
                            d.profile.dietaryPattern = opt.id;
                            return d;
                          },
                          `Diet set to ${opt.label}`
                        )
                      }
                      className={`px-3 py-1.5 rounded-full text-[11.5px] font-medium border cursor-pointer ${
                        active
                          ? 'bg-white text-[#121212] border-white font-semibold'
                          : 'bg-[#242424] border-[#333333] text-[#9E9E9E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Allergies */}
              <div className="space-y-2 pt-1">
                <div className="text-[11.5px] text-[#9E9E9E]">Allergies &amp; Excluded Foods</div>
                <form onSubmit={handleAddAllergy} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add allergy (e.g. Peanuts, Soy)..."
                    value={allergyDraft}
                    onChange={(e) => setAllergyDraft(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-xl bg-[#242424] border border-[#333333] text-[12.5px] text-white placeholder:text-[#7A7A7A]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 rounded-xl bg-[#2B2B2B] hover:bg-[#353535] text-white text-[12px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>
                {userDoc.profile.allergies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {userDoc.profile.allergies.map((a) => (
                      <span
                        key={a}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#262626] border border-[#383838] text-[11.5px] text-white"
                      >
                        {a}
                        <button
                          type="button"
                          onClick={() => handleRemoveAllergy(a)}
                          className="text-[#9E9E9E] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Pinned Priority Micronutrients */}
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-[14px] font-semibold text-white">Pinned Micronutrients</div>
                <span className="text-[11px] font-mono-telemetry text-[#5B9DF9]">
                  {userDoc.priorityMicronutrients.length} pinned
                </span>
              </div>
              <p className="text-[11.5px] text-[#9E9E9E]">
                Highlight key nutrients at the top of your 84-micronutrient lab view.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FEATURED_MICRO_KEYS.map((key) => {
                  const def = MICRONUTRIENTS.find((m) => m.key === key);
                  if (!def) return null;
                  const pinned = userDoc.priorityMicronutrients.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleTogglePriorityMicro(key)}
                      className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-medium border cursor-pointer transition-colors ${
                        pinned
                          ? 'bg-white text-[#121212] border-white font-semibold'
                          : 'bg-[#242424] border-[#333333] text-[#9E9E9E] hover:text-white'
                      }`}
                    >
                      {def.shortName}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 3: TRAINING SPLIT, STEPS & GYM PROFILES                       */}
        {/* ================================================================= */}
        {section === 'training' && (
          <>
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
              <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                <Dumbbell className="w-4 h-4 text-[#A882F6]" />
                <span>Training Split &amp; Step Target</span>
              </div>
              <div className="text-[12px] text-[#9E9E9E]">
                Active: <span className="text-white font-medium">{userDoc.activePlan.splitName}</span>{' '}
                ({userDoc.profile.weeklyLiftingDays} days/wk)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectSplit('upper_lower', 4)}
                  className={`p-2.5 rounded-xl border text-[12px] font-medium cursor-pointer ${
                    userDoc.activePlan.splitName.toLowerCase().includes('upper')
                      ? 'bg-white text-[#121212] border-white font-semibold'
                      : 'bg-[#242424] border-[#333333] text-[#D4D4D4]'
                  }`}
                >
                  Upper / Lower (4d)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSplit('ppl', 5)}
                  className={`p-2.5 rounded-xl border text-[12px] font-medium cursor-pointer ${
                    userDoc.activePlan.splitName.toLowerCase().includes('push')
                      ? 'bg-white text-[#121212] border-white font-semibold'
                      : 'bg-[#242424] border-[#333333] text-[#D4D4D4]'
                  }`}
                >
                  Push Pull Legs (5d)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSplit('full_body', 3)}
                  className={`p-2.5 rounded-xl border text-[12px] font-medium cursor-pointer ${
                    userDoc.activePlan.splitName.toLowerCase().includes('full')
                      ? 'bg-white text-[#121212] border-white font-semibold'
                      : 'bg-[#242424] border-[#333333] text-[#D4D4D4]'
                  }`}
                >
                  Full Body (3d)
                </button>
              </div>

              <div className="pt-2 border-t border-[#2A2A2A] flex items-end gap-2">
                <div className="flex-1">
                  <label className="type-micro-label block mb-1">DAILY STEP GOAL</label>
                  <input
                    type="number"
                    step={500}
                    value={stepGoalDraft}
                    onChange={(e) => setStepGoalDraft(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#242424] border border-[#333333] font-mono-telemetry text-[13px] text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const steps = Math.max(1000, Math.min(40000, parseInt(stepGoalDraft, 10) || 8000));
                    patchUserDoc(
                      (d) => {
                        d.expenditureModifiers.baselineSteps = steps;
                        return d;
                      },
                      `Step goal set to ${steps.toLocaleString()}`
                    );
                  }}
                  className="h-10 px-4 mf-btn-white text-[12.5px] cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>

            {/* Gym Profiles */}
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-2.5">
              <div className="text-[14px] font-semibold text-white">Gym Profiles</div>
              {userDoc.gymProfiles.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGymProfile(g.id)}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                    g.id === userDoc.activeGymProfileId
                      ? 'border-2 border-white bg-[#262626]'
                      : 'border-[#333333] bg-[#181818]'
                  }`}
                >
                  <div>
                    <div className="text-[13.5px] font-medium text-white">{g.name}</div>
                    <div className="text-[11px] text-[#9E9E9E]">{g.equipment.length} gear items</div>
                  </div>
                  {g.id === userDoc.activeGymProfileId && (
                    <span className="text-[10px] font-mono-telemetry text-white bg-[#383838] px-2 py-0.5 rounded-full">
                      ACTIVE
                    </span>
                  )}
                </button>
              ))}
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 4: MEASUREMENTS, PHOTOS, ACCOUNT & EXPORT                     */}
        {/* ================================================================= */}
        {section === 'data' && (
          <>
            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-[14px] font-semibold text-white">Measurements &amp; Photos</div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenWeighIn}
                    className="h-8 px-2.5 rounded-full bg-[#2B2B2B] text-[11.5px] text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5" /> Log
                  </button>
                  <label className="h-8 px-2.5 rounded-full bg-white text-[#121212] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" /> Photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadProgressPhoto(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="p-2.5 rounded-xl bg-[#262626]">
                  <div className="text-[#9E9E9E]">Waist</div>
                  <div className="text-[15px] font-bold font-mono-telemetry text-white mt-0.5">
                    {latestMeas?.measurements?.waistCm
                      ? formatMeasurement(latestMeas.measurements.waistCm, unitSystem)
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#262626]">
                  <div className="text-[#9E9E9E]">Custom Foods / Ex</div>
                  <div className="text-[15px] font-bold font-mono-telemetry text-white mt-0.5">
                    {Object.keys(customFoods).length} / {Object.keys(customExercises).length}
                  </div>
                </div>
              </div>

              {photoBiometrics.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {photoBiometrics.map((b) => (
                    <img
                      key={b.date}
                      src={b.progressPhotoRef}
                      alt={`Progress ${b.date}`}
                      className="w-full h-24 object-cover rounded-xl border border-[#343434]"
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-[#222222] border border-[#2E2E2E] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[14px] font-semibold text-white">Account &amp; Setup</div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1B1B1B] border border-[#2E2E2E] text-[10.5px] font-mono-telemetry text-white">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: syncColor }} />
                  {syncLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onRerunOnboarding}
                  className="h-10 rounded-xl bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Re-Run Setup</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="h-10 rounded-xl bg-[#2B2B2B] hover:bg-[#343434] border border-[#343434] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => void performSignOut()}
                className="w-full h-10 rounded-xl bg-[#1B1B1B] hover:bg-[#2B2B2B] border border-[#343434] text-[#D4D4D4] hover:text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out of Account</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
