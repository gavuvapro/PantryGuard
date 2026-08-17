/**
 * Import payload validation (pure). Rejects malformed files with readable
 * errors and normalizes acceptable records so the importer never writes junk.
 */

import { EXPORT_SCHEMA_VERSION } from '@/constants/config';
import type { PantryExportData, PantryExportFile } from '@/services/export/serializer';
import type { ConsumptionRow, ProductRow, TagRow, WasteRow } from '@/types/product';
import { isValidDateString } from '@/utils/dates';

export interface ImportSummary {
  products: number;
  consumption: number;
  waste: number;
  tags: number;
  categories: number;
}

export type ImportValidation =
  | { ok: true; file: PantryExportFile; summary: ImportSummary }
  | { ok: false; errors: string[] };

const VALID_STATUSES = new Set(['active', 'consumed', 'wasted']);
const MAX_ERRORS = 8;

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim().length > 0 ? v.trim() : null;
}

function numOrNull(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  return null;
}

function dateOrNull(v: unknown): string | null {
  return typeof v === 'string' && isValidDateString(v) ? v : null;
}

function isoOrNow(v: unknown, fallbackIso: string): string {
  if (typeof v === 'string' && !Number.isNaN(new Date(v).getTime())) return v;
  return fallbackIso;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function validateProducts(raw: unknown, errors: string[]): ProductRow[] {
  if (!Array.isArray(raw)) {
    errors.push('products: expected an array');
    return [];
  }
  const out: ProductRow[] = [];
  raw.forEach((entry, index) => {
    if (errors.length >= MAX_ERRORS) return;
    if (!isRecord(entry)) {
      errors.push(`products[${index}]: not an object`);
      return;
    }
    const name = str(entry.name);
    if (!name) {
      errors.push(`products[${index}]: missing product name`);
      return;
    }
    const quantity = numOrNull(entry.quantity) ?? 1;
    const purchasePrice = numOrNull(entry.purchasePrice);
    const unitValue = numOrNull(entry.unitValue) ?? (purchasePrice !== null && quantity > 0 ? purchasePrice / quantity : null);
    out.push({
      id: typeof entry.id === 'number' ? entry.id : index + 1,
      barcode: str(entry.barcode),
      name,
      brand: str(entry.brand),
      imageUrl: str(entry.imageUrl),
      categoryId: typeof entry.categoryId === 'number' ? entry.categoryId : null,
      location: str(entry.location) ?? 'Pantry',
      quantity: quantity >= 0 ? quantity : 1,
      unit: str(entry.unit) ?? 'pieces',
      purchasePrice,
      unitValue,
      currency: str(entry.currency) ?? 'USD',
      purchaseDate: dateOrNull(entry.purchaseDate),
      expiryDate: dateOrNull(entry.expiryDate),
      openedDate: dateOrNull(entry.openedDate),
      consumedDate: dateOrNull(entry.consumedDate),
      status: VALID_STATUSES.has(entry.status as string) ? (entry.status as ProductRow['status']) : 'active',
      notes: str(entry.notes),
      createdAt: isoOrNow(entry.createdAt, new Date().toISOString()),
      updatedAt: isoOrNow(entry.updatedAt, new Date().toISOString()),
    });
  });
  return out;
}

function validateTags(raw: unknown): TagRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .map((entry, index) => ({
      id: typeof entry.id === 'number' ? entry.id : index + 1,
      name: str(entry.name) ?? '',
      createdAt: isoOrNow(entry.createdAt, new Date().toISOString()),
    }))
    .filter((t) => t.name.length > 0);
}

function validateEvents<T extends ConsumptionRow | WasteRow>(raw: unknown, kind: 'consumption' | 'waste'): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  raw.filter(isRecord).forEach((entry, index) => {
    const productId = typeof entry.productId === 'number' ? entry.productId : null;
    const productName = str(entry.productName);
    const quantity = numOrNull(entry.quantity);
    if (productId === null || !productName || quantity === null || quantity <= 0) return;
    const base = {
      id: typeof entry.id === 'number' ? entry.id : index + 1,
      productId,
      productName,
      quantity,
      value: numOrNull(entry.value),
    };
    if (kind === 'consumption') {
      out.push({
        ...base,
        consumedAt: isoOrNow(entry.consumedAt, new Date().toISOString()),
      } as T);
    } else {
      out.push({
        ...base,
        wastedAt: isoOrNow(entry.wastedAt, new Date().toISOString()),
        reason: str(entry.reason) ?? 'Other',
      } as T);
    }
  });
  return out;
}

export function validateImportPayload(raw: unknown): ImportValidation {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ['Not a PantryGuard export file (expected a JSON object).'] };
  if (raw.app !== 'pantryguard') {
    return { ok: false, errors: ['This file was not created by PantryGuard.'] };
  }
  const schemaVersion = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : null;
  if (schemaVersion === null) {
    errors.push('Missing schemaVersion.');
  } else if (schemaVersion > EXPORT_SCHEMA_VERSION) {
    return {
      ok: false,
      errors: [`This export uses schema v${schemaVersion}, which is newer than this app supports (v${EXPORT_SCHEMA_VERSION}). Update PantryGuard and try again.`],
    };
  }
  if (!isRecord(raw.data)) return { ok: false, errors: ['Missing export data section.'] };

  const data = raw.data;
  const products = validateProducts(data.products, errors);
  const tags = validateTags(data.tags);
  const consumption = validateEvents<ConsumptionRow>(data.consumption, 'consumption');
  const waste = validateEvents<WasteRow>(data.waste, 'waste');

  const categories = Array.isArray(data.categories)
    ? data.categories
        .filter(isRecord)
        .map((c, i) => ({
          id: typeof c.id === 'number' ? c.id : i + 1,
          name: str(c.name) ?? '',
          icon: str(c.icon) ?? 'pricetag-outline',
          createdAt: isoOrNow(c.createdAt, new Date().toISOString()),
        }))
        .filter((c) => c.name.length > 0)
    : [];

  const productTags = Array.isArray(data.productTags)
    ? data.productTags
        .filter(isRecord)
        .filter((pt) => typeof pt.productId === 'number' && typeof pt.tagId === 'number')
        .map((pt) => ({ productId: pt.productId as number, tagId: pt.tagId as number }))
    : [];

  if (errors.length > 0) return { ok: false, errors };

  const normalized: PantryExportData = { products, categories, tags, productTags, consumption, waste };
  return {
    ok: true,
    file: {
      app: 'pantryguard',
      schemaVersion: schemaVersion ?? EXPORT_SCHEMA_VERSION,
      appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : 'unknown',
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
      data: normalized,
    },
    summary: {
      products: products.length,
      consumption: consumption.length,
      waste: waste.length,
      tags: tags.length,
      categories: categories.length,
    },
  };
}
