import type { Db } from '@/database/types';
import * as analyticsRepository from '@/database/repositories/analyticsRepository';
import * as categoryRepository from '@/database/repositories/categoryRepository';
import * as productRepository from '@/database/repositories/productRepository';
import { createInitializedTestDb } from '../helpers/testDb';
import { monthKey } from '@/utils/dates';
import type { ProductInput } from '@/types/product';

let db: Db;

function input(overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    barcode: null,
    name: 'Item',
    brand: null,
    imageUrl: null,
    categoryId: null,
    location: 'Pantry',
    quantity: 1,
    unit: 'pieces',
    purchasePrice: null,
    currency: 'USD',
    purchaseDate: null,
    expiryDate: null,
    notes: null,
    ...overrides,
  };
}

beforeEach(async () => {
  db = await createInitializedTestDb();
});

describe('analytics calculations', () => {
  it('computes money saved/wasted and waste rate from real records', async () => {
    const dairyId = await categoryRepository.getOrCreateCategoryByName(db, 'Dairy');
    const a = await productRepository.createProduct(db, input({ name: 'Milk', quantity: 2, purchasePrice: 6, categoryId: dairyId }));
    const b = await productRepository.createProduct(db, input({ name: 'Yogurt', quantity: 2, purchasePrice: 4, categoryId: dairyId }));
    await productRepository.consumeProduct(db, a, 2); // value 6
    await productRepository.wasteProduct(db, b, 1, 'Expired'); // value 2
    await productRepository.consumeProduct(db, b, 1); // value 2

    const summary = await analyticsRepository.getSummary(db);
    expect(summary.moneySaved).toBe(8);
    expect(summary.moneyWasted).toBe(2);
    expect(summary.itemsConsumed).toBe(3);
    expect(summary.itemsWasted).toBe(1);
    expect(summary.wasteRate).toBeCloseTo(1 / 4, 5);
  });

  it('returns a zeroed summary with null rate when there is no history', async () => {
    const summary = await analyticsRepository.getSummary(db);
    expect(summary.moneySaved).toBe(0);
    expect(summary.moneyWasted).toBe(0);
    expect(summary.wasteRate).toBeNull();
  });

  it('builds monthly buckets with zero-fills for empty months', async () => {
    const id = await productRepository.createProduct(db, input({ quantity: 1, purchasePrice: 5 }));
    await productRepository.consumeProduct(db, id, 1);
    const monthly = await analyticsRepository.getMonthly(db, 6);
    expect(monthly).toHaveLength(6);
    const currentKey = monthKey(new Date());
    const current = monthly.find((m) => m.month === currentKey);
    expect(current?.saved).toBe(5);
    const others = monthly.filter((m) => m.month !== currentKey);
    expect(others.every((m) => m.saved === 0 && m.wasted === 0)).toBe(true);
  });

  it('groups waste by category and ranks most-wasted products', async () => {
    const dairyId = await categoryRepository.getOrCreateCategoryByName(db, 'Dairy');
    const meatId = await categoryRepository.getOrCreateCategoryByName(db, 'Meat');
    const milk = await productRepository.createProduct(db, input({ name: 'Milk', quantity: 1, purchasePrice: 4, categoryId: dairyId }));
    const milk2 = await productRepository.createProduct(db, input({ name: 'Milk', quantity: 1, purchasePrice: 4, categoryId: dairyId }));
    const beef = await productRepository.createProduct(db, input({ name: 'Beef', quantity: 1, purchasePrice: 10, categoryId: meatId }));
    await productRepository.wasteProduct(db, milk, 1, 'Expired');
    await productRepository.wasteProduct(db, milk2, 1, 'Spoiled');
    await productRepository.wasteProduct(db, beef, 1, 'Expired');

    const byCategory = await analyticsRepository.getWasteByCategory(db);
    const meat = byCategory.find((c) => c.category === 'Meat');
    const dairy = byCategory.find((c) => c.category === 'Dairy');
    expect(meat?.value).toBe(10);
    expect(dairy?.value).toBe(8);
    expect(byCategory[0].category).toBe('Meat'); // sorted by value desc

    const mostWasted = await analyticsRepository.getMostWasted(db, 5);
    expect(mostWasted[0].productName).toBe('Beef');
    const milkRow = mostWasted.find((w) => w.productName === 'Milk');
    expect(milkRow?.quantity).toBe(2); // aggregated across entries with the same name
  });

  it('computes expiry performance (consumed vs expired-unused)', async () => {
    const id = await productRepository.createProduct(db, input({ quantity: 4, purchasePrice: 8 }));
    await productRepository.consumeProduct(db, id, 3);
    await productRepository.wasteProduct(db, id, 1, 'Expired');
    const perf = await analyticsRepository.getExpiryPerformance(db);
    expect(perf.consumedItems).toBe(3);
    expect(perf.expiredUnusedItems).toBe(1);
    expect(perf.consumedShare).toBeCloseTo(0.75, 5);
  });

  it('waste with other reasons does not count as expired-unused', async () => {
    const id = await productRepository.createProduct(db, input({ quantity: 1 }));
    await productRepository.wasteProduct(db, id, 1, 'Damaged');
    const perf = await analyticsRepository.getExpiryPerformance(db);
    expect(perf.expiredUnusedItems).toBe(0);
  });
});
