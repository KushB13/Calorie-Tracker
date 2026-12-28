// ============================================================================
// STRICTLY LOCAL YYYY-MM-DD DATE UTILITIES
// Never uses UTC .toISOString().slice(0, 10) for daily log / biometric keys.
// ============================================================================

/**
 * Formats a Date into a strictly local YYYY-MM-DD string.
 * Prevents midnight timezone drift where UTC ISO date jumps to tomorrow/yesterday.
 */
export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a local YYYY-MM-DD key safely into a local-midnight Date object.
 */
export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/**
 * Adds (or subtracts) calendar days to a local YYYY-MM-DD date key safely across DST & month/year boundaries.
 */
export function addDaysToLocalKey(dateKey: string, deltaDays: number): string {
  const dt = parseLocalDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

/**
 * Computes exact whole calendar days between two local YYYY-MM-DD keys (endKey - startKey).
 */
export function diffLocalDateKeys(startKey: string, endKey: string): number {
  const start = parseLocalDateKey(startKey);
  const end = parseLocalDateKey(endKey);
  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((utcEnd - utcStart) / 86_400_000);
}

/**
 * Generates an inclusive ascending array of local YYYY-MM-DD keys ending at `endKey` of length `days`.
 */
export function getLocalDateWindow(endKey: string, days: number): string[] {
  const result: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    result.push(addDaysToLocalKey(endKey, -i));
  }
  return result;
}

/**
 * Human-readable short date formatting from local YYYY-MM-DD key.
 */
export function formatShortDate(dateKey: string): string {
  const dt = parseLocalDateKey(dateKey);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatWeekdayShort(dateKey: string): string {
  const dt = parseLocalDateKey(dateKey);
  return dt.toLocaleDateString('en-US', { weekday: 'short' });
}

export function formatDayNumber(dateKey: string): string {
  const dt = parseLocalDateKey(dateKey);
  return String(dt.getDate());
}

export function getDayOfWeekIndex(dateKey: string): number {
  return parseLocalDateKey(dateKey).getDay();
}

export function formatHourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '12 AM';
  if (h < 12) return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

/**
 * The 7 local date keys (Monday → Sunday) of the week that contains `dateKey`.
 */
export function getMondayWeekKeys(dateKey: string): string[] {
  const offsetFromMonday = (getDayOfWeekIndex(dateKey) + 6) % 7;
  const monday = addDaysToLocalKey(dateKey, -offsetFromMonday);
  return Array.from({ length: 7 }, (_, i) => addDaysToLocalKey(monday, i));
}

/**
 * Label for a date stepper: "Today", "Yesterday", "Tomorrow", otherwise e.g. "Thu, Dec 10".
 */
export function formatRelativeDayLabel(dateKey: string, todayKey: string = toLocalDateKey()): string {
  const delta = diffLocalDateKeys(todayKey, dateKey);
  if (delta === 0) return 'Today';
  if (delta === -1) return 'Yesterday';
  if (delta === 1) return 'Tomorrow';
  return parseLocalDateKey(dateKey).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Exact Gregorian leap-year check.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Exact calendar days in a 1-indexed month (1 = Jan ... 12 = Dec), handling Feb 29 vs Feb 28.
 */
export function getDaysInMonth(year: number, month: number): number {
  const m = Math.max(1, Math.min(12, Math.floor(month)));
  if (m === 2) return isLeapYear(year) ? 29 : 28;
  if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
  return 31;
}

/**
 * Clamps a (year, month, day) DOB tuple strictly within [minAge, maxAge] years of `referenceDate`
 * and clamps `day` to the valid days of that (year, month) (e.g., Feb 29 -> Feb 28 on non-leap years).
 */
export function clampDobDate(
  year: number,
  month: number,
  day: number,
  minAge = 5,
  maxAge = 110,
  referenceDate: Date = new Date()
): { year: number; month: number; day: number; iso: string; age: number } {
  const refYear = referenceDate.getFullYear();
  const maxYear = refYear - minAge;
  const minYear = refYear - maxAge;
  const clampedYear = Math.max(minYear, Math.min(maxYear, Math.floor(year)));
  const clampedMonth = Math.max(1, Math.min(12, Math.floor(month)));
  const maxDay = getDaysInMonth(clampedYear, clampedMonth);
  const clampedDay = Math.max(1, Math.min(maxDay, Math.floor(day)));

  let age = refYear - clampedYear;
  const mDiff = referenceDate.getMonth() + 1 - clampedMonth;
  if (mDiff < 0 || (mDiff === 0 && referenceDate.getDate() < clampedDay)) {
    age--;
  }
  const boundedAge = Math.max(minAge, Math.min(maxAge, age));

  const iso = `${clampedYear}-${String(clampedMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
  return {
    year: clampedYear,
    month: clampedMonth,
    day: clampedDay,
    iso,
    age: boundedAge,
  };
}

/** Local time of day as `HH:MM`, which sorts and compares as text */
export const clockKey = (at: Date = new Date()): string =>
  `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;

/** "09:30" as "9:30 AM" */
export function formatClock(clock: string): string {
  const [hours, minutes] = clock.split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}
