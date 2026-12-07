import { buildSplitDays } from '@/lib/onboardingEngine';
import { MICRONUTRIENTS } from '@/data/micronutrients';
import { KG_TO_LBS, LBS_TO_KG, formatWeight } from '@/utils/units';
import type {
  CardioEntry,
  DietaryPattern,
  PrimaryGoal,
  ProgramMode,
  UserDocument,
} from '@/types';

export interface OmniChangeDiff {
  label: string;
  before: string;
  after: string;
}

export interface OmniLogActions {
  weighInKg?: number;
  steps?: number;
  waterDeltaMl?: number;
  quickAdd?: {
    label: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  cardio?: {
    modality: CardioEntry['modality'];
    durationMinutes: number;
  };
}

export interface OmniCoachResult {
  reply: string;
  changes: OmniChangeDiff[];
  nextUserDoc?: UserDocument;
  logActions?: OmniLogActions;
  suggestOpenTab?: 'hub' | 'nutrition' | 'fitness' | 'analytics' | 'profile';
}

const GOAL_LABELS: Record<PrimaryGoal, string> = {
  fat_loss: 'Lose Weight',
  maintenance: 'Maintain Weight',
  muscle_gain: 'Gain Weight',
  body_recomp: 'Body Recomp',
  athletic: 'Athletic Performance',
};

const DAYS_OF_WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function cloneDoc(doc: UserDocument): UserDocument {
  return JSON.parse(JSON.stringify(doc)) as UserDocument;
}

/**
 * Omni-Coach natural-language customizer engine.
 * Parses any request to customize calories, macros, goals, target weight, pace,
 * coaching mode, training split, gym profile, dietary guardrails, allergies,
 * check-in day, calorie cycling, units, pinned micronutrients, lifestyle targets,
 * quick-action shortcuts, or instant food/weight/step/water/cardio logging.
 */
export function executeOmniCoachCommand(
  rawPrompt: string,
  userDoc: UserDocument
): OmniCoachResult {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();
  const next = cloneDoc(userDoc);
  const changes: OmniChangeDiff[] = [];
  const logActions: OmniLogActions = {};
  let mutatedDoc = false;
  const unitSystem = next.profile.unitSystem;

  // -------------------------------------------------------------------------
  // 1. UNITS (Imperial / Metric)
  // -------------------------------------------------------------------------
  if (/\b(metric|kilograms?|kg\s+units?|use\s+kg)\b/.test(lower) && !/\b(log|weigh|goal|target)\b/.test(lower)) {
    if (next.profile.unitSystem !== 'metric') {
      changes.push({ label: 'Units', before: 'Imperial (lb/ft)', after: 'Metric (kg/cm)' });
      next.profile.unitSystem = 'metric';
      mutatedDoc = true;
    }
  } else if (/\b(imperial|pounds?|lbs?\s+units?|use\s+lb)\b/.test(lower) && !/\b(log|weigh|goal|target)\b/.test(lower)) {
    if (next.profile.unitSystem !== 'imperial') {
      changes.push({ label: 'Units', before: 'Metric (kg/cm)', after: 'Imperial (lb/ft)' });
      next.profile.unitSystem = 'imperial';
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 2. DISPLAY NAME / PROFILE IDENTITY
  // -------------------------------------------------------------------------
  const nameMatch = prompt.match(/(?:call me|rename(?: my profile| me)? to|set (?:my )?name to|change (?:my )?name to)\s+([a-zA-Z0-9 _-]{2,28})/i);
  if (nameMatch) {
    const newName = nameMatch[1].trim();
    changes.push({ label: 'Display Name', before: next.profile.displayName, after: newName });
    next.profile.displayName = newName;
    mutatedDoc = true;
  }

  // -------------------------------------------------------------------------
  // 3. PRIMARY GOAL & COACHING MODE
  // -------------------------------------------------------------------------
  const goalMap: { regex: RegExp; goal: PrimaryGoal; rate: number; kcalDelta: number }[] = [
    { regex: /\b(lose weight|fat loss|cut|cutting|deficit|shred)\b/, goal: 'fat_loss', rate: -0.6, kcalDelta: -400 },
    { regex: /\b(gain weight|muscle gain|bulk|bulking|surplus|lean gain)\b/, goal: 'muscle_gain', rate: 0.35, kcalDelta: 250 },
    { regex: /\b(recomp|body recomp|recomposition)\b/, goal: 'body_recomp', rate: -0.15, kcalDelta: -100 },
    { regex: /\b(maintain|maintenance)\b/, goal: 'maintenance', rate: 0, kcalDelta: 0 },
    { regex: /\b(athletic|performance|sport)\b/, goal: 'athletic', rate: 0.1, kcalDelta: 100 },
  ];
  if (/\b(goal|switch|change|set|make|mode|bulk|cut|recomp|maintain|fat loss|lose weight|gain weight)\b/.test(lower)) {
    for (const g of goalMap) {
      if (g.regex.test(lower) && !/\b(protein|carb|fat\s+to|fat\s+\d)\b/.test(lower)) {
        if (next.activePlan.goal !== g.goal) {
          changes.push({
            label: 'Primary Goal',
            before: GOAL_LABELS[next.activePlan.goal],
            after: GOAL_LABELS[g.goal],
          });
          next.activePlan.goal = g.goal;
          next.activePlan.weeklyRatePctBW = g.rate;
          // Adjust calories sensibly around current TDEE if user didn't also specify explicit kcal
          if (!/\b(\d{3,4})\s*(kcal|cal|calories)\b/.test(lower)) {
            const floor = next.profile.sex === 'female' ? 1200 : 1500;
            const prevKcal = next.macroTargets.calories;
            const newKcal = Math.max(floor, Math.round((next.currentTDEE + g.kcalDelta) / 10) * 10);
            next.macroTargets.calories = newKcal;
            const remaining = Math.max(200, newKcal - next.macroTargets.proteinG * 4 - next.macroTargets.fatG * 9);
            next.macroTargets.carbsG = Math.round(remaining / 4);
            changes.push({ label: 'Daily Calories', before: `${prevKcal} kcal`, after: `${newKcal} kcal` });
          }
          mutatedDoc = true;
        }
        break;
      }
    }
  }

  const modeMatch = lower.match(/\b(coached|collaborative|manual)\b/);
  if (modeMatch && /\b(mode|program|coaching|switch|set|change)\b/.test(lower)) {
    const newMode = modeMatch[1] as ProgramMode;
    if (next.programMode !== newMode) {
      changes.push({ label: 'Coaching Mode', before: next.programMode, after: newMode });
      next.programMode = newMode;
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 4. CALORIES & MACROS (Exact values, +/- deltas, or diet presets)
  // -------------------------------------------------------------------------
  const floorKcal = next.profile.sex === 'female' ? 1200 : 1500;

  // Relative calorie shift ("drop calories by 150", "increase calories by 200", "+200 kcal")
  const relCalMatch = lower.match(
    /(?:(increase|raise|add|bump|up|\+)|(decrease|drop|cut|lower|reduce|subtract|-))\s*(?:my\s*)?(?:daily\s*)?(?:calories|kcal|cals?)?\s*(?:by\s*)?(\d{2,4})\s*(?:kcal|cals?|calories)?/
  );
  const absCalMatch = lower.match(
    /(?:set|change|make|target|update)?\s*(?:my\s*)?(?:daily\s*)?(?:calories|kcal|cals?)\s*(?:to|at|=|:)?\s*(\d{3,4})\b|(\d{3,4})\s*(?:kcal|calories|cals)\b/
  );

  const isQuickAdd = /\b(quick add|log\s+\d|ate|had\s+\d)\b/.test(lower);
  if (!isQuickAdd) {
    if (relCalMatch && /\b(cal|kcal|calories)\b/.test(lower)) {
      const sign = relCalMatch[1] ? 1 : -1;
      const delta = parseInt(relCalMatch[3], 10);
      const prevKcal = next.macroTargets.calories;
      const newKcal = Math.max(floorKcal, Math.min(6000, prevKcal + sign * delta));
      next.macroTargets.calories = newKcal;
      const rem = Math.max(120, newKcal - next.macroTargets.proteinG * 4 - next.macroTargets.fatG * 9);
      next.macroTargets.carbsG = Math.round(rem / 4);
      changes.push({ label: 'Daily Calories', before: `${prevKcal} kcal`, after: `${newKcal} kcal` });
      mutatedDoc = true;
    } else if (absCalMatch) {
      const rawNum = parseInt(absCalMatch[1] || absCalMatch[2], 10);
      if (rawNum >= 500 && rawNum <= 6500) {
        const prevKcal = next.macroTargets.calories;
        const newKcal = Math.max(floorKcal, rawNum);
        next.macroTargets.calories = newKcal;
        // Scale carbs/fat proportionally while preserving protein
        const rem = Math.max(160, newKcal - next.macroTargets.proteinG * 4);
        const fatKcal = Math.min(rem * 0.45, next.macroTargets.fatG * 9);
        next.macroTargets.fatG = Math.max(35, Math.round(fatKcal / 9));
        next.macroTargets.carbsG = Math.max(20, Math.round((rem - next.macroTargets.fatG * 9) / 4));
        changes.push({ label: 'Daily Calories', before: `${prevKcal} kcal`, after: `${newKcal} kcal` });
        mutatedDoc = true;
      }
    }

    // Protein target
    const protMatch = lower.match(/protein\s*(?:to|at|=|:)?\s*(\d{2,3})\s*g?\b|(\d{2,3})\s*g\s*protein\b/);
    if (protMatch) {
      const val = Math.max(50, Math.min(350, parseInt(protMatch[1] || protMatch[2], 10)));
      changes.push({ label: 'Protein Target', before: `${next.macroTargets.proteinG}g`, after: `${val}g` });
      next.macroTargets.proteinG = val;
      next.macroTargets.calories = Math.max(
        floorKcal,
        val * 4 + next.macroTargets.carbsG * 4 + next.macroTargets.fatG * 9
      );
      mutatedDoc = true;
    }

    // Carbs target
    const carbMatch = lower.match(/carbs?\s*(?:to|at|=|:)?\s*(\d{1,3})\s*g?\b|(\d{1,3})\s*g\s*carbs?\b/);
    if (carbMatch) {
      const val = Math.max(20, Math.min(700, parseInt(carbMatch[1] || carbMatch[2], 10)));
      changes.push({ label: 'Carbs Target', before: `${next.macroTargets.carbsG}g`, after: `${val}g` });
      next.macroTargets.carbsG = val;
      next.macroTargets.calories = Math.max(
        floorKcal,
        next.macroTargets.proteinG * 4 + val * 4 + next.macroTargets.fatG * 9
      );
      mutatedDoc = true;
    }

    // Fat target
    const fatMatch = lower.match(/\bfat\s*(?:to|at|=|:)?\s*(\d{2,3})\s*g?\b|(\d{2,3})\s*g\s*fat\b/);
    if (fatMatch) {
      const val = Math.max(25, Math.min(220, parseInt(fatMatch[1] || fatMatch[2], 10)));
      changes.push({ label: 'Fat Target', before: `${next.macroTargets.fatG}g`, after: `${val}g` });
      next.macroTargets.fatG = val;
      next.macroTargets.calories = Math.max(
        floorKcal,
        next.macroTargets.proteinG * 4 + next.macroTargets.carbsG * 4 + val * 9
      );
      mutatedDoc = true;
    }

    // Diet macro presets (High Protein, Low Carb, Keto, Low Fat, Balanced)
    if (/\b(high protein|extra protein)\b/.test(lower) && !protMatch) {
      const targetP = Math.round(next.profile.currentWeightKg * 2.2);
      const rem = Math.max(300, next.macroTargets.calories - targetP * 4);
      const targetF = Math.round((rem * 0.3) / 9);
      const targetC = Math.round((rem - targetF * 9) / 4);
      changes.push({
        label: 'Macro Split',
        before: `${next.macroTargets.proteinG}P / ${next.macroTargets.carbsG}C / ${next.macroTargets.fatG}F`,
        after: `${targetP}P / ${targetC}C / ${targetF}F (High Protein)`,
      });
      next.macroTargets.proteinG = targetP;
      next.macroTargets.carbsG = targetC;
      next.macroTargets.fatG = targetF;
      mutatedDoc = true;
    } else if (/\b(low carb|keto)\b/.test(lower) && !carbMatch) {
      const isKeto = /\bketo\b/.test(lower);
      const targetC = isKeto ? 35 : Math.round((next.macroTargets.calories * 0.2) / 4);
      const rem = Math.max(300, next.macroTargets.calories - next.macroTargets.proteinG * 4 - targetC * 4);
      const targetF = Math.round(rem / 9);
      changes.push({
        label: 'Macro Split',
        before: `${next.macroTargets.carbsG}C / ${next.macroTargets.fatG}F`,
        after: `${targetC}C / ${targetF}F (${isKeto ? 'Keto' : 'Low Carb'})`,
      });
      next.macroTargets.carbsG = targetC;
      next.macroTargets.fatG = targetF;
      mutatedDoc = true;
    } else if (/\blow fat\b/.test(lower) && !fatMatch) {
      const targetF = Math.max(40, Math.round((next.macroTargets.calories * 0.2) / 9));
      const targetC = Math.round(
        Math.max(100, next.macroTargets.calories - next.macroTargets.proteinG * 4 - targetF * 9) / 4
      );
      changes.push({
        label: 'Macro Split',
        before: `${next.macroTargets.carbsG}C / ${next.macroTargets.fatG}F`,
        after: `${targetC}C / ${targetF}F (Low Fat)`,
      });
      next.macroTargets.carbsG = targetC;
      next.macroTargets.fatG = targetF;
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 5. GOAL WEIGHT & CHECK-IN DAY & CALORIE CYCLING
  // -------------------------------------------------------------------------
  const goalWtMatch = lower.match(/(?:goal|target)\s*weight\s*(?:to|at|=|:)?\s*(\d{2,3}(?:\.\d)?)\s*(lb|lbs|kg)?/);
  if (goalWtMatch) {
    const val = parseFloat(goalWtMatch[1]);
    const unit = goalWtMatch[2] || (unitSystem === 'imperial' ? 'lb' : 'kg');
    const kg = unit.startsWith('lb') ? Math.round(val * LBS_TO_KG * 10) / 10 : val;
    const prevStr = next.profile.goalWeightKg
      ? formatWeight(next.profile.goalWeightKg, next.profile.unitSystem)
      : 'Not set';
    next.profile.goalWeightKg = kg;
    changes.push({
      label: 'Goal Weight',
      before: prevStr,
      after: formatWeight(kg, next.profile.unitSystem),
    });
    mutatedDoc = true;
  }

  for (const day of DAYS_OF_WEEK) {
    if (lower.includes(day) && /\b(check.?in|checkin|day)\b/.test(lower)) {
      const cap = day.charAt(0).toUpperCase() + day.slice(1);
      changes.push({ label: 'Check-In Day', before: next.activePlan.checkInDay, after: cap });
      next.activePlan.checkInDay = cap;
      mutatedDoc = true;
      break;
    }
  }

  if (/\b(calorie cycling|shift calories|higher on training|weekend higher|refeed)\b/.test(lower)) {
    const enable = !/\b(off|disable|even|flat|stop)\b/.test(lower);
    next.activePlan.calorieCyclingEnabled = enable;
    next.activePlan.trainingDayDeltaKcal = enable ? 150 : 0;
    next.activePlan.restDayDeltaKcal = enable ? -150 : 0;
    changes.push({
      label: 'Calorie Cycling',
      before: userDoc.activePlan.calorieCyclingEnabled ? 'Shifted' : 'Even',
      after: enable ? 'Enabled (+150 train / -150 rest)' : 'Even Daily Distribution',
    });
    mutatedDoc = true;
  }

  // -------------------------------------------------------------------------
  // 6. TRAINING SPLIT, DAYS/WEEK & GYM PROFILE
  // -------------------------------------------------------------------------
  const daysMatch = lower.match(/(\d)\s*(?:days?\s*(?:a|per)?\s*week|x\s*\/?\s*wk|lifting days|training days)/);
  if (daysMatch) {
    const d = Math.max(1, Math.min(7, parseInt(daysMatch[1], 10)));
    changes.push({
      label: 'Lifting Days/Wk',
      before: `${next.profile.weeklyLiftingDays} days`,
      after: `${d} days`,
    });
    next.profile.weeklyLiftingDays = d;
    mutatedDoc = true;
  }

  if (/\b(push pull legs|ppl)\b/.test(lower)) {
    const built = buildSplitDays('ppl', Math.max(3, next.profile.weeklyLiftingDays));
    changes.push({ label: 'Training Split', before: next.activePlan.splitName, after: built.splitName });
    next.activePlan.splitName = built.splitName;
    next.activePlan.splitDays = built.splitDays;
    mutatedDoc = true;
  } else if (/\b(upper\s*\/?\s*lower|upper lower)\b/.test(lower)) {
    const built = buildSplitDays('upper_lower', Math.max(4, next.profile.weeklyLiftingDays));
    changes.push({ label: 'Training Split', before: next.activePlan.splitName, after: built.splitName });
    next.activePlan.splitName = built.splitName;
    next.activePlan.splitDays = built.splitDays;
    mutatedDoc = true;
  } else if (/\b(full body|fullbody)\b/.test(lower)) {
    const built = buildSplitDays('full_body', Math.min(4, Math.max(2, next.profile.weeklyLiftingDays)));
    changes.push({ label: 'Training Split', before: next.activePlan.splitName, after: built.splitName });
    next.activePlan.splitName = built.splitName;
    next.activePlan.splitDays = built.splitDays;
    mutatedDoc = true;
  }

  if (/\b(home gym|home garage|garage)\b/.test(lower)) {
    const target = next.gymProfiles.find((g) => g.name.toLowerCase().includes('home'));
    if (target) {
      changes.push({ label: 'Gym Profile', before: next.activeGymProfileId, after: target.name });
      next.activeGymProfileId = target.id;
      mutatedDoc = true;
    }
  } else if (/\b(commercial gym|full gym)\b/.test(lower)) {
    const target = next.gymProfiles.find((g) => g.name.toLowerCase().includes('commercial'));
    if (target) {
      changes.push({ label: 'Gym Profile', before: next.activeGymProfileId, after: target.name });
      next.activeGymProfileId = target.id;
      mutatedDoc = true;
    }
  } else if (/\b(travel|bodyweight only|hotel)\b/.test(lower)) {
    const target = next.gymProfiles.find((g) => g.name.toLowerCase().includes('travel'));
    if (target) {
      changes.push({ label: 'Gym Profile', before: next.activeGymProfileId, after: target.name });
      next.activeGymProfileId = target.id;
      mutatedDoc = true;
    }
  }

  // -------------------------------------------------------------------------
  // 7. DIETARY GUARDRAILS, ALLERGIES, MICRONUTRIENTS & LIFESTYLE
  // -------------------------------------------------------------------------
  if (/\b(lacto.?veg|vegetarian|vegan|omnivore|pescatarian)\b/.test(lower)) {
    let pattern: DietaryPattern = next.profile.dietaryPattern;
    let strict = next.profile.strictNoMeatFishEggs;
    if (/\bvegan\b/.test(lower)) {
      pattern = 'vegan';
      strict = true;
    } else if (/\b(lacto.?veg|vegetarian)\b/.test(lower)) {
      pattern = 'vegetarian_dairy';
      strict = true;
    } else if (/\bpescatarian\b/.test(lower)) {
      pattern = 'pescatarian';
      strict = false;
    } else if (/\bomnivore\b/.test(lower)) {
      pattern = 'omnivore';
      strict = false;
    }
    changes.push({
      label: 'Dietary Pattern',
      before: next.profile.dietaryPattern,
      after: `${pattern}${strict ? ' (No meat/fish/eggs)' : ''}`,
    });
    next.profile.dietaryPattern = pattern;
    next.profile.strictNoMeatFishEggs = strict;
    mutatedDoc = true;
  }

  const allergyMatch = prompt.match(/(?:add allergy|allergic to|exclude)\s+([a-zA-Z ,-]{2,40})/i);
  if (allergyMatch) {
    const items = allergyMatch[1]
      .split(/,|and/i)
      .map((s) => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...next.profile.allergies, ...items]));
    changes.push({
      label: 'Allergies',
      before: next.profile.allergies.join(', ') || 'None',
      after: merged.join(', '),
    });
    next.profile.allergies = merged;
    mutatedDoc = true;
  }

  // Pin Micronutrients
  if (/\b(pin|track|prioritize|focus)\b/.test(lower)) {
    const matchedMicros = MICRONUTRIENTS.filter(
      (m) =>
        lower.includes(m.name.toLowerCase()) ||
        lower.includes(m.shortName.toLowerCase()) ||
        lower.includes(m.key.replace(/_/g, ' '))
    );
    if (matchedMicros.length > 0) {
      const added = matchedMicros.map((m) => m.key);
      next.priorityMicronutrients = Array.from(new Set([...next.priorityMicronutrients, ...added]));
      changes.push({
        label: 'Pinned Micros',
        before: `${userDoc.priorityMicronutrients.length} pinned`,
        after: `Added ${matchedMicros.map((m) => m.shortName).join(', ')}`,
      });
      mutatedDoc = true;
    }
  }

  // Cycle tracking
  if (/\bcycle\s*(tracking|tag|phase)\b/.test(lower)) {
    const enable = /\b(on|enable|turn on|yes|show)\b/.test(lower)
      ? true
      : /\b(off|disable|turn off|no|hide)\b/.test(lower)
        ? false
        : !next.cycleTrackingEnabled;
    changes.push({
      label: 'Cycle Tracking',
      before: next.cycleTrackingEnabled ? 'On' : 'Off',
      after: enable ? 'On' : 'Off',
    });
    next.cycleTrackingEnabled = enable;
    mutatedDoc = true;
  }

  // Step Goal
  const stepGoalMatch = lower.match(/(?:step goal|daily steps? target|baseline steps?)\s*(?:to|at|=|:)?\s*(\d{4,5})/);
  if (stepGoalMatch) {
    const stepsTarget = parseInt(stepGoalMatch[1], 10);
    changes.push({
      label: 'Step Target',
      before: `${next.expenditureModifiers.baselineSteps.toLocaleString()} steps`,
      after: `${stepsTarget.toLocaleString()} steps`,
    });
    next.expenditureModifiers.baselineSteps = stepsTarget;
    next.profile.dailyStepBracket =
      stepsTarget >= 10000 ? '10k+' : stepsTarget >= 7000 ? '7k-10k' : stepsTarget >= 4000 ? '4k-7k' : '<4k';
    mutatedDoc = true;
  }

  // -------------------------------------------------------------------------
  // 8. INSTANT LOGGING VIA CHAT (Weight, Steps, Water, Cardio, Quick Add Food)
  // -------------------------------------------------------------------------
  const logWeightMatch = lower.match(/(?:log|record|weighed|weigh)\s*(?:my\s*)?(?:weight|in|at)?\s*(\d{2,3}(?:\.\d)?)\s*(lb|lbs|kg)?/);
  if (logWeightMatch && !goalWtMatch) {
    const val = parseFloat(logWeightMatch[1]);
    const unit = logWeightMatch[2] || (unitSystem === 'imperial' ? 'lb' : 'kg');
    const kg = unit.startsWith('lb') ? Math.round(val * LBS_TO_KG * 100) / 100 : val;
    logActions.weighInKg = kg;
    next.profile.currentWeightKg = kg;
    mutatedDoc = true;
    changes.push({
      label: 'Logged Weigh-In',
      before: formatWeight(userDoc.profile.currentWeightKg, unitSystem),
      after: `${formatWeight(kg, unitSystem)} (EMA updated)`,
    });
  }

  const logStepsMatch = lower.match(/(?:log|walked|did|hit)\s*(\d{3,5})\s*steps/);
  if (logStepsMatch && !stepGoalMatch) {
    const steps = parseInt(logStepsMatch[1], 10);
    logActions.steps = steps;
    changes.push({ label: 'Today Steps', before: 'Updated', after: `${steps.toLocaleString()} steps` });
  }

  const logWaterMatch = lower.match(/(?:log|drank|add)\s*(\d{2,4})\s*(ml|l|oz)\s*(?:of\s*)?water/);
  if (logWaterMatch) {
    const amt = parseFloat(logWaterMatch[1]);
    const u = logWaterMatch[2];
    const ml = u === 'l' ? Math.round(amt * 1000) : u === 'oz' ? Math.round(amt * 29.57) : Math.round(amt);
    logActions.waterDeltaMl = ml;
    changes.push({ label: 'Hydration Logged', before: 'Today', after: `+${ml} ml` });
  }

  const quickAddMatch = lower.match(/(?:quick add|log)\s+(\d{2,4})\s*(?:kcal|cal|calories)(?:\s+(\d{1,3})p)?(?:\s+(\d{1,3})c)?(?:\s+(\d{1,3})f)?/);
  if (quickAddMatch) {
    const kcal = parseInt(quickAddMatch[1], 10);
    const p = quickAddMatch[2] ? parseInt(quickAddMatch[2], 10) : Math.round((kcal * 0.25) / 4);
    const c = quickAddMatch[3] ? parseInt(quickAddMatch[3], 10) : Math.round((kcal * 0.45) / 4);
    const f = quickAddMatch[4] ? parseInt(quickAddMatch[4], 10) : Math.round((kcal * 0.3) / 9);
    logActions.quickAdd = {
      label: 'AI Chat Quick Log',
      calories: kcal,
      proteinG: p,
      carbsG: c,
      fatG: f,
    };
    changes.push({
      label: 'Food Logged',
      before: 'Today',
      after: `+${kcal} kcal (${p}P / ${c}C / ${f}F)`,
    });
  }

  const cardioMatch = lower.match(/(?:log|did)\s*(\d{1,3})\s*(?:min|mins|minutes)\s*(?:of\s*)?(incline walk|walk|run|running|cycling|bike|rowing|hiit|elliptical|yoga)/);
  if (cardioMatch) {
    const mins = parseInt(cardioMatch[1], 10);
    const kind = cardioMatch[2];
    const modality: CardioEntry['modality'] = kind.includes('run')
      ? 'running'
      : kind.includes('cyc') || kind.includes('bike')
        ? 'indoor_cycling'
        : kind.includes('row')
          ? 'rowing'
          : kind.includes('hiit')
            ? 'hiit'
            : kind.includes('ellip')
              ? 'elliptical'
              : kind.includes('yoga')
                ? 'yoga_mobility'
                : 'incline_walk';
    logActions.cardio = { modality, durationMinutes: mins };
    changes.push({ label: 'Cardio Logged', before: 'Today', after: `${mins} min ${kind}` });
  }

  // -------------------------------------------------------------------------
  // 9. BUILD RESPONSE
  // -------------------------------------------------------------------------
  const hasLogActions = Object.keys(logActions).length > 0;
  if (mutatedDoc || hasLogActions) {
    next.updatedAt = Date.now();
    return {
      reply: `Done! I updated ${changes.length} setting${changes.length > 1 ? 's' : ''} right away across your app. You can undo anytime or ask me to tweak anything else.`,
      changes,
      nextUserDoc: mutatedDoc ? next : undefined,
      logActions: hasLogActions ? logActions : undefined,
    };
  }

  // Helpful conversational fallback with live user telemetry context
  const wtStr = formatWeight(userDoc.profile.currentWeightKg, unitSystem);
  const goalWtStr = userDoc.profile.goalWeightKg
    ? formatWeight(userDoc.profile.goalWeightKg, unitSystem)
    : 'Not set';
  const curLb = Math.round(userDoc.profile.currentWeightKg * KG_TO_LBS);

  return {
    reply: `I can customize anything in your app immediately! Right now you're on **${GOAL_LABELS[userDoc.activePlan.goal]}** (${userDoc.macroTargets.calories} kcal • ${userDoc.macroTargets.proteinG}P / ${userDoc.macroTargets.carbsG}C / ${userDoc.macroTargets.fatG}F), **${userDoc.activePlan.splitName}**, and **${wtStr}** (Goal: ${goalWtStr}).\n\nTry saying things like:\n• "Set calories to 2350 and protein to 180g"\n• "Switch goal to lose weight and goal weight to ${Math.max(110, curLb - 8)} lb"\n• "Switch split to Push Pull Legs 5 days a week"\n• "Change check-in day to Sunday and enable calorie cycling"\n• "Pin Vitamin D, Magnesium, and Iron"\n• "Log weight 174.5 lb" or "Log 9500 steps"`,
    changes: [],
  };
}
