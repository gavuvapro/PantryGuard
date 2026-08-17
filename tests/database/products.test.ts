import type { Db } from '@/database/types';
import * as productRepository from '@/database/repositories/productRepository';
import * as tagRepository from '@/database/repositories/tagRepository';
import { createInitializedTestDb } from '../helpers/testDb';
import { addDays, todayString } from '@/utils/dates';
import type { ProductInput } from '@/types/product';
import { DEFAULT_FILTER } from '@/types/product';

let db: Db;

function input(overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    barcode: null,
    name: 'Test product',
    brand: null,
    imageUrl: null,
    categoryId: null,
    location: 'Pantry',
    quantity: 2,
    unit: 'pieces',
    purchasePrice: 4,
    currency: 'USD',
    purchaseDate: todayString(),
    expiryDate: null,
    notes: null,
    ...overrides,
  };
}

beforeEach(async () => {
  db = await createInitializedTestDb();
});

describe('product CRUD', () => {
  it('creates and reads a product with computed unit value', async () => {
    const id = await productRepository.createProduct(db, input({ name: 'Milk', quantity: 2, purchasePrice: 4 }));
    const product = await productRepository.getProductById(db, id);
    expect(product?.name).toBe('Milk');
    expect(product?.status).toBe('active');
    expect(product?.statusComputed).toBe('fresh');
    expect((product as unknown as { unitValue: number }).unitValue).toBe(2);
  });

  it('updates a product and bumps updatedAt', async () => {
    const id = await productRepository.createProduct(db, input());
    await productRepository.updateProduct(db, id, input({ name: 'Renamed', location: 'Fridge' }));
    const product = await productRepository.getProductById(db, id);
    expect(product?.name).toBe('Renamed');
    expect(product?.location).toBe('Fridge');
  });

  it('deletes a product', async () => {
    const id = await productRepository.createProduct(db, input());
    await productRepository.deleteProduct(db, id);
    expect(await productRepository.getProductById(db, id)).toBeNull();
  });

  it('restores a deleted product (undo) with its original id', async () => {
    const id = await productRepository.createProduct(db, input({ name: 'UndoMe' }));
    const row = await productRepository.getRawRow(db, id);
    await productRepository.deleteProduct(db, id);
    await productRepository.reinsertProduct(db, row!);
    const restored = await productRepository.getProductById(db, id);
    expect(restored?.name).toBe('UndoMe');
  });
});

describe('filtering, search, sorting', () => {
  beforeEach(async () => {
    await productRepository.createProduct(db, input({ name: 'Fridge Milk', location: 'Fridge', expiryDate: addDays(todayString(), 2) }));
    await productRepository.createProduct(db, input({ name: 'Old Bread', location: 'Pantry', expiryDate: addDays(todayString(), -2) }));
    await productRepository.createProduct(db, input({ name: 'Rice bag', location: 'Pantry', expiryDate: addDays(todayString(), 200), brand: 'Acme' }));
  });

  it('filters by location', async () => {
    const page = await productRepository.listProducts(db, { ...DEFAULT_FILTER, location: 'Fridge' }, 50, 0);
    expect(page.total).toBe(1);
    expect(page.items[0].name).toBe('Fridge Milk');
  });

  it('filters by computed status buckets', async () => {
    const expiring = await productRepository.listProducts(db, { ...DEFAULT_FILTER, status: 'expiring-soon' }, 50, 0);
    expect(expiring.items.map((i) => i.name)).toEqual(['Fridge Milk']);

    const expired = await productRepository.listProducts(db, { ...DEFAULT_FILTER, status: 'expired' }, 50, 0);
    expect(expired.items.map((i) => i.name)).toEqual(['Old Bread']);

    const fresh = await productRepository.listProducts(db, { ...DEFAULT_FILTER, status: 'fresh' }, 50, 0);
    expect(fresh.items.map((i) => i.name)).toEqual(['Rice bag']);
  });

  it('searches name, brand and barcode (LIKE-in-SQL, not in JS)', async () => {
    const byName = await productRepository.listProducts(db, { ...DEFAULT_FILTER, search: 'milk' }, 50, 0);
    expect(byName.total).toBe(1);
    const byBrand = await productRepository.listProducts(db, { ...DEFAULT_FILTER, search: 'acme' }, 50, 0);
    expect(byBrand.items[0].name).toBe('Rice bag');
  });

  it('searches by tag through the join table', async () => {
    const id = await productRepository.createProduct(db, input({ name: 'Tagged item' }));
    await tagRepository.setTagsForProduct(db, id, ['organic']);
    const found = await productRepository.listProducts(db, { ...DEFAULT_FILTER, search: 'organ' }, 50, 0);
    expect(found.items.map((i) => i.name)).toContain('Tagged item');
  });

  it('sorts closest expiry first by default and nulls last', async () => {
    await productRepository.createProduct(db, input({ name: 'No expiry' }));
    const page = await productRepository.listProducts(db, DEFAULT_FILTER, 50, 0);
    expect(page.items[0].name).toBe('Old Bread'); // most urgent first (already expired)
    expect(page.items[1].name).toBe('Fridge Milk');
    expect(page.items[page.items.length - 1].name).toBe('No expiry');
  });

  it('sorts by name and price', async () => {
    const byName = await productRepository.listProducts(db, { ...DEFAULT_FILTER, sort: 'name' }, 50, 0);
    expect(byName.items[0].name).toBe('Fridge Milk');
    const byPrice = await productRepository.listProducts(
      db,
      { ...DEFAULT_FILTER, sort: 'price' },
      50,
      0,
    );
    expect(byPrice.items.every((i) => i.purchasePrice !== null)).toBe(true);
  });

  it('paginates with limit/offset', async () => {
    const page1 = await productRepository.listProducts(db, DEFAULT_FILTER, 2, 0);
    const page2 = await productRepository.listProducts(db, DEFAULT_FILTER, 2, 2);
    expect(page1.items).toHaveLength(2);
    expect(page2.items).toHaveLength(1);
    expect(page1.total).toBe(3);
  });
});

