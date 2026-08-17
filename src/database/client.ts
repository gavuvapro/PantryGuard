/**
 * expo-sqlite implementation of the Db interface + app-wide singleton.
 */

import * as SQLite from 'expo-sqlite';

import { DEFAULT_CATEGORIES } from '@/constants/categories';
import { runMigrations } from '@/database/migrations';
import type { Db, SqlRunResult, SqlValue } from '@/database/types';
import * as categoryRepository from '@/database/repositories/categoryRepository';
import { nowIso } from '@/utils/dates';

function adapt(native: SQLite.SQLiteDatabase): Db {
  return {
    execAsync: (sql) => native.execAsync(sql),
    runAsync: (sql: string, params: SqlValue[] = []): Promise<SqlRunResult> =>
      native.runAsync(sql, params),
    getAllAsync: <T>(sql: string, params: SqlValue[] = []): Promise<T[]> =>
      native.getAllAsync<T>(sql, params),
    getFirstAsync: <T>(sql: string, params: SqlValue[] = []): Promise<T | null> =>
      native.getFirstAsync<T>(sql, params),
    withTransactionAsync: (fn) => native.withTransactionAsync(fn),
  };
}

export async function initializeDatabase(db: Db): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await runMigrations(db);
  await categoryRepository.seedDefaultCategories(db, DEFAULT_CATEGORIES, nowIso());
}

let dbInstance: Db | null = null;
let opening: Promise<Db> | null = null;

/** App-wide database singleton (opened + migrated exactly once). */
export async function getDb(): Promise<Db> {
  if (dbInstance) return dbInstance;
  if (!opening) {
    opening = (async () => {
      const native = await SQLite.openDatabaseAsync('pantryguard.db');
      const db = adapt(native);
      await initializeDatabase(db);
      dbInstance = db;
      return db;
    })();
  }
  const db = await opening;
  return db;
}
