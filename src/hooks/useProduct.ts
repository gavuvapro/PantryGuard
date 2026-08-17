/** Single product hook (auto-refreshes on any db change). */

import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/database/dbContext';
import * as productRepository from '@/database/repositories/productRepository';
import { useDbRefresh } from '@/hooks/useDbRefresh';
import type { PantryProduct } from '@/types/product';

export function useProduct(id: number): {
  product: PantryProduct | null;
  loading: boolean;
  notFound: boolean;
  refresh: () => void;
} {
  const db = useDb();
  const tick = useDbRefresh();
  const [product, setProduct] = useState<PantryProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    try {
      const found = await productRepository.getProductById(db, id);
      setProduct(found);
      setNotFound(found === null);
    } catch {
      setNotFound(false);
    } finally {
      setLoading(false);
    }
  }, [db, id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() awaits IO before setting state
    void load();
  }, [load, tick]);

  return { product, loading, notFound, refresh: () => void load() };
}
