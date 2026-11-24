'use client';

import { FolderOpen, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useState } from 'react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { MaterialCard } from '@/components/MaterialCard';
import { RowSkeleton } from '@/components/Skeleton';
import { TagButton } from '@/components/Tag';
import type { Material, MaterialType } from '@/data/types';
import { api } from '@/lib/api';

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
    if (!q) return items;
    return items.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        (m.disciplineName?.toLowerCase().includes(q) ?? false) ||
        (m.disciplineCode?.toLowerCase().includes(q) ?? false),
    );
  }, [items, query]);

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
      <div className="flex justify-between items-start gap-4 my-2 mb-5 flex-wrap">
        <div>
          <h1 className="font-heading font-bold text-22 mb-1">Materiais</h1>
          <p className="text-13 text-ink-2">Provas, resumos e código enviados pela turma.</p>
        </div>
        <Link href="/materiais/enviar">
          <Button>
            <Plus size={16} /> Enviar material
          </Button>
        </Link>
      </div>

      <search className="mb-4">
        <div className="flex items-center gap-2.5 border border-line bg-surface rounded-md py-11px px-15px text-ink-3 mb-3">
          <Search size={16} aria-hidden />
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
        </div>

        <div className="flex gap-1.5 flex-wrap">
          {TYPE_FILTERS.map((f) => (
            <TagButton key={f.value} tone={type === f.value ? 'selected' : 'outline'} onClick={() => setType(f.value)}>
              {f.label}
            </TagButton>
          ))}
        </div>
      </search>

      <div className="text-xs font-medium text-ink-3 mb-5">Ordenar por: mais úteis</div>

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
          action={
            <Link href="/materiais/enviar">
              <Button>Enviar material</Button>
            </Link>
          }
        />
      )}

      {items !== null &&
        grouped.map(([disciplineId, groupItems]) => {
          const disciplineLabel = groupItems[0]?.disciplineName ?? disciplineId;
          const disciplineCode = groupItems[0]?.disciplineCode;
          return (
            <div key={disciplineId}>
              <div className="font-heading font-bold text-12-5 text-ink-2 my-5 mb-2 flex items-baseline gap-2">
                <Link href={`/catalogo/${disciplineId}`} className="no-underline text-inherit hover:underline">
                  {disciplineLabel}
                </Link>
                {disciplineCode && <span className="text-11 font-semibold text-ink-3">{disciplineCode}</span>}
              </div>
              <div className="flex flex-col gap-9px">
                {groupItems.map((m) => (
                  <MaterialCard key={m.id} material={m} />
                ))}
              </div>
            </div>
          );
        })}
    </div>
  );
}
