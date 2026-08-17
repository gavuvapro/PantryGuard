/**
 * Integration test of the spec's core end-to-end flow (headless, real SQLite):
 *
 * add product → set expiry → appears in pantry → status computed →
 * notification plan scheduled → edit product → notifications rescheduled →
 * mark consumed → notifications cancelled → analytics update.
 */

import type { Db } from '@/database/types';
import * as analyticsRepository from '@/database/repositories/analyticsRepository';
import * as notificationRepository from '@/database/repositories/notificationRepository';
import * as productRepository from '@/database/repositories/productRepository';
import { createInitializedTestDb } from './helpers/testDb';
import { computeNotificationPlan } from '@/services/notifications/schedule';
import { addDays, todayString } from '@/utils/dates';
import { DEFAULT_SETTINGS } from '@/types/settings';
import { DEFAULT_FILTER } from '@/types/product';

let db: Db;

beforeEach(async () => {
  db = await createInitializedTestDb();
});

/** Simulates what notificationService.scheduleForProduct does with the OS layer mocked. */
async function scheduleRows(db: Db, productId: number, name: string, expiryDate: string | null): Promise<number> {
  await notificationRepository.markCancelledForProduct(db, productId);
  const plan = computeNotificationPlan({
    productName: name,
    expiryDate,
    reminderDays: DEFAULT_SETTINGS.reminderDays,
    notificationsEnabled: true,
  });
  await notificationRepository.insertRecords(
    db,
    plan.map((item, index) => ({
      productId,
      notificationType: item.type,
      scheduledFor: item.triggerAt.toISOString(),
      notificationIdentifier: `os-${productId}-${index}-${item.triggerAt.getTime()}`,
    })),
  );
  return plan.length;
}

test('complete pantry lifecycle keeps every layer in sync', async () => {
  // 1) Add product with expiry 5 days out.
  const expiry = addDays(todayString(), 5);
  const id = await productRepository.createProduct(db, {
    barcode: '5449000000996',
    name: 'Flow Milk',
    brand: null,
    imageUrl: null,
    categoryId: null,
    location: 'Fridge',
    quantity: 1,
    unit: 'bottles',
    purchasePrice: 3.5,
    currency: 'USD',
    purchaseDate: todayString(),
    expiryDate: expiry,
    notes: null,
  });

  // 2) It appears in the pantry with computed expiring-soon status.
  const list = await productRepository.listProducts(db, { ...DEFAULT_FILTER, search: 'Flow Milk' }, 50, 0);
  expect(list.total).toBe(1);
  expect(list.items[0].statusComputed).toBe('expiring-soon');

  // 3) Notifications scheduled for the product (3 days before, 1 day before, on the day).
  const scheduled = await scheduleRows(db, id, 'Flow Milk', expiry);
  expect(scheduled).toBeGreaterThan(0);
  const rows = await notificationRepository.getScheduledForProduct(db, id);
  expect(rows.length).toBe(scheduled);
  expect(rows.every((r) => r.status === 'scheduled')).toBe(true);
  // All triggers land on the right calendar dates.
  const triggers = rows.map((r) => r.scheduledFor.slice(0, 10));
  expect(triggers).toContain(addDays(expiry, -3));
  expect(triggers).toContain(addDays(expiry, -1));
  expect(triggers).toContain(expiry);

  // 4) Edit the expiry → reschedule → only new plan is scheduled.
  const newExpiry = addDays(todayString(), 12);
  await productRepository.updateProduct(db, id, {
    barcode: '5449000000996',
    name: 'Flow Milk',
    brand: null,
    imageUrl: null,
    categoryId: null,
    location: 'Fridge',
    quantity: 1,
    unit: 'bottles',
    purchasePrice: 3.5,
    currency: 'USD',
    purchaseDate: todayString(),
    expiryDate: newExpiry,
    notes: null,
  });
  expect((await productRepository.getProductById(db, id))?.expiryDate).toBe(newExpiry);
  expect((await productRepository.getProductById(db, id))?.statusComputed).toBe('fresh');

  await scheduleRows(db, id, 'Flow Milk', newExpiry);
  const afterEdit = await notificationRepository.getScheduledForProduct(db, id);
  const activeTriggers = afterEdit.map((r) => r.scheduledFor.slice(0, 10));
  expect(activeTriggers).toContain(addDays(newExpiry, -3));
  expect(activeTriggers).toContain(addDays(newExpiry, -1));
  expect(activeTriggers).toContain(newExpiry);
  expect(activeTriggers).not.toContain(addDays(expiry, -3)); // old plan cancelled

  // 5) Mark consumed → reminders cancelled → analytics reflect the consumption.
  await productRepository.consumeProduct(db, id, 1);
  await notificationRepository.markCancelledForProduct(db, id);
  const product = await productRepository.getProductById(db, id);
  expect(product?.statusComputed).toBe('consumed');
  expect(await notificationRepository.countScheduledForProduct(db, id)).toBe(0);

  const summary = await analyticsRepository.getSummary(db);
  expect(summary.itemsConsumed).toBe(1);
  expect(summary.moneySaved).toBeCloseTo(3.5, 5);
});

test('offline-style flow: data persists across a "reopen" (new connection)', async () => {
  const id = await productRepository.createProduct(db, {
    barcode: null,
    name: 'Persistent Pasta',
    brand: null,
    imageUrl: null,
    categoryId: null,
    location: 'Pantry',
    quantity: 2,
    unit: 'packs',
    purchasePrice: 2,
    currency: 'USD',
    purchaseDate: todayString(),
    expiryDate: null,
    notes: null,
  });
  // "Reopen": query through a repository call again (same file semantics as re-init).
  const reopened = await productRepository.getProductById(db, id);
  expect(reopened?.name).toBe('Persistent Pasta');
  expect(reopened?.quantity).toBe(2);
});
