import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Pencil, Search, Trash2 } from 'lucide-react';
import { ExercisePage } from '@/components/fitness/ExercisePage';
import { Crest } from '@/components/strata/Ground';
import { Row, Rows } from '@/components/strata/Rows';
import { InvertedToggleSwitch } from '@/components/ui/InvertedToggleSwitch';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import {
  EXERCISE_LIBRARY,
  getSwapAlternatives,
  isExerciseAvailableInGym,
  missingGearWords,
} from '@/data/exercises';
import { useAppStore } from '@/store/useAppStore';
import { StackingMark } from '@/components/ui/StackingLayers';
import { recentExerciseIds, searchExercises } from '@/lib/exerciseSearch';
import { useMoreExercises } from '@/lib/moreExercises';
import { deleteOwnExercise } from '@/lib/undo';
import type { EquipmentId, ExerciseDefinition, MovementPattern, MuscleGroup, SplitDayPlan } from '@/types';

export interface ExerciseLibraryModalProps {
  open: boolean;
  onClose: () => void;
  gymEquipment: EquipmentId[];
  swapForExerciseId?: string | null;
  /** Puts one in the workout. Without a workout, tapping an exercise opens its page instead. */
  onSelectExercise?: (exercise: ExerciseDefinition) => void;
  days?: SplitDayPlan[];
  onAddToDay?: (exercise: ExerciseDefinition, day: SplitDayPlan) => void;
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
  { id: 'forearms', label: 'Forearms' },
];

type GearFilter = 'any' | 'gym' | EquipmentId;

const GEAR_FILTERS: { id: GearFilter; label: string }[] = [
  { id: 'any', label: 'Any gear' },
  { id: 'gym', label: 'Fits my gym' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'barbell_rack', label: 'Barbell' },
  { id: 'cables_machines', label: 'Machines and cables' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'resistance_bands', label: 'Bands' },
  { id: 'bodyweight', label: 'No gear' },
];

