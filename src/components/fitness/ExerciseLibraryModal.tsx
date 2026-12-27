import React, { useMemo, useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { Crest } from '@/components/strata/Ground';
import { Row, Rows } from '@/components/strata/Rows';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import {
  EXERCISE_LIBRARY,
  getSwapAlternatives,
  isExerciseAvailableInGym,
} from '@/data/exercises';
import { useAppStore } from '@/store/useAppStore';
import { deleteOwnExercise } from '@/lib/undo';
import type { EquipmentId, ExerciseDefinition, MovementPattern, MuscleGroup } from '@/types';

export interface ExerciseLibraryModalProps {
  open: boolean;
  onClose: () => void;
  gymEquipment: EquipmentId[];
  swapForExerciseId?: string | null;
  onSelectExercise: (exercise: ExerciseDefinition) => void;
}

const MUSCLE_FILTERS: { id: MuscleGroup | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'quads', label: 'Quads' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'calves', label: 'Calves' },
  { id: 'core', label: 'Core' },
];

const EQUIPMENT_CHOICES: { id: EquipmentId; label: string }[] = [
  { id: 'barbell_rack', label: 'Barbell' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'adjustable_bench', label: 'Bench' },
  { id: 'cables_machines', label: 'Cables' },
  { id: 'pullup_bar', label: 'Pull-up bar' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'resistance_bands', label: 'Bands' },
  { id: 'bodyweight', label: 'Bodyweight' },
];

const REST_PRESETS = [60, 90, 120, 180] as const;

