import type { Db } from '@/database/types';
import * as exportRepository from '@/database/repositories/exportRepository';
import * as productRepository from '@/database/repositories/productRepository';
import * as tagRepository from '@/database/repositories/tagRepository';
import { applyImport } from '@/services/export/importService';
import { buildExportFile, productsToCsv } from '@/services/export/serializer';
import { validateImportPayload } from '@/services/export/validation';
import { createInitializedTestDb } from './helpers/testDb';
import type { ProductInput } from '@/types/product';

function input(overrides: Partial<ProductInput> = {}): ProductInput {
  return {
    barcode: null,
    name: 'Exportable',
    brand: 'Brand, Inc.',
    imageUrl: null,
    categoryId: null,
    location: 'Fridge',
    quantity: 2,
    unit: 'bottles',
    purchasePrice: 5.5,
    currency: 'USD',
    purchaseDate: '2026-08-10',
    expiryDate: '2026-08-20',
    notes: 'Say "hi"',
    ...overrides,
  };
}

async function populate(db: Db): Promise<void> {
  const id = await productRepository.createProduct(db, input());
  await tagRepository.setTagsForProduct(db, id, ['fresh']);
  await productRepository.consumeProduct(db, id, 1);
  await productRepository.wasteProduct(db, id, 1, 'Spoiled');
}

describe('export serialization', () => {
  it('builds a complete export file with metadata', async () => {
    const db = await createInitializedTestDb();
    await populate(db);
    const file = buildExportFile(await exportRepository.dumpAll(db), '1.0.0');
    expect(file.app).toBe('pantryguard');
    expect(file.schemaVersion).toBe(1);
    expect(file.data.products).toHaveLength(1);
    expect(file.data.consumption).toHaveLength(1);
    expect(file.data.waste).toHaveLength(1);
    expect(file.data.tags).toHaveLength(1);
    expect(file.data.productTags).toHaveLength(1);
  });

  it('serializes products to CSV with proper escaping', async () => {
    const db = await createInitializedTestDb();
    await populate(db);
    const dump = await exportRepository.dumpAll(db);
    const csv = productsToCsv(dump.products, dump.categories);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('id,barcode,name,brand');
    expect(lines[1]).toContain('"Brand, Inc."'); // comma escaped
    expect(lines[1]).toContain('"Say ""hi"""'); // quote escaped
  });
});

describe('import validation', () => {
  it('accepts a valid round-tripped export', async () => {
    const db = await createInitializedTestDb();
    await populate(db);
    const file = buildExportFile(await exportRepository.dumpAll(db), '1.0.0');
    const validation = validateImportPayload(JSON.parse(JSON.stringify(file)));
    expect(validation.ok).toBe(true);
    if (validation.ok) {
      expect(validation.summary.products).toBe(1);
      expect(validation.summary.consumption).toBe(1);
      expect(validation.summary.waste).toBe(1);
    }
  });

  it('rejects files that are not PantryGuard exports', () => {
    expect(validateImportPayload(null).ok).toBe(false);
    expect(validateImportPayload({ hello: 'world' }).ok).toBe(false);
    expect(validateImportPayload({ app: 'other-app', data: { products: [] } }).ok).toBe(false);
  });

  it('rejects newer schema versions with a readable message', () => {
    const result = validateImportPayload({ app: 'pantryguard', schemaVersion: 999, data: { products: [] } });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('999');
  });

  it('rejects products without names but keeps the file fixable', () => {
    const result = validateImportPayload({
      app: 'pantryguard',
      schemaVersion: 1,
      data: { products: [{ quantity: 2 }], categories: [], tags: [], productTags: [], consumption: [], waste: [] },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.includes('name'))).toBe(true);
  });

  it('normalizes broken-but-fixable records (dates, enums, numbers)', () => {
    const result = validateImportPayload({
      app: 'pantryguard',
      schemaVersion: 1,
      data: {
        products: [
          { id: 1, name: 'Fixable', quantity: -3, expiryDate: '20/08/2026', status: 'weird', purchasePrice: 'oops' },
        ],
        categories: [],
        tags: [],
        productTags: [],
        consumption: [],
        waste: [],
      },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      const p = result.file.data.products[0];
      expect(p.quantity).toBe(1); // clamped to default
      expect(p.expiryDate).toBeNull(); // invalid date dropped
      expect(p.status).toBe('active'); // unknown status reset
      expect(p.purchasePrice).toBeNull();
    }
  });
});

describe('import application', () => {
  it('imports products, history and tags with id remapping', async () => {
    const sourceDb = await createInitializedTestDb();
    await populate(sourceDb);
    const file = buildExportFile(await exportRepository.dumpAll(sourceDb), '1.0.0', '2026-08-15T00:00:00.000Z');

    const targetDb = await createInitializedTestDb();
    const result = await applyImport(targetDb, file);
    expect(result.importedProducts).toBe(1);
    expect(result.importedConsumption).toBe(1);
    expect(result.importedWaste).toBe(1);

    const page = await productRepository.listProducts(targetDb, {
      search: 'Exportable',
      location: null,
      status: null,
      categoryId: null,
      sort: 'expiry',
    }, 50, 0);
    expect(page.total).toBe(1);
    const product = page.items[0];
    expect(product.name).toBe('Exportable');
    expect(product.tags).toEqual([]); // list view does not join tags
    const details = await productRepository.getProductById(targetDb, product.id);
    expect(details?.tags).toEqual(['fresh']);
  });

  it('skips duplicates on a second import instead of duplicating rows', async () => {
    const sourceDb = await createInitializedTestDb();
    await populate(sourceDb);
    const file = buildExportFile(await exportRepository.dumpAll(sourceDb), '1.0.0');

    const targetDb = await createInitializedTestDb();
    const first = await applyImport(targetDb, file);
    const second = await applyImport(targetDb, file);
    expect(first.importedProducts).toBe(1);
    expect(second.importedProducts).toBe(0);
    expect(second.skippedProducts).toBe(1);

    const total = await targetDb.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM products WHERE name = 'Exportable'");
    expect(total?.n).toBe(1);
  });
});
