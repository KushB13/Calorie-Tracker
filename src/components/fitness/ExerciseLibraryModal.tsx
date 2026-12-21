import React, { useMemo, useState } from 'react';
import { Dumbbell, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import {
  EXERCISE_LIBRARY,
  getSwapAlternatives,
  isExerciseAvailableInGym,
} from '@/data/exercises';
import { useAppStore } from '@/store/useAppStore';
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
  { id: 'pullup_bar', label: 'Pull-Up Bar' },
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
  const deleteCustomExercise = useAppStore((s) => s.deleteCustomExercise);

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
      title={swapForExerciseId ? 'Smart Exercise Swap' : `Exercise Library (${allExercises.length})`}
      subtitle={
        filterByGym
          ? 'Filtered to equipment in your active Gym Profile'
          : 'Showing full 126+ exercise library'
      }
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-3.5">
        {/* Smart Swap Recommendations */}
        {smartSwaps.length > 0 && (
          <div className="p-3 rounded-2xl bg-[#33274D]/70 border border-[#A882F6]/35 space-y-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#C4A7FF]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Recommended Pattern &amp; Muscle Matches</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {smartSwaps.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onSelectExercise(ex);
                    onClose();
                  }}
                  className="p-2.5 rounded-xl bg-[#181818] hover:bg-[#2B2B2B] border border-[#343434] text-left cursor-pointer transition-colors"
                >
                  <div className="text-[13px] font-medium text-white">{ex.name}</div>
                  <div className="text-[12px] text-[#B0B0B0] capitalize">
                    {ex.primaryMuscle} • {ex.movementPattern} • {ex.defaultRepRange[0]}–
                    {ex.defaultRepRange[1]} reps
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search + Gym Filter + Custom Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[160px]">
            <Search className="w-4 h-4 text-[#7A7A7A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search exercises..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#262626] border border-[#343434] text-[13px] text-white placeholder:text-[#9E9E9E]"
            />
          </div>
          <button
            type="button"
            onClick={() => setFilterByGym((v) => !v)}
            className={`h-10 px-3 rounded-xl border text-[12px] font-medium cursor-pointer transition-colors ${
              filterByGym
                ? 'bg-white border-white text-[#121212] font-semibold'
                : 'bg-[#262626] border-[#343434] text-[#B0B0B0]'
            }`}
          >
            {filterByGym ? 'Gym Gear' : 'All Gear'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (showCustomForm && editingExerciseId) {
                resetCustomForm();
                setShowCustomForm(false);
              } else {
                resetCustomForm();
                setShowCustomForm((v) => !v);
              }
            }}
            className="h-10 px-3 rounded-xl bg-[#262626] hover:bg-[#2B2B2B] border border-[#343434] text-[12px] text-[#5B9DF9] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Custom</span>
          </button>
        </div>

        {/* Custom Exercise Form */}
        {showCustomForm && (
          <form
            onSubmit={handleSaveCustom}
            className="p-3.5 rounded-xl bg-[#262626] border border-[#3C3C3C] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="type-micro-label text-[#5B9DF9]">
                {editingExerciseId ? 'EDIT CUSTOM EXERCISE' : 'NEW CUSTOM EXERCISE'}
              </div>
              {editingExerciseId && (
                <button
                  type="button"
                  onClick={() => {
                    resetCustomForm();
                    setShowCustomForm(false);
                  }}
                  className="min-h-[36px] px-2.5 text-[12.5px] text-[#B0B0B0] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <input
              type="text"
              placeholder="Exercise Name (e.g. Cable Y-Raise)"
              aria-label="Custom exercise name"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#181818] border border-[#343434] text-[13px] text-white placeholder:text-[#9E9E9E]"
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Primary muscle"
                value={customMuscle}
                onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                className="h-9 px-2.5 rounded-lg bg-[#181818] border border-[#343434] text-[12px] text-white capitalize"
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
                className="h-9 px-2.5 rounded-lg bg-[#181818] border border-[#343434] text-[12px] text-white capitalize"
              >
                {(['push', 'pull', 'squat', 'hinge', 'carry', 'core'] as const).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Equipment Multi-Select */}
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold uppercase tracking-wider text-[#B0B0B0]">
                Equipment
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EQUIPMENT_CHOICES.map((eq) => {
                  const selected = customEquipment.includes(eq.id);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleEquipmentChip(eq.id)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-full text-[12.5px] font-medium cursor-pointer border transition-colors ${
                        selected
                          ? 'bg-white border-white text-[#121212] font-semibold'
                          : 'bg-[#181818] border-[#343434] text-[#B0B0B0] hover:text-white'
                      }`}
                    >
                      {eq.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rep Range + Rest Time */}
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="block text-[12px] text-[#B0B0B0]">Min Reps</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={customMinReps}
                  onChange={(e) => setCustomMinReps(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#181818] border border-[#343434] tabular-telemetry text-[13px] text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[12px] text-[#B0B0B0]">Max Reps</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={customMaxReps}
                  onChange={(e) => setCustomMaxReps(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#181818] border border-[#343434] tabular-telemetry text-[13px] text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[12px] text-[#B0B0B0]">Rest (s)</span>
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={customRestSec}
                  onChange={(e) => setCustomRestSec(Math.max(15, Number(e.target.value) || 90))}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#181818] border border-[#343434] tabular-telemetry text-[13px] text-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {REST_PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setCustomRestSec(sec)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-full text-[12.5px] tabular-telemetry font-medium cursor-pointer border ${
                    customRestSec === sec
                      ? 'bg-white border-white text-[#121212] font-semibold'
                      : 'bg-[#181818] border-[#343434] text-[#B0B0B0] hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#181818] border border-[#2A2A2A] cursor-pointer">
              <span className="text-[12.5px] text-white font-medium">Compound Movement</span>
              <input
                type="checkbox"
                checked={customIsCompound}
                onChange={(e) => setCustomIsCompound(e.target.checked)}
                className="w-4 h-4 accent-white rounded cursor-pointer"
              />
            </label>

            <input
              type="text"
              placeholder="Coaching cues (optional)"
              aria-label="Coaching cues"
              value={customCues}
              onChange={(e) => setCustomCues(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#181818] border border-[#343434] text-[12.5px] text-white placeholder:text-[#9E9E9E]"
            />

            <button
              type="submit"
              className="w-full h-10 mf-btn-white text-[13px] cursor-pointer"
            >
              {editingExerciseId ? 'Save Changes' : 'Save & Add Exercise'}
            </button>
          </form>
        )}

        {/* Muscle Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {MUSCLE_FILTERS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMuscle(m.id)}
              className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-full text-[13px] font-medium cursor-pointer transition-colors ${
                muscle === m.id
                  ? 'bg-white text-[#121212] font-semibold'
                  : 'bg-[#262626] text-[#B0B0B0] hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Exercise List */}
        <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
          {filtered.map((ex) => (
            <div
              key={ex.id}
              className="p-2.5 rounded-xl bg-[#262626] hover:bg-[#2B2B2B] border border-[#2A2A2A] flex items-center justify-between gap-2 transition-colors"
            >
              <button
                type="button"
                onClick={() => {
                  onSelectExercise(ex);
                  onClose();
                }}
                className="min-w-0 flex-1 text-left cursor-pointer"
              >
                <div className="type-row-title truncate flex items-center gap-1.5">
                  <span className="truncate">{ex.name}</span>
                  {ex.isCustom && (
                    <span className="px-2 py-0.5 rounded-full bg-[#5B9DF9]/20 text-[#5B9DF9] text-[12px] font-medium shrink-0">
                      Custom
                    </span>
                  )}
                </div>
                <div className="text-[12px] text-[#B0B0B0] capitalize">
                  {ex.primaryMuscle}
                  {ex.secondaryMuscles.length > 0 ? ` (+${ex.secondaryMuscles.join(', ')})` : ''} •{' '}
                  {ex.movementPattern} • {ex.defaultRepRange[0]}–{ex.defaultRepRange[1]}r
                </div>
              </button>

              {ex.isCustom ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEditCustom(ex)}
                    aria-label={`Edit ${ex.name}`}
                    className="w-9 h-9 rounded-full bg-[#343434] hover:bg-[#444444] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteCustomExercise(ex.id);
                      if (editingExerciseId === ex.id) {
                        resetCustomForm();
                        setShowCustomForm(false);
                      }
                    }}
                    aria-label={`Delete ${ex.name}`}
                    className="w-9 h-9 rounded-full bg-[#343434] hover:bg-[#444444] text-[#B0B0B0] hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="shrink-0 flex items-center gap-2">
                  <span className="text-[12px] tabular-telemetry text-[#A882F6]">
                    {ex.defaultRepRange[0]}–{ex.defaultRepRange[1]}r
                  </span>
                  <Dumbbell className="w-3.5 h-3.5 text-[#7A7A7A]" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </BottomSheetModal>
  );
};
