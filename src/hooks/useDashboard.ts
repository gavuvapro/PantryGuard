/** Home dashboard data hook — all values computed from the local database. */

import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/database/dbContext';
import * as productRepository from '@/database/repositories/productRepository';
import { useDbRefresh } from '@/hooks/useDbRefresh';
import type { DashboardStats } from '@/types/dashboard';
import type { PantryProduct, RecentActivityItem } from '@/types/product';

interface DashboardData {
  stats: DashboardStats;
  expiring: PantryProduct[];
  activity: RecentActivityItem[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => void;
}

const EMPTY_STATS: DashboardStats = {
  totalItems: 0,
  expiringSoon: 0,
  expired: 0,
  fresh: 0,
  valueAtRisk: 0,
  totalValue: 0,
};

export function useDashboard(): DashboardData {
  const db = useDb();
  const tick = useDbRefresh();
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [expiring, setExpiring] = useState<PantryProduct[]>([]);
  const [activity, setActivity] = useState<RecentActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [statsResult, expiringResult, activityResult] = await Promise.all([
        productRepository.getDashboardStats(db),
        productRepository.getExpiringSoonProducts(db, 6),
        productRepository.getRecentActivity(db, 8),
      ]);
      setStats(statsResult);
      setExpiring(expiringResult);
      setActivity(activityResult);
      setError(null);
    } catch {
      setError('Something went wrong. Your pantry data is still safe.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [db]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() awaits IO before setting state
    void load();
  }, [load, tick]);

  return {
    stats,
    expiring,
    activity,
    loading,
    refreshing,
    error,
    refresh: () => {
      setRefreshing(true);
      void load();
    },
  };
}
