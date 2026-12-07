import React, { useState } from 'react';
import { Footprints, HeartPulse } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { useAppStore } from '@/store/useAppStore';
import { CARDIO_MODALITIES, estimateCardioCalories } from '@/lib/fitnessEngine';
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
  const updateSteps = useAppStore((s) => s.updateSteps);

  const [modality, setModality] = useState<CardioEntry['modality']>('incline_walk');
  const [intensity, setIntensity] = useState<CardioEntry['intensity']>('moderate');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [steps, setSteps] = useState(dailyLogs[selectedDate]?.steps || 8000);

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
      <div className="space-y-5">
        {/* Daily Steps Updater */}
        <div className="p-4 rounded-2xl bg-[#161920] border border-white/[0.07] space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F9FAFB]">
            <Footprints className="w-4 h-4 text-[#14B8A6]" />
            <span>Daily Step Count</span>
          </div>
          <div className="flex items-center justify-between gap-3">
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
              className="h-11 px-4 rounded-xl bg-[#14B8A6] text-[#050507] font-semibold text-[13px] cursor-pointer"
            >
              Save Steps
            </button>
          </div>
        </div>

        {/* Dedicated Cardio Session Logger */}
        <div className="p-4 rounded-2xl bg-[#161920] border border-white/[0.07] space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#F9FAFB]">
            <HeartPulse className="w-4 h-4 text-[#00D2FF]" />
            <span>Log Cardio Session</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(CARDIO_MODALITIES) as CardioEntry['modality'][]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setModality(key)}
                className={`p-2.5 rounded-xl border text-left text-[12px] cursor-pointer ${
                  modality === key
                    ? 'bg-[#1F232D] border-[#14B8A6]/60 text-[#F9FAFB]'
                    : 'bg-[#0E1014] border-white/[0.06] text-[#8E95A2]'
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
                  className={`px-3 py-2 rounded-xl border text-[12px] capitalize cursor-pointer ${
                    intensity === int
                      ? 'bg-[#14B8A6]/20 border-[#14B8A6]/60 text-[#14B8A6]'
                      : 'bg-[#0E1014] border-white/[0.06] text-[#8E95A2]'
                  }`}
                >
                  {int}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0E1014] border border-white/[0.05] flex items-center justify-between text-[12px] font-mono-telemetry">
            <span className="text-[#8E95A2]">MET {preview.metValue} • Estimated Burn</span>
            <span className="text-[#14B8A6] font-bold">
              ~{preview.estimatedCaloriesBurned} kcal
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogCardio}
            className="w-full h-11 rounded-xl bg-[#00D2FF] text-[#050507] font-semibold text-[14px] cursor-pointer"
          >
            Add Cardio Session
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
