'use client';

import { BookOpen, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useState } from 'react';
import { DisciplineCard } from '@/components/DisciplineCard';
import { EmptyState } from '@/components/EmptyState';
import { PageHero } from '@/components/PageHero';
import { CardSkeleton } from '@/components/Skeleton';
import { TagButton } from '@/components/Tag';
import type { Discipline } from '@/data/types';
import { api } from '@/lib/api';
import { useTrackedDisciplines } from '@/lib/trackedDisciplinesStore';

type CatalogFilter = 'all' | 'tracked' | 'materials' | 'opinions';

const CATALOG_FILTERS: { id: CatalogFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'tracked', label: 'Acompanhadas' },
  { id: 'materials', label: 'Com materiais' },
  { id: 'opinions', label: 'Com opiniões' },
];

function CatalogSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

export default function Catalog() {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogContent />
    </Suspense>
  );
}

function CatalogContent() {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const searchId = useId();
  const [query, setQuery] = useState(urlQuery);
  const [filter, setFilter] = useState<CatalogFilter>('all');
  const [disciplines, setDisciplines] = useState<Discipline[] | null>(null);
  const { trackedIds } = useTrackedDisciplines();

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    api
      .getDisciplines()
      .then(setDisciplines)
      .catch(() => setDisciplines([]));
  }, []);

  const filtered = useMemo(() => {
    if (!disciplines) return [];
    const q = query.trim().toLowerCase();
    let matches = q
      ? disciplines.filter((d) => d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q))
      : disciplines;

    if (filter === 'tracked') matches = matches.filter((d) => trackedIds.has(d.id));
    else if (filter === 'materials') matches = matches.filter((d) => d.materialsCount > 0);
    else if (filter === 'opinions') matches = matches.filter((d) => d.responses > 0);

    // Most-active first — materials and opinions both count as "engagement".
    return [...matches].sort((a, b) => b.materialsCount + b.responses - (a.materialsCount + a.responses));
  }, [disciplines, query, filter, trackedIds]);

  const trimmedQuery = query.trim();

  return (
    <div>
      <PageHero
        kicker="UFC Quixadá · Grade Curricular"
        title="Catálogo de disciplinas"
        subtitle="Explore ementas, carga horária, materiais compartilhados e acompanhe as cadeiras do seu semestre."
        tourPageKey="catalogo"
      />

      <search className="mb-5">
        <div
          data-tour="catalogo-search"
          className="flex items-center gap-2.5 border border-line bg-surface rounded-md py-11px px-15px text-ink-3 focus-within:border-accent"
        >
          <Search size={16} aria-hidden="true" />
          <label htmlFor={searchId} className="sr-only">
            Buscar disciplina ou código
          </label>
          <input
            id={searchId}
            name="q"
            type="search"
            placeholder="Buscar disciplina ou código (ex: QXD0084)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            className="border-none outline-none bg-transparent flex-1 font-body text-13-5 text-ink"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Limpar busca"
              className="inline-flex items-center justify-center w-6 h-6 rounded-full text-ink-3 hover:bg-surface-sunken hover:text-ink cursor-pointer border-none bg-transparent"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div data-tour="catalogo-filters" className="flex items-center justify-between gap-3 flex-wrap mt-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {CATALOG_FILTERS.map((f) => (
              <TagButton key={f.id} tone={filter === f.id ? 'selected' : 'outline'} onClick={() => setFilter(f.id)}>
                {f.label}
              </TagButton>
            ))}
          </div>
          {disciplines !== null && (
            <span className="text-11-5 font-semibold text-ink-3 tabular-nums">
              {filtered.length} {filtered.length === 1 ? 'disciplina' : 'disciplinas'}
            </span>
          )}
        </div>

        {trimmedQuery && (
          <p className="text-12 text-ink-3 mt-2.5">
            Procurando por professor?{' '}
            <Link
              href={`/opinioes?q=${encodeURIComponent(trimmedQuery)}`}
              className="font-semibold text-accent-dark hover:underline"
            >
              Buscar &ldquo;{trimmedQuery}&rdquo; em Opiniões →
            </Link>
          </p>
        )}
      </search>

      {disciplines === null && <CatalogSkeleton />}

      {disciplines !== null && filtered.length === 0 && (
        <EmptyState
          icon={<BookOpen size={26} />}
          title="Nenhuma disciplina encontrada"
          description="Tente limpar a busca ou escolher outro filtro para ver todas as disciplinas do campus."
          action={
            (query || filter !== 'all') && (
              <TagButton
                tone="selected"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                Limpar filtros
              </TagButton>
            )
          }
        />
      )}

      {disciplines !== null && filtered.length > 0 && (
        <div data-tour="catalogo-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map((d) => (
            <DisciplineCard key={d.id} discipline={d} />
          ))}
        </div>
      )}
    </div>
  );
}
