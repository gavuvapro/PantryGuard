/**
 * Date handling.
 *
 * Expiry/purchase dates are *calendar dates*, stored as 'YYYY-MM-DD' strings in
 * local time. All arithmetic is done on local-noon Date objects so DST changes
 * and timezone offsets can never shift a date across a day boundary.
 *
 * Full timestamps (createdAt, consumedAt, ...) use ISO strings via nowIso().
 */

export type DateString = string; // 'YYYY-MM-DD'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value: unknown): value is DateString {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const d = parseDate(value);
  return d !== null && toDateString(d) === value;
}

/** Parse 'YYYY-MM-DD' to a local-noon Date (noon avoids DST edge cases). Returns null if invalid. */
export function parseDate(value: string): Date | null {
  if (!DATE_RE.test(value)) return null;
  const [y, m, d] = value.split('-').map((p) => parseInt(p, 10));
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

/** Format a Date as a local calendar date 'YYYY-MM-DD'. */
export function toDateString(date: Date): DateString {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayString(now: Date = new Date()): DateString {
  return toDateString(now);
}

export function nowIso(now: Date = new Date()): string {
  return now.toISOString();
}

/** Add (or subtract) calendar days to a 'YYYY-MM-DD' string. */
export function addDays(dateStr: DateString, days: number): DateString {
  const base = parseDate(dateStr);
  if (!base) throw new Error(`Invalid date string: ${dateStr}`);
  const result = new Date(base.getTime());
  result.setDate(result.getDate() + days);
  return toDateString(result);
}

/** Whole calendar days from `from` to `to` (positive if `to` is later). */
export function diffCalendarDays(from: DateString, to: DateString): number {
  const a = parseDate(from);
  const b = parseDate(to);
  if (!a || !b) throw new Error(`Invalid date strings: ${from}, ${to}`);
  // Both are local-noon, so this division is exact apart from DST hours (~23/25h days).
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** 'YYYY-MM-DD' -> 'Aug 20, 2026' style display. */
export function formatDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const d = parseDate(dateStr);
  if (!d) return dateStr;
  try {
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

/** Human-friendly relative label for a day delta: 0 -> "today", 1 -> "tomorrow", -2 -> "2 days ago". */
export function relativeDayLabel(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

/** 'YYYY-MM' bucket key for a Date. */
export function monthKey(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  return `${y}-${m}`;
}

/** 'YYYY-MM' bucket key from an ISO timestamp (uses local time of the instant). */
export function monthKeyFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return monthKey(new Date());
  return monthKey(d);
}

/** Ordered list (oldest first) of the last `count` month keys including the current month. */
export function lastMonthKeys(count: number, now: Date = new Date()): string[] {
  const keys: string[] = [];
  const cursor = new Date(now.getFullYear(), now.getMonth(), 1, 12, 0, 0, 0);
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(cursor.getFullYear(), cursor.getMonth() - i, 1, 12, 0, 0, 0);
    keys.push(monthKey(d));
  }
  return keys;
}

const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-08' -> 'Aug' (or 'Aug 26' when the year differs from the current one). */
export function monthLabel(key: string, now: Date = new Date()): string {
  const [y, m] = key.split('-').map((p) => parseInt(p, 10));
  const abbr = MONTH_ABBR[(m - 1 + 12) % 12] ?? key;
  return y === now.getFullYear() ? abbr : `${abbr} ${String(y).slice(2)}`;
}

/** Compose a local Date at a given calendar date + hour. */
export function atLocalTime(dateStr: DateString, hour: number, minute = 0): Date {
  const d = parseDate(dateStr);
  if (!d) throw new Error(`Invalid date string: ${dateStr}`);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0);
}
