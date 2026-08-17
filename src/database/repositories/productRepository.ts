/**
 * Product repository — the single gateway for pantry inventory data.
 * All mutations emit dbEvents so subscribed hooks refetch (one source of truth).
 */

import { EXPIRING_SOON_DAYS } from '@/constants/config';
import { dbEvents } from '@/database/events';
import type { Db, SqlValue } from '@/database/types';
import type {
  PantryProduct,
  ProductFilter,
  ProductInput,
  ProductPage,
  ProductRow,
  RecentActivityItem,
} from '@/types/product';
import type { DashboardStats } from '@/types/dashboard';
import { nowIso, todayString } from '@/utils/dates';
import { computeStatus, daysUntilExpiry } from '@/utils/status';
import { escapeLike } from '@/utils/validation';

interface JoinedRow extends ProductRow {
  categoryName: string | null;
}

function toPantryProduct(row: JoinedRow, tags: string[] = [], today?: string): PantryProduct {
  return {
    ...row,
    categoryName: row.categoryName ?? null,
    tags,
    statusComputed: computeStatus(row.status, row.expiryDate, today),
    daysUntilExpiry: daysUntilExpiry(row.expiryDate, today),
  };
}

function computeUnitValue(price: number | null, quantity: number): number | null {
  if (price === null || quantity <= 0) return null;
  return price / quantity;
}

const SELECT_JOINED = `
  SELECT p.*, c.name AS categoryName
  FROM products p
  LEFT JOIN categories c ON c.id = p.categoryId
`;

