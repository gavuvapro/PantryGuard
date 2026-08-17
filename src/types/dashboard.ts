/** Dashboard + analytics result shapes (computed from local database records). */

export interface DashboardStats {
  totalItems: number;
  expiringSoon: number;
  expired: number;
  fresh: number;
  /** Estimated value of active items expiring within the window or already expired. */
  valueAtRisk: number;
  /** Estimated total value of all active items. */
  totalValue: number;
}

export interface AnalyticsSummary {
  moneySaved: number; // value of consumption records
  moneyWasted: number; // value of waste records
  itemsConsumed: number; // total quantity consumed
  itemsWasted: number; // total quantity wasted
  /** 0..1 — share of tracked value that was wasted, or null when no data. */
  wasteRate: number | null;
}

export interface MonthlyPoint {
  month: string; // 'YYYY-MM'
  label: string; // 'Aug'
  saved: number;
  wasted: number;
}

export interface CategoryWastePoint {
  category: string;
  quantity: number;
  value: number;
}

export interface WastedProductPoint {
  productName: string;
  quantity: number;
  value: number;
}

export interface ExpiryPerformance {
  consumedItems: number;
  expiredUnusedItems: number;
  /** Share consumed of (consumed + expired-unused), or null when no data. */
  consumedShare: number | null;
}

export interface AnalyticsData {
  summary: AnalyticsSummary;
  monthly: MonthlyPoint[];
  wasteByCategory: CategoryWastePoint[];
  mostWasted: WastedProductPoint[];
  expiryPerformance: ExpiryPerformance;
}
