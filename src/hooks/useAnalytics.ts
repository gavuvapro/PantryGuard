/** Analytics hook — computes dashboard data from consumption/waste records. */

import { useCallback, useEffect, useState } from 'react';

import { useDb } from '@/database/dbContext';
import * as analyticsRepository from '@/database/repositories/analyticsRepository';
import { useDbRefresh } from '@/hooks/useDbRefresh';
import { useSettings } from '@/hooks/settingsContext';
import type { AnalyticsData } from '@/types/dashboard';

export function useAnalytics(): { data: AnalyticsData | null; loading: boolean; error: string | null } {
  const db = useDb();
  const tick = useDbRefresh();
  const { settings } = useSettings();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await analyticsRepository.getAnalytics(db, settings.analyticsMonths));
      setError(null);
    } catch {
      setError('Something went wrong. Your pantry data is still safe.');
    } finally {
      setLoading(false);
    }
  }, [db, settings.analyticsMonths]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() awaits IO before setting state
    void load();
  }, [load, tick]);

  return { data, loading, error };
}
