'use client';

import { BookmarkCheck, BookOpen, Clock, MessageSquare } from 'lucide-react';
import Link from 'next/link';
import { ACCENT_VAR } from '@/lib/accent';
import { useTrackedDisciplines } from '@/lib/trackedDisciplinesStore';
import { Card } from './Card';
import type { Discipline } from '../data/types';

export function DisciplineCard({ discipline }: { discipline: Discipline }) {
  const { hydrated, isTracked } = useTrackedDisciplines();
  const tracked = hydrated && isTracked(discipline.id);

  return (
    <Link href={`/catalogo/${discipline.id}`} className="group block h-full rounded-lg no-underline text-inherit">
      <Card interactive padding="none" accent={ACCENT_VAR[discipline.accent]} className="h-full">
        <div className="flex flex-col justify-between gap-3 py-4 pr-4 pl-7 h-full">
          <div className="flex justify-between items-start gap-2.5">
            <div className="font-heading font-bold text-14-5 text-ink group-hover:text-accent-dark transition-colors leading-snug">
              {discipline.name}
            </div>
            <span className="font-mono font-semibold text-10-5 text-ink-2 bg-surface-sunken border border-line px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
              {discipline.code}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-3.5 flex-wrap">
              <span className="text-11-5 font-semibold text-ink-2 flex items-center gap-1">
                <BookOpen size={13} aria-hidden="true" />
                {discipline.materialsCount} materiais
              </span>
              <span className="text-11-5 font-semibold text-ink-2 flex items-center gap-1">
                <MessageSquare size={13} aria-hidden="true" />
                {discipline.responses} opiniões
              </span>
              {discipline.workload > 0 && (
                <span className="text-11 font-medium text-ink-3 flex items-center gap-1 tabular-nums">
                  <Clock size={12} aria-hidden="true" />
                  {discipline.workload}h
                </span>
              )}
            </div>
            {tracked && (
              <span className="inline-flex items-center gap-1 text-10-5 font-heading font-bold text-accent-dark bg-accent-tint px-2 py-0.5 rounded-full">
                <BookmarkCheck size={11} aria-hidden="true" />
                Acompanhando
              </span>
            )}
          </div>
        </div>
      </Card>
    </Link>
  );
}
