import React, { useState } from 'react';
import {
  Camera,
  ChevronLeft,
  Cloud,
  Database,
  Download,
  LogOut,
  RefreshCw,
  Scale,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { performSignOut } from '@/components/AuthGate';
import { build14DayDemoSnapshot } from '@/lib/demoSeeder';
import { compressImageToJpeg1024 } from '@/services/aiService';
import { isFirebaseConfigured } from '@/lib/firebase';
import { formatHeight, formatMeasurement, formatWeight } from '@/utils/units';
import type { ProgramMode, UnitSystem } from '@/types';

export interface ProfileLabScreenProps {
  onBack?: () => void;
  onRerunOnboarding: () => void;
  onOpenWeighIn: () => void;
}

export const ProfileLabScreen: React.FC<ProfileLabScreenProps> = ({
  onBack,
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
      'Seeded 14 days of lacto-vegetarian meals, scale weigh-ins, EMA trend, PR workouts, and weekly check-ins.'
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

  return (
    <div className="min-h-dvh flex flex-col bg-[#121212]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-[#1B1B1B] border-b border-[#2A2A2A] px-4 h-13 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-9 h-9 flex items-center justify-start text-white cursor-pointer"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[16px] font-semibold text-white">Profile &amp; Lab</h1>
        <button
          type="button"
          onClick={() => void performSignOut()}
          aria-label="Sign Out"
          className="w-9 h-9 flex items-center justify-end text-[#9E9E9E] hover:text-white cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      <div className="p-4 space-y-4">
        {/* Account & Sync Card */}
        <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-[#2C2C2C] space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[17px] font-bold text-white">{userDoc.profile.displayName}</div>
              <div className="text-[12px] text-[#9E9E9E]">{userDoc.profile.email}</div>
              <div className="text-[11.5px] font-mono-telemetry text-[#BDBDBD] mt-1">
                {formatWeight(userDoc.profile.currentWeightKg, userDoc.profile.unitSystem)} •{' '}
                {formatHeight(userDoc.profile.heightCm, userDoc.profile.unitSystem)}
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#2B2B2B] text-[11px] font-mono-telemetry text-white">
              {authMode === 'firebase' ? (
                <Cloud className="w-3.5 h-3.5 text-[#50B87F]" />
              ) : (
                <Database className="w-3.5 h-3.5 text-[#A882F6]" />
              )}
              <span>
                {authMode === 'firebase'
                  ? syncStatus
                  : isFirebaseConfigured
                    ? 'Demo'
                    : 'Offline Demo'}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handleSeed14DayDemo}
              className="w-full h-11 mf-btn-white text-[13.5px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Seed 14-Day Telemetry Demo</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRerunOnboarding}
                className="h-10 rounded-xl bg-[#2A2A2A] hover:bg-[#343434] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Re-Run Setup</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="h-10 rounded-xl bg-[#2A2A2A] hover:bg-[#343434] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
            </div>
          </div>

          {seedNotice && (
            <div className="p-3 rounded-xl bg-[#163360] text-[12px] text-white">{seedNotice}</div>
          )}
        </div>

        {/* Coaching Mode & Units */}
        <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-[#2C2C2C] space-y-4">
          <div>
            <div className="text-[12px] text-[#9E9E9E] mb-2">Coaching Mode</div>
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
            <div className="text-[12px] text-[#9E9E9E] mb-2">Units</div>
            <SegmentedControl<UnitSystem>
              fullWidth
              size="sm"
              value={userDoc.profile.unitSystem}
              onChange={updateUnitSystem}
              options={[
                { value: 'imperial', label: 'Imperial (lb, ft)' },
                { value: 'metric', label: 'Metric (kg, cm)' },
              ]}
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#2A2A2A]">
            <div>
              <div className="text-[13.5px] font-medium text-white">Cycle Phase Tagging</div>
              <div className="text-[11.5px] text-[#9E9E9E]">Optional neutral daily tags</div>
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
        </div>

        {/* Gym Profiles */}
        <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-[#2C2C2C] space-y-2.5">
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

        {/* Biometrics, Measurements & Progress Photos */}
        <div className="p-4 rounded-2xl bg-[#1E1E1E] border border-[#2C2C2C] space-y-3">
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
                  ? formatMeasurement(latestMeas.measurements.waistCm, userDoc.profile.unitSystem)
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
      </div>
    </div>
  );
};
