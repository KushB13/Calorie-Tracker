import { setStepGoal } from '@/lib/stepGoal';
import React, { useState } from 'react';
import { Check, LogOut, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { DetailHeader } from '@/components/layout/ScreenHeader';
import { GOAL_OPTIONS } from '@/components/strategy/GoalEditorModal';
import { Ground } from '@/components/strata/Ground';
import { Row, Rows } from '@/components/strata/Rows';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { feelOn, setFeel } from '@/lib/feel';
import { performSignOut } from '@/components/AuthGate';
import { reconcileSafeMacroTargets, setCalorieCycling } from '@/lib/adaptiveEngine';
import { buildSplitDays } from '@/lib/onboardingEngine';
import { MICRONUTRIENTS } from '@/data/micronutrients';
import { compressImageToJpeg1024 } from '@/services/aiService';
import {
  formatHeight,
  formatMeasurement,
  formatWeight,
  parseWeightInputToKg,
  weightUnitLabel,
} from '@/utils/units';
import {
  buildProfileDrafts,
  getProfileDraftSyncKey,
  isProgressPhotoWithinBudget,
  MAX_PROGRESS_PHOTO_BYTES,
} from '@/utils/dataIntegrity';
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
}

type ProfileSection = 'goals' | 'preferences' | 'training' | 'data';

const DIET_OPTIONS: { id: DietaryPattern; label: string }[] = [
  { id: 'vegetarian_dairy', label: 'Vegetarian with dairy' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'omnivore', label: 'Everything' },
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
  'ala_omega3',
  'dietary_fiber',
  'vitamin_c',
  'folate',
  'choline',
];

/** One option out of a few. Picked ones fill with ink. */
const Choice: React.FC<{ label: string; active: boolean; onClick: () => void }> = ({
  label,
  active,
  onClick,
}) => (
  <button type="button" aria-pressed={active} onClick={onClick} className="mf-press mf-chip">
    {label}
  </button>
);

const Field: React.FC<{
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'number' | 'text';
  step?: number;
  /** Token class of the macro this field sets */
  color?: string;
}> = ({ id, label, value, onChange, type = 'number', step, color }) => (
  <div>
    <label htmlFor={id} className="flex items-center gap-1.5 mb-1.5 text-[0.875rem] text-ink-dim whitespace-nowrap">
      {color && <span className={`w-2.5 h-2.5 rounded-[3px] ${color}`} aria-hidden="true" />}
      {label}
    </label>
    <input
      id={id}
      type={type}
      inputMode={type === 'number' ? 'numeric' : undefined}
      step={step}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`mf-field w-full ${type === 'number' ? 'nums' : ''}`}
    />
  </div>
);

