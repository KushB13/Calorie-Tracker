import { computeEmaWeightSeries } from '@/lib/adaptiveEngine';
import type { BiometricEntry, UserDocument, WeeklyCheckIn } from '@/types';
import {
  addDaysToLocalKey,
  diffLocalDateKeys,
  getDayOfWeekIndex,
  toLocalDateKey,
} from '@/utils/date';

export const CHECKIN_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export interface CheckInCountdownState {
  isCheckInReady: boolean;
  daysUntilCheckIn: number;
  nextCheckInDateKey: string;
  latestCheckInDateKey: string | null;
  checkInProgressPct: number;
  goalProgressPct: number;
}

export function computeCheckInCountdown(params: {
  userDoc: UserDocument;
  checkIns: Record<string, WeeklyCheckIn>;
  biometrics: Record<string, BiometricEntry>;
  todayKey?: string;
}): CheckInCountdownState {
  const { userDoc, checkIns, biometrics } = params;
  const todayKey = params.todayKey || toLocalDateKey();

  const entries = Object.values(checkIns).sort((a, b) => a.date.localeCompare(b.date));
  const settledEntries = entries.filter((c) => c.status === 'accepted' || c.status === 'held');
  const latestEntry =
    settledEntries.length > 0
      ? settledEntries[settledEntries.length - 1]
      : entries.length > 0
        ? entries[entries.length - 1]
        : null;
  const latestCheckInDateKey = latestEntry?.date ?? null;

  const matchedDow = CHECKIN_DAYS.findIndex(
    (d) => d.toLowerCase() === (userDoc.activePlan.checkInDay || '').toLowerCase()
  );
  const targetDow = matchedDow >= 0 ? matchedDow : 1; // default Monday
  const todayDow = getDayOfWeekIndex(todayKey);
  const daysSinceLatest =
    latestCheckInDateKey !== null ? diffLocalDateKeys(latestCheckInDateKey, todayKey) : null;

  let isCheckInReady: boolean;
  let daysUntilCheckIn: number;

  if (daysSinceLatest === null || daysSinceLatest >= 7) {
    isCheckInReady = true;
    daysUntilCheckIn = 0;
  } else if (daysSinceLatest === 0) {
    isCheckInReady = false;
    daysUntilCheckIn = (targetDow - todayDow + 7) % 7 || 7;
  } else if (todayDow === targetDow && daysSinceLatest >= 4) {
    isCheckInReady = true;
    daysUntilCheckIn = 0;
  } else {
    isCheckInReady = false;
    const delta = (targetDow - todayDow + 7) % 7;
    daysUntilCheckIn = delta === 0 ? 7 : delta;
  }

  const nextCheckInDateKey = isCheckInReady
    ? todayKey
    : addDaysToLocalKey(todayKey, daysUntilCheckIn);

  const checkInProgressPct = isCheckInReady
    ? 100
    : Math.max(10, Math.min(95, Math.round(((7 - Math.min(7, daysUntilCheckIn)) / 7) * 100)));

  const emaSeries = computeEmaWeightSeries(biometrics, todayKey, 30);
  const currentWeightKg =
    emaSeries.length > 0
      ? emaSeries[emaSeries.length - 1].emaTrendWeightKg
      : userDoc.profile.currentWeightKg;

  const goalWeightKg = userDoc.profile.goalWeightKg;
  const startWeightKg = userDoc.profile.startingWeightKg;
  let goalProgressPct = 75;

  if (
    typeof goalWeightKg === 'number' &&
    Number.isFinite(goalWeightKg) &&
    Math.abs(startWeightKg - goalWeightKg) >= 0.5
  ) {
    const total = Math.abs(startWeightKg - goalWeightKg);
    const covered =
      userDoc.activePlan.goal === 'muscle_gain'
        ? currentWeightKg - startWeightKg
        : startWeightKg - currentWeightKg;
    goalProgressPct = Math.max(8, Math.min(100, Math.round((covered / total) * 100)));
  }

  return {
    isCheckInReady,
    daysUntilCheckIn,
    nextCheckInDateKey,
    latestCheckInDateKey,
    checkInProgressPct,
    goalProgressPct,
  };
}
