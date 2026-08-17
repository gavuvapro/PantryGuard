/**
 * Internal representation of product data from an external provider.
 * Raw Open Food Facts types never leak outside services/openFoodFacts.
 */

export interface NutritionInfo {
  energyKcal: number | null;
  proteins: number | null;
  carbohydrates: number | null;
  fat: number | null;
  sugars: number | null;
  salt: number | null;
  /** Reference amount, e.g. '100g' */
  per: string;
}

export interface NormalizedProduct {
  barcode: string;
  name: string | null;
  brand: string | null;
  imageUrl: string | null;
  category: string | null;
  ingredients: string | null;
  servingSize: string | null;
  packaging: string | null;
  nutrition: NutritionInfo | null;
  source: 'openfoodfacts' | 'manual';
  fetchedAt: string; // ISO
}

export type ProductLookupResult =
  | { kind: 'found'; product: NormalizedProduct; fromCache: boolean }
  | { kind: 'not-found'; barcode: string }
  | { kind: 'offline'; barcode: string }
  | { kind: 'error'; barcode: string; message: string };

export interface ProductDataProvider {
  getProductByBarcode(barcode: string): Promise<ProductLookupResult>;
}
