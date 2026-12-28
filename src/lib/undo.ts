import { buzz } from '@/lib/feel';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import type { CustomRecipe, DailyLog, ExerciseDefinition, FoodItem } from '@/types';

/** Puts items back beside the neighbours they had, even if the list changed in between. */
export function putBack<T extends { id: string }>(before: T[], now: T[], ids: Set<string>): T[] {
  const out = [...now];
  before.forEach((item, i) => {
    if (!ids.has(item.id) || out.some((x) => x.id === item.id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j -= 1) {
      const found = out.findIndex((x) => x.id === before[j].id);
      if (found >= 0) {
        at = found + 1;
        break;
      }
    }
    out.splice(at, 0, item);
  });
  return out;
}

/** Says what happened, with one Undo button. It does nothing once someone else is signed in. */
export function offerUndo(text: string, undo: () => void): void {
  const uid = useAppStore.getState().authUid;
  useToastStore.getState().showToast(text, {
    label: 'Undo',
    run: () => {
      if (useAppStore.getState().authUid === uid) undo();
    },
  });
}

/** For something deleted: a light vibration, and a way back. */
export function offerUndoDelete(text: string, undo: () => void): void {
  buzz('light');
  offerUndo(text, undo);
}

/** Deletes from one of a day's lists. Undo leaves everything logged since then alone. */
function deleteFromDay<K extends 'meals' | 'quickAdds' | 'cardioSessions'>(
  dateKey: string,
  list: K,
  ids: string[],
  text: string
): void {
  const { dailyLogs, editDailyLog } = useAppStore.getState();
  const before = (dailyLogs[dateKey]?.[list] ?? []) as { id: string }[];
  const gone = new Set(ids);
  if (!before.some((x) => gone.has(x.id))) return;
  editDailyLog(dateKey, (log) => ({
    [list]: (log[list] as { id: string }[]).filter((x) => !gone.has(x.id)),
  }) as Partial<DailyLog>);
  offerUndoDelete(text, () =>
    editDailyLog(dateKey, (log) => ({
      [list]: putBack(before, log[list] as { id: string }[], gone),
    }) as Partial<DailyLog>)
  );
}

export function deleteMeals(dateKey: string, ids: string[]): void {
  const meals = useAppStore.getState().dailyLogs[dateKey]?.meals ?? [];
  const first = meals.find((m) => m.id === ids[0]);
  deleteFromDay(
    dateKey,
    'meals',
    ids,
    ids.length === 1 && first ? `${first.name} deleted` : `${ids.length} foods deleted`
  );
}

export function deleteQuickAdd(dateKey: string, id: string): void {
  deleteFromDay(dateKey, 'quickAdds', [id], 'Quick add deleted');
}

export function deleteCardio(dateKey: string, id: string): void {
  deleteFromDay(dateKey, 'cardioSessions', [id], 'Cardio deleted');
}

/** A record keeps the order things were added in, so Undo has to rebuild it. */
function putBackRecord<T extends { id: string }>(
  before: Record<string, T>,
  now: Record<string, T>,
  id: string
): Record<string, T> {
  const list = putBack(Object.values(before), Object.values(now), new Set([id]));
  return Object.fromEntries(list.map((x) => [x.id, x]));
}

export function deleteOwnFood(food: FoodItem): void {
  const { customFoods: before, deleteCustomFood, saveCustomFood } = useAppStore.getState();
  deleteCustomFood(food.id);
  offerUndoDelete('Food deleted', () => {
    useAppStore.setState((s) => ({ customFoods: putBackRecord(before, s.customFoods, food.id) }));
    saveCustomFood(food);
  });
}

export function deleteOwnRecipe(recipe: CustomRecipe): void {
  const { customRecipes: before, deleteCustomRecipe, saveCustomRecipe } = useAppStore.getState();
  deleteCustomRecipe(recipe.id);
  offerUndoDelete('Recipe deleted', () => {
    useAppStore.setState((s) => ({
      customRecipes: putBackRecord(before, s.customRecipes, recipe.id),
    }));
    saveCustomRecipe(recipe);
  });
}

export function deleteOwnHabit(habitId: string): void {
  const habit = useAppStore.getState().habits[habitId];
  if (!habit) return;
  useAppStore.getState().deleteHabit(habitId);
  offerUndoDelete('Habit deleted', () => useAppStore.getState().saveHabit(habit));
}

export function archiveOwnHabit(habitId: string): void {
  const { habits, archiveHabit, saveHabit } = useAppStore.getState();
  const before = habits[habitId];
  if (!before) return;
  archiveHabit(habitId, true);
  // Only what archiving changed, so it is back in its old place and nothing else is undone
  offerUndoDelete('Habit archived', () => {
    const now = useAppStore.getState().habits[habitId];
    if (now) saveHabit({ ...now, pauses: before.pauses ?? [] });
  });
}

export function deleteOwnExercise(exercise: ExerciseDefinition): void {
  const { customExercises: before, deleteCustomExercise, saveCustomExercise } =
    useAppStore.getState();
  deleteCustomExercise(exercise.id);
  offerUndoDelete('Exercise deleted', () => {
    useAppStore.setState((s) => ({
      customExercises: putBackRecord(before, s.customExercises, exercise.id),
    }));
    saveCustomExercise(exercise);
  });
}