export const ExerciseLibraryModal: React.FC<ExerciseLibraryModalProps> = ({
  open,
  onClose,
  gymEquipment,
  swapForExerciseId,
  onSelectExercise,
}) => {
  const customExercises = useAppStore((s) => s.customExercises);
  const saveCustomExercise = useAppStore((s) => s.saveCustomExercise);

  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const [filterByGym, setFilterByGym] = useState(true);
  const [showCustomForm, setShowCustomForm] = useState(false);

  // Custom exercise fields
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('chest');
  const [customPattern, setCustomPattern] = useState<MovementPattern>('push');
  const [customEquipment, setCustomEquipment] = useState<EquipmentId[]>(['bodyweight']);
  const [customMinReps, setCustomMinReps] = useState(8);
  const [customMaxReps, setCustomMaxReps] = useState(12);
  const [customRestSec, setCustomRestSec] = useState(90);
  const [customIsCompound, setCustomIsCompound] = useState(false);
  const [customCues, setCustomCues] = useState('');

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery('');
      setMuscle('all');
      setShowCustomForm(false);
      setEditingExerciseId(null);
      setCustomName('');
      setCustomMuscle('chest');
      setCustomPattern('push');
      setCustomEquipment(['bodyweight']);
      setCustomMinReps(8);
      setCustomMaxReps(12);
      setCustomRestSec(90);
      setCustomIsCompound(false);
      setCustomCues('');
    }
  }

  const allExercises = useMemo(
    () => [...Object.values(customExercises), ...EXERCISE_LIBRARY],
    [customExercises]
  );

  const smartSwaps = useMemo(() => {
    if (!swapForExerciseId) return [];
    return getSwapAlternatives(swapForExerciseId, allExercises, gymEquipment, 6);
  }, [swapForExerciseId, allExercises, gymEquipment]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (filterByGym && !isExerciseAvailableInGym(ex, gymEquipment)) return false;
      if (muscle !== 'all' && ex.primaryMuscle !== muscle) return false;
      if (q && !ex.name.toLowerCase().includes(q) && !ex.primaryMuscle.includes(q)) return false;
      return true;
    });
  }, [allExercises, filterByGym, gymEquipment, muscle, query]);

  const resetCustomForm = () => {
    setEditingExerciseId(null);
    setCustomName('');
    setCustomMuscle('chest');
    setCustomPattern('push');
    setCustomEquipment(['bodyweight']);
    setCustomMinReps(8);
    setCustomMaxReps(12);
    setCustomRestSec(90);
    setCustomIsCompound(false);
    setCustomCues('');
  };

  const handleEditCustom = (ex: ExerciseDefinition) => {
    setEditingExerciseId(ex.id);
    setCustomName(ex.name);
    setCustomMuscle(ex.primaryMuscle);
    setCustomPattern(ex.movementPattern);
    setCustomEquipment(ex.equipment.length > 0 ? ex.equipment : ['bodyweight']);
    setCustomMinReps(ex.defaultRepRange[0]);
    setCustomMaxReps(ex.defaultRepRange[1]);
    setCustomRestSec(ex.defaultRestSeconds);
    setCustomIsCompound(ex.isCompound);
    setCustomCues(ex.cues || '');
    setShowCustomForm(true);
  };

  const toggleEquipmentChip = (id: EquipmentId) => {
    setCustomEquipment((prev) => {
      if (prev.includes(id)) {
        return prev.length <= 1 ? prev : prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const minReps = Math.max(1, Math.min(50, Math.round(customMinReps || 8)));
    const maxReps = Math.max(minReps, Math.min(60, Math.round(customMaxReps || minReps)));
    const restSec = Math.max(15, Math.min(600, Math.round(customRestSec || 90)));
    const existing = editingExerciseId ? customExercises[editingExerciseId] : undefined;

    const ex: ExerciseDefinition = {
      id: editingExerciseId || `custom_ex_${Date.now()}`,
      name: customName.trim(),
      primaryMuscle: customMuscle,
      secondaryMuscles: existing?.secondaryMuscles || [],
      movementPattern: customPattern,
      equipment: customEquipment.length > 0 ? customEquipment : ['bodyweight'],
      isCompound: customIsCompound,
      defaultRepRange: [minReps, maxReps],
      defaultRestSeconds: restSec,
      cues: customCues.trim() || undefined,
      isCustom: true,
    };

    saveCustomExercise(ex);
    const wasEditing = Boolean(editingExerciseId);
    resetCustomForm();
    setShowCustomForm(false);
    if (!wasEditing) {
      onSelectExercise(ex);
      onClose();
    }
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={swapForExerciseId ? 'Swap exercise' : 'Exercises'}
      subtitle={
        filterByGym
          ? `${filtered.length} that fit your equipment`
          : `${filtered.length} of ${allExercises.length}`
      }
    >
      <div className="space-y-5">
        {smartSwaps.length > 0 && (
          <section aria-label="Closest matches">
            <h3 className="text-[1rem] font-semibold text-ink">Closest matches</h3>
            <div className="-mx-5 mt-5">
              {smartSwaps.map((ex, i) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onSelectExercise(ex);
                    onClose();
                  }}
                  className={`relative block w-full px-5 pt-1.5 pb-5 text-left text-on-ink cursor-pointer active:!transform-none ${
                    i % 2 ? 'bg-strength-alt' : 'bg-strength'
                  }`}
                >
                  <Crest tone={i % 2 ? 'strength-alt' : 'strength'} seed={i * 1.6 + 0.8} height={14} />
                  <span className="block text-[1.0625rem] font-bold leading-snug">{ex.name}</span>
                  <span className="block text-[0.875rem] font-medium">
                    {ex.primaryMuscle}, {ex.defaultRepRange[0]} to {ex.defaultRepRange[1]} reps
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="space-y-3">
          <div className="relative">
            <Search
              className="w-[18px] h-[18px] text-ink-dim absolute left-4 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search exercises"
              placeholder="Search exercises"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="mf-field w-full !pl-11"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={filterByGym}
              onClick={() => setFilterByGym((v) => !v)}
              className="mf-press mf-chip flex-1"
            >
              Fits my gym
            </button>
            <button
              type="button"
              aria-expanded={showCustomForm}
              onClick={() => {
                const closing = showCustomForm;
                resetCustomForm();
                setShowCustomForm(!closing);
              }}
              className="mf-press mf-chip flex-1"
            >
              {showCustomForm ? 'Cancel' : 'Make your own'}
            </button>
          </div>
        </div>

        {showCustomForm && (
          <form onSubmit={handleSaveCustom} className="space-y-4 mf-settle-in">
            <h3 className="mf-bed-title">{editingExerciseId ? 'Edit your exercise' : 'Your own exercise'}</h3>
            <input
              type="text"
              placeholder="Name, like Cable Y raise"
              aria-label="Custom exercise name"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="mf-field w-full"
            />
            <div className="grid grid-cols-2 big:grid-cols-1 gap-3">
              <select
                aria-label="Primary muscle"
                value={customMuscle}
                onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                className="mf-field w-full"
              >
                {MUSCLE_FILTERS.filter((m) => m.id !== 'all').map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Movement pattern"
                value={customPattern}
                onChange={(e) => setCustomPattern(e.target.value as MovementPattern)}
                className="mf-field w-full capitalize"
              >
                {(['push', 'pull', 'squat', 'hinge', 'carry', 'core'] as const).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <h4 className="mb-2 text-[0.875rem] text-ink-dim">What you need for it</h4>
              <div className="flex flex-wrap gap-2">
                {EQUIPMENT_CHOICES.map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    aria-pressed={customEquipment.includes(eq.id)}
                    onClick={() => toggleEquipmentChip(eq.id)}
                    className="mf-press mf-chip"
                  >
                    {eq.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 big:grid-cols-1 gap-3">
              <label>
                <span className="block mb-1.5 text-[0.875rem] text-ink-dim">Fewest reps</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={50}
                  value={customMinReps}
                  onChange={(e) => setCustomMinReps(Math.max(1, Number(e.target.value) || 1))}
                  className="mf-field w-full nums"
                />
              </label>
              <label>
                <span className="block mb-1.5 text-[0.875rem] text-ink-dim">Most reps</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={60}
                  value={customMaxReps}
                  onChange={(e) => setCustomMaxReps(Math.max(1, Number(e.target.value) || 1))}
                  className="mf-field w-full nums"
                />
              </label>
              <label>
                <span className="block mb-1.5 text-[0.875rem] text-ink-dim">Rest (sec)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={15}
                  max={600}
                  value={customRestSec}
                  onChange={(e) => setCustomRestSec(Math.max(15, Number(e.target.value) || 90))}
                  className="mf-field w-full nums"
                />
              </label>
            </div>
            <div className="grid grid-cols-4 big:grid-cols-2 gap-2">
              {REST_PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  aria-pressed={customRestSec === sec}
                  onClick={() => setCustomRestSec(sec)}
                  className="mf-press mf-chip px-0 nums"
                >
                  {sec}s
                </button>
              ))}
            </div>
            <Row
              title="Works more than one joint"
              detail="Like squats, presses and rows"
              action={
                <InvertedToggleSwitch
                  checked={customIsCompound}
                  label="Works more than one joint"
                  onChange={() => setCustomIsCompound(!customIsCompound)}
                />
              }
            />
            <input
              type="text"
              placeholder="Notes on form (optional)"
              aria-label="Coaching cues"
              value={customCues}
              onChange={(e) => setCustomCues(e.target.value)}
              className="mf-field w-full"
            />
            <button type="submit" className="mf-press mf-btn-white w-full min-h-[52px]">
              {editingExerciseId ? 'Save changes' : 'Save and add'}
            </button>
          </form>
        )}

        <div className="-mx-5 px-5 flex gap-2 overflow-x-auto no-scrollbar">
          {MUSCLE_FILTERS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={muscle === m.id}
              onClick={() => setMuscle(m.id)}
              className="mf-press mf-chip shrink-0"
            >
              {m.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <p className="py-6 text-[0.9375rem] text-ink-dim">
            Nothing matches. Turn off “Fits my gym”, or make your own.
          </p>
        ) : (
          <Rows>
            {filtered.map((ex) => (
              <div key={ex.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onSelectExercise(ex);
                    onClose();
                  }}
                  className="min-w-0 flex-1 min-h-[64px] py-2.5 text-left cursor-pointer"
                >
                  <span className="block text-[1rem] font-semibold text-ink leading-snug">{ex.name}</span>
                  <span className="block mt-0.5 text-[0.875rem] text-ink-dim leading-snug">
                    <span className="inline-block first-letter:uppercase">
                      {[ex.primaryMuscle, ...ex.secondaryMuscles].join(', ')}
                    </span>
                    {ex.isCustom ? ', made by you' : ''}
                  </span>
                </button>
                {ex.isCustom ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleEditCustom(ex)}
                      aria-label={`Edit ${ex.name}`}
                      className="mf-press mf-chip mf-chip-icon"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteOwnExercise(ex);
                        if (editingExerciseId === ex.id) {
                          resetCustomForm();
                          setShowCustomForm(false);
                        }
                      }}
                      aria-label={`Delete ${ex.name}`}
                      className="mf-press mf-chip mf-chip-icon"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <span className="shrink-0 text-[0.9375rem] font-semibold nums text-ink-dim">
                    {ex.defaultRepRange[0]}–{ex.defaultRepRange[1]}
                  </span>
                )}
              </div>
            ))}
          </Rows>
        )}
      </div>
    </BottomSheetModal>
  );
};
