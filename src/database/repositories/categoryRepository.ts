import { dbEvents } from '@/database/events';
import type { Db } from '@/database/types';
import type { CategoryRow } from '@/types/product';
import { nowIso } from '@/utils/dates';

export async function getAllCategories(db: Db): Promise<CategoryRow[]> {
  return db.getAllAsync<CategoryRow>('SELECT * FROM categories ORDER BY name COLLATE NOCASE ASC');
}

/** Insert default categories once; safe to call on every boot (INSERT OR IGNORE). */
export async function seedDefaultCategories(
  db: Db,
  categories: readonly { name: string; icon: string }[],
  at: string = nowIso(),
): Promise<void> {
  for (const cat of categories) {
    await db.runAsync('INSERT OR IGNORE INTO categories (name, icon, createdAt) VALUES (?, ?, ?)', [
      cat.name,
      cat.icon,
      at,
    ]);
  }
}

export async function createCategory(db: Db, name: string, icon = 'pricetag-outline'): Promise<number> {
  const result = await db.runAsync('INSERT OR IGNORE INTO categories (name, icon, createdAt) VALUES (?, ?, ?)', [
    name.trim(),
    icon,
    nowIso(),
  ]);
  dbEvents.emit();
  if (result.changes > 0) return result.lastInsertRowId;
  const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM categories WHERE name = ?', [name.trim()]);
  return existing?.id ?? 0;
}

/** Find-or-create by name (used by import and Open Food Facts mapping). */
export async function getOrCreateCategoryByName(db: Db, name: string): Promise<number | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM categories WHERE name = ? COLLATE NOCASE',
    [trimmed],
  );
  if (existing) return existing.id;
  const id = await createCategory(db, trimmed);
  return id === 0 ? null : id;
}
