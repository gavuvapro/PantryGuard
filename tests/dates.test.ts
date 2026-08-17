import {
  addDays,
  atLocalTime,
  diffCalendarDays,
  formatDisplayDate,
  isValidDateString,
  lastMonthKeys,
  monthKeyFromIso,
  parseDate,
  toDateString,
  todayString,
} from '@/utils/dates';

describe('date string roundtrip', () => {
  it('roundtrips toDateString/parseDate exactly (calendar dates, no TZ drift)', () => {
    const d = new Date(2026, 7, 15, 12);
    const str = toDateString(d);
    expect(str).toBe('2026-08-15');
    expect(toDateString(parseDate(str)!)).toBe(str);
  });

  it('todayString returns a YYYY-MM-DD string', () => {
    expect(todayString(new Date(2026, 0, 5, 1))).toBe('2026-01-05');
  });
});

describe('isValidDateString / parseDate', () => {
  it('accepts real calendar dates only', () => {
    expect(isValidDateString('2026-08-15')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false); // 2026 not a leap year
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('15-08-2026')).toBe(false);
    expect(isValidDateString('2026-8-15')).toBe(false);
    expect(parseDate('2026-8-15')).toBeNull();
  });
});

describe('addDays / diffCalendarDays', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-08-30', 3)).toBe('2026-09-02');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('diff is symmetric and zero for the same day', () => {
    expect(diffCalendarDays('2026-08-15', '2026-08-18')).toBe(3);
    expect(diffCalendarDays('2026-08-18', '2026-08-15')).toBe(-3);
    expect(diffCalendarDays('2026-08-15', '2026-08-15')).toBe(0);
  });

  it('does not shift dates around midnight/DST edges', () => {
    // Both dates at local noon — diff must remain exact regardless of DST.
    expect(diffCalendarDays('2026-03-28', '2026-03-30')).toBe(2);
    expect(diffCalendarDays('2026-10-24', '2026-10-26')).toBe(2);
  });
});

describe('monthKey helpers', () => {
  it('builds ordered month keys including the current month', () => {
    const keys = lastMonthKeys(3, new Date(2026, 7, 15, 12));
    expect(keys).toEqual(['2026-06', '2026-07', '2026-08']);
  });

  it('rolls back across the year boundary', () => {
    const keys = lastMonthKeys(3, new Date(2026, 1, 10, 12));
    expect(keys).toEqual(['2025-12', '2026-01', '2026-02']);
  });

  it('extracts month keys from ISO timestamps', () => {
    expect(monthKeyFromIso('2026-08-15T10:00:00.000Z')).toBe('2026-08');
  });
});

describe('atLocalTime / formatting', () => {
  it('builds a local date at the requested hour', () => {
    const d = atLocalTime('2026-08-15', 9);
    expect(d.getHours()).toBe(9);
    expect(toDateString(d)).toBe('2026-08-15');
  });

  it('formats display dates and handles nulls', () => {
    expect(formatDisplayDate(null)).toBe('—');
    expect(formatDisplayDate('garbage')).toBe('garbage');
    const out = formatDisplayDate('2026-08-15');
    expect(out).toContain('2026');
    expect(out.toLowerCase()).toContain('aug');
  });
});
