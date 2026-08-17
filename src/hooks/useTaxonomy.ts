/** Categories + tags hook (shared by filters, forms, analytics). */

import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/database/dbContext';
import * as categoryRepository from '@/database/repositories/categoryRepository';
import * as tagRepository from '@/database/repositories/tagRepository';
import { useDbRefresh } from '@/hooks/useDbRefresh';
import type { CategoryRow, TagRow } from '@/types/product';

export function useTaxonomy(): { categories: CategoryRow[]; tags: TagRow[]; reload: () => void } {
  const db = useDb();
  const tick = useDbRefresh();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [tags, setTags] = useState<TagRow[]>([]);

  const load = useCallback(async () => {
    try {
      const [cats, allTags] = await Promise.all([
        categoryRepository.getAllCategories(db),
        tagRepository.getAllTags(db),
      ]);
      setCategories(cats);
      setTags(allTags);
    } catch {
      // Keep previous values; a taxonomy read failure is non-fatal.
    }
  }, [db]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() awaits IO before setting state
    void load();
  }, [load, tick]);

  return { categories, tags, reload: () => void load() };
}
