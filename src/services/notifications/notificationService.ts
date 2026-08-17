/**
 * Local notification service built on expo-notifications.
 *
 * Uses OS-level scheduled local notifications (which fire even when the app
 * is closed). No arbitrary background JS execution is assumed.
 *
 * Responsibilities:
 *  - permission flow (granted / denied / permanently denied)
 *  - schedule / cancel / reschedule per product
 *  - reconcile() at startup: repair missing schedules, drop orphans
 */

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import * as notificationRepository from '@/database/repositories/notificationRepository';
import type { Db } from '@/database/types';
import type { AppSettings } from '@/types/settings';
import { computeNotificationPlan } from '@/services/notifications/schedule';

export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function configureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('expiry', {
      name: 'Expiry reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  } catch {
    // Channel creation failure is non-fatal.
  }
}

export type PermissionState = 'granted' | 'denied' | 'blocked';

/** Ask for permission with graceful handling of permanently-denied state. */
export async function ensurePermissions(): Promise<PermissionState> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (current.canAskAgain === false) return 'blocked';
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted ? 'granted' : requested.canAskAgain === false ? 'blocked' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function getPermissionStatus(): Promise<PermissionState> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return 'granted';
    return current.canAskAgain === false ? 'blocked' : 'denied';
  } catch {
    return 'denied';
  }
}

export interface SchedulableProduct {
  id: number;
  name: string;
  expiryDate: string | null;
}

/** Cancel every scheduled expiry notification for a product (OS + ledger). */
export async function cancelForProduct(db: Db, productId: number): Promise<void> {
  const rows = await notificationRepository.getScheduledForProduct(db, productId);
  for (const row of rows) {
    try {
      await Notifications.cancelScheduledNotificationAsync(row.notificationIdentifier);
    } catch {
      // Already delivered/cancelled — still mark the ledger row cancelled.
    }
  }
  await notificationRepository.markCancelledForProduct(db, productId);
}

/**
 * Recompute and (re)schedule a product's reminders. Cancels previous ones
 * first, so expiry edits never leave stale notifications behind.
 */
export async function scheduleForProduct(
  db: Db,
  product: SchedulableProduct,
  settings: AppSettings,
): Promise<number> {
  await cancelForProduct(db, product.id);
  if (!settings.notificationsEnabled) return 0;

  const permission = await getPermissionStatus();
  if (permission !== 'granted') return 0;

  const plan = computeNotificationPlan({
    productName: product.name,
    expiryDate: product.expiryDate,
    reminderDays: settings.reminderDays,
    notificationsEnabled: settings.notificationsEnabled,
  });
  if (plan.length === 0) return 0;

  const records: notificationRepository.NotificationRecordInput[] = [];
  for (const item of plan) {
    try {
      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          sound: true,
          data: { productId: product.id },
          ...(Platform.OS === 'android' ? { channelId: 'expiry' } : {}),
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.triggerAt },
      });
      records.push({
        productId: product.id,
        notificationType: item.type,
        scheduledFor: item.triggerAt.toISOString(),
        notificationIdentifier: identifier,
      });
    } catch {
      // One failed schedule must not abort the rest.
    }
  }
  await notificationRepository.insertRecords(db, records);
  return records.length;
}

/**
 * Startup repair pass:
 *  1. mark DB rows whose OS notification vanished (delivered/cancelled) as cancelled
 *  2. cancel reminders for products that were deleted, consumed, wasted or lost their expiry
 *  3. (re)schedule reminders for active products that are missing them
 * Recovers gracefully after restarts, updates, permission and clock changes.
 */
export async function reconcile(db: Db, settings: AppSettings): Promise<void> {
  try {
    const permission = await getPermissionStatus();
    const dbRows = await notificationRepository.getAllScheduled(db);

    let osIdentifiers = new Set<string>();
    if (permission === 'granted') {
      try {
        const pending = await Notifications.getAllScheduledNotificationsAsync();
        osIdentifiers = new Set(pending.map((p) => p.identifier));
      } catch {
        osIdentifiers = new Set();
      }
    }

    const staleIds: number[] = [];
    for (const row of dbRows) {
      if (permission !== 'granted' || !osIdentifiers.has(row.notificationIdentifier)) {
        if (new Date(row.scheduledFor).getTime() < Date.now()) staleIds.push(row.id);
      }
    }
    if (staleIds.length > 0) await notificationRepository.deleteByIds(db, staleIds);

    // Cancel orphans (product gone / no longer active / expiry removed).
    const remaining = await notificationRepository.getAllScheduled(db);
    for (const row of remaining) {
      const product = await db.getFirstAsync<{ id: number; status: string; expiryDate: string | null }>(
        'SELECT id, status, expiryDate FROM products WHERE id = ?',
        [row.productId],
      );
      if (!product || product.status !== 'active' || !product.expiryDate) {
        try {
          await Notifications.cancelScheduledNotificationAsync(row.notificationIdentifier);
        } catch {
          // best effort
        }
        await notificationRepository.deleteRowsForProduct(db, row.productId);
      }
    }

    if (!settings.notificationsEnabled || permission !== 'granted') return;

    // Schedule missing reminders: active products with a future expiry and no scheduled rows.
    const candidates = await db.getAllAsync<{ id: number; name: string; expiryDate: string | null }>(
      `SELECT p.id, p.name, p.expiryDate FROM products p
       WHERE p.status = 'active' AND p.expiryDate IS NOT NULL
         AND date(p.expiryDate) >= date('now','localtime')
         AND NOT EXISTS (
           SELECT 1 FROM notifications n WHERE n.productId = p.id AND n.status = 'scheduled'
         )`,
    );
    for (const product of candidates) {
      await scheduleForProduct(db, product, settings);
    }
  } catch {
    // Reconciliation must never crash app startup.
  }
}

/** Cancel everything (used by "clear all data"). */
export async function cancelAll(db: Db): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // best effort
  }
  await notificationRepository.deleteAll(db);
}
