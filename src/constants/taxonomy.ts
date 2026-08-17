/** Fixed taxonomy lists: storage locations, quantity units, currencies, waste reasons. */

export const LOCATIONS = ['Fridge', 'Freezer', 'Pantry', 'Other'] as const;
export type LocationName = (typeof LOCATIONS)[number];

export const LOCATION_ICONS: Record<string, string> = {
  Fridge: 'snow-outline',
  Freezer: 'cube-outline',
  Pantry: 'file-tray-stacked-outline',
  Other: 'ellipsis-horizontal-circle-outline',
};

export const UNITS = ['pieces', 'kg', 'g', 'L', 'ml', 'packs', 'bottles', 'boxes', 'cans'] as const;

/** Units where fractional quantities (0.5 etc.) make sense by default. */
export const FRACTIONAL_UNITS: ReadonlySet<string> = new Set(['kg', 'g', 'L', 'ml']);

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'RWF', 'KES', 'UGX', 'TZS', 'ZAR', 'NGN', 'INR'] as const;

export const WASTE_REASONS = ['Expired', 'Spoiled', 'Damaged', 'Unused', 'Other'] as const;
export type WasteReason = (typeof WASTE_REASONS)[number];

/** Days before expiry used by reminder toggle UI. */
export const REMINDER_DAY_OPTIONS = [7, 3, 1, 0] as const;
