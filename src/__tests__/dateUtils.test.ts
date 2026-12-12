import { describe, expect, it } from 'vitest';
import { formatRelativeDayLabel, getMondayWeekKeys } from '@/utils/date';

describe('date utils — Food Log date stepper and 7-day strip', () => {
  it('returns the Monday → Sunday week containing a date', () => {
    const week = [
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
    ];
    expect(getMondayWeekKeys('2026-12-07')).toEqual(week); // Monday
    expect(getMondayWeekKeys('2026-12-10')).toEqual(week); // Thursday
    expect(getMondayWeekKeys('2026-12-13')).toEqual(week); // Sunday
  });

  it('crosses month and year boundaries', () => {
    expect(getMondayWeekKeys('2027-01-01')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('labels days relative to today', () => {
    const today = '2026-03-01';
    expect(formatRelativeDayLabel('2026-03-01', today)).toBe('Today');
    expect(formatRelativeDayLabel('2026-02-28', today)).toBe('Yesterday');
    expect(formatRelativeDayLabel('2026-03-02', today)).toBe('Tomorrow');
    expect(formatRelativeDayLabel('2026-02-26', today)).toBe('Thu, Feb 26');
  });
});
