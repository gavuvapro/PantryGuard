/** Local cache of normalized Open Food Facts lookups (offline barcode support). */

import type { Db } from '@/database/types';
import type { CachedProductRow } from '@/types/product';
import type { NormalizedProduct, NutritionInfo } from '@/types/api';
import { nowIso } from '@/utils/dates';

export interface ProductCachePort {
  get(barcode: string): Promise<NormalizedProduct | null>;
  set(barcode: string, product: NormalizedProduct): Promise<void>;
}

function normalizeParsed(payload: unknown, barcode: string): NormalizedProduct | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const p = payload as Record<string, unknown>;
  if (typeof p.barcode !== 'string') return null;
  const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
  let nutrition: NutritionInfo | null = null;
  if (typeof p.nutrition === 'object' && p.nutrition !== null) {
    const n = p.nutrition as Record<string, unknown>;
    const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    nutrition = {
      energyKcal: num(n.energyKcal),
      proteins: num(n.proteins),
      carbohydrates: num(n.carbohydrates),
      fat: num(n.fat),
      sugars: num(n.sugars),
      salt: num(n.salt),
      per: typeof n.per === 'string' ? n.per : '100g',
    };
  }
  return {
    barcode: str(p.barcode) ?? barcode,
    name: str(p.name),
    brand: str(p.brand),
    imageUrl: str(p.imageUrl),
    category: str(p.category),
    ingredients: str(p.ingredients),
    servingSize: str(p.servingSize),
    packaging: str(p.packaging),
    nutrition,
    source: p.source === 'manual' ? 'manual' : 'openfoodfacts',
    fetchedAt: str(p.fetchedAt) ?? nowIso(),
  };
}

export function createProductCache(db: Db): ProductCachePort {
  return {
    async get(barcode: string): Promise<NormalizedProduct | null> {
      const row = await db.getFirstAsync<CachedProductRow>(
        'SELECT * FROM product_cache WHERE barcode = ?',
        [barcode],
      );
      if (!row) return null;
      try {
        return normalizeParsed(JSON.parse(row.payload), barcode);
      } catch {
        return null; // corrupt cache entry behaves as a miss, never a crash
      }
    },
    async set(barcode: string, product: NormalizedProduct): Promise<void> {
      await db.runAsync(
        'INSERT INTO product_cache (barcode, payload, cachedAt) VALUES (?, ?, ?) ON CONFLICT(barcode) DO UPDATE SET payload = excluded.payload, cachedAt = excluded.cachedAt',
        [barcode, JSON.stringify(product), nowIso()],
      );
    },
  };
}
