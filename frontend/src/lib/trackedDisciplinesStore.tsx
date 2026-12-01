'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { parseTrackedIds, serializeTrackedIds, toggleTrackedId, TRACKED_STORAGE_KEY } from './trackedDisciplines';

interface TrackedDisciplinesContextValue {
  trackedIds: ReadonlySet<string>;
  hydrated: boolean;
  isTracked: (id: string) => boolean;
  toggleTracked: (id: string) => boolean;
}

const TrackedDisciplinesContext = createContext<TrackedDisciplinesContextValue | null>(null);

export function TrackedDisciplinesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(TRACKED_STORAGE_KEY);
      setIds(parseTrackedIds(stored));
    } catch {
      // ignore storage read errors
    }
    setHydrated(true);
  }, []);

  const trackedIds = useMemo(() => new Set(ids), [ids]);

  const isTracked = useCallback((id: string) => trackedIds.has(id.trim()), [trackedIds]);

  const toggleTracked = useCallback(
    (id: string) => {
      const trimmed = id.trim();
      if (!trimmed) return false;
      const nowTracked = !ids.includes(trimmed);
      const next = toggleTrackedId(ids, trimmed);
      setIds(next);
      try {
        localStorage.setItem(TRACKED_STORAGE_KEY, serializeTrackedIds(next));
      } catch {
        // ignore storage write errors
      }
      return nowTracked;
    },
    [ids],
  );

  return (
    <TrackedDisciplinesContext.Provider value={{ trackedIds, hydrated, isTracked, toggleTracked }}>
      {children}
    </TrackedDisciplinesContext.Provider>
  );
}

export function useTrackedDisciplines() {
  const ctx = useContext(TrackedDisciplinesContext);
  if (!ctx) throw new Error('useTrackedDisciplines must be used within TrackedDisciplinesProvider');
  return ctx;
}
