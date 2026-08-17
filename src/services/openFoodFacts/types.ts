/**
 * Raw Open Food Facts response shapes — used ONLY inside this module.
 * The rest of the app consumes NormalizedProduct from '@/types/api'.
 */

export interface OffNutriments {
  'energy-kcal_100g'?: unknown;
  energy_kcal_100g?: unknown;
  proteins_100g?: unknown;
  carbohydrates_100g?: unknown;
  fat_100g?: unknown;
  sugars_100g?: unknown;
  salt_100g?: unknown;
  [key: string]: unknown;
}

export interface OffProduct {
  product_name?: unknown;
  brands?: unknown;
  image_url?: unknown;
  image_front_url?: unknown;
  image_front_small_url?: unknown;
  categories?: unknown;
  ingredients_text?: unknown;
  serving_size?: unknown;
  packaging?: unknown;
  nutriments?: OffNutriments | unknown;
  [key: string]: unknown;
}

export interface OffApiResponse {
  status?: unknown;
  code?: unknown;
  product?: unknown;
}
