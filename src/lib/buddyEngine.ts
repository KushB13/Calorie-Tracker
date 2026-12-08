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
    where: 'Weekly nutrition matrix, Daily Overview, energy balance chart and insights.',
    keywords: ['dashboard', 'home', 'overview', 'daily brief', 'energy balance', 'insights'],
  },
  food_log: {
    label: 'Food Log',
    where: 'Meal timeline, macro strip, Gaps closer and the 84 Micros toggle.',
    keywords: ['food log', 'meals', 'diary', 'micros', 'micronutrient', 'vitamin', 'mineral', 'gaps', 'what i ate'],
  },
  fitness: {
    label: 'Fitness',
    where: 'Workout logger, gym profiles, readiness & deload insights, MEV/MAV/MRV volume.',
    keywords: ['fitness', 'workouts', 'training', 'volume', 'readiness', 'deload', 'gym', 'exercise library', 'split'],
  },
  strategy: {
    label: 'Strategy',
    where: 'CHECK IN circle, macro program columns, program mode and Split Architect.',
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

export type BuddyVisualCardKind = 'macros' | 'micros' | 'fitness' | 'trend';

export interface BuddyLiveSnapshot {
  displayName: string;
  calories: number;
  calorieTarget: number;
  proteinG: number;
  proteinTarget: number;
  carbsG: number;
  carbsTarget?: number;
  fatG: number;
  fatTarget?: number;
  remainingKcal: number;
  remainingProteinG: number;
  weeklyHardSets: number;
  microCoveragePct: number;
  lowestMicros: string[];
  waterMl: number;
  steps: number;
  trendLabel: string;
  estimatedTDEE?: number;
}

/**
 * Picks a compact visual telemetry card to pair with a buddy reply so data
 * questions render charts/bars instead of walls of text (docs/design.md §10).
 */
export function inferBuddyVisualCard(
  text: string,
  destination?: BuddyDestination
): BuddyVisualCardKind | undefined {
  const q = text.toLowerCase();
  if (/(micro|vitamin|mineral|nutrient|dri)/.test(q)) return 'micros';
  if (/(weight|trend|scale|tdee|expenditure|burn|water|hydrat|steps)/.test(q)) return 'trend';
  if (/(workout|train|lift|sets|gym|volume|readiness|deload|cardio|split)/.test(q)) return 'fitness';
  if (
    /(macro|calor|kcal|protein|carb|fat|eat|meal|snack|hungry|dinner|lunch|breakfast|how am i|how's|hows|today|day|progress|status)/.test(
      q
    )
  ) {
    return 'macros';
  }
  if (destination === 'weight_trend' || destination === 'log_weight') return 'trend';
  if (destination === 'fitness' || destination === 'start_workout' || destination === 'log_cardio') {
    return 'fitness';
  }
  if (destination === 'food_log' || destination === 'search_food' || destination === 'dashboard') {
    return 'macros';
  }
  return undefined;
}

export interface BuddyOfflineReply {
  reply: string;
  destination?: BuddyDestination;
  visualCard?: BuddyVisualCardKind;
}

export function buildOfflineBuddyReply(
  text: string,
  live: BuddyLiveSnapshot,
  buddyName: string
): BuddyOfflineReply {
  const q = text.toLowerCase().trim();
  const destination = routeBuddyIntent(q);
  const visualCard = inferBuddyVisualCard(q, destination);
  const first = live.displayName.split(' ')[0] || 'friend';

  if (destination) {
    const meta = BUDDY_DESTINATIONS[destination];
    return {
      reply: `Tap below to jump straight to ${meta.label}.`,
      destination,
      visualCard,
    };
  }

  if (/\b(hi|hey|hello|yo|sup)\b/.test(q) || q.length < 3) {
    return {
      reply: `Hey ${first}! I'm ${buddyName}. Ask about your day, meals, or where anything lives.`,
      visualCard: 'macros',
    };
  }

  if (/protein/.test(q)) {
    return {
      reply:
        live.remainingProteinG > 0
          ? `${live.proteinG}g of ${live.proteinTarget}g protein (${live.remainingProteinG}g left). Greek yogurt or a shake closes it fast.`
          : `Protein is right on target at ${live.proteinG}g today.`,
      visualCard: 'macros',
    };
  }

  if (/(eat|meal|snack|hungry|dinner|lunch|breakfast)/.test(q)) {
    return {
      reply:
        live.remainingKcal > 0
          ? `${live.remainingKcal} kcal and ${Math.max(0, live.remainingProteinG)}g protein open. A high-protein meal with veggies fits nicely.`
          : `Right around your target today. Fruit or crisp veggies are an easy light add.`,
      destination: 'search_food',
      visualCard: 'macros',
    };
  }

  if (/(micro|vitamin|mineral|nutrient)/.test(q)) {
    return {
      reply: `${live.microCoveragePct}% DRI coverage today.${live.lowestMicros.length ? ` Focus: ${live.lowestMicros.slice(0, 3).join(', ')}.` : ''}`,
      destination: 'food_log',
      visualCard: 'micros',
    };
  }

  if (/(water|hydrat)/.test(q)) {
    return {
      reply: `${live.waterMl} ml logged today — a glass with your next meal keeps it easy.`,
      visualCard: 'trend',
    };
  }

  if (/(weight|trend|scale|tdee|expenditure)/.test(q)) {
    return {
      reply: `Trend weight is holding at ${live.trendLabel}. Focus on the smoothed line over daily noise.`,
      destination: 'weight_trend',
      visualCard: 'trend',
    };
  }

  if (/(workout|train|lift|sets|gym|volume)/.test(q)) {
    return {
      reply: `${live.weeklyHardSets} hard sets logged this week. Check Fitness for readiness and volume landmarks.`,
      destination: 'fitness',
      visualCard: 'fitness',
    };
  }

  if (/(how am i|how's|hows|doing|today|progress|status)/.test(q)) {
    return {
      reply: `Steady day so far, ${first} — here is your live snapshot.`,
      visualCard: 'macros',
    };
  }

  return {
    reply: `Ask about today's macros, micros, weight trend, or where to find any screen.`,
  };
}
