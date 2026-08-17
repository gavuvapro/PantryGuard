/**
 * Core domain types for PantryGuard.
 *
 * Row types mirror the SQLite schema exactly. Domain types (e.g. PantryProduct)
 * extend rows with computed fields. Computed status is NEVER persisted — it is
 * derived from (storedStatus, expiryDate, consumed/wasted events) so it can
 * never go stale.
 */

export type StoredStatus = 'active' | 'consumed' | 'wasted';

export type ProductStatus = 'fresh' | 'expiring-soon' | 'expired' | 'consumed' | 'wasted';

export type SortOption = 'expiry' | 'recent' | 'name' | 'price';

export interface ProductRow {
  id: number;
  barcode: string | null;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  categoryId: number | null;
  location: string;
  quantity: number;
  unit: string;
  purchasePrice: number | null;
  /** Derived: purchasePrice / quantity at write time. Used for exact consume/waste value math. */
  unitValue: number | null;
  currency: string;
  purchaseDate: string | null; // 'YYYY-MM-DD'
  expiryDate: string | null; // 'YYYY-MM-DD'
  openedDate: string | null;
  consumedDate: string | null;
  status: StoredStatus;
  notes: string | null;
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export interface CategoryRow {
  id: number;
  name: string;
  icon: string;
  createdAt: string;
}

export interface TagRow {
  id: number;
  name: string;
  createdAt: string;
}

export interface ProductTagRow {
  productId: number;
  tagId: number;
}

export interface ConsumptionRow {
  id: number;
  productId: number;
  productName: string; // denormalized so history survives product deletion
  quantity: number;
  consumedAt: string; // ISO timestamp
  value: number | null;
}

export interface WasteRow {
  id: number;
  productId: number;
  productName: string; // denormalized so history survives product deletion
  quantity: number;
  wastedAt: string; // ISO timestamp
  reason: string;
  value: number | null;
}

export interface NotificationRow {
  id: number;
  productId: number;
  notificationType: string; // 'reminder' | 'expiry-day'
  scheduledFor: string; // ISO timestamp of trigger
  notificationIdentifier: string; // OS notification id
  status: string; // 'scheduled' | 'cancelled'
  createdAt: string;
}

export interface CachedProductRow {
  barcode: string;
  payload: string; // JSON NormalizedProduct
  cachedAt: string;
}

export interface SettingRow {
  key: string;
  value: string;
}

/** Product with joined/computed display fields. */
export interface PantryProduct extends ProductRow {
  categoryName: string | null;
  statusComputed: ProductStatus;
  daysUntilExpiry: number | null;
  tags: string[];
}

/** Fields the user can edit when creating/updating a product. */
export interface ProductInput {
  barcode: string | null;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  categoryId: number | null;
  location: string;
  quantity: number;
  unit: string;
  purchasePrice: number | null;
  currency: string;
  purchaseDate: string | null;
  expiryDate: string | null;
  notes: string | null;
}

export interface ProductFilter {
  search: string;
  location: string | null; // null = all
  status: ProductStatus | null; // null = all
  categoryId: number | null; // null = all
  sort: SortOption;
}

export const DEFAULT_FILTER: ProductFilter = {
  search: '',
  location: null,
  status: null,
  categoryId: null,
  sort: 'expiry',
};

export interface ProductPage {
  items: PantryProduct[];
  total: number;
}

export interface RecentActivityItem {
  kind: 'added' | 'consumed' | 'wasted';
  name: string;
  at: string; // ISO
  quantity: number | null;
  unit: string | null;
  value: number | null;
}
