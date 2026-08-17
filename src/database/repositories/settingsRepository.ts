import { dbEvents } from '@/database/events';
import type { Db } from '@/database/types';
import type { AppSettings, ThemeMode } from '@/types/settings';
import { DEFAULT_SETTINGS, SETTINGS_KEYS } from '@/types/settings';

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

function parseJsonArray(raw: string | undefined, fallback: number[]): number[] {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    const nums = parsed.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 30);
    return nums.length > 0 ? [...new Set(nums)].sort((a, b) => b - a) : fallback;
  } catch {
    return fallback;
  }
}

function parseTheme(raw: string | undefined): ThemeMode {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
}

export async function getSettings(db: Db): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    onboardingComplete: parseBool(map.get(SETTINGS_KEYS.onboardingComplete), DEFAULT_SETTINGS.onboardingComplete),
    notificationsEnabled: parseBool(map.get(SETTINGS_KEYS.notificationsEnabled), DEFAULT_SETTINGS.notificationsEnabled),
    reminderDays: parseJsonArray(map.get(SETTINGS_KEYS.reminderDays), DEFAULT_SETTINGS.reminderDays),
    currency: map.get(SETTINGS_KEYS.currency) ?? DEFAULT_SETTINGS.currency,
    themeMode: parseTheme(map.get(SETTINGS_KEYS.themeMode)),
    defaultLocation: map.get(SETTINGS_KEYS.defaultLocation) ?? DEFAULT_SETTINGS.defaultLocation,
    analyticsMonths: Number(map.get(SETTINGS_KEYS.analyticsMonths)) || DEFAULT_SETTINGS.analyticsMonths,
  };
}

export async function setSetting(db: Db, key: string, value: string, emit = true): Promise<void> {
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [
    key,
    value,
  ]);
  if (emit) dbEvents.emit();
}

export async function updateSettings(db: Db, patch: Partial<AppSettings>): Promise<void> {
  for (const [key, val] of Object.entries(patch) as [keyof AppSettings, AppSettings[keyof AppSettings]][]) {
    const storageKey = SETTINGS_KEYS[key];
    const serialized = typeof val === 'boolean' ? String(val) : Array.isArray(val) ? JSON.stringify(val) : String(val);
    await setSetting(db, storageKey, serialized, false);
  }
  dbEvents.emit();
}

/** Used by tests to confirm the settings roundtrip uses only known keys. */
export function settingsKeyCount(): number {
  return Object.keys(SETTINGS_KEYS).length;
}
