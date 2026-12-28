/**
 * Coach chat engine — pure, deterministic helpers for Coach's conversation. (The names below date
 * from the removed Pixel Buddy; `aiService.ts` imports them.)
 *
 * - `BUDDY_DESTINATIONS` is Coach's map of the app (used both for Gemini grounding
 *   on the Coach/Chat channel and for offline keyword routing).
 * - `routeBuddyIntent` finds "where is X?" style requests without any network.
 * - `buildOfflineBuddyReply` answers common questions from live telemetry so Coach
 *   still helps when GEMINI_CHAT_API_KEY is unset or rate-limited.
 *
 * Adherence-neutral: never shames exceeded targets or missed days (docs/design.md).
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
  | 'log_cardio'
  | 'habits';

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
  habits: {
    label: 'Habits',
    where: "The person's own habits, with streaks, months of history, notes, reminders and the archive.",
    keywords: ['habit', 'habits', 'streak'],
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

export function isBuddyVisualCard(value: unknown): value is BuddyVisualCardKind {
  return value === 'macros' || value === 'micros' || value === 'fitness' || value === 'trend';
}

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
  waterTargetMl?: number;
  targetWeeklySets?: number;
  unitSystem?: 'metric' | 'imperial';
  steps: number;
  trendLabel: string;
  estimatedTDEE?: number;
}

/**
 * Selectively picks a visual telemetry card ONLY when the user explicitly asks
 * to see/check live telemetry summaries. Normal English chat, greetings, general
 * coaching questions, meal brainstorming, and plan-edit commands return undefined.
 */
export function inferBuddyVisualCard(
  text: string,
  destination?: BuddyDestination
): BuddyVisualCardKind | undefined {
  const q = text.toLowerCase().trim();
  const isMutationCommand =
    /\b(set|change|switch|update|adjust|drop|increase|raise|lower|reduce|enable|disable|remove|delete|swap|rename|pin|unpin|deload|add allergy)\b/i.test(
      q
    ) && !/^(how|what|why|when|where|which|explain)\b/i.test(q);
  if (isMutationCommand) return undefined;

  if (
    /(84\s*micro|micros?\b|micronutrient|dri\b)/.test(q) ||
    (/(vitamin|mineral|nutrient)/.test(q) &&
      /(how|what|check|show|low|coverage|status|today|my)/.test(q))
  ) {
    return 'micros';
  }

  if (
    /(weight\s*trend|trend\s*weight|my\s*weight|scale|tdee|expenditure|hydration|water\s*intake|steps\s*today)/.test(
      q
    ) ||
    destination === 'weight_trend'
  ) {
    return 'trend';
  }

  if (
    /(weekly\s*(volume|sets)|hard\s*sets|how many sets|my\s*(volume|readiness|workouts?)|muscles?\s*need|mev|mav|mrv)/.test(
      q
    )
  ) {
    return 'fitness';
  }

  if (
    /(how'?s?\s*my\s*day|how\s*am\s*i(\s*doing)?|day\s*looking|my\s*(macros?|calories?|protein|carbs?|fat)|show\s*(my\s*)?(macros?|calories?|day|progress|status)|macros?\s*(left|remaining)|calories?\s*(left|remaining)|how\s*(much|is|are)\s*(my\s*)?(protein|calories?|macros?|carbs?|fat)|daily\s*(summary|overview|snapshot))/.test(
      q
    )
  ) {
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
  live: BuddyLiveSnapshot
): BuddyOfflineReply {
  const q = text.toLowerCase().trim();
  const destination = routeBuddyIntent(q);
  const visualCard = inferBuddyVisualCard(q, destination);
  const first = live.displayName.split(' ')[0] || 'friend';

  if (destination) {
    const meta = BUDDY_DESTINATIONS[destination];
    return {
      reply: `You can open ${meta.label} right from the button below, or tell me what you'd like to update and I'll handle it for you.`,
      destination,
      visualCard,
    };
  }

  if (/\b(hi|hey|hello|yo|sup)\b/.test(q) || q.length < 3) {
    return {
      reply: `Hi ${first}. Ask me about your food or training, or tell me what to change in your plan.`,
    };
  }

  if (/protein/.test(q)) {
    return {
      reply:
        live.remainingProteinG > 0
          ? `You're at ${live.proteinG}g of ${live.proteinTarget}g protein today (${live.remainingProteinG}g left). A bowl of Greek yogurt, paneer, tofu, or a whey shake closes that gap cleanly.`
          : `You've hit ${live.proteinG}g against your ${live.proteinTarget}g protein target today — right on pace.`,
      visualCard,
    };
  }

  if (/(eat|meal|snack|hungry|dinner|lunch|breakfast)/.test(q)) {
    return {
      reply:
        live.remainingKcal > 0
          ? `You have about ${live.remainingKcal} kcal and ${Math.max(0, live.remainingProteinG)}g protein left today. A high-protein whole-food meal with veggies or berries fits right in, or tell me what you had and I can log it for you.`
          : `You're right around today's calorie target (${live.calories} of ${live.calorieTarget} kcal). Light fruit, crisp veggies, or herbal tea works great, and tomorrow keeps rolling smoothly.`,
      destination: 'search_food',
      visualCard,
    };
  }

  if (/(micro|vitamin|mineral|nutrient)/.test(q)) {
    return {
      reply: `Your 84-micronutrient DRI coverage is at ${live.microCoveragePct}% today.${live.lowestMicros.length ? ` Lowest right now: ${live.lowestMicros.slice(0, 3).join(', ')}.` : ''} Ask me to pin any nutrient or log a nutrient-dense meal anytime.`,
      destination: 'food_log',
      visualCard,
    };
  }

  if (/(water|hydrat)/.test(q)) {
    return {
      reply: `You've logged ${live.waterMl} ml of water today. Tell me if you want me to log another glass or bottle for you.`,
      visualCard,
    };
  }

  if (/(weight|trend|scale|tdee|expenditure)/.test(q)) {
    return {
      reply: `Your EMA trend weight is ${live.trendLabel}${live.estimatedTDEE ? ` with an estimated expenditure of ${live.estimatedTDEE} kcal/day` : ''}. Keep focusing on the smoothed trend over daily scale noise, or ask me to log today's weigh-in.`,
      destination: 'weight_trend',
      visualCard,
    };
  }

  if (/(workout|train|lift|sets|gym|volume)/.test(q)) {
    return {
      reply: `You've logged ${live.weeklyHardSets} hard sets so far this week. I can adjust your training split, swap exercises, or start a workout whenever you're ready.`,
      destination: 'fitness',
      visualCard,
    };
  }

  if (/(how am i|how's|hows|doing|today|progress|status)/.test(q)) {
    return {
      reply: `Steady day so far, ${first} — you're at ${live.calories}/${live.calorieTarget} kcal and ${live.proteinG}/${live.proteinTarget}g protein. Let me know if you want to adjust anything in your plan.`,
      visualCard,
    };
  }

  return {
    reply: `I can chat through your nutrition, training, and recovery questions, or directly update your calories, macros, split, meals, weigh-ins, and goals. What would you like to do?`,
  };
}
