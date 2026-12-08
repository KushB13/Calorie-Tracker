/**
 * Obsidian Buddy Engine — pure, deterministic helpers for the pixel companion.
 *
 * - `BUDDY_DESTINATIONS` is the buddy's map of the app (used both for Gemini grounding
 *   on the Intelligence channel and for offline keyword routing).
 * - `routeBuddyIntent` finds "where is X?" style requests without any network.
 * - `buildOfflineBuddyReply` answers common questions from live telemetry so the buddy
 *   still feels helpful when VITE_GEMINI_INTELLIGENCE_API_KEY is unset or rate-limited.
 *
 * Adherence-neutral: never shames exceeded targets or missed days (docs/design.md §1).
 */

export type BuddyDestination =
  | 'dashboard'
  | 'food_log'
  | 'fitness'
  | 'strategy'
  | 'weight_trend'
  | 'profile'
  | 'ai_coach'
  | 'search_food'
  | 'scan_barcode'
  | 'photo_log'
  | 'quick_add'
  | 'log_weight'
  | 'start_workout'
  | 'log_cardio';

export interface BuddyDestinationMeta {
  label: string;
  /** Short description used in the Gemini app map + offline replies */
  where: string;
  keywords: string[];
}

export const BUDDY_DESTINATIONS: Record<BuddyDestination, BuddyDestinationMeta> = {
  dashboard: {
    label: 'Dashboard',
    where: 'Weekly nutrition matrix, Daily AI Overview, energy balance chart and insights.',
    keywords: ['dashboard', 'home', 'overview', 'daily brief', 'energy balance', 'insights'],
  },
  food_log: {
    label: 'Food Log',
    where: 'Meal timeline, macro strip, Gaps closer and the 84 Micros toggle.',
    keywords: ['food log', 'meals', 'diary', 'micros', 'micronutrient', 'vitamin', 'mineral', 'gaps', 'what i ate'],
  },
  fitness: {
    label: 'Fitness',
    where: 'Workout logger, gym profiles, readiness & deload coach, MEV/MAV/MRV volume.',
    keywords: ['fitness', 'workouts', 'training', 'volume', 'readiness', 'deload', 'gym', 'exercise library', 'split'],
  },
  strategy: {
    label: 'Strategy',
    where: 'CHECK IN circle, macro program columns, program mode and AI Split Architect.',
    keywords: ['strategy', 'check in', 'check-in', 'checkin', 'macro program', 'targets', 'program mode', 'coached', 'manual'],
  },
  weight_trend: {
    label: 'Weight Trend',
    where: 'Trend weight curve, scale weight, expenditure, e1RM strength and DRI coverage.',
    keywords: ['weight trend', 'trend', 'analytics', 'graph', 'chart', 'expenditure', 'tdee', 'e1rm', 'progress'],
  },
  profile: {
    label: 'Profile',
    where: 'Goals, preferences, dietary guardrails, shortcuts, measurements, export & sign out.',
    keywords: ['profile', 'settings', 'preferences', 'account', 'sign out', 'logout', 'allerg', 'units', 'export', 'goal weight'],
  },
  ai_coach: {
    label: 'AI Coach',
    where: 'Full AI Coach chat that can edit plans, macros and workouts for you.',
    keywords: ['ai coach', 'coach chat', 'change my plan', 'customize', 'edit my macros'],
  },
  search_food: {
    label: 'Food Search',
    where: 'Food Logger sheet on the Search tab.',
    keywords: ['log food', 'log a meal', 'add food', 'search food', 'log meal', 'add a meal', 'track food'],
  },
  scan_barcode: {
    label: 'Barcode Scanner',
    where: 'Food Logger sheet on the barcode scan tab.',
    keywords: ['barcode', 'scan'],
  },
  photo_log: {
    label: 'AI Meal Photo',
    where: 'Food Logger sheet on the AI photo / nutrition label tab.',
    keywords: ['photo', 'picture', 'camera', 'label', 'snap'],
  },
  quick_add: {
    label: 'Quick Add',
    where: 'Food Logger sheet on the Quick Add tab for raw calories & macros.',
    keywords: ['quick add', 'quick-add', 'raw calories', 'estimate'],
  },
  log_weight: {
    label: 'Weigh-In',
    where: 'Weigh-in sheet for logging scale weight.',
    keywords: ['weigh in', 'weigh-in', 'log weight', 'scale', 'my weight today'],
  },
  start_workout: {
    label: 'Start Workout',
    where: 'Fitness tab with the coached workout launcher.',
    keywords: ['start workout', 'start a workout', 'start lifting', 'begin workout', 'lift today'],
  },
  log_cardio: {
    label: 'Log Cardio',
    where: 'Cardio logger on the Fitness tab.',
    keywords: ['cardio', 'run', 'walk', 'cycling', 'steps'],
  },
};

export const BUDDY_DESTINATION_IDS = Object.keys(BUDDY_DESTINATIONS) as BuddyDestination[];

export function isBuddyDestination(value: unknown): value is BuddyDestination {
  return typeof value === 'string' && value in BUDDY_DESTINATIONS;
}

