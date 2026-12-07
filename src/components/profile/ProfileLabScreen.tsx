import React, { useState } from 'react';
import {
  Camera,
  Cloud,
  Database,
  Download,
  LogOut,
  RefreshCw,
  Scale,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { TelemetryCard } from '@/components/ui/TelemetryCard';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { performSignOut } from '@/components/AuthGate';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { compressImageToJpeg1024 } from '@/services/aiService';
import { isFirebaseConfigured } from '@/lib/firebase';
import { formatHeight, formatMeasurement, formatWeight } from '@/utils/units';
import type { ProgramMode, ShortcutsConfig, UnitSystem } from '@/types';

export interface ProfileLabScreenProps {
  onRerunOnboarding: () => void;
  onOpenWeighIn: () => void;
}

export const ProfileLabScreen: React.FC<ProfileLabScreenProps> = ({
  onRerunOnboarding,
  onOpenWeighIn,
}) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const authMode = useAppStore((s) => s.authMode);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const biometrics = useAppStore((s) => s.biometrics);
  const workouts = useAppStore((s) => s.workouts);
  const checkIns = useAppStore((s) => s.checkIns);
  const customFoods = useAppStore((s) => s.customFoods);
  const customRecipes = useAppStore((s) => s.customRecipes);
  const customExercises = useAppStore((s) => s.customExercises);
  const selectedDate = useAppStore((s) => s.selectedDate);

  const updateProgramMode = useAppStore((s) => s.updateProgramMode);
  const updateUnitSystem = useAppStore((s) => s.updateUnitSystem);
  const updateShortcutsConfig = useAppStore((s) => s.updateShortcutsConfig);
  const toggleCycleTracking = useAppStore((s) => s.toggleCycleTracking);
  const setActiveGymProfile = useAppStore((s) => s.setActiveGymProfile);
  const saveBiometricEntry = useAppStore((s) => s.saveBiometricEntry);
  const hydrateFullDemoWorkspace = useAppStore((s) => s.hydrateFullDemoWorkspace);

  const [seedNotice, setSeedNotice] = useState<string | null>(null);

  const handleSeed14DayDemo = () => {
    const snap = build14DayDemoSnapshot(
      userDoc.uid,
      userDoc.profile.displayName,
      userDoc.profile.email
    );
    hydrateFullDemoWorkspace(snap);
    setSeedNotice(
      'Seeded 14 days of lacto-vegetarian nutrition logs, scale weights, EMA trend, PR workouts, and weekly check-ins.'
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
    a.download = `obsidian-os-telemetry-${selectedDate}.json`;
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
    saveBiometricEntry({
      ...existing,
      progressPhotoRef: compressed.dataUrl,
    });
  };

  const toggleShortcut = (key: keyof ShortcutsConfig) => {
    updateShortcutsConfig({
      ...userDoc.shortcutsConfig,
      [key]: !userDoc.shortcutsConfig[key],
    });
  };

  const photoBiometrics = Object.values(biometrics)
    .filter((b) => Boolean(b.progressPhotoRef))
    .sort((a, b) => b.date.localeCompare(a.date));

  const latestMeas = Object.values(biometrics)
    .filter((b) => Object.keys(b.measurements || {}).length > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

  return (
    <div className="space-y-4">
      {/* Account & Firebase Cloud Sync Card */}
      <TelemetryCard
        microLabel="ACCOUNT & CLOUD TELEMETRY"
        title={userDoc.profile.displayName}
        rightSlot={
          <button
            type="button"
            onClick={() => void performSignOut()}
            className="h-9 px-3 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.08] text-[12px] text-[#E5E7EB] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[13px] text-[#8E95A2]">{userDoc.profile.email}</div>
            <div className="text-[12px] font-mono-telemetry text-[#94A3B8]">
              {formatWeight(userDoc.profile.currentWeightKg, userDoc.profile.unitSystem)} •{' '}
              {formatHeight(userDoc.profile.heightCm, userDoc.profile.unitSystem)} •{' '}
              {userDoc.profile.strictNoMeatFishEggs
                ? 'Lacto-Vegetarian Guardrail ON'
                : userDoc.profile.dietaryPattern}
            </div>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#161920] border border-white/[0.06] text-[12px] font-mono-telemetry">
            {authMode === 'firebase' ? (
              <Cloud className="w-4 h-4 text-[#10B981]" />
            ) : (
              <Database className="w-4 h-4 text-[#A78BFA]" />
            )}
            <span className="text-[#E5E7EB]">
              {authMode === 'firebase'
                ? `Firestore (${syncStatus})`
                : isFirebaseConfigured
                  ? 'Demo Sandbox (Local)'
                  : 'Offline Demo Sandbox'}
            </span>
          </div>
        </div>

        {/* One-Click Demo Seeder + Re-run Onboarding + JSON Export */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-4 pt-4 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={handleSeed14DayDemo}
            className="h-10 px-3 rounded-xl bg-[#00D2FF] hover:bg-[#1AD9FF] text-[#050507] font-semibold text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Seed 14-Day Telemetry Demo</span>
          </button>
          <button
            type="button"
            onClick={onRerunOnboarding}
            className="h-10 px-3 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.08] text-[#F3F4F6] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>Re-Run 30+ Q Onboarding</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="h-10 px-3 rounded-xl bg-[#161920] hover:bg-[#1F232D] border border-white/[0.08] text-[#F3F4F6] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Export All Data (JSON)</span>
          </button>
        </div>

        {seedNotice && (
          <div className="mt-3 p-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 text-[12px] text-[#10B981]">
            {seedNotice}
          </div>
        )}
      </TelemetryCard>

      {/* Program Mode, Units & Gym Profiles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <TelemetryCard microLabel="SYSTEM CONFIGURATION" title="Program Mode & Measurement Units">
          <div className="space-y-4">
            <div>
              <div className="type-micro-label mb-1.5">COACHING MODE</div>
              <SegmentedControl<ProgramMode>
                fullWidth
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
              <div className="type-micro-label mb-1.5">UNIT SYSTEM</div>
              <SegmentedControl<UnitSystem>
                fullWidth
                value={userDoc.profile.unitSystem}
                onChange={updateUnitSystem}
                options={[
                  { value: 'imperial', label: 'Imperial (lbs, ft/in)' },
                  { value: 'metric', label: 'Metric (kg, cm)' },
                ]}
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
              <div>
                <div className="text-[13px] font-medium text-[#F3F4F6]">Cycle Phase Tagging</div>
                <div className="text-[11px] text-[#8E95A2]">
                  Optional neutral tags on daily logs
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleCycleTracking(!userDoc.cycleTrackingEnabled)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-medium border cursor-pointer ${
                  userDoc.cycleTrackingEnabled
                    ? 'bg-[#00D2FF]/15 border-[#00D2FF]/50 text-[#00D2FF]'
                    : 'bg-[#161920] border-white/[0.07] text-[#8E95A2]'
                }`}
              >
                {userDoc.cycleTrackingEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          </div>
        </TelemetryCard>

        {/* Gym Profiles & Customizable Shortcuts */}
        <TelemetryCard microLabel="WORKSPACE LAB" title="Gym Profiles & Hub Shortcuts">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="type-micro-label">ACTIVE GYM PROFILE</div>
              {userDoc.gymProfiles.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGymProfile(g.id)}
                  className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                    g.id === userDoc.activeGymProfileId
                      ? 'bg-[#1F232D] border-[#818CF8]/60'
                      : 'bg-[#161920] border-white/[0.06]'
                  }`}
                >
                  <div>
                    <div className="text-[13px] font-medium text-[#F3F4F6]">{g.name}</div>
                    <div className="text-[11px] text-[#8E95A2]">{g.equipment.length} gear tags</div>
                  </div>
                  {g.id === userDoc.activeGymProfileId && (
                    <span className="text-[10px] font-mono-telemetry text-[#818CF8]">ACTIVE</span>
                  )}
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-white/[0.06]">
              <div className="flex items-center gap-1.5 type-micro-label mb-2">
                <Sliders className="w-3 h-3" />
                <span>CUSTOMIZABLE HUB SHORTCUTS TOOLBAR</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['showAiText', 'AI Log'],
                    ['showBarcode', 'Barcode'],
                    ['showAiPhoto', 'Meal Photo'],
                    ['showQuickAdd', 'Quick Add'],
                    ['showWorkout', 'Workout'],
                    ['showWeight', 'Weigh-In'],
                  ] as [keyof ShortcutsConfig, string][]
                ).map(([k, lbl]) => {
                  const on = userDoc.shortcutsConfig[k];
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => toggleShortcut(k)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                        on
                          ? 'bg-[#00D2FF]/15 border-[#00D2FF]/45 text-[#00D2FF]'
                          : 'bg-[#161920] border-white/[0.06] text-[#6B7280]'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </TelemetryCard>
      </div>

      {/* Progress Photos, Measurements & Custom Library Counts */}
      <TelemetryCard
        microLabel="BIOMETRICS & CUSTOM ASSETS"
        title="Progress Photos, Tape Measurements & Custom Library"
        rightSlot={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWeighIn}
              className="h-8 px-3 rounded-lg bg-[#161920] hover:bg-[#1F232D] border border-white/[0.07] text-[12px] text-[#E5E7EB] inline-flex items-center gap-1 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-[#FBBF24]" /> Log Tape
            </button>
            <label className="h-8 px-3 rounded-lg bg-[#161920] hover:bg-[#1F232D] border border-white/[0.07] text-[12px] text-[#00D2FF] inline-flex items-center gap-1 cursor-pointer">
              <Camera className="w-3.5 h-3.5" /> Add Photo
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadProgressPhoto(e)}
                className="hidden"
              />
            </label>
          </div>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.05]">
            <div className="type-micro-label">WAIST</div>
            <div className="text-[16px] font-bold font-mono-telemetry text-[#F9FAFB] mt-0.5">
              {latestMeas?.measurements?.waistCm
                ? formatMeasurement(latestMeas.measurements.waistCm, userDoc.profile.unitSystem)
                : '—'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.05]">
            <div className="type-micro-label">ARM</div>
            <div className="text-[16px] font-bold font-mono-telemetry text-[#F9FAFB] mt-0.5">
              {latestMeas?.measurements?.armCm
                ? formatMeasurement(latestMeas.measurements.armCm, userDoc.profile.unitSystem)
                : '—'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.05]">
            <div className="type-micro-label">CUSTOM FOODS / RECIPES</div>
            <div className="text-[16px] font-bold font-mono-telemetry text-[#10B981] mt-0.5">
              {Object.keys(customFoods).length} / {Object.keys(customRecipes).length}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#161920] border border-white/[0.05]">
            <div className="type-micro-label">CUSTOM EXERCISES</div>
            <div className="text-[16px] font-bold font-mono-telemetry text-[#818CF8] mt-0.5">
              {Object.keys(customExercises).length}
            </div>
          </div>
        </div>

        {photoBiometrics.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {photoBiometrics.map((b) => (
              <div key={b.date} className="space-y-1">
                <img
                  src={b.progressPhotoRef}
                  alt={`Progress ${b.date}`}
                  className="w-full h-28 object-cover rounded-xl border border-white/10"
                />
                <div className="text-[10px] font-mono-telemetry text-[#8E95A2] text-center">
                  {b.date}
                </div>
              </div>
            ))}
          </div>
        )}
      </TelemetryCard>
    </div>
  );
};
