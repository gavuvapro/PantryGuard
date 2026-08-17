import { dbEvents } from '@/database/events';
import type { Db } from '@/database/types';
import type { TagRow } from '@/types/product';
import { nowIso } from '@/utils/dates';

export async function getAllTags(db: Db): Promise<TagRow[]> {
  return db.getAllAsync<TagRow>('SELECT * FROM tags ORDER BY name COLLATE NOCASE ASC');
}

export async function getOrCreateTag(db: Db, name: string, emit = false): Promise<number> {
  const trimmed = name.trim();
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM tags WHERE name = ? COLLATE NOCASE', [
    trimmed,
  ]);
  if (existing) return existing.id;
  const result = await db.runAsync('INSERT INTO tags (name, createdAt) VALUES (?, ?)', [trimmed, nowIso()]);
  if (emit) dbEvents.emit();
  return result.lastInsertRowId;
}

export async function getTagNamesForProduct(db: Db, productId: number): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    `SELECT t.name FROM tags t
     JOIN product_tags pt ON pt.tagId = t.id
     WHERE pt.productId = ?
     ORDER BY t.name COLLATE NOCASE`,
    [productId],
  );
  return rows.map((r) => r.name);
}

/** Replace the full tag set of a product with the given names (deduped, trimmed). */
export async function setTagsForProduct(db: Db, productId: number, names: string[]): Promise<void> {
  const unique = [...new Set(names.map((n) => n.trim()).filter((n) => n.length > 0))];
  await db.runAsync('DELETE FROM product_tags WHERE productId = ?', [productId]);
  for (const name of unique) {
    const tagId = await getOrCreateTag(db, name);
    await db.runAsync('INSERT OR IGNORE INTO product_tags (productId, tagId) VALUES (?, ?)', [productId, tagId]);
  }
  dbEvents.emit();
}

export async function getTagIdsForProduct(db: Db, productId: number): Promise<number[]> {
  const rows = await db.getAllAsync<{ tagId: number }>('SELECT tagId FROM product_tags WHERE productId = ?', [
    productId,
  ]);
  return rows.map((r) => r.tagId);
}

/** Restore explicit tag links (used by undo-delete / import). */
export async function linkTags(db: Db, productId: number, tagIds: number[]): Promise<void> {
  for (const tagId of tagIds) {
    await db.runAsync('INSERT OR IGNORE INTO product_tags (productId, tagId) VALUES (?, ?)', [productId, tagId]);
  }
}

/** Remove tags that no product references (housekeeping after deletes). */
export async function pruneUnusedTags(db: Db): Promise<void> {
  await db.runAsync(
    'DELETE FROM tags WHERE NOT EXISTS (SELECT 1 FROM product_tags pt WHERE pt.tagId = tags.id)',
  );
}
