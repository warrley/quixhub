'use client';

import { ArrowUpDown, FolderOpen, Plus, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useState } from 'react';
import { ButtonLink } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { MaterialCard } from '@/components/MaterialCard';
import { PageHero } from '@/components/PageHero';
import { RowSkeleton } from '@/components/Skeleton';
import { Tag, TagButton } from '@/components/Tag';
import type { Material, MaterialType } from '@/data/types';
import { api } from '@/lib/api';

type SortMode = 'helpful' | 'recent';

const TYPE_FILTERS: { value: MaterialType | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'prova', label: 'Provas' },
  { value: 'resumo', label: 'Resumos' },
  { value: 'codigo', label: 'Código' },
  { value: 'trabalho', label: 'Trabalhos' },
];

function MaterialsSkeleton() {
  return (
    <div className="flex flex-col gap-2.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <RowSkeleton key={i} />
      ))}
    </div>
  );
}

export default function Materials() {
  return (
    <Suspense fallback={<MaterialsSkeleton />}>
      <MaterialsContent />
    </Suspense>
  );
}

function MaterialsContent() {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const searchId = useId();
  const [type, setType] = useState<MaterialType | 'todos'>('todos');
  const [sortBy, setSortBy] = useState<SortMode>('helpful');
  const [query, setQuery] = useState(urlQuery);
  const [items, setItems] = useState<Material[] | null>(null);

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    api
      .getMaterials(type === 'todos' ? undefined : { type })
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [type]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    const matched = q
      ? items.filter(
          (m) =>
            m.title.toLowerCase().includes(q) ||
            (m.disciplineName?.toLowerCase().includes(q) ?? false) ||
            (m.disciplineCode?.toLowerCase().includes(q) ?? false),
        )
      : items;
    return [...matched].sort((a, b) =>
      sortBy === 'recent' ? b.addedAt.localeCompare(a.addedAt) : b.helpfulCount - a.helpfulCount,
    );
  }, [items, query, sortBy]);

  const grouped = useMemo(() => {
    const map = new Map<string, Material[]>();
    for (const m of filtered) {
      const list = map.get(m.disciplineId) ?? [];
      list.push(m);
      map.set(m.disciplineId, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div>
      <PageHero
        kicker="Acervo Colaborativo · UFC Quixadá"
        title="Materiais de estudo"
        subtitle="Provas anteriores, resumos e códigos aprovados e pré-visualizáveis direto na tela."
        tourPageKey="materiais"
        actions={
          <ButtonLink href="/materiais/enviar" size="sm" data-tour="materiais-upload-cta">
            <Plus size={15} aria-hidden="true" /> Enviar material
          </ButtonLink>
        }
      />

      <search className="mb-5" data-tour="materiais-filters">
        <div className="flex items-center gap-2.5 border border-line bg-surface rounded-md py-11px px-15px text-ink-3 mb-3 focus-within:border-accent">
          <Search size={16} aria-hidden="true" />
          <label htmlFor={searchId} className="sr-only">
            Buscar material ou disciplina
          </label>
          <input
            id={searchId}
            name="q"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar material, disciplina ou código..."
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

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex gap-1.5 flex-wrap">
            {TYPE_FILTERS.map((f) => (
              <TagButton key={f.value} tone={type === f.value ? 'selected' : 'outline'} onClick={() => setType(f.value)}>
                {f.label}
              </TagButton>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSortBy((cur) => (cur === 'helpful' ? 'recent' : 'helpful'))}
            className="inline-flex items-center gap-1.5 text-12 font-heading font-semibold text-ink-2 bg-surface border border-line rounded-full px-3 py-1.5 cursor-pointer hover:border-line-strong hover:text-ink transition-colors"
          >
            <ArrowUpDown size={13} aria-hidden="true" />
            Ordenar: {sortBy === 'helpful' ? 'mais úteis' : 'mais recentes'}
          </button>
        </div>
      </search>

      {items === null && <MaterialsSkeleton />}

      {items !== null && grouped.length === 0 && (
        <EmptyState
          icon={<FolderOpen size={26} />}
          title="Nenhum material encontrado"
          description={
            query.trim() || type !== 'todos'
              ? 'Tente limpar a busca ou escolher outro tipo de material.'
              : 'Ainda não há materiais publicados — que tal enviar o primeiro?'
          }
          action={<ButtonLink href="/materiais/enviar">Enviar material</ButtonLink>}
        />
      )}

      {items !== null && grouped.length > 0 && (
        <div data-tour="materiais-list">
          {grouped.map(([disciplineId, groupItems]) => {
            const disciplineLabel = groupItems[0]?.disciplineName ?? disciplineId;
            const disciplineCode = groupItems[0]?.disciplineCode;
            return (
              <div key={disciplineId} className="mb-6">
                <div className="font-heading font-bold text-13 text-ink my-4 mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <Link href={`/catalogo/${disciplineId}`} className="no-underline text-inherit hover:underline truncate">
                      {disciplineLabel}
                    </Link>
                    {disciplineCode && (
                      <span className="font-mono text-10-5 font-semibold text-ink-3 shrink-0">{disciplineCode}</span>
                    )}
                  </div>
                  <Tag tone="neutral">{groupItems.length}</Tag>
                </div>
                <div className="flex flex-col gap-2.5">
                  {groupItems.map((m) => (
                    <MaterialCard key={m.id} material={m} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
