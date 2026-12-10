import React, { useMemo, useState } from 'react';
import { Dumbbell, Plus, Search, Sparkles } from 'lucide-react';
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
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('chest');
  const [customPattern, setCustomPattern] = useState<MovementPattern>('push');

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

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const ex: ExerciseDefinition = {
      id: `custom_ex_${Date.now()}`,
      name: customName.trim(),
      primaryMuscle: customMuscle,
      secondaryMuscles: [],
      movementPattern: customPattern,
      equipment: ['bodyweight'],
      isCompound: false,
      defaultRepRange: [8, 12],
      defaultRestSeconds: 90,
      isCustom: true,
    };
    saveCustomExercise(ex);
    onSelectExercise(ex);
    setCustomName('');
    setShowCustomForm(false);
    onClose();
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
              <span>Recommended Pattern & Muscle Matches</span>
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
            onClick={() => setShowCustomForm((v) => !v)}
            className="h-10 px-3 rounded-xl bg-[#262626] hover:bg-[#2B2B2B] border border-[#343434] text-[12px] text-[#5B9DF9] inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Custom
          </button>
        </div>

        {/* Custom Exercise Form */}
        {showCustomForm && (
          <form
            onSubmit={handleCreateCustom}
            className="p-3.5 rounded-xl bg-[#262626] border border-[#3C3C3C] space-y-2.5"
          >
            <div className="type-micro-label text-[#5B9DF9]">NEW CUSTOM EXERCISE</div>
            <input
              type="text"
              placeholder="Exercise Name (e.g. Cable Y-Raise)"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#181818] border border-[#343434] text-[13px] text-white placeholder:text-[#9E9E9E]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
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
            <button
              type="submit"
              className="w-full h-9 mf-btn-white text-[13px] cursor-pointer"
            >
              Save & Add Exercise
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
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                onSelectExercise(ex);
                onClose();
              }}
              className="w-full p-3 rounded-xl bg-[#262626] hover:bg-[#2B2B2B] border border-[#2A2A2A] flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <div className="type-row-title truncate">{ex.name}</div>
                <div className="text-[12px] text-[#B0B0B0] capitalize">
                  {ex.primaryMuscle}
                  {ex.secondaryMuscles.length > 0 ? ` (+${ex.secondaryMuscles.join(', ')})` : ''} •{' '}
                  {ex.movementPattern}
                </div>
              </div>
              <div className="shrink-0 flex items-center gap-2">
                <span className="text-[12px] tabular-telemetry text-[#A882F6]">
                  {ex.defaultRepRange[0]}–{ex.defaultRepRange[1]}r
                </span>
                <Dumbbell className="w-3.5 h-3.5 text-[#7A7A7A]" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </BottomSheetModal>
  );
};
