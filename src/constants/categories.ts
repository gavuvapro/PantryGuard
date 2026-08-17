import type { CategoryRow } from '@/types/product';

/** Default categories seeded on first launch. Icons are Ionicons names. */
export const DEFAULT_CATEGORIES: readonly Pick<CategoryRow, 'name' | 'icon'>[] = [
  { name: 'Dairy', icon: 'water-outline' },
  { name: 'Meat', icon: 'restaurant-outline' },
  { name: 'Vegetables', icon: 'leaf-outline' },
  { name: 'Fruits', icon: 'nutrition-outline' },
  { name: 'Drinks', icon: 'beer-outline' },
  { name: 'Snacks', icon: 'fast-food-outline' },
  { name: 'Grains', icon: 'grid-outline' },
  { name: 'Frozen', icon: 'snow-outline' },
  { name: 'Household', icon: 'home-outline' },
  { name: 'Other', icon: 'cube-outline' },
];

/**
 * Maps an Open Food Facts category string to one of our default category names.
 * Pure & defensive — unknown input maps to 'Other'.
 */
export function mapOffCategoryToLocal(offCategory: string | null | undefined): string {
  if (!offCategory) return 'Other';
  const c = offCategory.toLowerCase();
  if (/(milk|cheese|yogurt|yoghurt|dairy|butter|cream)/.test(c)) return 'Dairy';
  if (/(meat|beef|chicken|pork|fish|sausage|ham|bacon)/.test(c)) return 'Meat';
  if (/(vegetable|salad|tomato|potato|onion|carrot|greens)/.test(c)) return 'Vegetables';
  if (/(fruit|apple|banana|orange|berry|berries)/.test(c)) return 'Fruits';
  if (/(beverage|drink|juice|soda|water|cola|tea|coffee)/.test(c)) return 'Drinks';
  if (/(snack|chip|chocolate|candy|cookie|biscuit|crisp)/.test(c)) return 'Snacks';
  if (/(grain|rice|pasta|cereal|bread|flour|oat|baking)/.test(c)) return 'Grains';
  if (/(frozen|ice-cream|ice cream)/.test(c)) return 'Frozen';
  if (/(household|cleaning|hygiene|cosmetic|paper)/.test(c)) return 'Household';
  return 'Other';
}
