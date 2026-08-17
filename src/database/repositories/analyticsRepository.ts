/**
 * Analytics repository — every number is computed from local consumption/waste
 * records. Nothing is hardcoded.
 *
 * Money model (documented in-app):
 *   money saved  = estimated value of products consumed before they were wasted
 *   money wasted = estimated value of products marked as wasted
 * Values are estimates derived from the purchase price recorded per item.
 */

import type { Db } from '@/database/types';
import type {
  AnalyticsData,
  AnalyticsSummary,
  CategoryWastePoint,
  ExpiryPerformance,
  MonthlyPoint,
  WastedProductPoint,
} from '@/types/dashboard';
import { lastMonthKeys, monthKeyFromIso, monthLabel } from '@/utils/dates';

interface ValueEventRow {
  at: string;
  quantity: number;
  value: number | null;
}

export async function getSummary(db: Db): Promise<AnalyticsSummary> {
  const consumed = await db.getFirstAsync<{ qty: number | null; value: number | null; n: number }>(
    'SELECT SUM(quantity) AS qty, SUM(COALESCE(value, 0)) AS value, COUNT(*) AS n FROM consumption',
  );
  const wasted = await db.getFirstAsync<{ qty: number | null; value: number | null; n: number }>(
    'SELECT SUM(quantity) AS qty, SUM(COALESCE(value, 0)) AS value, COUNT(*) AS n FROM waste',
  );
  const moneySaved = consumed?.value ?? 0;
  const moneyWasted = wasted?.value ?? 0;
  const totalValue = moneySaved + moneyWasted;
  const itemsConsumed = consumed?.qty ?? 0;
  const itemsWasted = wasted?.qty ?? 0;
  const totalItems = itemsConsumed + itemsWasted;
  return {
    moneySaved,
    moneyWasted,
    itemsConsumed,
    itemsWasted,
    wasteRate: totalItems > 0 ? itemsWasted / totalItems : totalValue > 0 ? moneyWasted / totalValue : null,
  };
}

export async function getMonthly(db: Db, months: number): Promise<MonthlyPoint[]> {
  const keys = lastMonthKeys(months);
  const cutoff = `${keys[0]}-01T00:00:00.000Z`;
  const consumedRows = await db.getAllAsync<ValueEventRow>(
    'SELECT consumedAt AS at, quantity, value FROM consumption WHERE consumedAt >= ?',
    [cutoff],
  );
  const wastedRows = await db.getAllAsync<ValueEventRow>(
    'SELECT wastedAt AS at, quantity, value FROM waste WHERE wastedAt >= ?',
    [cutoff],
  );
  const savedByMonth = new Map<string, number>();
  const wastedByMonth = new Map<string, number>();
  for (const row of consumedRows) {
    const key = monthKeyFromIso(row.at);
    savedByMonth.set(key, (savedByMonth.get(key) ?? 0) + (row.value ?? 0));
  }
  for (const row of wastedRows) {
    const key = monthKeyFromIso(row.at);
    wastedByMonth.set(key, (wastedByMonth.get(key) ?? 0) + (row.value ?? 0));
  }
  return keys.map((key) => ({
    month: key,
    label: monthLabel(key),
    saved: Math.round((savedByMonth.get(key) ?? 0) * 100) / 100,
    wasted: Math.round((wastedByMonth.get(key) ?? 0) * 100) / 100,
  }));
}

export async function getWasteByCategory(db: Db): Promise<CategoryWastePoint[]> {
  const rows = await db.getAllAsync<{ category: string | null; quantity: number | null; value: number | null }>(
    `SELECT COALESCE(c.name, 'Other') AS category, SUM(w.quantity) AS quantity, SUM(COALESCE(w.value, 0)) AS value
     FROM waste w
     LEFT JOIN products p ON p.id = w.productId
     LEFT JOIN categories c ON c.id = p.categoryId
     GROUP BY category
     ORDER BY value DESC`,
  );
  return rows.map((r) => ({
    category: r.category ?? 'Other',
    quantity: r.quantity ?? 0,
    value: r.value ?? 0,
  }));
}

export async function getMostWasted(db: Db, limit: number): Promise<WastedProductPoint[]> {
  const rows = await db.getAllAsync<{ productName: string; quantity: number | null; value: number | null }>(
    `SELECT productName, SUM(quantity) AS quantity, SUM(COALESCE(value, 0)) AS value
     FROM waste
     GROUP BY productName
     ORDER BY value DESC, quantity DESC
     LIMIT ?`,
    [limit],
  );
  return rows.map((r) => ({
    productName: r.productName,
    quantity: r.quantity ?? 0,
    value: r.value ?? 0,
  }));
}

export async function getExpiryPerformance(db: Db): Promise<ExpiryPerformance> {
  const consumed = await db.getFirstAsync<{ qty: number | null }>('SELECT SUM(quantity) AS qty FROM consumption');
  const expiredUnused = await db.getFirstAsync<{ qty: number | null }>(
    "SELECT SUM(quantity) AS qty FROM waste WHERE reason IN ('Expired', 'Spoiled')",
  );
  const consumedItems = consumed?.qty ?? 0;
  const expiredUnusedItems = expiredUnused?.qty ?? 0;
  const total = consumedItems + expiredUnusedItems;
  return {
    consumedItems,
    expiredUnusedItems,
    consumedShare: total > 0 ? consumedItems / total : null,
  };
}

export async function getAnalytics(db: Db, months: number): Promise<AnalyticsData> {
  const [summary, monthly, wasteByCategory, mostWasted, expiryPerformance] = await Promise.all([
    getSummary(db),
    getMonthly(db, months),
    getWasteByCategory(db),
    getMostWasted(db, 5),
    getExpiryPerformance(db),
  ]);
  return { summary, monthly, wasteByCategory, mostWasted, expiryPerformance };
}
