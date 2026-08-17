/** Application settings persisted in the settings table. */

export type ThemeMode = 'system' | 'light' | 'dark';

export interface AppSettings {
  onboardingComplete: boolean;
  notificationsEnabled: boolean;
  /** Days before expiry to remind. 0 means "on expiry day". e.g. [7, 3, 1, 0] */
  reminderDays: number[];
  currency: string; // ISO 4217 e.g. 'USD', 'RWF', 'EUR'
  themeMode: ThemeMode;
  defaultLocation: string;
  /** Waste analytics range display preference (months shown in charts). */
  analyticsMonths: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  onboardingComplete: false,
  notificationsEnabled: true,
  reminderDays: [3, 1, 0],
  currency: 'USD',
  themeMode: 'system',
  defaultLocation: 'Pantry',
  analyticsMonths: 6,
};

export const SETTINGS_KEYS: { [K in keyof AppSettings]: string } = {
  onboardingComplete: 'onboardingComplete',
  notificationsEnabled: 'notificationsEnabled',
  reminderDays: 'reminderDays',
  currency: 'currency',
  themeMode: 'themeMode',
  defaultLocation: 'defaultLocation',
  analyticsMonths: 'analyticsMonths',
};