/** The list draws this many at a time, so typing stays quick */
const PAGE = 40;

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
  days = [],
  onAddToDay,
}) => {
  const customExercises = useAppStore((s) => s.customExercises);
  const saveCustomExercise = useAppStore((s) => s.saveCustomExercise);
  const workouts = useAppStore((s) => s.workouts);
  const more = useMoreExercises(open);

  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | 'all'>('all');
  const [gear, setGear] = useState<GearFilter>('any');
  const [shown, setShown] = useState(PAGE);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [page, setPage] = useState<ExerciseDefinition | null>(null);

  // The list keeps its place while a page covers it, and the keyboard goes along both ways
  const topRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const cameFrom = useRef<{ id: string; scroll: number } | null>(null);
  const openPage = (ex: ExerciseDefinition) => {
    cameFrom.current = { id: ex.id, scroll: topRef.current?.parentElement?.scrollTop ?? 0 };
    setPage(ex);
  };
  useLayoutEffect(() => {
    const scroller = topRef.current?.parentElement;
    if (!scroller) return;
    if (page) {
      scroller.scrollTop = 0;
      backRef.current?.focus({ preventScroll: true });
    } else if (cameFrom.current) {
      scroller.scrollTop = cameFrom.current.scroll;
      scroller
        .querySelector<HTMLElement>(`[data-page="${CSS.escape(cameFrom.current.id)}"]`)
        ?.focus({ preventScroll: true });
      cameFrom.current = null;
    }
  }, [page]);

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
      setGear('any');
      setShown(PAGE);
      setPage(null);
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

  /** Their own ones and the checked ones, plus what they already use from the big list */
  const known = useMemo(() => [...Object.values(customExercises), ...EXERCISE_LIBRARY], [customExercises]);

  const allExercises = useMemo(
    () => (more.list.length > 0 ? [...known.filter((ex) => !ex.fromBigList), ...more.list] : known),
    [known, more.list]
  );

  const smartSwaps = useMemo(() => {
    if (!swapForExerciseId) return [];
    return getSwapAlternatives(swapForExerciseId, known, gymEquipment, 6);
  }, [swapForExerciseId, known, gymEquipment]);

  const recentIds = useMemo(() => recentExerciseIds(workouts), [workouts]);
  const searching = query.trim().length > 0;

  const results = useMemo(() => {
    const pool = allExercises.filter((ex) => {
      if (muscle !== 'all' && ex.primaryMuscle !== muscle) return false;
      if (gear === 'any') return true;
      if (gear === 'gym') return isExerciseAvailableInGym(ex, gymEquipment);
      if (gear === 'bodyweight') return ex.equipment.every((g) => g === 'bodyweight');
      return ex.equipment.includes(gear);
    });
    const last = (ex: ExerciseDefinition) => (isExerciseAvailableInGym(ex, gymEquipment) ? 0 : 1);
    if (!searching) {
      const recent = recentIds.flatMap((id) => pool.find((ex) => ex.id === id) ?? []);
      const rest = pool.filter((ex) => !recentIds.includes(ex.id)).sort((x, y) => last(x) - last(y));
      return { recent, rest };
    }
    const boost = (ex: ExerciseDefinition) =>
      (recentIds.includes(ex.id) ? 6 : 0) + (ex.fromBigList ? 0 : 5) - last(ex) * 8;
    return { recent: [], rest: searchExercises(query, pool, boost) };
  }, [allExercises, gear, gymEquipment, muscle, query, recentIds, searching]);
  const total = results.recent.length + results.rest.length;

  /** A new search or filter starts at the top of its own list */
  const narrow = (change: () => void) => {
    change();
    setShown(PAGE);
  };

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

  /** Into the workout and back to it, or to its page when there is no workout. */
  const pick = (ex: ExerciseDefinition) => {
    if (!onSelectExercise) {
      openPage(ex);
      return;
    }
    onSelectExercise(ex);
    onClose();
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
    if (!wasEditing) pick(ex);
  };

  const chips = <T extends string>(
    label: string,
    choices: { id: T; label: string }[],
    value: T,
    choose: (id: T) => void
  ) => (
    <div role="group" aria-label={label} className="-mx-5 px-5 flex gap-2 overflow-x-auto no-scrollbar">
      {choices.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={value === c.id}
          onClick={() => narrow(() => choose(c.id))}
          className="mf-press mf-chip shrink-0"
        >
          {c.label}
        </button>
      ))}
    </div>
  );

  const exerciseRow = (ex: ExerciseDefinition) => {
    const missing = missingGearWords(ex, gymEquipment);
    return (
      <div key={ex.id} className="flex items-center gap-1">
        <button
          type="button"
          data-page={onSelectExercise ? undefined : ex.id}
          onClick={() => pick(ex)}
          className="min-w-0 flex-1 min-h-[64px] py-2.5 text-left cursor-pointer"
        >
          <span className="block text-[1rem] font-semibold text-ink leading-snug">{ex.name}</span>
          <span className="block mt-0.5 text-[0.875rem] text-ink-dim leading-snug">
            <span className="inline-block first-letter:uppercase">
              {[ex.primaryMuscle, ...ex.secondaryMuscles].join(', ')}
            </span>
            {ex.isCustom ? ', made by you' : ''}
            {missing && <span className="block text-ink">Needs {missing}</span>}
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
        ) : onSelectExercise ? (
          <button
            type="button"
            data-page={ex.id}
            onClick={() => openPage(ex)}
            aria-label={`About ${ex.name}`}
            className="mf-press mf-chip mf-chip-icon"
          >
            <Info className="w-4 h-4" />
          </button>
        ) : (
          <ChevronRight className="w-4 h-4 shrink-0 text-ink-faint" aria-hidden="true" />
        )}
      </div>
    );
  };

  return (
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={page?.name ?? (swapForExerciseId ? 'Swap exercise' : 'Exercises')}
      subtitle={showCustomForm || page ? undefined : `${total} ${total === 1 ? 'exercise' : 'exercises'}`}
    >
      {page && (
        <div className="space-y-5 mf-settle-in">
          <button ref={backRef} type="button" onClick={() => setPage(null)} className="mf-press mf-chip">
            <ChevronLeft className="w-4 h-4" aria-hidden="true" /> All exercises
          </button>
          <ExercisePage
            exercise={page}
            gymEquipment={gymEquipment}
            useLabel={swapForExerciseId ? 'Swap to this' : 'Add to this workout'}
            onUse={
              onSelectExercise &&
              (() => {
                onSelectExercise(page);
                onClose();
              })
            }
            days={swapForExerciseId || !onAddToDay ? undefined : days}
            onAddToDay={(day) => onAddToDay?.(page, day)}
          />
        </div>
      )}
      <div ref={topRef} hidden={page !== null} className="space-y-5">
        {smartSwaps.length > 0 && !searching && !showCustomForm && (
          <section aria-label="Closest matches">
            <h3 className="text-[1rem] font-semibold text-ink">Closest matches</h3>
            <div className="-mx-5 mt-5">
              {smartSwaps.map((ex, i) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => pick(ex)}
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

        {!showCustomForm && (
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="w-[18px] h-[18px] text-ink-dim absolute left-4 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search exercises"
                placeholder="Search exercises"
                autoComplete="off"
                autoCorrect="off"
                enterKeyHint="search"
                value={query}
                onChange={(e) => narrow(() => setQuery(e.target.value))}
                className="mf-field w-full !pl-11"
              />
            </div>
            {chips('Muscle', MUSCLE_FILTERS, muscle, setMuscle)}
            {chips('Gear', GEAR_FILTERS, gear, setGear)}
          </div>
        )}

        <button
          type="button"
          aria-expanded={showCustomForm}
          onClick={() => {
            const closing = showCustomForm;
            resetCustomForm();
            if (!closing) setCustomName(query.trim());
            setShowCustomForm(!closing);
          }}
          className="mf-press mf-chip w-full"
        >
          {showCustomForm ? 'Cancel' : 'Make your own'}
        </button>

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
              {editingExerciseId ? 'Save changes' : onSelectExercise ? 'Save and add' : 'Save'}
            </button>
          </form>
        )}

        {!showCustomForm && (
          <>
            {results.recent.length > 0 && (
              <section aria-label="Recent">
                <h3 className="text-[1rem] font-semibold text-ink">Recent</h3>
                <Rows>{results.recent.map(exerciseRow)}</Rows>
              </section>
            )}
            {results.rest.length > 0 && (
              <section aria-label={searching ? 'Results' : 'All exercises'}>
                {results.recent.length > 0 && <h3 className="text-[1rem] font-semibold text-ink">All exercises</h3>}
                <Rows>{results.rest.slice(0, shown).map(exerciseRow)}</Rows>
              </section>
            )}
            {results.rest.length > shown && (
              <button type="button" onClick={() => setShown(shown + PAGE)} className="mf-press mf-chip w-full">
                Show more
              </button>
            )}
            {more.status === 'waiting' && (
              <p role="status" className="flex items-center gap-3 text-[0.9375rem] text-ink-dim">
                <StackingMark /> Getting more exercises
              </p>
            )}
            {more.status === 'failed' && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[0.9375rem] text-ink-dim">The full list didn’t load.</p>
                <button type="button" onClick={more.retry} className="mf-press mf-chip">
                  Try again
                </button>
              </div>
            )}
            {total === 0 && more.status === 'ready' && (
              <p className="py-6 text-[0.9375rem] text-ink-dim">
                {muscle === 'all' && gear === 'any'
                  ? 'Nothing matches. Check the spelling, or make your own.'
                  : 'Nothing matches. Try “All” and “Any gear”, or make your own.'}
              </p>
            )}
          </>
        )}
      </div>
    </BottomSheetModal>
  );
};
