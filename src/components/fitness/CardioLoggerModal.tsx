import React, { useState } from 'react';
import { Footprints, HeartPulse, Trash2 } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { useAppStore } from '@/store/useAppStore';
import {
  CARDIO_MODALITIES,
  estimateCardioCalories,
  syncModalStepsState,
} from '@/lib/fitnessEngine';
import type { CardioEntry } from '@/types';

export interface CardioLoggerModalProps {
  open: boolean;
  onClose: () => void;
}

export const CardioLoggerModal: React.FC<CardioLoggerModalProps> = ({ open, onClose }) => {
  const userDoc = useAppStore((s) => s.userDoc)!;
  const selectedDate = useAppStore((s) => s.selectedDate);
  const dailyLogs = useAppStore((s) => s.dailyLogs);
  const addCardioSession = useAppStore((s) => s.addCardioSession);
  const removeCardioSession = useAppStore((s) => s.removeCardioSession);
  const updateSteps = useAppStore((s) => s.updateSteps);

  const storedSteps = dailyLogs[selectedDate]?.steps ?? 0;
  const syncKey = `${open}:${selectedDate}:${storedSteps}`;

  const [modality, setModality] = useState<CardioEntry['modality']>('incline_walk');
  const [intensity, setIntensity] = useState<CardioEntry['intensity']>('moderate');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [steps, setSteps] = useState(storedSteps);

  const synced = syncModalStepsState(prevSyncKey, syncKey, steps, storedSteps);
  if (synced.key !== prevSyncKey) {
    setPrevSyncKey(synced.key);
    setSteps(synced.steps);
  }

  const loggedSessions = dailyLogs[selectedDate]?.cardioSessions || [];

  const preview = estimateCardioCalories({
    modality,
    intensity,
    durationMinutes,
    weightKg: userDoc.profile.currentWeightKg,
  });

  const handleLogCardio = () => {
    addCardioSession(selectedDate, {
      id: `cardio_${Date.now()}`,
      modality,
      label: CARDIO_MODALITIES[modality].label,
      durationMinutes,
      intensity,
      metValue: preview.metValue,
      estimatedCaloriesBurned: preview.estimatedCaloriesBurned,
      timestamp: Date.now(),
    });
    onClose();
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title="Cardio & Daily Steps (NEAT)"
      subtitle={`MET-based expenditure for ${selectedDate}`}
    >
      <div className="space-y-4">
        {/* Daily Steps Updater */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
            <Footprints className="w-4 h-4 text-[#50B87F]" />
            <span>Daily Step Count</span>
          </div>
          <div className="flex items-center justify-between gap-2.5">
            <NumericKeypadStepper
              value={steps}
              onChange={setSteps}
              step={500}
              min={0}
              max={60000}
              unit="steps"
              decimals={0}
            />
            <button
              type="button"
              onClick={() => {
                updateSteps(selectedDate, steps);
                onClose();
              }}
              className="h-11 px-4 mf-btn-white text-[13px] cursor-pointer shrink-0"
            >
              Save
            </button>
          </div>
        </div>

        {/* Dedicated Cardio Session Logger */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
            <HeartPulse className="w-4 h-4 text-[#5B9DF9]" />
            <span>Log Cardio Session</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(CARDIO_MODALITIES) as CardioEntry['modality'][]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setModality(key)}
                className={`p-2.5 min-h-[36px] rounded-xl border text-left text-[12px] cursor-pointer transition-colors ${
                  modality === key
                    ? 'bg-[#2B2B2B] border-white text-white font-medium'
                    : 'bg-[#181818] border-[#2A2A2A] text-[#B0B0B0] hover:text-white'
                }`}
              >
                {CARDIO_MODALITIES[key].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
            <NumericKeypadStepper
              label="DURATION (MIN)"
              value={durationMinutes}
              onChange={setDurationMinutes}
              step={5}
              min={5}
              max={240}
              unit="min"
              decimals={0}
            />
            <div className="flex gap-1.5">
              {(['low', 'moderate', 'vigorous'] as const).map((int) => (
                <button
                  key={int}
                  type="button"
                  onClick={() => setIntensity(int)}
                  className={`px-3 py-2 min-h-[36px] rounded-xl border text-[12px] capitalize cursor-pointer transition-colors ${
                    intensity === int
                      ? 'bg-white border-white text-[#121212] font-semibold'
                      : 'bg-[#181818] border-[#2A2A2A] text-[#B0B0B0]'
                  }`}
                >
                  {int}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#181818] border border-[#2A2A2A] flex items-center justify-between text-[12px] tabular-telemetry">
            <span className="text-[#B0B0B0]">MET {preview.metValue} • Estimated Burn</span>
            <span className="text-[#50B87F] font-bold">
              ~{preview.estimatedCaloriesBurned} kcal
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogCardio}
            className="w-full h-11 mf-btn-white text-[14px] cursor-pointer"
          >
            Add Cardio Session
          </button>
        </div>

        {/* Logged Cardio Sessions for Selected Date */}
        <div className="p-4 rounded-2xl bg-[#222222] border border-[#2A2A2A] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-white">
              Logged Cardio Sessions ({loggedSessions.length})
            </span>
            <span className="text-[12px] tabular-telemetry text-[#B0B0B0]">
              {loggedSessions.reduce((sum, c) => sum + c.durationMinutes, 0)}m total
            </span>
          </div>
          {loggedSessions.length === 0 ? (
            <div className="text-[12.5px] text-[#B0B0B0]">
              No cardio sessions logged for {selectedDate} yet.
            </div>
          ) : (
            <div className="space-y-2">
              {loggedSessions.map((c) => (
                <div
                  key={c.id}
                  className="px-3 py-2.5 rounded-xl bg-[#181818] border border-[#2A2A2A] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-white truncate">{c.label}</div>
                    <div className="text-[12px] tabular-telemetry text-[#B0B0B0] capitalize">
                      {c.durationMinutes} min • {c.intensity} • ~{c.estimatedCaloriesBurned} kcal
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCardioSession(selectedDate, c.id)}
                    aria-label={`Delete ${c.label}`}
                    className="w-9 h-9 rounded-full bg-[#262626] hover:bg-[#343434] text-[#B0B0B0] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </BottomSheetModal>
  );
};
