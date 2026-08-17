/** Full-table dumps for data export / import. */

import type { Db } from '@/database/types';
import type {
  CategoryRow,
  ConsumptionRow,
  ProductRow,
  ProductTagRow,
  TagRow,
  WasteRow,
} from '@/types/product';

export interface PantryDump {
  products: ProductRow[];
  categories: CategoryRow[];
  tags: TagRow[];
  productTags: ProductTagRow[];
  consumption: ConsumptionRow[];
  waste: WasteRow[];
}

export async function dumpAll(db: Db): Promise<PantryDump> {
  const [products, categories, tags, productTags, consumption, waste] = await Promise.all([
    db.getAllAsync<ProductRow>('SELECT * FROM products ORDER BY id'),
    db.getAllAsync<CategoryRow>('SELECT * FROM categories ORDER BY id'),
    db.getAllAsync<TagRow>('SELECT * FROM tags ORDER BY id'),
    db.getAllAsync<ProductTagRow>('SELECT * FROM product_tags ORDER BY productId, tagId'),
    db.getAllAsync<ConsumptionRow>('SELECT * FROM consumption ORDER BY id'),
    db.getAllAsync<WasteRow>('SELECT * FROM waste ORDER BY id'),
  ]);
  return { products, categories, tags, productTags, consumption, waste };
}
