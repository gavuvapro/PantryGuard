import { MIGRATIONS, runMigrations } from '@/database/migrations';
import { createInitializedTestDb, createTestDb } from '../helpers/testDb';

describe('database migrations', () => {
  it('applies all migrations in order and records the version', async () => {
    const db = await createTestDb();
    const version = await runMigrations(db);
    expect(version).toBe(Math.max(...MIGRATIONS.map((m) => m.version)));

    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(row?.user_version).toBe(version);

    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    );
    const names = tables.map((t) => t.name);
    for (const expected of ['products', 'categories', 'tags', 'product_tags', 'consumption', 'waste', 'notifications', 'settings', 'product_cache']) {
      expect(names).toContain(expected);
    }
  });

  it('is idempotent (re-running preserves data)', async () => {
    const db = await createInitializedTestDb();
    await db.runAsync("INSERT INTO products (name, createdAt, updatedAt) VALUES ('KeepMe', '2026-08-15', '2026-08-15')");
    const again = await runMigrations(db);
    expect(again).toBe(Math.max(...MIGRATIONS.map((m) => m.version)));
    const kept = await db.getFirstAsync<{ name: string }>('SELECT name FROM products WHERE name = ?', ['KeepMe']);
    expect(kept?.name).toBe('KeepMe');
  });

  it('applies only pending migrations on upgrade (v1 → v2 non-destructive)', async () => {
    const db = await createTestDb();
    // Simulate a legacy install at v1.
    await runMigrations(db, MIGRATIONS.filter((m) => m.version === 1));
    await db.runAsync("INSERT INTO products (name, createdAt, updatedAt) VALUES ('LegacyItem', '2026-01-01', '2026-01-01')");
    const v1 = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(v1?.user_version).toBe(1);

    // Upgrade to latest: product_cache table appears, data intact.
    const finalVersion = await runMigrations(db);
    expect(finalVersion).toBe(2);
    await db.runAsync("INSERT INTO product_cache (barcode, payload, cachedAt) VALUES ('1', '{}', '2026-01-01')");
    const cached = await db.getAllAsync('SELECT * FROM product_cache');
    expect(cached).toHaveLength(1);
    const legacy = await db.getFirstAsync<{ name: string }>('SELECT name FROM products WHERE name = ?', ['LegacyItem']);
    expect(legacy?.name).toBe('LegacyItem');
  });
});
