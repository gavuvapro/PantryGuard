/**
 * Settings context: loads persisted settings once, exposes typed updates.
 * Settings table is the source of truth; this is a thin synced view.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useDb } from '@/database/dbContext';
import * as settingsRepository from '@/database/repositories/settingsRepository';
import type { AppSettings } from '@/types/settings';
import { DEFAULT_SETTINGS } from '@/types/settings';

interface SettingsContextValue {
  settings: AppSettings;
  loaded: boolean;
  update: (patch: Partial<AppSettings>) => Promise<void>;
  reload: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const loadedSettings = await settingsRepository.getSettings(db);
    setSettings(loadedSettings);
    setLoaded(true);
  }, [db]);

  useEffect(() => {
    let cancelled = false;
    settingsRepository
      .getSettings(db)
      .then((loadedSettings) => {
        if (!cancelled) {
          setSettings(loadedSettings);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true); // fall back to defaults; app stays usable
      });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const update = useCallback(
    async (patch: Partial<AppSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      try {
        await settingsRepository.updateSettings(db, patch);
      } catch {
        await reload(); // revert on persistence failure
      }
    },
    [db, reload],
  );

  const value = useMemo(() => ({ settings, loaded, update, reload }), [settings, loaded, update, reload]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