export const ProfileLabScreen: React.FC<ProfileLabScreenProps> = ({
  onBack,
  onRerunOnboarding,
  onOpenWeighIn,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const checkIns = useAppStore((s) => s.checkIns);
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const customExercises = useAppStore((s) => s.customExercises);
  const habits = useAppStore((s) => s.habits);
  const selectedDate = useAppStore((s) => s.selectedDate);

  const saveUserDocument = useAppStore((s) => s.saveUserDocument);
  const [feel, setFeelShown] = useState(feelOn);
  const updateProgramMode = useAppStore((s) => s.updateProgramMode);
  const updateUnitSystem = useAppStore((s) => s.updateUnitSystem);
  const updateShortcutsConfig = useAppStore((s) => s.updateShortcutsConfig);
  const toggleCycleTracking = useAppStore((s) => s.toggleCycleTracking);
  const setActiveGymProfile = useAppStore((s) => s.setActiveGymProfile);
  const saveBiometricEntry = useAppStore((s) => s.saveBiometricEntry);

  const [section, setSection] = useState<ProfileSection>('goals');
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [allergyDraft, setAllergyDraft] = useState('');

  const unitSystem = userDoc.profile.unitSystem;
  const wtUnit = weightUnitLabel(unitSystem);

  // Editable local fields synchronized whenever unitSystem or canonical userDoc fields change
  const draftSyncKey = getProfileDraftSyncKey(userDoc);
  const initialDrafts = buildProfileDrafts(userDoc);
  const [lastDraftSyncKey, setLastDraftSyncKey] = useState(draftSyncKey);
  const [nameDraft, setNameDraft] = useState(initialDrafts.nameDraft);
  const [ageDraft, setAgeDraft] = useState(initialDrafts.ageDraft);
  const [goalWeightDraft, setGoalWeightDraft] = useState(initialDrafts.goalWeightDraft);
  const [calDraft, setCalDraft] = useState(initialDrafts.calDraft);
  const [protDraft, setProtDraft] = useState(initialDrafts.protDraft);
  const [carbDraft, setCarbDraft] = useState(initialDrafts.carbDraft);
  const [fatDraft, setFatDraft] = useState(initialDrafts.fatDraft);
  const [stepGoalDraft, setStepGoalDraft] = useState(initialDrafts.stepGoalDraft);

  if (draftSyncKey !== lastDraftSyncKey) {
    const synced = buildProfileDrafts(userDoc);
    setLastDraftSyncKey(draftSyncKey);
    setNameDraft(synced.nameDraft);
    setAgeDraft(synced.ageDraft);
    setGoalWeightDraft(synced.goalWeightDraft);
    setCalDraft(synced.calDraft);
    setProtDraft(synced.protDraft);
    setCarbDraft(synced.carbDraft);
    setFatDraft(synced.fatDraft);
    setStepGoalDraft(synced.stepGoalDraft);
  }

  const savedTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      savedTimerRef.current = null;
      setSavedToast(null);
    }, 2200);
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
        ? `Saved, raised to the safe minimum of ${safetyFloorKcal} calories`
        : 'Changes saved'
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
      `Goal set to ${GOAL_OPTIONS.find((g) => g.id === goal)?.label.toLowerCase()}`
    );
  };

  const handleSelectSplit = (splitKey: 'upper_lower' | 'ppl' | 'full_body', days: number) => {
    const built = buildSplitDays(splitKey, days, userDoc);
    patchUserDoc(
      (d) => {
        d.profile.weeklyLiftingDays = days;
        d.activePlan.splitName = built.splitName;
        d.activePlan.splitDays = built.splitDays;
        d.activePlan.trainingReasons = built.reasons;
        return d;
      },
      `Plan switched to ${built.splitName}`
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
      'Nutrients updated'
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
      `${trimmed} added`
    );
  };

  const handleRemoveAllergy = (item: string) => {
    patchUserDoc(
      (d) => {
        d.profile.allergies = d.profile.allergies.filter((a) => a !== item);
        return d;
      },
      `${item} removed`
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
      habits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `obsidian-telemetry-${selectedDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downscaleDataUrl = (dataUrl: string, maxDim: number, quality: number): Promise<string> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
        const width = Math.max(1, Math.round(srcW * scale));
        const height = Math.max(1, Math.round(srcH * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.fillStyle = 'var(--color-canvas-alt)';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Could not decode image for thumbnail compression.'));
      img.src = dataUrl;
    });

  const handleUploadProgressPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      const compressed = await compressImageToJpeg1024(file);
      let safeDataUrl = compressed.dataUrl;
      if (!isProgressPhotoWithinBudget(safeDataUrl)) {
        safeDataUrl = await downscaleDataUrl(safeDataUrl, 720, 0.72);
      }
      if (!isProgressPhotoWithinBudget(safeDataUrl)) {
        safeDataUrl = await downscaleDataUrl(safeDataUrl, 560, 0.58);
      }
      if (!isProgressPhotoWithinBudget(safeDataUrl)) {
        setPhotoError(
          `Photo is still too large after compression (limit ${Math.round(MAX_PROGRESS_PHOTO_BYTES / 1000)} KB). Try a smaller or lower-resolution photo.`
        );
        return;
      }
      const existing = biometrics[selectedDate] || {
        date: selectedDate,
        measurements: {},
        updatedAt: Date.now(),
      };
      saveBiometricEntry({ ...existing, progressPhotoRef: safeDataUrl });
      flashSaved('Progress photo saved');
    } catch (err) {
      setPhotoError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save progress photo. Try a JPEG, PNG, or WebP image.'
      );
    } finally {
      inputEl.value = '';
    }
  };

  const photoBiometrics = Object.values(biometrics)
    .filter((b) => Boolean(b.progressPhotoRef))
    .sort((a, b) => b.date.localeCompare(a.date));

  const latestMeas = Object.values(biometrics)
    .filter((b) => Object.keys(b.measurements || {}).length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  const shortcutMeta: { key: keyof ShortcutsConfig; label: string }[] = [
    { key: 'showBarcode', label: 'Scan barcode' },
    { key: 'showAiPhoto', label: 'Photo of a meal' },
    { key: 'showAiText', label: 'Describe a meal' },
    { key: 'showQuickAdd', label: 'Quick add' },
    { key: 'showWorkout', label: 'Workout' },
    { key: 'showCardio', label: 'Cardio and steps' },
    { key: 'showWeight', label: 'Weigh in' },
  ];

  const normSplit = userDoc.activePlan.splitName
    .replace(/\s*\(deload week\)\s*/i, '')
    .toLowerCase()
    .trim();
  const splitOptions: { key: 'upper_lower' | 'ppl' | 'full_body'; days: number; label: string; active: boolean }[] = [
    {
      key: 'upper_lower',
      days: 4,
      label: 'Upper and lower, 4 days',
      active:
        ['upper / lower', 'upper/lower', 'upper / lower (4d)'].includes(normSplit) ||
        normSplit.startsWith('upper/lower 4') ||
        normSplit.startsWith('upper / lower 4'),
    },
    {
      key: 'ppl',
      days: 5,
      label: 'Push, pull, legs, 5 days',
      active:
        ['push / pull / legs', 'push pull legs', 'ppl'].includes(normSplit) ||
        normSplit.startsWith('push/pull/legs'),
    },
    {
      key: 'full_body',
      days: 3,
      label: 'Full body, 3 days',
      active: ['full body', 'full-body'].includes(normSplit) || normSplit.startsWith('full body 3'),
    },
  ];

  const saveStepGoal = () => {
    const steps = Math.max(1000, Math.min(40000, parseInt(stepGoalDraft, 10) || 8000));
    patchUserDoc(
      (d) => {
        setStepGoal(d.expenditureModifiers, steps);
        return d;
      },
      `Step goal set to ${steps.toLocaleString()}`
    );
  };

  const toggleCycling = () =>
    patchUserDoc(
      (d) => {
        setCalorieCycling(
          d,
          d.activePlan.calorieCyclingEnabled
            ? null
            : { trainingDeltaKcal: 150, restDeltaKcal: -150 }
        );
        return d;
      },
      'Training-day calories updated'
    );

  return (
    <div className="min-h-dvh flex flex-col bg-canvas">
      <DetailHeader title="Profile" onBack={() => onBack?.()} backLabel="Back">
        <button
          type="button"
          onClick={() => void performSignOut()}
          aria-label="Sign out"
          className="mf-press mf-chip mf-chip-icon"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </DetailHeader>

      {savedToast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100%-32px)] px-4 h-11 rounded-full bg-ink text-on-ink text-[0.9375rem] font-semibold inline-flex items-center gap-2 mf-settle-in"
        >
          <Check className="w-4 h-4 shrink-0 stroke-[2.5]" aria-hidden="true" />
          <span className="truncate">{savedToast}</span>
        </div>
      )}

      <div className="px-5 pt-5 pb-9">
        <p className="mf-hero text-[clamp(40px,2.5rem,13.3333*var(--frame-vw))] max-[359px]:text-[clamp(34px,2.125rem,11.3333*var(--frame-vw))] break-words">
          {userDoc.profile.displayName}
        </p>
        <p className="mt-2.5 text-[1rem] text-ink-dim nums">
          {formatWeight(userDoc.profile.currentWeightKg, unitSystem)},{' '}
          {formatHeight(userDoc.profile.heightCm, unitSystem)}, {userDoc.profile.age} years old
        </p>
        <p className="mt-0.5 text-[0.9375rem] text-ink-dim truncate">{userDoc.profile.email}</p>
        <div className="mt-6">
          <SegmentedControl<ProfileSection>
            fullWidth
            size="sm"
            value={section}
            onChange={setSection}
            options={[
              { value: 'goals', label: 'Goals' },
              { value: 'preferences', label: 'App' },
              { value: 'training', label: 'Training' },
              { value: 'data', label: 'Data' },
            ]}
          />
        </div>
      </div>

      {section === 'goals' && (
        <>
          <Ground tone="surface-2" seed={1.3} title="Your goal">
            <div className="flex flex-wrap gap-2">
              {GOAL_OPTIONS.map((g) => (
                <Choice
                  key={g.id}
                  label={g.label}
                  active={userDoc.activePlan.goal === g.id}
                  onClick={() => handleSelectGoal(g.id)}
                />
              ))}
            </div>
            <h3 className="mt-7 mb-2.5 text-[1rem] font-semibold text-ink">Who sets the targets</h3>
            <SegmentedControl<ProgramMode>
              fullWidth
              size="sm"
              value={userDoc.programMode}
              onChange={updateProgramMode}
              options={[
                { value: 'coached', label: 'Coach' },
                { value: 'collaborative', label: 'Together' },
                { value: 'manual', label: 'Me' },
              ]}
            />
            <h3 className="mt-7 mb-2.5 text-[1rem] font-semibold text-ink">Check-in day</h3>
            <div className="grid grid-cols-7 big:grid-cols-4 gap-1.5">
              {CHECKIN_DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  aria-label={day}
                  aria-pressed={userDoc.activePlan.checkInDay.toLowerCase() === day.toLowerCase()}
                  onClick={() =>
                    patchUserDoc(
                      (d) => {
                        d.activePlan.checkInDay = day;
                        return d;
                      },
                      `Check-in day set to ${day}`
                    )
                  }
                  className="mf-press mf-chip px-0 justify-center min-h-11 text-[0.875rem]"
                >
                  {day.slice(0, 2)}
                </button>
              ))}
            </div>
            <Rows className="mt-4">
              <Row
                title="More food on training days"
                detail={
                  userDoc.activePlan.calorieCyclingEnabled
                    ? '150 calories more when you train, 150 less when you rest'
                    : 'Same calories every day'
                }
                action={
                  <InvertedToggleSwitch
                    checked={userDoc.activePlan.calorieCyclingEnabled}
                    label="More food on training days"
                    onChange={toggleCycling}
                  />
                }
              />
            </Rows>
          </Ground>

          <Ground tone="canvas-alt" seed={3.9} last title="You and your targets">
            <form onSubmit={handleSaveIdentityAndMacros} className="space-y-4">
              <div className="grid grid-cols-3 big:grid-cols-1 gap-3">
                <div className="col-span-2 big:col-span-1">
                  <Field id="profile-display-name" label="Name" type="text" value={nameDraft} onChange={setNameDraft} />
                </div>
                <Field id="profile-age" label="Age" value={ageDraft} onChange={setAgeDraft} />
              </div>
              <div className="grid grid-cols-2 big:grid-cols-1 gap-3">
                <div>
                  <label htmlFor="profile-goal-weight" className="block mb-1.5 text-[0.875rem] text-ink-dim">
                    Goal weight ({wtUnit})
                  </label>
                  <input
                    id="profile-goal-weight"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    placeholder="Optional"
                    value={goalWeightDraft}
                    onChange={(e) => setGoalWeightDraft(e.target.value)}
                    className="mf-field w-full nums"
                  />
                </div>
                <Field id="profile-calories" label="Calories a day" value={calDraft} onChange={setCalDraft} />
              </div>
              <div className="grid grid-cols-3 big:grid-cols-1 gap-3">
                <Field id="profile-protein" label="Protein (g)" color="bg-protein" value={protDraft} onChange={setProtDraft} />
                <Field id="profile-fat" label="Fat (g)" color="bg-fat" value={fatDraft} onChange={setFatDraft} />
                <Field id="profile-carbs" label="Carbs (g)" color="bg-carbs" value={carbDraft} onChange={setCarbDraft} />
              </div>
              <button type="submit" className="mf-press mf-btn-white w-full min-h-[52px]">
                Save changes
              </button>
            </form>
          </Ground>
        </>
      )}

      {section === 'preferences' && (
        <>
          <Ground tone="surface-2" seed={2.1} title="App">
            <SegmentedControl<UnitSystem>
              fullWidth
              size="sm"
              value={unitSystem}
              onChange={updateUnitSystem}
              options={[
                { value: 'imperial', label: 'Pounds and feet' },
                { value: 'metric', label: 'Kilos and cm' },
              ]}
            />
            <Rows className="mt-4">
              <Row
                title="Sounds and vibration"
                detail="A sound when rest is over, and small vibrations on phones that have them"
                action={
                  <InvertedToggleSwitch
                    checked={feel}
                    label="Sounds and vibration"
                    onChange={() => {
                      setFeel(!feel);
                      setFeelShown(feelOn());
                    }}
                  />
                }
              />
              <Row
                title="Cycle tracking"
                detail="Adds an optional tag to each day"
                action={
                  <InvertedToggleSwitch
                    checked={userDoc.cycleTrackingEnabled}
                    label="Cycle tracking"
                    onChange={() => toggleCycleTracking(!userDoc.cycleTrackingEnabled)}
                  />
                }
              />
            </Rows>
            <h3 className="mt-5 text-[1rem] font-semibold text-ink">Shortcuts under the plus button</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {shortcutMeta.map((item) => (
                <Choice
                  key={item.key}
                  label={item.label}
                  active={userDoc.shortcutsConfig[item.key]}
                  onClick={() =>
                    updateShortcutsConfig({
                      ...userDoc.shortcutsConfig,
                      [item.key]: !userDoc.shortcutsConfig[item.key],
                    })
                  }
                />
              ))}
            </div>
          </Ground>

          <Ground tone="surface-1" seed={3.6} title="What you eat">
            <div className="flex flex-wrap gap-2">
              {DIET_OPTIONS.map((opt) => (
                <Choice
                  key={opt.id}
                  label={opt.label}
                  active={userDoc.profile.dietaryPattern === opt.id}
                  onClick={() =>
                    patchUserDoc(
                      (d) => {
                        d.profile.dietaryPattern = opt.id;
                        return d;
                      },
                      `Diet set to ${opt.label.toLowerCase()}`
                    )
                  }
                />
              ))}
            </div>
            <Rows className="mt-4">
              <Row
                title="No meat, fish or eggs"
                detail="Hides them from food search and AI logging. Dairy stays."
                action={
                  <InvertedToggleSwitch
                    checked={userDoc.profile.strictNoMeatFishEggs}
                    label="No meat, fish or eggs"
                    onChange={() =>
                      patchUserDoc(
                        (d) => {
                          d.profile.strictNoMeatFishEggs = !d.profile.strictNoMeatFishEggs;
                          return d;
                        },
                        'Food rule updated'
                      )
                    }
                  />
                }
              />
            </Rows>
            <h3 className="mt-5 text-[1rem] font-semibold text-ink">Allergies and foods to avoid</h3>
            <form onSubmit={handleAddAllergy} className="mt-3 flex gap-2">
              <input
                type="text"
                aria-label="Add allergy or excluded food"
                placeholder="Peanuts, soy"
                value={allergyDraft}
                onChange={(e) => setAllergyDraft(e.target.value)}
                className="mf-field flex-1 min-w-0"
              />
              <button type="submit" className="mf-press mf-chip min-h-12">
                Add
              </button>
            </form>
            {userDoc.profile.allergies.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {userDoc.profile.allergies.map((a) => (
                  <span
                    key={a}
                    className="inline-flex items-center min-h-[40px] pl-4 pr-0.5 rounded-full bg-ink/10 text-[0.9375rem] font-semibold text-ink"
                  >
                    {a}
                    <button
                      type="button"
                      onClick={() => handleRemoveAllergy(a)}
                      aria-label={`Remove ${a}`}
                      className="w-10 h-10 rounded-full inline-flex items-center justify-center text-ink-dim hover:text-ink cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </Ground>

          <Ground
            tone="deep"
            seed={5.2}
            last
            title="Nutrients to watch"
            subtitle="These come first in your vitamins and minerals"
          >
            <div className="flex flex-wrap gap-2">
              {FEATURED_MICRO_KEYS.map((key) => {
                const def = MICRONUTRIENTS.find((m) => m.key === key);
                return def ? (
                  <Choice
                    key={key}
                    label={def.shortName}
                    active={userDoc.priorityMicronutrients.includes(key)}
                    onClick={() => handleTogglePriorityMicro(key)}
                  />
                ) : null;
              })}
            </div>
          </Ground>
        </>
      )}

      {section === 'training' && (
        <>
          <Ground
            tone="surface-2"
            seed={2.8}
            title="Training plan"
            subtitle={`Now: ${userDoc.activePlan.splitName}, ${userDoc.profile.weeklyLiftingDays} days a week`}
          >
            <div className="flex flex-wrap gap-2">
              {splitOptions.map((o) => (
                <Choice
                  key={o.key}
                  label={o.label}
                  active={o.active}
                  onClick={() => handleSelectSplit(o.key, o.days)}
                />
              ))}
            </div>
            <div className="mt-7 flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <Field
                  id="profile-step-goal"
                  label="Steps a day"
                  value={stepGoalDraft}
                  onChange={setStepGoalDraft}
                  step={500}
                />
              </div>
              <button type="button" onClick={saveStepGoal} className="mf-press mf-chip min-h-12">
                Save steps
              </button>
            </div>
          </Ground>
          <Ground
            tone="deep"
            seed={4.7}
            last
            title="Where you train"
            subtitle="Exercises are picked to fit the equipment"
          >
            <div className="flex flex-wrap gap-2">
              {userDoc.gymProfiles.map((g) => (
                <Choice
                  key={g.id}
                  label={g.name}
                  active={g.id === userDoc.activeGymProfileId}
                  onClick={() => setActiveGymProfile(g.id)}
                />
              ))}
            </div>
          </Ground>
        </>
      )}

      {section === 'data' && (
        <>
          <Ground
            tone="surface-2"
            seed={1.6}
            title="Body"
            action={
              <button type="button" onClick={onOpenWeighIn} className="mf-press mf-chip">
                Weigh in
              </button>
            }
          >
            <Rows>
              <Row
                title="Waist"
                value={
                  latestMeas?.measurements?.waistCm
                    ? formatMeasurement(latestMeas.measurements.waistCm, unitSystem)
                    : 'Not measured'
                }
              />
              <Row
                title="Progress photos"
                detail={
                  photoBiometrics.length > 0
                    ? `${photoBiometrics.length} saved`
                    : 'Add one now, compare in a month'
                }
                action={
                  <label className="mf-press mf-chip cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink">
                    Add photo
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Upload progress photo"
                      onChange={(e) => void handleUploadProgressPhoto(e)}
                      className="sr-only"
                    />
                  </label>
                }
              />
            </Rows>
            {photoError && (
              <p role="alert" className="mt-2 text-[0.9375rem] text-ink leading-snug">
                {photoError}
              </p>
            )}
            {photoBiometrics.length > 0 && (
              <div className="mt-2 grid grid-cols-3 big:grid-cols-1 gap-1.5">
                {photoBiometrics.map((b) => (
                  <img
                    key={b.date}
                    src={b.progressPhotoRef}
                    alt={`Progress ${b.date}`}
                    className="w-full aspect-[3/4] object-cover rounded-[12px]"
                  />
                ))}
              </div>
            )}
          </Ground>
          <Ground tone="deep" seed={4.1} last title="Account">
            <Rows>
              <Row
                title="Your own foods and exercises"
                value={`${Object.keys(customFoods).length + Object.values(customExercises).filter((e) => !e.fromBigList).length}`}
              />
              <Row title="Do the setup again" detail="Your logs stay" onClick={onRerunOnboarding} />
              <Row title="Download your data" detail="One file with everything you logged" onClick={handleExportJson} />
              <Row title="Sign out" onClick={() => void performSignOut()} />
            </Rows>
          </Ground>
        </>
      )}
    </div>
  );
};
