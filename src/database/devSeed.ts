/**
 * DEVELOPMENT-ONLY seed data.
 *
 * Exposed behind __DEV__ in Settings → Developer. It is never executed in
 * production builds (__DEV__ is false), so release databases never contain
 * fake products. Used to evaluate the app against realistic data quickly.
 */

import { dbEvents } from '@/database/events';
import type { Db } from '@/database/types';
import * as categoryRepository from '@/database/repositories/categoryRepository';
import * as productRepository from '@/database/repositories/productRepository';
import * as tagRepository from '@/database/repositories/tagRepository';
import { addDays, todayString } from '@/utils/dates';

const DEMO_PRODUCTS: {
  name: string;
  brand: string | null;
  category: string;
  location: string;
  quantity: number;
  unit: string;
  price: number | null;
  expiryInDays: number | null;
  tags: string[];
}[] = [
  { name: 'Whole Milk 1L', brand: 'Dev Dairy', category: 'Dairy', location: 'Fridge', quantity: 2, unit: 'bottles', price: 3.4, expiryInDays: 3, tags: ['organic'] },
  { name: 'Greek Yogurt 500g', brand: 'Dev Dairy', category: 'Dairy', location: 'Fridge', quantity: 1, unit: 'pieces', price: 2.8, expiryInDays: 6, tags: [] },
  { name: 'Chicken Breast 800g', brand: null, category: 'Meat', location: 'Fridge', quantity: 1, unit: 'packs', price: 7.9, expiryInDays: 1, tags: ['protein'] },
  { name: 'Spinach 200g', brand: null, category: 'Vegetables', location: 'Fridge', quantity: 1, unit: 'bags' as string, price: 1.6, expiryInDays: -1, tags: [] },
  { name: 'Bananas', brand: null, category: 'Fruits', location: 'Pantry', quantity: 6, unit: 'pieces', price: 1.2, expiryInDays: 4, tags: [] },
  { name: 'Orange Juice 1L', brand: 'Dev Drinks', category: 'Drinks', location: 'Fridge', quantity: 1, unit: 'bottles', price: 2.5, expiryInDays: 12, tags: [] },
  { name: 'Rice 2kg', brand: null, category: 'Grains', location: 'Pantry', quantity: 1, unit: 'bags' as string, price: 4.9, expiryInDays: 240, tags: ['staple'] },
  { name: 'Frozen Peas 1kg', brand: 'Dev Frost', category: 'Frozen', location: 'Freezer', quantity: 1, unit: 'bags' as string, price: 2.2, expiryInDays: 320, tags: [] },
  { name: 'Dish Soap', brand: 'Dev Home', category: 'Household', location: 'Pantry', quantity: 1, unit: 'bottles', price: 1.9, expiryInDays: null, tags: [] },
  { name: 'Chocolate Cookies', brand: 'Dev Snacks', category: 'Snacks', location: 'Pantry', quantity: 3, unit: 'packs', price: 2.1, expiryInDays: 0, tags: ['treats'] },
];

/** Only callable in development builds. */
export async function seedDemoData(db: Db): Promise<void> {
  if (!__DEV__) return;
  for (const demo of DEMO_PRODUCTS) {
    const categoryId = await categoryRepository.getOrCreateCategoryByName(db, demo.category);
    const id = await productRepository.createProduct(db, {
      barcode: null,
      name: demo.name,
      brand: demo.brand,
      imageUrl: null,
      categoryId,
      location: demo.location,
      quantity: demo.quantity,
      unit: demo.unit === 'bags' ? 'packs' : demo.unit,
      purchasePrice: demo.price,
      currency: 'USD',
      purchaseDate: addDays(todayString(), -7),
      expiryDate: demo.expiryInDays === null ? null : addDays(todayString(), demo.expiryInDays),
      notes: null,
    });
    if (demo.tags.length > 0) await tagRepository.setTagsForProduct(db, id, demo.tags);
  }
  dbEvents.emit();
}
