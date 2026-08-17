import type { Db } from '@/database/types';
import type { NotificationRow } from '@/types/product';
import { nowIso } from '@/utils/dates';

export interface NotificationRecordInput {
  productId: number;
  notificationType: string;
  scheduledFor: string; // ISO trigger time
  notificationIdentifier: string; // OS-level identifier
}

export async function insertRecords(db: Db, records: NotificationRecordInput[]): Promise<void> {
  for (const r of records) {
    await db.runAsync(
      `INSERT INTO notifications (productId, notificationType, scheduledFor, notificationIdentifier, status, createdAt)
       VALUES (?, ?, ?, ?, 'scheduled', ?)`,
      [r.productId, r.notificationType, r.scheduledFor, r.notificationIdentifier, nowIso()],
    );
  }
}

export async function getScheduledForProduct(db: Db, productId: number): Promise<NotificationRow[]> {
  return db.getAllAsync<NotificationRow>(
    "SELECT * FROM notifications WHERE productId = ? AND status = 'scheduled' ORDER BY scheduledFor ASC",
    [productId],
  );
}

export async function getAllScheduled(db: Db): Promise<NotificationRow[]> {
  return db.getAllAsync<NotificationRow>(
    "SELECT * FROM notifications WHERE status = 'scheduled' ORDER BY scheduledFor ASC",
  );
}

export async function markCancelledForProduct(db: Db, productId: number): Promise<void> {
  await db.runAsync("UPDATE notifications SET status = 'cancelled' WHERE productId = ? AND status = 'scheduled'", [
    productId,
  ]);
}

export async function deleteRowsForProduct(db: Db, productId: number): Promise<void> {
  await db.runAsync('DELETE FROM notifications WHERE productId = ?', [productId]);
}

export async function deleteByIds(db: Db, ids: number[]): Promise<void> {
  for (const id of ids) {
    await db.runAsync('DELETE FROM notifications WHERE id = ?', [id]);
  }
}

export async function countScheduledForProduct(db: Db, productId: number): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM notifications WHERE productId = ? AND status = 'scheduled'",
    [productId],
  );
  return row?.n ?? 0;
}

export async function deleteAll(db: Db): Promise<void> {
  await db.runAsync('DELETE FROM notifications');
}
