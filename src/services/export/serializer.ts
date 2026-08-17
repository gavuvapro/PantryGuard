/**
 * Export payload construction + CSV serialization (pure, testable).
 */

import { EXPORT_SCHEMA_VERSION } from '@/constants/config';
import type { PantryDump } from '@/database/repositories/exportRepository';
import type { CategoryRow, ConsumptionRow, ProductRow, ProductTagRow, TagRow, WasteRow } from '@/types/product';
import { nowIso } from '@/utils/dates';

export interface PantryExportData {
  products: ProductRow[];
  categories: CategoryRow[];
  tags: TagRow[];
  productTags: ProductTagRow[];
  consumption: ConsumptionRow[];
  waste: WasteRow[];
}

export interface PantryExportFile {
  app: 'pantryguard';
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  data: PantryExportData;
}

export function buildExportFile(dump: PantryDump, appVersion: string, at: string = nowIso()): PantryExportFile {
  return {
    app: 'pantryguard',
    schemaVersion: EXPORT_SCHEMA_VERSION,
    appVersion,
    exportedAt: at,
    data: {
      products: dump.products,
      categories: dump.categories,
      tags: dump.tags,
      productTags: dump.productTags,
      consumption: dump.consumption,
      waste: dump.waste,
    },
  };
}

function csvCell(value: string | number | null): string {
  if (value === null) return '';
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

const CSV_HEADER = [
  'id',
  'barcode',
  'name',
  'brand',
  'category',
  'location',
  'quantity',
  'unit',
  'purchasePrice',
  'currency',
  'purchaseDate',
  'expiryDate',
  'status',
  'notes',
  'createdAt',
] as const;

export function productsToCsv(products: ProductRow[], categories: CategoryRow[]): string {
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const lines = [CSV_HEADER.join(',')];
  for (const p of products) {
    lines.push(
      [
        p.id,
        p.barcode,
        p.name,
        p.brand,
        p.categoryId === null ? null : (categoryNameById.get(p.categoryId) ?? null),
        p.location,
        p.quantity,
        p.unit,
        p.purchasePrice,
        p.currency,
        p.purchaseDate,
        p.expiryDate,
        p.status,
        p.notes,
        p.createdAt,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}
