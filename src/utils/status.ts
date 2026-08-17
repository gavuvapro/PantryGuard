/**
 * Product status calculation — pure functions, never persisted.
 *
 * - consumed / wasted: stored terminal states (from user events)
 * - expired:           expiry < today
 * - expiring-soon:     today <= expiry <= today + EXPIRING_SOON_DAYS
 * - fresh:             expiry further out, missing, or invalid
 */

import { EXPIRING_SOON_DAYS } from '@/constants/config';
import type { ProductStatus, StoredStatus } from '@/types/product';
import { diffCalendarDays, isValidDateString, todayString } from '@/utils/dates';

export function computeStatus(
  storedStatus: StoredStatus,
  expiryDate: string | null,
  today: string = todayString(),
): ProductStatus {
  if (storedStatus === 'consumed') return 'consumed';
  if (storedStatus === 'wasted') return 'wasted';
  if (!expiryDate || !isValidDateString(expiryDate)) return 'fresh';
  const days = diffCalendarDays(today, expiryDate);
  if (days < 0) return 'expired';
  if (days <= EXPIRING_SOON_DAYS) return 'expiring-soon';
  return 'fresh';
}

/** Calendar days until expiry. Negative means already expired. Null when no valid date. */
export function daysUntilExpiry(expiryDate: string | null, today: string = todayString()): number | null {
  if (!expiryDate || !isValidDateString(expiryDate)) return null;
  return diffCalendarDays(today, expiryDate);
}

export const STATUS_LABELS: Record<ProductStatus, string> = {
  fresh: 'Fresh',
  'expiring-soon': 'Expiring Soon',
  expired: 'Expired',
  consumed: 'Consumed',
  wasted: 'Wasted',
};

/** Text short labels (never rely on color alone — always pair with these). */
export function statusHeadline(status: ProductStatus, days: number | null): string {
  switch (status) {
    case 'consumed':
      return 'Consumed';
    case 'wasted':
      return 'Wasted';
    case 'expired':
      return days === null ? 'Expired' : `Expired ${days === -1 ? 'yesterday' : `${-days} days ago`}`;
    case 'expiring-soon':
      if (days === 0) return 'Expires today';
      if (days === 1) return 'Expires tomorrow';
      return days === null ? 'Expiring soon' : `${days} days remaining`;
    case 'fresh':
      return days === null ? 'No expiry date' : `${days} days remaining`;
  }
}

/** Ionicons name per status (status is conveyed by icon + label, not color alone). */
export const STATUS_ICONS: Record<ProductStatus, string> = {
  fresh: 'leaf-outline',
  'expiring-soon': 'time-outline',
  expired: 'alert-circle-outline',
  consumed: 'checkmark-circle-outline',
  wasted: 'trash-bin-outline',
};
