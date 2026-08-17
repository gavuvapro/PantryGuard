/** Global app configuration. No secrets are stored in source. */

export const OPEN_FOOD_FACTS_BASE_URL = 'https://world.openfoodfacts.org';

/** Network timeout for Open Food Facts lookups (ms). */
export const OFF_TIMEOUT_MS = 10_000;

/** A product with expiry within this many days is "expiring soon". */
export const EXPIRING_SOON_DAYS = 7;

/** Hour of day (local, 24h) at which expiry notifications fire. */
export const NOTIFICATION_HOUR = 9;

/** Page size for the pantry list. */
export const PANTRY_PAGE_SIZE = 50;

export const EXPORT_FILE_PREFIX = 'pantryguard-export';

/** Bump when the export payload shape changes; import validates against it. */
export const EXPORT_SCHEMA_VERSION = 1;

export const APP_NAME = 'PantryGuard';
