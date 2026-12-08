'use client';

import { Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { MonolithSkyline } from './QuixadaMotif';
import { useTour } from '@/lib/tourContext';
import type { TourPageKey } from '@/lib/tourLogic';

export function PageHero({
  kicker,
  title,
  subtitle,
  badge,
  actions,
  tourPageKey,
  dataTour,
}: {
  kicker?: string;
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  tourPageKey?: TourPageKey;
  dataTour?: string;
}) {
  const { startPageTour } = useTour();

  return (
    <section
      data-tour={dataTour}
      className="relative overflow-hidden rounded-xl border border-line bg-surface-raised shadow-sm mt-2 mb-6"
    >
      <div className="h-1 w-full bg-gradient-monolith" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-hero pointer-events-none" aria-hidden="true" />
      <MonolithSkyline className="absolute right-0 bottom-0 h-[126px] w-[380px] text-accent opacity-75" />

      <div className="relative flex flex-col gap-4 p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 max-w-[660px]">
          {kicker && (
            <div className="inline-flex items-center gap-1.5 font-heading font-bold text-10-5 uppercase tracking-[0.06em] text-accent-2-ink bg-accent-2-tint px-2.5 py-0.5 rounded-full mb-2">
              {kicker}
            </div>
          )}
          <h1 className="font-heading font-bold text-22 sm:text-25 leading-tight text-ink">{title}</h1>
          {subtitle && <p className="text-13 text-ink-2 leading-[1.55] mt-1">{subtitle}</p>}
        </div>

        {(actions || badge || tourPageKey) && (
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {badge}
            {actions}
            {tourPageKey && (
              <button
                type="button"
                onClick={() => startPageTour(tourPageKey)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-line bg-surface/90 text-ink-2 font-heading font-semibold text-12-5 cursor-pointer [transition:background-color_0.15s_ease,color_0.15s_ease,border-color_0.15s_ease] hover:bg-accent-tint hover:text-accent-dark hover:border-accent"
              >
                <Sparkles size={13} aria-hidden="true" />
                Como usar
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