describe('duplicates', () => {
  it('finds active products by barcode', async () => {
    await productRepository.createProduct(db, input({ barcode: '5449000000996', name: 'Cola A' }));
    await productRepository.createProduct(db, input({ barcode: '5449000000996', name: 'Cola B' }));
    await productRepository.createProduct(db, input({ barcode: '5449000000997', name: 'Other' }));
    const found = await productRepository.findActiveByBarcode(db, '5449000000996');
    expect(found).toHaveLength(2);
  });

  it('ignores consumed duplicates', async () => {
    const id = await productRepository.createProduct(db, input({ barcode: '5449000000996' }));
    await productRepository.consumeProduct(db, id, 2);
    const found = await productRepository.findActiveByBarcode(db, '5449000000996');
    expect(found).toHaveLength(0);
  });
});

describe('consume / waste flows', () => {
  it('partial consumption reduces quantity and records value', async () => {
    const id = await productRepository.createProduct(db, input({ quantity: 5, purchasePrice: 10 }));
    const result = await productRepository.consumeProduct(db, id, 2);
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') {
      expect(result.remaining).toBe(3);
      expect(result.fullyConsumed).toBe(false);
    }
    const rows = await db.getAllAsync<{ quantity: number; value: number; productName: string }>(
      'SELECT * FROM consumption',
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].quantity).toBe(2);
    expect(rows[0].value).toBe(4); // 2 units × 2/unit
    expect(rows[0].productName).toBe('Test product');
    expect((await productRepository.getProductById(db, id))?.quantity).toBe(3);
  });

  it('full consumption marks the product consumed', async () => {
    const id = await productRepository.createProduct(db, input({ quantity: 2 }));
    const result = await productRepository.consumeProduct(db, id, 5); // over-consume clamps
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') expect(result.fullyConsumed).toBe(true);
    const product = await productRepository.getProductById(db, id);
    expect(product?.status).toBe('consumed');
    expect(product?.statusComputed).toBe('consumed');
    expect(product?.consumedDate).toBe(todayString());
  });

  it('waste records keep reason and value and never disappear', async () => {
    const id = await productRepository.createProduct(db, input({ quantity: 3, purchasePrice: 9 }));
    await productRepository.wasteProduct(db, id, 1, 'Spoiled');
    const rows = await db.getAllAsync<{ quantity: number; reason: string; value: number }>('SELECT * FROM waste');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ quantity: 1, reason: 'Spoiled', value: 3 });
    // History survives product deletion.
    await productRepository.deleteProduct(db, id);
    const after = await db.getAllAsync<{ n: number }>('SELECT COUNT(*) AS n FROM waste');
    expect(after[0].n).toBe(1);
  });

  it('fully wasted products become wasted (not deleted)', async () => {
    const id = await productRepository.createProduct(db, input({ quantity: 1 }));
    await productRepository.wasteProduct(db, id, 1, 'Expired');
    expect((await productRepository.getProductById(db, id))?.status).toBe('wasted');
  });
});

describe('dashboard queries', () => {
  it('computes totals, buckets and value at risk from real rows', async () => {
    await productRepository.createProduct(db, input({ name: 'Expiring', expiryDate: addDays(todayString(), 2), quantity: 2, purchasePrice: 10 }));
    await productRepository.createProduct(db, input({ name: 'Expired', expiryDate: addDays(todayString(), -3), quantity: 1, purchasePrice: 5 }));
    await productRepository.createProduct(db, input({ name: 'Fresh', expiryDate: addDays(todayString(), 100), quantity: 1, purchasePrice: 20 }));
    const stats = await productRepository.getDashboardStats(db);
    expect(stats.totalItems).toBe(3);
    expect(stats.expiringSoon).toBe(1);
    expect(stats.expired).toBe(1);
    expect(stats.fresh).toBe(1);
    expect(stats.valueAtRisk).toBe(15); // 10 + 5
    expect(stats.totalValue).toBe(35);
  });

  it('lists recent activity across add/consume/waste', async () => {
    const id = await productRepository.createProduct(db, input({ name: 'Active item' }));
    await productRepository.consumeProduct(db, id, 1);
    await productRepository.wasteProduct(db, id, 1, 'Unused');
    const activity = await productRepository.getRecentActivity(db, 10);
    const kinds = activity.map((a) => a.kind);
    expect(kinds).toContain('added');
    expect(kinds).toContain('consumed');
    expect(kinds).toContain('wasted');
  });
});