/** Builds WHERE clause + params for the shared filter model. */
export function buildFilterClause(filter: ProductFilter): { where: string; params: SqlValue[] } {
  const clauses: string[] = [];
  const params: SqlValue[] = [];

  if (filter.search.trim().length > 0) {
    const like = `%${escapeLike(filter.search.trim())}%`;
    clauses.push(`(
      p.name LIKE ? ESCAPE '\\'
      OR p.brand LIKE ? ESCAPE '\\'
      OR p.barcode LIKE ? ESCAPE '\\'
      OR EXISTS (
        SELECT 1 FROM product_tags pt JOIN tags t ON t.id = pt.tagId
        WHERE pt.productId = p.id AND t.name LIKE ? ESCAPE '\\'
      )
    )`);
    params.push(like, like, like, like);
  }

  if (filter.location) {
    clauses.push('p.location = ?');
    params.push(filter.location);
  }

  if (filter.categoryId !== null) {
    clauses.push('p.categoryId = ?');
    params.push(filter.categoryId);
  }

  if (filter.status) {
    switch (filter.status) {
      case 'consumed':
        clauses.push("p.status = 'consumed'");
        break;
      case 'wasted':
        clauses.push("p.status = 'wasted'");
        break;
      case 'expired':
        clauses.push(`p.status = 'active' AND p.expiryDate IS NOT NULL AND date(p.expiryDate) < date('now','localtime')`);
        break;
      case 'expiring-soon':
        clauses.push(`p.status = 'active' AND p.expiryDate IS NOT NULL
          AND date(p.expiryDate) >= date('now','localtime')
          AND date(p.expiryDate) <= date('now','localtime', '+${EXPIRING_SOON_DAYS} days')`);
        break;
      case 'fresh':
        clauses.push(`p.status = 'active' AND (p.expiryDate IS NULL OR date(p.expiryDate) > date('now','localtime', '+${EXPIRING_SOON_DAYS} days'))`);
        break;
    }
  }

  return { where: clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

function orderByClause(sort: ProductFilter['sort']): string {
  switch (sort) {
    case 'recent':
      return 'ORDER BY p.createdAt DESC';
    case 'name':
      return 'ORDER BY p.name COLLATE NOCASE ASC';
    case 'price':
      return 'ORDER BY CASE WHEN p.purchasePrice IS NULL THEN 1 ELSE 0 END, p.purchasePrice DESC';
    case 'expiry':
    default:
      // Closest expiry first; items without expiry and inactive items go last.
      return `ORDER BY
        CASE WHEN p.status <> 'active' THEN 1 ELSE 0 END,
        CASE WHEN p.expiryDate IS NULL THEN 1 ELSE 0 END,
        date(p.expiryDate) ASC,
        p.name COLLATE NOCASE ASC`;
  }
}

export async function listProducts(
  db: Db,
  filter: ProductFilter,
  limit: number,
  offset: number,
  today?: string,
): Promise<ProductPage> {
  const { where, params } = buildFilterClause(filter);
  const rows = await db.getAllAsync<JoinedRow>(
    `${SELECT_JOINED} ${where} ${orderByClause(filter.sort)} LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  const countRow = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM products p ${where}`,
    params,
  );
  return { items: rows.map((r) => toPantryProduct(r, [], today)), total: countRow?.n ?? 0 };
}

export async function getProductById(db: Db, id: number, today?: string): Promise<PantryProduct | null> {
  const row = await db.getFirstAsync<JoinedRow>(`${SELECT_JOINED} WHERE p.id = ?`, [id]);
  if (!row) return null;
  const tagRows = await db.getAllAsync<{ name: string }>(
    `SELECT t.name FROM tags t JOIN product_tags pt ON pt.tagId = t.id WHERE pt.productId = ? ORDER BY t.name`,
    [id],
  );
  return toPantryProduct(row, tagRows.map((t) => t.name), today);
}

/** Raw row (for undo snapshots / export). */
export async function getRawRow(db: Db, id: number): Promise<ProductRow | null> {
  return db.getFirstAsync<ProductRow>('SELECT * FROM products WHERE id = ?', [id]);
}

/** Active products sharing a barcode — drives the duplicate-scan dialog. */
export async function findActiveByBarcode(
  db: Db,
  barcode: string,
  today?: string,
): Promise<PantryProduct[]> {
  const rows = await db.getAllAsync<JoinedRow>(
    `${SELECT_JOINED} WHERE p.barcode = ? AND p.status = 'active' ORDER BY date(p.expiryDate) ASC`,
    [barcode],
  );
  return rows.map((r) => toPantryProduct(r, [], today));
}

export async function createProduct(db: Db, input: ProductInput): Promise<number> {
  const now = nowIso();
  const result = await db.runAsync(
    `INSERT INTO products (
      barcode, name, brand, imageUrl, categoryId, location, quantity, unit,
      purchasePrice, unitValue, currency, purchaseDate, expiryDate, status, notes, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
    [
      input.barcode,
      input.name.trim(),
      input.brand,
      input.imageUrl,
      input.categoryId,
      input.location,
      input.quantity,
      input.unit,
      input.purchasePrice,
      computeUnitValue(input.purchasePrice, input.quantity),
      input.currency,
      input.purchaseDate,
      input.expiryDate,
      input.notes,
      now,
      now,
    ],
  );
  dbEvents.emit();
  return result.lastInsertRowId;
}

export async function updateProduct(db: Db, id: number, input: ProductInput): Promise<void> {
  await db.runAsync(
    `UPDATE products SET
      barcode = ?, name = ?, brand = ?, imageUrl = ?, categoryId = ?, location = ?,
      quantity = ?, unit = ?, purchasePrice = ?, unitValue = ?, currency = ?,
      purchaseDate = ?, expiryDate = ?, notes = ?, updatedAt = ?
    WHERE id = ?`,
    [
      input.barcode,
      input.name.trim(),
      input.brand,
      input.imageUrl,
      input.categoryId,
      input.location,
      input.quantity,
      input.unit,
      input.purchasePrice,
      computeUnitValue(input.purchasePrice, input.quantity),
      input.currency,
      input.purchaseDate,
      input.expiryDate,
      input.notes,
      nowIso(),
      id,
    ],
  );
  dbEvents.emit();
}

export async function updateQuantity(db: Db, id: number, newQuantity: number): Promise<void> {
  await db.runAsync('UPDATE products SET quantity = ?, updatedAt = ? WHERE id = ?', [
    Math.max(0, newQuantity),
    nowIso(),
    id,
  ]);
  dbEvents.emit();
}

export async function deleteProduct(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM products WHERE id = ?', [id]);
  await db.runAsync('DELETE FROM notifications WHERE productId = ?', [id]);
  dbEvents.emit();
}

/** Undo-delete: restores a product with its original id and timestamps. */
export async function reinsertProduct(db: Db, row: ProductRow): Promise<void> {
  await db.runAsync(
    `INSERT INTO products (
      id, barcode, name, brand, imageUrl, categoryId, location, quantity, unit,
      purchasePrice, unitValue, currency, purchaseDate, expiryDate, openedDate, consumedDate,
      status, notes, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.id,
      row.barcode,
      row.name,
      row.brand,
      row.imageUrl,
      row.categoryId,
      row.location,
      row.quantity,
      row.unit,
      row.purchasePrice,
      row.unitValue ?? computeUnitValue(row.purchasePrice, row.quantity),
      row.currency,
      row.purchaseDate,
      row.expiryDate,
      row.openedDate,
      row.consumedDate,
      row.status,
      row.notes,
      row.createdAt,
      row.updatedAt,
    ],
  );
  dbEvents.emit();
}

export type ConsumeResult =
  | { kind: 'ok'; consumed: number; remaining: number; fullyConsumed: boolean }
  | { kind: 'not-found' };

/** Record consumption (partial or full). Quantity reaching 0 marks the product consumed. */
export async function consumeProduct(db: Db, productId: number, quantity: number): Promise<ConsumeResult> {
  if (quantity <= 0) return { kind: 'ok', consumed: 0, remaining: 0, fullyConsumed: false };
  let outcome: ConsumeResult = { kind: 'not-found' };
  await db.withTransactionAsync(async () => {
    const product = await db.getFirstAsync<JoinedRow>('SELECT *, NULL AS categoryName FROM products WHERE id = ?', [
      productId,
    ]);
    if (!product) {
      outcome = { kind: 'not-found' };
      return;
    }
    const consumed = Math.min(quantity, product.quantity);
    const remaining = Math.max(0, product.quantity - consumed);
    await db.runAsync(
      'INSERT INTO consumption (productId, productName, quantity, consumedAt, value) VALUES (?, ?, ?, ?, ?)',
      [productId, product.name, consumed, nowIso(), product.unitValue === null ? null : product.unitValue * consumed],
    );
    if (remaining <= 0) {
      await db.runAsync(
        "UPDATE products SET quantity = 0, status = 'consumed', consumedDate = ?, updatedAt = ? WHERE id = ?",
        [todayString(), nowIso(), productId],
      );
    } else {
      await db.runAsync('UPDATE products SET quantity = ?, updatedAt = ? WHERE id = ?', [
        remaining,
        nowIso(),
        productId,
      ]);
    }
    outcome = { kind: 'ok', consumed, remaining, fullyConsumed: remaining <= 0 };
  });
  dbEvents.emit();
  return outcome;
}

/** Record waste (partial or full). Keeps an immutable history row with reason + value. */
export async function wasteProduct(
  db: Db,
  productId: number,
  quantity: number,
  reason: string,
): Promise<ConsumeResult> {
  if (quantity <= 0) return { kind: 'ok', consumed: 0, remaining: 0, fullyConsumed: false };
  let outcome: ConsumeResult = { kind: 'not-found' };
  await db.withTransactionAsync(async () => {
    const product = await db.getFirstAsync<JoinedRow>('SELECT *, NULL AS categoryName FROM products WHERE id = ?', [
      productId,
    ]);
    if (!product) {
      outcome = { kind: 'not-found' };
      return;
    }
    const wasted = Math.min(quantity, product.quantity);
    const remaining = Math.max(0, product.quantity - wasted);
    await db.runAsync(
      'INSERT INTO waste (productId, productName, quantity, wastedAt, reason, value) VALUES (?, ?, ?, ?, ?, ?)',
      [productId, product.name, wasted, nowIso(), reason, product.unitValue === null ? null : product.unitValue * wasted],
    );
    if (remaining <= 0) {
      await db.runAsync(
        "UPDATE products SET quantity = 0, status = 'wasted', consumedDate = ?, updatedAt = ? WHERE id = ?",
        [todayString(), nowIso(), productId],
      );
    } else {
      await db.runAsync('UPDATE products SET quantity = ?, updatedAt = ? WHERE id = ?', [
        remaining,
        nowIso(),
        productId,
      ]);
    }
    outcome = { kind: 'ok', consumed: wasted, remaining, fullyConsumed: remaining <= 0 };
  });
  dbEvents.emit();
  return outcome;
}

// ---------------------------------------------------------------------------
// Dashboard queries
// ---------------------------------------------------------------------------

export interface DashboardStatsInput {
  today?: string;
}

export async function getDashboardStats(db: Db): Promise<DashboardStats> {
  const total = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM products WHERE status = 'active'");
  const expiring = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM products
     WHERE status = 'active' AND expiryDate IS NOT NULL
       AND date(expiryDate) >= date('now','localtime')
       AND date(expiryDate) <= date('now','localtime', '+${EXPIRING_SOON_DAYS} days')`,
  );
  const expired = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM products
     WHERE status = 'active' AND expiryDate IS NOT NULL AND date(expiryDate) < date('now','localtime')`,
  );
  const value = await db.getFirstAsync<{ risk: number | null; total: number | null }>(
    `SELECT
       SUM(CASE WHEN expiryDate IS NOT NULL AND date(expiryDate) <= date('now','localtime', '+${EXPIRING_SOON_DAYS} days')
           THEN COALESCE(unitValue, 0) * quantity ELSE 0 END) AS risk,
       SUM(COALESCE(unitValue, 0) * quantity) AS total
     FROM products WHERE status = 'active'`,
  );
  const totalCount = total?.n ?? 0;
  const expiringSoon = expiring?.n ?? 0;
  const expiredCount = expired?.n ?? 0;
  return {
    totalItems: totalCount,
    expiringSoon,
    expired: expiredCount,
    fresh: Math.max(0, totalCount - expiringSoon - expiredCount),
    valueAtRisk: value?.risk ?? 0,
    totalValue: value?.total ?? 0,
  };
}

export async function getExpiringSoonProducts(db: Db, limit: number, today?: string): Promise<PantryProduct[]> {
  const rows = await db.getAllAsync<JoinedRow>(
    `${SELECT_JOINED}
     WHERE p.status = 'active' AND p.expiryDate IS NOT NULL
       AND date(p.expiryDate) <= date('now','localtime', '+${EXPIRING_SOON_DAYS} days')
     ORDER BY date(p.expiryDate) ASC
     LIMIT ?`,
    [limit],
  );
  return rows.map((r) => toPantryProduct(r, [], today));
}

export async function getRecentActivity(db: Db, limit: number): Promise<RecentActivityItem[]> {
  return db.getAllAsync<RecentActivityItem>(
    `SELECT * FROM (
       SELECT 'added' AS kind, name, createdAt AS at, quantity, unit, NULL AS value FROM products
       UNION ALL
       SELECT 'consumed' AS kind, productName AS name, consumedAt AS at, quantity, NULL AS unit, value FROM consumption
       UNION ALL
       SELECT 'wasted' AS kind, productName AS name, wastedAt AS at, quantity, NULL AS unit, value FROM waste
     )
     ORDER BY at DESC
     LIMIT ?`,
    [limit],
  );
}

/** Hard wipe of every user table (settings preserved by caller choice). */
export async function clearAllData(db: Db, preserveSettings: boolean): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM product_tags');
    await db.execAsync('DELETE FROM products');
    await db.execAsync('DELETE FROM consumption');
    await db.execAsync('DELETE FROM waste');
    await db.execAsync('DELETE FROM notifications');
    await db.execAsync('DELETE FROM tags');
    await db.execAsync('DELETE FROM product_cache');
    if (!preserveSettings) await db.execAsync('DELETE FROM settings');
  });
  dbEvents.emit();
}
