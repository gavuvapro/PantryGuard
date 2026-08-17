/**
 * Test database: sql.js (SQLite compiled to WASM) wrapped in the app's `Db`
 * interface, so repositories and migrations run against real SQLite in Jest.
 */

import path from 'path';
import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';

import { DEFAULT_CATEGORIES } from '@/constants/categories';
import { runMigrations } from '@/database/migrations';
import { seedDefaultCategories } from '@/database/repositories/categoryRepository';
import type { Db, SqlValue } from '@/database/types';

function rows<T>(db: SqlJsDatabase, sql: string, params: SqlValue[]): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params as (string | number | null)[]);
    const out: T[] = [];
    while (stmt.step()) out.push(stmt.getAsObject() as T);
    return out;
  } finally {
    stmt.free();
  }
}

export async function createTestDb(): Promise<Db> {
  const SQL = await initSqlJs({
    locateFile: (file: string) => path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', file),
  });
  const db = new SQL.Database();
  let transactionDepth = 0;

  return {
    async execAsync(sql: string): Promise<void> {
      db.exec(sql);
    },
    async runAsync(sql: string, params: SqlValue[] = []) {
      db.run(sql, params as (string | number | null)[]);
      const idRows = rows<{ id: number }>(db, 'SELECT last_insert_rowid() AS id', []);
      return { changes: db.getRowsModified(), lastInsertRowId: idRows[0]?.id ?? 0 };
    },
    async getAllAsync<T>(sql: string, params: SqlValue[] = []): Promise<T[]> {
      return rows<T>(db, sql, params);
    },
    async getFirstAsync<T>(sql: string, params: SqlValue[] = []): Promise<T | null> {
      const result = rows<T>(db, sql, params);
      return result.length > 0 ? result[0] : null;
    },
    async withTransactionAsync(fn: () => Promise<void>): Promise<void> {
      transactionDepth += 1;
      db.exec('BEGIN');
      try {
        await fn();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      } finally {
        transactionDepth -= 1;
      }
      if (transactionDepth !== 0) throw new Error('Unbalanced test transaction');
    },
  };
}

/** Runs migrations + default category seeding, exactly like app startup. */
export async function createInitializedTestDb(): Promise<Db> {
  const db = await createTestDb();
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await runMigrations(db);
  await seedDefaultCategories(db, DEFAULT_CATEGORIES, '2026-08-01T09:00:00.000Z');
  return db;
}
