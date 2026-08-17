/**
 * Import application: merges a validated export file into the live database.
 *  - categories/tags matched by name (IDs remapped)
 *  - products skipped when they look like duplicates of existing rows
 *  - consumption/waste history remapped onto the (new or existing) product ids
 */

import { dbEvents } from '@/database/events';
import type { Db } from '@/database/types';
import * as categoryRepository from '@/database/repositories/categoryRepository';
import type { PantryExportFile } from '@/services/export/serializer';
import { nowIso } from '@/utils/dates';

export interface ImportResult {
  importedProducts: number;
  skippedProducts: number;
  importedConsumption: number;
  importedWaste: number;
}

function computeUnitValue(price: number | null, quantity: number): number | null {
  if (price === null || quantity <= 0) return null;
  return price / quantity;
}

export async function applyImport(db: Db, file: PantryExportFile): Promise<ImportResult> {
  const result: ImportResult = { importedProducts: 0, skippedProducts: 0, importedConsumption: 0, importedWaste: 0 };

  const categoryIdMap = new Map<number, number>();
  const tagIdMap = new Map<number, number>();
  const productIdMap = new Map<number, number>();

  await db.withTransactionAsync(async () => {
    for (const category of file.data.categories) {
      const id = await categoryRepository.getOrCreateCategoryByName(db, category.name);
      if (id !== null) categoryIdMap.set(category.id, id);
    }

    for (const tag of file.data.tags) {
      const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM tags WHERE name = ? COLLATE NOCASE', [
        tag.name,
      ]);
      if (existing) {
        tagIdMap.set(tag.id, existing.id);
      } else {
        const inserted = await db.runAsync('INSERT INTO tags (name, createdAt) VALUES (?, ?)', [tag.name, nowIso()]);
        tagIdMap.set(tag.id, inserted.lastInsertRowId);
      }
    }

    for (const product of file.data.products) {
      // Duplicate detection: same barcode (+expiry) or same name+expiry+purchase date.
      let duplicateId: number | null = null;
      if (product.barcode) {
        const existing = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM products WHERE barcode = ? AND name = ? AND (expiryDate IS ? OR expiryDate = ?)',
          [product.barcode, product.name, product.expiryDate, product.expiryDate],
        );
        duplicateId = existing?.id ?? null;
      }
      if (duplicateId === null && !product.barcode) {
        const existing = await db.getFirstAsync<{ id: number }>(
          'SELECT id FROM products WHERE barcode IS NULL AND name = ? AND (expiryDate IS ? OR expiryDate = ?) AND (purchaseDate IS ? OR purchaseDate = ?)',
          [product.name, product.expiryDate, product.expiryDate, product.purchaseDate, product.purchaseDate],
        );
        duplicateId = existing?.id ?? null;
      }

      if (duplicateId !== null) {
        productIdMap.set(product.id, duplicateId);
        result.skippedProducts += 1;
        continue;
      }

      const mappedCategoryId =
        product.categoryId !== null ? (categoryIdMap.get(product.categoryId) ?? null) : null;
      const inserted = await db.runAsync(
        `INSERT INTO products (
          barcode, name, brand, imageUrl, categoryId, location, quantity, unit,
          purchasePrice, unitValue, currency, purchaseDate, expiryDate, openedDate, consumedDate,
          status, notes, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          product.barcode,
          product.name,
          product.brand,
          product.imageUrl,
          mappedCategoryId,
          product.location,
          product.quantity,
          product.unit,
          product.purchasePrice,
          computeUnitValue(product.purchasePrice, product.quantity),
          product.currency,
          product.purchaseDate,
          product.expiryDate,
          product.openedDate,
          product.consumedDate,
          product.status,
          product.notes,
          product.createdAt,
          nowIso(),
        ],
      );
      productIdMap.set(product.id, inserted.lastInsertRowId);
      result.importedProducts += 1;
    }

    for (const link of file.data.productTags) {
      const newProductId = productIdMap.get(link.productId);
      const newTagId = tagIdMap.get(link.tagId);
      if (newProductId && newTagId) {
        await db.runAsync('INSERT OR IGNORE INTO product_tags (productId, tagId) VALUES (?, ?)', [
          newProductId,
          newTagId,
        ]);
      }
    }

    for (const c of file.data.consumption) {
      const newProductId = productIdMap.get(c.productId);
      if (!newProductId) continue;
      await db.runAsync(
        'INSERT INTO consumption (productId, productName, quantity, consumedAt, value) VALUES (?, ?, ?, ?, ?)',
        [newProductId, c.productName, c.quantity, c.consumedAt, c.value],
      );
      result.importedConsumption += 1;
    }

    for (const w of file.data.waste) {
      const newProductId = productIdMap.get(w.productId);
      if (!newProductId) continue;
      await db.runAsync(
        'INSERT INTO waste (productId, productName, quantity, wastedAt, reason, value) VALUES (?, ?, ?, ?, ?, ?)',
        [newProductId, w.productName, w.quantity, w.wastedAt, w.reason, w.value],
      );
      result.importedWaste += 1;
    }
  });

  dbEvents.emit();
  return result;
}
