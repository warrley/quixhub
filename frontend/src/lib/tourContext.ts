'use client';

import { createContext, useContext } from 'react';
import type { TourPageKey, TourStep } from './tourLogic';

export type TourMode = 'system' | 'page';

export interface TourContextValue {
  activeMode: TourMode | null;
  steps: TourStep[];
  stepIndex: number;
  currentPageKey: TourPageKey | null;
  currentPageLabel: string | null;
  startSystemTour: () => void;
  startPageTour: (overrideKey?: TourPageKey) => void;
  resetAllTours: () => void;
  nextStep: () => void;
  prevStep: () => void;
  closeTour: () => void;
  switchToPageTourFromSystem: () => void;
}

export const TourContext = createContext<TourContextValue | null>(null);

export function useTour(): TourContextValue {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used within TourProvider');
  return ctx;
}