/** Compact app map injected into the Gemini system prompt. */
export function buildBuddyAppMap(): string {
  return BUDDY_DESTINATION_IDS.map(
    (id) => `- ${id}: ${BUDDY_DESTINATIONS[id].label} — ${BUDDY_DESTINATIONS[id].where}`
  ).join('\n');
}

const FIND_VERBS = /\b(where|find|open|go to|goto|take me|show me|navigate|how do i|how can i|get to|bring me|looking for|log|start|scan|track|add)\b/i;

/**
 * Deterministic "help me find it" routing. Longest keyword match wins so
 * "start workout" beats "workouts" and "weight trend" beats "weight".
 */
export function routeBuddyIntent(text: string): BuddyDestination | undefined {
  const q = text.toLowerCase();
  if (!FIND_VERBS.test(q)) return undefined;
  let best: { id: BuddyDestination; len: number } | undefined;
  for (const id of BUDDY_DESTINATION_IDS) {
    for (const kw of BUDDY_DESTINATIONS[id].keywords) {
      if (q.includes(kw) && (!best || kw.length > best.len)) {
        best = { id, len: kw.length };
      }
    }
  }
  return best?.id;
}

export interface BuddyLiveSnapshot {
  displayName: string;
  calories: number;
  calorieTarget: number;
  proteinG: number;
  proteinTarget: number;
  carbsG: number;
  fatG: number;
  remainingKcal: number;
  remainingProteinG: number;
  weeklyHardSets: number;
  microCoveragePct: number;
  lowestMicros: string[];
  waterMl: number;
  steps: number;
  trendLabel: string;
}

export interface BuddyOfflineReply {
  reply: string;
  destination?: BuddyDestination;
}

export function buildOfflineBuddyReply(
  text: string,
  live: BuddyLiveSnapshot,
  buddyName: string
): BuddyOfflineReply {
  const q = text.toLowerCase().trim();
  const destination = routeBuddyIntent(q);
  const first = live.displayName.split(' ')[0] || 'friend';

  if (destination) {
    const meta = BUDDY_DESTINATIONS[destination];
    return {
      reply: `Found it! ${meta.label} has ${meta.where.charAt(0).toLowerCase()}${meta.where.slice(1)} Tap below and I'll walk you there.`,
      destination,
    };
  }

  if (/\b(hi|hey|hello|yo|sup)\b/.test(q) || q.length < 3) {
    return {
      reply: `Hey ${first}! I'm ${buddyName}. Ask me how today is going, what to eat next, or where anything lives in the app.`,
    };
  }

  if (/protein/.test(q)) {
    return {
      reply:
        live.remainingProteinG > 0
          ? `You're at ${live.proteinG}g of ${live.proteinTarget}g protein — about ${live.remainingProteinG}g to go. A Greek yogurt bowl or a shake would close most of it.`
          : `Protein's covered for today at ${live.proteinG}g. Nice and steady.`,
    };
  }

  if (/(eat|meal|snack|hungry|dinner|lunch|breakfast)/.test(q)) {
    return {
      reply:
        live.remainingKcal > 0
          ? `You've got roughly ${live.remainingKcal} kcal and ${Math.max(0, live.remainingProteinG)}g protein left. Something protein-forward with veggies fits well. Want me to open Food Search?`
          : `You're right around your target today (${live.calories} kcal). If you're hungry, high-volume options like fruit or veggies are an easy add.`,
      destination: 'search_food',
    };
  }

  if (/(micro|vitamin|mineral|nutrient)/.test(q)) {
    return {
      reply: `Your 84-micronutrient coverage is ${live.microCoveragePct}% today.${live.lowestMicros.length ? ` Lowest right now: ${live.lowestMicros.slice(0, 3).join(', ')}.` : ''} The Food Log's 84 Micros toggle has the full breakdown.`,
      destination: 'food_log',
    };
  }

  if (/(water|hydrat)/.test(q)) {
    return { reply: `You've logged ${live.waterMl} ml of water today. A glass with each meal keeps it effortless.` };
  }

  if (/(weight|trend|scale)/.test(q)) {
    return {
      reply: `Your trend weight is ${live.trendLabel}. Daily scale noise is normal — the trend line is what matters.`,
      destination: 'weight_trend',
    };
  }

  if (/(workout|train|lift|sets|gym|volume)/.test(q)) {
    return {
      reply: `You've done ${live.weeklyHardSets} hard sets this week. The Readiness card on Fitness tells you whether to push or recover.`,
      destination: 'fitness',
    };
  }

  if (/(how am i|how's|hows|doing|today|progress|status)/.test(q)) {
    return {
      reply: `Today so far: ${live.calories}/${live.calorieTarget} kcal, ${live.proteinG}/${live.proteinTarget}g protein, ${live.weeklyHardSets} hard sets this week, and ${live.microCoveragePct}% micro coverage. Steady work, ${first}.`,
    };
  }

  return {
    reply: `I can check today's numbers, suggest what to eat next, or take you anywhere — try "where's my weight trend?" or "log a meal".`,
  };
}
