import React, { useEffect, useRef, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { deleteCardio } from '@/lib/undo';
import { useFoldingList } from '@/components/ui/useFoldingList';
import { Row, Rows } from '@/components/strata/Rows';
import { NumericKeypadStepper } from '@/components/ui/NumericKeypadStepper';
import { useAppStore } from '@/store/useAppStore';
import {
  CARDIO_MODALITIES,
  estimateCardioCalories,
  syncModalStepsState,
} from '@/lib/fitnessEngine';
import { formatShortDate } from '@/utils/date';
import type { CardioEntry } from '@/types';

const orderCardio = <T extends string>(all: T[], liked: unknown): T[] => {
  const first = Array.isArray(liked) ? all.filter((m) => liked.includes(m)) : [];
  return [...first, ...all.filter((m) => !first.includes(m))];
};

const CARDIO_NAME: Record<CardioEntry['modality'], string> = {
  incline_walk: 'Incline walk',
  indoor_cycling: 'Cycling',
  running: 'Running',
  rowing: 'Rowing',
  elliptical: 'Elliptical',
  pickup_sports: 'Sports',
  hiit: 'Intervals',
  yoga_mobility: 'Yoga',
};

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

  const storedSteps = dailyLogs[selectedDate]?.steps ?? 0;
  const syncKey = `${open}:${selectedDate}:${storedSteps}`;

  // The kinds they said they like come first
  const liked = userDoc.onboardingAnswers?.cardioModalities;
  const modalities = orderCardio(Object.keys(CARDIO_MODALITIES) as CardioEntry['modality'][], liked);

  const [modality, setModality] = useState<CardioEntry['modality']>(modalities[0]);
  const [intensity, setIntensity] = useState<CardioEntry['intensity']>('moderate');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const openDateKey = `${open}:${selectedDate}`;
  const [prevSyncKey, setPrevSyncKey] = useState(syncKey);
  const [prevOpenDateKey, setPrevOpenDateKey] = useState(openDateKey);
  const [steps, setSteps] = useState(storedSteps);
  const [stepsSaved, setStepsSaved] = useState(false);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const synced = syncModalStepsState(prevSyncKey, syncKey, steps, storedSteps);
  if (synced.key !== prevSyncKey) {
    setPrevSyncKey(synced.key);
    setSteps(synced.steps);
    if (openDateKey !== prevOpenDateKey) {
      setPrevOpenDateKey(openDateKey);
      setStepsSaved(false);
    } else if (synced.steps !== steps) {
      setStepsSaved(false);
    }
  } else if (openDateKey !== prevOpenDateKey) {
    setPrevOpenDateKey(openDateKey);
    setStepsSaved(false);
  }

  const loggedSessions = dailyLogs[selectedDate]?.cardioSessions || [];
  const foldingSessions = useFoldingList(loggedSessions, selectedDate);
  const dateLabel = formatShortDate(selectedDate);

  const preview = estimateCardioCalories({
    modality,
    intensity,
    durationMinutes,
    weightKg: userDoc.profile.currentWeightKg,
  });

  const handleSaveSteps = () => {
    updateSteps(selectedDate, steps);
    setStepsSaved(true);
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      savedTimerRef.current = null;
      setStepsSaved(false);
    }, 1800);
  };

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
    <BottomSheetModal open={open} onClose={onClose} title="Cardio and steps" subtitle={dateLabel}>
      <div className="space-y-8">
        <section aria-label="Steps">
          <h3 className="text-[1rem] font-semibold text-ink mb-2.5">Steps</h3>
          <div className="flex big:flex-wrap items-center gap-2">
            <div className="flex-1 big:basis-full min-w-0 [&_.inline-flex]:w-full">
              <NumericKeypadStepper
                value={steps}
                onChange={(n) => {
                  setSteps(n);
                  if (stepsSaved) setStepsSaved(false);
                }}
                step={500}
                min={0}
                max={60000}
                unit="steps"
                decimals={0}
              />
            </div>
            <button type="button" onClick={handleSaveSteps} className="mf-press mf-chip min-h-[52px] shrink-0">
              {stepsSaved && <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />}
              {stepsSaved ? 'Saved' : 'Save steps'}
            </button>
          </div>
        </section>

        <section aria-label="Add cardio">
          <h3 className="text-[1rem] font-semibold text-ink mb-2.5">What did you do?</h3>
          <div className="flex flex-wrap gap-2">
            {modalities.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={modality === key}
                onClick={() => setModality(key)}
                className="mf-press mf-chip"
              >
                {CARDIO_NAME[key]}
              </button>
            ))}
          </div>
          <h3 className="mt-6 mb-2.5 text-[1rem] font-semibold text-ink">How hard?</h3>
          <SegmentedControl<CardioEntry['intensity']>
            fullWidth
            size="sm"
            value={intensity}
            onChange={setIntensity}
            options={[
              { value: 'low', label: 'Easy' },
              { value: 'moderate', label: 'Steady' },
              { value: 'vigorous', label: 'Hard' },
            ]}
          />
          <div className="mt-6 flex items-end justify-between gap-4">
            <NumericKeypadStepper
              label="Minutes"
              value={durationMinutes}
              onChange={setDurationMinutes}
              step={5}
              min={5}
              max={240}
              decimals={0}
            />
            <p className="text-right">
              <span className="block mf-hero nums text-[clamp(36px,2.25rem,12*var(--frame-vw))]">{preview.estimatedCaloriesBurned}</span>
              <span className="block mt-1 text-[0.875rem] text-ink-dim">calories burned, about</span>
            </p>
          </div>
          <button type="button" onClick={handleLogCardio} className="mf-press mf-btn-white mt-5 w-full min-h-[52px]">
            Add cardio
          </button>
        </section>

        {foldingSessions.shown.length > 0 && (
          <section aria-label="Logged cardio">
            <h3 className="text-[1rem] font-semibold text-ink">Logged</h3>
            <Rows>
              {foldingSessions.shown.map((c) => (
                <div key={c.id} className={foldingSessions.fold(c.id)} inert={foldingSessions.isClosing(c.id)}>
                <Row
                  title={CARDIO_NAME[c.modality] ?? c.label}
                  detail={`${c.durationMinutes} minutes, about ${c.estimatedCaloriesBurned} calories`}
                  action={
                    <button
                      type="button"
                      onClick={() => deleteCardio(selectedDate, c.id)}
                      aria-label={`Delete ${c.label}`}
                      className="mf-press mf-chip mf-chip-icon"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  }
                />
                </div>
              ))}
            </Rows>
          </section>
        )}
      </div>
    </BottomSheetModal>
  );
};
