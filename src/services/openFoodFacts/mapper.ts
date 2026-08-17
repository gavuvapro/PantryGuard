/**
 * OpenFoodFactsProduct → ProductMapper → NormalizedProduct
 *
 * Defensive against every documented failure mode: missing fields, wrong types,
 * status != 1, non-object JSON. Never throws.
 */

import type { NormalizedProduct, NutritionInfo } from '@/types/api';
import type { OffApiResponse, OffNutriments, OffProduct } from '@/services/openFoodFacts/types';
import { nowIso } from '@/utils/dates';

function str(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function mapNutrition(nutriments: unknown): NutritionInfo | null {
  if (typeof nutriments !== 'object' || nutriments === null) return null;
  const n = nutriments as OffNutriments;
  const energyKcal = num(n['energy-kcal_100g'] ?? n.energy_kcal_100g ?? null);
  const info: NutritionInfo = {
    energyKcal,
    proteins: num(n.proteins_100g),
    carbohydrates: num(n.carbohydrates_100g),
    fat: num(n.fat_100g),
    sugars: num(n.sugars_100g),
    salt: num(n.salt_100g),
    per: '100g',
  };
  const anyValue = [info.energyKcal, info.proteins, info.carbohydrates, info.fat, info.sugars, info.salt].some(
    (v) => v !== null,
  );
  return anyValue ? info : null;
}

/** Returns null when the response does not describe a usable product. */
export function mapOffProduct(json: unknown, barcode: string): NormalizedProduct | null {
  if (typeof json !== 'object' || json === null) return null;
  const response = json as OffApiResponse;

  // OFF uses status 1 = found, 0 = not found. Missing status with a product object is tolerated.
  if (response.status !== undefined && response.status !== 1 && response.status !== '1') return null;
  if (typeof response.product !== 'object' || response.product === null) return null;

  const product = response.product as OffProduct;
  const name = str(product.product_name);
  const brand = str(product.brands);
  const imageUrl = str(product.image_url) ?? str(product.image_front_url) ?? str(product.image_front_small_url);
  const category = str(product.categories);

  // A "product" with neither name nor brand is not useful to the user.
  if (!name && !brand) return null;

  return {
    barcode,
    name,
    brand,
    imageUrl,
    category,
    ingredients: str(product.ingredients_text),
    servingSize: str(product.serving_size),
    packaging: str(product.packaging),
    nutrition: mapNutrition(product.nutriments),
    source: 'openfoodfacts',
    fetchedAt: nowIso(),
  };
}
