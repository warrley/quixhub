'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { TourContext, type TourMode } from '@/lib/tourContext';
import { PAGE_TOURS, SYSTEM_TOUR_STEPS } from '@/lib/tourDefinitions';
import {
  pageTourStorageKey,
  resolveTourPageKey,
  SYSTEM_TOUR_STORAGE_KEY,
  type TourPageKey,
  type TourStep,
} from '@/lib/tourLogic';

function findVisibleTarget(targetName: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const matches = document.querySelectorAll<HTMLElement>(`[data-tour="${targetName}"]`);
  for (const el of matches) {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    if (rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden') {
      return el;
    }
  }
  return null;
}

function filterAvailableSteps(rawSteps: TourStep[]): TourStep[] {
  return rawSteps.filter((step) => !step.target || findVisibleTarget(step.target) !== null);
}

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string): void {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // ignore storage failures in private browsing
  }
}

export function TourProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const currentPageKey = useMemo(() => resolveTourPageKey(pathname), [pathname]);

  const [activeMode, setActiveMode] = useState<TourMode | null>(null);
  const [activePageForTour, setActivePageForTour] = useState<TourPageKey | null>(null);
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [privacyTick, setPrivacyTick] = useState(0);
  const activeModeRef = useRef<TourMode | null>(null);
  activeModeRef.current = activeMode;

  useEffect(() => {
    const onAck = () => setPrivacyTick((n) => n + 1);
    window.addEventListener('quixhub:privacy-ack', onAck);
    return () => window.removeEventListener('quixhub:privacy-ack', onAck);
  }, []);

  const markFinished = useCallback((mode: TourMode | null, pageKey: TourPageKey | null) => {
    if (mode === 'system') {
      writeFlag(SYSTEM_TOUR_STORAGE_KEY);
    } else if (mode === 'page' && pageKey) {
      writeFlag(pageTourStorageKey(pageKey));
    }
  }, []);

  const closeTour = useCallback(() => {
    markFinished(activeMode, activePageForTour);
    setActiveMode(null);
    setActivePageForTour(null);
    setSteps([]);
    setStepIndex(0);
  }, [activeMode, activePageForTour, markFinished]);

  const startSystemTour = useCallback(() => {
    const available = filterAvailableSteps(SYSTEM_TOUR_STEPS);
    if (available.length === 0) return;
    setActiveMode('system');
    setActivePageForTour(currentPageKey);
    setSteps(available);
    setStepIndex(0);
  }, [currentPageKey]);

  const startPageTour = useCallback(
    (overrideKey?: TourPageKey) => {
      const key = overrideKey ?? currentPageKey;
      if (!key) return;
      const tour = PAGE_TOURS[key];
      const available = filterAvailableSteps(tour.steps);
      const nextSteps = available.length > 0 ? available : [{ ...tour.steps[0], target: undefined, placement: 'center' as const }];
      setActiveMode('page');
      setActivePageForTour(key);
      setSteps(nextSteps);
      setStepIndex(0);
    },
    [currentPageKey],
  );

  const switchToPageTourFromSystem = useCallback(() => {
    writeFlag(SYSTEM_TOUR_STORAGE_KEY);
    if (!currentPageKey) {
      setActiveMode(null);
      setSteps([]);
      setStepIndex(0);
      return;
    }
    const tour = PAGE_TOURS[currentPageKey];
    const available = filterAvailableSteps(tour.steps);
    const nextSteps = available.length > 0 ? available : [{ ...tour.steps[0], target: undefined, placement: 'center' as const }];
    setActiveMode('page');
    setActivePageForTour(currentPageKey);
    setSteps(nextSteps);
    setStepIndex(0);
  }, [currentPageKey]);

  const resetAllTours = useCallback(() => {
    try {
      window.localStorage.removeItem(SYSTEM_TOUR_STORAGE_KEY);
      for (const key of Object.keys(PAGE_TOURS) as TourPageKey[]) {
        window.localStorage.removeItem(pageTourStorageKey(key));
      }
    } catch {
      // ignore storage failures
    }
    startSystemTour();
  }, [startSystemTour]);

  const nextStep = useCallback(() => {
    if (stepIndex + 1 < steps.length) {
      setStepIndex((i) => i + 1);
    } else {
      closeTour();
    }
  }, [stepIndex, steps.length, closeTour]);

  const prevStep = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  // Auto-run system tour on first entry, then per-screen tour on first visit
  // to each page. Waits briefly for async lists/targets to render and never
  // overlaps an open blocking dialog (like /ira's privacy acknowledgment).
  useEffect(() => {
    if (!currentPageKey) return;

    const systemSeen = readFlag(SYSTEM_TOUR_STORAGE_KEY);
    const pageSeen = readFlag(pageTourStorageKey(currentPageKey));
    if (systemSeen && pageSeen) return;

    const tryTrigger = (isRetry: boolean) => {
      if (activeModeRef.current !== null) return false;
      if (currentPageKey === 'ira' && !readFlag('quixhub-ira-privacy-ack')) return false;
      if (document.querySelector('[role="dialog"]')) return false;

      if (!readFlag(SYSTEM_TOUR_STORAGE_KEY)) {
        const available = filterAvailableSteps(SYSTEM_TOUR_STEPS);
        if (available.length > 0) {
          setActiveMode('system');
          setActivePageForTour(currentPageKey);
          setSteps(available);
          setStepIndex(0);
          return true;
        }
        return false;
      }

      if (!readFlag(pageTourStorageKey(currentPageKey))) {
        const raw = PAGE_TOURS[currentPageKey].steps;
        const available = filterAvailableSteps(raw);
        if (available.length >= Math.min(2, raw.length) || isRetry) {
          if (available.length > 0) {
            setActiveMode('page');
            setActivePageForTour(currentPageKey);
            setSteps(available);
            setStepIndex(0);
            return true;
          }
        }
      }
      return false;
    };

    const t1 = window.setTimeout(() => {
      const triggered = tryTrigger(false);
      if (!triggered) {
        t2 = window.setTimeout(() => {
          tryTrigger(true);
        }, 700);
      }
    }, 450);

    let t2: number | undefined;
    return () => {
      window.clearTimeout(t1);
      if (t2 !== undefined) window.clearTimeout(t2);
    };
  }, [currentPageKey, privacyTick]);

  // Dismiss an active page tour cleanly if the user navigates elsewhere mid-tour.
  useEffect(() => {
    if (activeMode === 'page' && activePageForTour && currentPageKey !== activePageForTour) {
      setActiveMode(null);
      setActivePageForTour(null);
      setSteps([]);
      setStepIndex(0);
    }
  }, [activeMode, activePageForTour, currentPageKey]);

  const currentPageLabel = currentPageKey ? PAGE_TOURS[currentPageKey].label : null;

  return (
    <TourContext.Provider
      value={{
        activeMode,
        steps,
        stepIndex,
        currentPageKey,
        currentPageLabel,
        startSystemTour,
        startPageTour,
        resetAllTours,
        nextStep,
        prevStep,
        closeTour,
        switchToPageTourFromSystem,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}
