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
