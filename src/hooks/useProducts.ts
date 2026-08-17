/** Paginated, filtered pantry list hook. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useDb } from '@/database/dbContext';
import * as productRepository from '@/database/repositories/productRepository';
import { useDbRefresh } from '@/hooks/useDbRefresh';
import type { PantryProduct, ProductFilter } from '@/types/product';

interface UseProductsResult {
  items: PantryProduct[];
  total: number;
  loading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  refresh: () => void;
}

function filterKey(filter: ProductFilter): string {
  return JSON.stringify(filter);
}

export function useProducts(filter: ProductFilter, pageSize = 50): UseProductsResult {
  const db = useDb();
  const tick = useDbRefresh();
  const [items, setItems] = useState<PantryProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  const key = useMemo(() => filterKey(filter), [filter]);

  const runLoad = useCallback(
    async (offset: number, append: boolean) => {
      const id = ++requestId.current;
      if (!append) setLoading(true);
      else setLoadingMore(true);
      try {
        const page = await productRepository.listProducts(db, JSON.parse(key) as ProductFilter, pageSize, offset);
        if (requestId.current !== id) return; // a newer request superseded this one
        setItems((prev) => (append ? [...prev, ...page.items] : page.items));
        setTotal(page.total);
        setError(null);
      } catch {
        if (requestId.current === id) setError('Something went wrong. Your pantry data is still safe.');
      } finally {
        if (requestId.current === id) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [db, key, pageSize],
  );

  useEffect(() => {
    requestId.current += 1;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- runLoad() awaits IO before setting state
    void runLoad(0, false);
  }, [runLoad, tick]);

  const loadMore = useCallback(() => {
    if (loading || loadingMore || items.length >= total) return;
    void runLoad(items.length, true);
  }, [items.length, total, loading, loadingMore, runLoad]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void runLoad(0, false).finally(() => setRefreshing(false));
  }, [runLoad]);

  return { items, total, loading, loadingMore, refreshing, error, hasMore: items.length < total, loadMore, refresh };
}
