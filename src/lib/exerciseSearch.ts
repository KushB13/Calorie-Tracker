import type { EquipmentId, ExerciseDefinition, WorkoutSession } from '@/types';

/** Ways to write the same thing, applied to names and to what someone types */
const SAME_WORDS: [RegExp, string][] = [
  [/\b(push|pull|chin|sit|step)[\s-]*ups?\b/g, '$1up'],
  [/\b(pull|push)[\s-]*downs?\b/g, '$1down'],
  [/\bskull[\s-]*crushers?\b/g, 'skullcrusher'],
  [/\bkick[\s-]*backs?\b/g, 'kickback'],
  [/\bdead[\s-]*lifts?\b/g, 'deadlift'],
  [/\bt[\s-]*bar\b/g, 'tbar'],
  [/\be-?z(?:[\s-]*bar)?\b/g, 'ezbar'],
  [/\bflyes?\b/g, 'fly'],
  [/\bmilitary press\b/g, 'overhead press'],
  [/\b(one|1)[\s-]*(arm|leg)(ed)?\b/g, 'single $2'],
  [/\bstiff[\s-]*leg(ged)?\b/g, 'stiff leg'],
  [/\b(abs|abdominals?)\b/g, 'ab'],
  [/\b(crunch|press|stretch)es\b/g, '$1'],
];

const SHORT_FORMS: Record<string, string> = {
  db: 'dumbbell',
  dbs: 'dumbbell',
  bb: 'barbell',
  kb: 'kettlebell',
  bw: 'bodyweight',
  rdl: 'romanian deadlift',
  rdls: 'romanian deadlift',
  sldl: 'stiff leg deadlift',
  dl: 'deadlift',
  ohp: 'overhead press',
  bp: 'bench press',
  cgbp: 'close grip bench press',
  bss: 'bulgarian split squat',
  ghr: 'glute ham raise',
  sa: 'single arm',
  sl: 'single leg',
  hspu: 'handstand pushup',
};

/** What people call a muscle, besides the word the app uses */
const MUSCLE_WORDS: Record<string, string> = {
  chest: 'chest pec',
  back: 'back lat trap',
  quads: 'quad leg thigh',
  hamstrings: 'hamstring ham leg',
  glutes: 'glute butt',
  shoulders: 'shoulder delt',
  biceps: 'bicep arm',
  triceps: 'tricep arm',
  calves: 'calf calve leg',
  core: 'core ab',
  forearms: 'forearm grip',
};

const GEAR_WORDS: Record<EquipmentId, string> = {
  // Its exercises name what they need themselves
  commercial_gym: '',
  barbell_rack: 'barbell',
  dumbbells: 'dumbbell',
  adjustable_bench: 'bench',
  flat_bench: 'bench',
  pullup_bar: 'pullup bar',
  weighted_vest: 'weighted vest',
  treadmill: 'treadmill',
  stationary_bike: 'bike',
  cables_machines: 'cable machine',
  kettlebell: 'kettlebell',
  resistance_bands: 'band resistance',
  bodyweight: 'bodyweight',
};

const single = (word: string) => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word);

function words(text: string): string[] {
  let t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '');
  for (const [from, to] of SAME_WORDS) t = t.replace(from, to);
  return t
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .flatMap((w) => (SHORT_FORMS[w] ?? w).split(' '))
    .map(single);
}

/** One letter wrong, missing, extra or swapped with its neighbour counts as one step. */
function within(a: string, b: string, most: number): boolean {
  if (Math.abs(a.length - b.length) > most) return false;
  let older: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], older[j - 2] + 1);
      }
    }
    older = last;
    last = row;
  }
  return last[b.length] <= most;
}

const typosAllowed = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2);

interface Entry {
  name: string[];
  also: string[];
}
const entries = new WeakMap<ExerciseDefinition, Entry>();

function entryFor(ex: ExerciseDefinition): Entry {
  let entry = entries.get(ex);
  if (!entry) {
    const gear = ex.equipment.map((g) => GEAR_WORDS[g]).join(' ');
    entry = {
      name: words(ex.name),
      also: [...words(MUSCLE_WORDS[ex.primaryMuscle] ?? ex.primaryMuscle), ...words(gear), ...words(ex.needs ?? '')],
    };
    entries.set(ex, entry);
  }
  return entry;
}

/** How well one typed word fits: 0 is not at all. */
function wordScore(typed: string, { name, also }: Entry, allowTypos: boolean): number {
  if (name.includes(typed)) return 10;
  if (name.some((w) => w.startsWith(typed))) return 8;
  if (also.some((w) => w === typed || (typed.length > 2 && w.startsWith(typed)))) return 4;
  const most = typosAllowed(typed);
  if (!allowTypos || most === 0) return 0;
  // Also against the start of longer words, for a typo in a word that is still being typed
  const close = (w: string) => within(typed, w, most) || (w.length > typed.length && within(typed, w.slice(0, typed.length), 1));
  if (name.some(close)) return 3;
  return also.some((w) => within(typed, w, most)) ? 1 : 0;
}

/**
 * Finds exercises by name, muscle or gear, best match first. Every word has to fit. Typos only count
 * when nothing fits as it was typed. `boost` moves an exercise up among equally good matches.
 */
export function searchExercises(
  query: string,
  exercises: ExerciseDefinition[],
  boost: (ex: ExerciseDefinition) => number = () => 0
): ExerciseDefinition[] {
  const typed = words(query);
  if (typed.length === 0) return exercises;
  const search = (allowTypos: boolean) =>
    exercises
      .map((ex) => {
        const entry = entryFor(ex);
        let score = 0;
        for (const word of typed) {
          const s = wordScore(word, entry, allowTypos);
          if (s === 0) return null;
          score += s;
        }
        // Closest to exactly what was typed first: "push up" is Push-Up before Archer Push-Up
        const extra = entry.name.filter((w) => !typed.some((t) => w.startsWith(t))).length;
        return { ex, score: (score * 10) / typed.length - extra * 4 + boost(ex) };
      })
      .filter((r) => r !== null)
      .sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name))
      .map((r) => r.ex);
  const found = search(false);
  return found.length > 0 ? found : search(true);
}

/** Ids of the exercises they did last, newest first. */
export function recentExerciseIds(workouts: Record<string, WorkoutSession>, limit = 8): string[] {
  const newestFirst = Object.values(workouts).sort(
    (a, b) => b.date.localeCompare(a.date) || (b.startedAt ?? 0) - (a.startedAt ?? 0)
  );
  const ids = new Set<string>();
  for (const workout of newestFirst) {
    for (const ex of workout.exercises) {
      ids.add(ex.exerciseId);
      if (ids.size === limit) return [...ids];
    }
  }
  return [...ids];
}
