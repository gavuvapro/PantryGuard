/**
 * Versioned, non-destructive database migrations.
 *
 * Migrations run in order against PRAGMA user_version. Adding a migration never
 * touches existing user data; normal upgrades preserve everything.
 */

import type { Db } from '@/database/types';

export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial-schema',
    statements: [
      `CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        icon TEXT NOT NULL DEFAULT 'cube-outline',
        createdAt TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        barcode TEXT,
        name TEXT NOT NULL,
        brand TEXT,
        imageUrl TEXT,
        categoryId INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        location TEXT NOT NULL DEFAULT 'Pantry',
        quantity REAL NOT NULL DEFAULT 1,
        unit TEXT NOT NULL DEFAULT 'pieces',
        purchasePrice REAL,
        unitValue REAL,
        currency TEXT NOT NULL DEFAULT 'USD',
        purchaseDate TEXT,
        expiryDate TEXT,
        openedDate TEXT,
        consumedDate TEXT,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','consumed','wasted')),
        notes TEXT,
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_products_status ON products(status)`,
      `CREATE INDEX IF NOT EXISTS idx_products_expiry ON products(expiryDate)`,
      `CREATE INDEX IF NOT EXISTS idx_products_name ON products(name)`,
      `CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode)`,
      `CREATE INDEX IF NOT EXISTS idx_products_category ON products(categoryId)`,
      `CREATE TABLE IF NOT EXISTS tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE,
        createdAt TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS product_tags (
        productId INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        tagId INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (productId, tagId)
      )`,
      `CREATE TABLE IF NOT EXISTS consumption (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        productId INTEGER NOT NULL,
        productName TEXT NOT NULL,
        quantity REAL NOT NULL,
        consumedAt TEXT NOT NULL,
        value REAL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_consumption_product ON consumption(productId)`,
      `CREATE INDEX IF NOT EXISTS idx_consumption_at ON consumption(consumedAt)`,
      `CREATE TABLE IF NOT EXISTS waste (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        productId INTEGER NOT NULL,
        productName TEXT NOT NULL,
        quantity REAL NOT NULL,
        wastedAt TEXT NOT NULL,
        reason TEXT NOT NULL DEFAULT 'Other',
        value REAL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_waste_product ON waste(productId)`,
      `CREATE INDEX IF NOT EXISTS idx_waste_at ON waste(wastedAt)`,
      `CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        productId INTEGER NOT NULL,
        notificationType TEXT NOT NULL,
        scheduledFor TEXT NOT NULL,
        notificationIdentifier TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'scheduled',
        createdAt TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_notifications_product ON notifications(productId)`,
      `CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
    ],
  },
  {
    version: 2,
    name: 'product-cache',
    statements: [
      `CREATE TABLE IF NOT EXISTS product_cache (
        barcode TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        cachedAt TEXT NOT NULL
      )`,
    ],
  },
];

export async function runMigrations(db: Db, migrations: Migration[] = MIGRATIONS): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let current = row?.user_version ?? 0;
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  for (const migration of sorted) {
    if (migration.version <= current) continue;
    await db.withTransactionAsync(async () => {
      for (const statement of migration.statements) {
        await db.execAsync(statement);
      }
    });
    await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    current = migration.version;
  }
  return current;
}
