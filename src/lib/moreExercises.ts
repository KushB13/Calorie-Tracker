import { useEffect, useSyncExternalStore } from 'react';
import { reloadIfOnline } from '@/lib/onDemand';
import { useAppStore } from '@/store/useAppStore';
import type { ExerciseDefinition } from '@/types';

type State = { status: 'waiting' | 'ready' | 'failed'; list: ExerciseDefinition[] };

let state: State = { status: 'waiting', list: [] };
let loading = false;
const listeners = new Set<() => void>();

function change(next: State): void {
  state = next;
  listeners.forEach((tell) => tell());
}

/** `asked`: they pressed Try again. Only then may the page reload, never just from opening the list. */
function load(asked = false): void {
  if (loading || state.status === 'ready') return;
  loading = true;
  if (state.status === 'failed') change({ status: 'waiting', list: [] });
  import('@/data/moreExercises')
    .then(
      (file) => change({ status: 'ready', list: file.MORE_EXERCISES }),
      () => {
        change({ status: 'failed', list: [] });
        // Some browsers keep a failed download until the page reloads (LL-052)
        if (asked) void reloadIfOnline();
      }
    )
    .finally(() => {
      loading = false;
    });
}

/**
 * Saves a copy of an exercise from the big list with their own ones, so its name, muscles and tip are
 * there on every device and without the list. Call it whenever one goes into a workout or a plan.
 */
export function keepExercise(ex: ExerciseDefinition): void {
  const { customExercises, saveCustomExercise } = useAppStore.getState();
  if (ex.fromBigList && !customExercises[ex.id]) saveCustomExercise(ex);
}

/** The big exercise list. It downloads the first time `wanted` is true, and then stays. */
export function useMoreExercises(wanted: boolean): State & { retry: () => void } {
  const now = useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => void listeners.delete(tell);
    },
    () => state,
    () => state
  );
  useEffect(() => {
    if (wanted) load();
  }, [wanted]);
  return { ...now, retry: () => load(true) };
}
