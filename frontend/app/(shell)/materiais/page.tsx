'use client';

import { ArrowUpDown, CheckCircle2, Clock3, FolderOpen, Lock, Plus, Search, X, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useState } from 'react';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { MaterialCard } from '@/components/MaterialCard';
import { PageHero } from '@/components/PageHero';
import { RowSkeleton } from '@/components/Skeleton';
import { Tag, TagButton } from '@/components/Tag';
import type { Material, MaterialType } from '@/data/types';
import { ApiError, api } from '@/lib/api';

type SortMode = 'helpful' | 'recent';

type MyMaterialsState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'unauthenticated' }
  | { kind: 'error' }
  | { kind: 'ready'; items: Material[] };

const TYPE_LABEL: Record<MaterialType, string> = {
  prova: 'Prova anterior',
  resumo: 'Resumo',
  codigo: 'Código',
  trabalho: 'Trabalho',
};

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
  const initialTab = searchParams.get('tab') === 'meus' ? 'mine' : 'explore';
  const searchId = useId();
  const [tab, setTab] = useState<'explore' | 'mine'>(initialTab);
  const [type, setType] = useState<MaterialType | 'todos'>('todos');
  const [sortBy, setSortBy] = useState<SortMode>('helpful');
  const [query, setQuery] = useState(urlQuery);
  const [items, setItems] = useState<Material[] | null>(null);
  const [myState, setMyState] = useState<MyMaterialsState>({ kind: 'idle' });

  useEffect(() => {
    setQuery(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    if (searchParams.get('tab') === 'meus') {
      setTab('mine');
    }
  }, [searchParams]);

  useEffect(() => {
    if (tab !== 'mine') return;
    let cancelled = false;
    setMyState({ kind: 'loading' });
    api
      .getMyMaterials()
      .then((mine) => {
        if (!cancelled) setMyState({ kind: 'ready', items: mine });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setMyState({ kind: 'unauthenticated' });
        } else {
          setMyState({ kind: 'error' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab]);

  const hasAnalyzingItem =
    myState.kind === 'ready' && myState.items.some((m) => m.status === 'pending' && !m.moderationReason);

  useEffect(() => {
    if (tab !== 'mine' || !hasAnalyzingItem) return;
    let cancelled = false;
    const interval = setInterval(() => {
      api
        .getMyMaterials()
        .then((mine) => {
          if (!cancelled) setMyState({ kind: 'ready', items: mine });
        })
        .catch(() => {});
    }, 4000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [tab, hasAnalyzingItem]);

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

      <div className="flex gap-2 mb-5 flex-wrap">
        <TagButton tone={tab === 'explore' ? 'selected' : 'outline'} onClick={() => setTab('explore')}>
          Explorar materiais
        </TagButton>
        <TagButton tone={tab === 'mine' ? 'selected' : 'outline'} onClick={() => setTab('mine')}>
          Meus envios
        </TagButton>
      </div>

      {tab === 'mine' ? (
        <MyMaterialsPanel state={myState} />
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}

function MyMaterialsPanel({ state }: { state: MyMaterialsState }) {
  if (state.kind === 'idle' || state.kind === 'loading') {
    return (
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: 3 }).map((_, i) => (
          <RowSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (state.kind === 'unauthenticated') {
    return (
      <div className="flex gap-2 bg-accent-tint border border-line rounded-md py-3 px-3.5 text-13 leading-[1.5] text-ink-2 max-w-[520px]">
        <Lock size={15} className="shrink-0 mt-0.5 text-accent-dark" aria-hidden="true" />
        <span>
          Faça login para acompanhar os materiais que você enviou e o status da moderação —{' '}
          <Link href="/login" className="underline font-semibold text-accent-dark">
            clique aqui pra entrar
          </Link>
          .
        </span>
      </div>
    );
  }

  if (state.kind === 'error') {
    return <p className="text-13 text-danger">Não foi possível carregar seus materiais enviados.</p>;
  }

  if (state.items.length === 0) {
    return (
      <EmptyState
        icon={<FolderOpen size={26} />}
        title="Você ainda não enviou materiais"
        description="Envie provas anteriores, resumos, códigos ou listas para ajudar os próximos alunos da disciplina."
        action={<ButtonLink href="/materiais/enviar">Enviar material</ButtonLink>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {state.items.map((item) => {
        const isAnalyzing = item.status === 'pending' && !item.moderationReason;
        return (
          <Card key={item.id} padding="md">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="font-heading font-bold text-14-5 text-ink">{item.title}</div>
                <div className="text-12-5 text-ink-2 mt-0.5">
                  {item.disciplineName ?? item.disciplineId}
                  {item.disciplineCode ? ` (${item.disciplineCode})` : ''} · {TYPE_LABEL[item.type]} · {item.fileKind}{' '}
                  · {item.addedAt}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {item.status === 'published' ? (
                  <Tag tone="good" icon={<CheckCircle2 size={13} aria-hidden />}>
                    Publicado
                  </Tag>
                ) : isAnalyzing ? (
                  <Tag tone="warn" icon={<Clock3 size={13} aria-hidden />}>
                    Analisando...
                  </Tag>
                ) : item.status === 'pending' ? (
                  <Tag tone="warn" icon={<Clock3 size={13} aria-hidden />}>
                    Em revisão manual
                  </Tag>
                ) : (
                  <Tag tone="danger" icon={<XCircle size={13} aria-hidden />}>
                    Não aprovado
                  </Tag>
                )}
                {item.status !== 'rejected' && (
                  <ButtonLink href={`/materiais/${item.id}`} variant="secondary" size="sm">
                    Ver material
                  </ButtonLink>
                )}
              </div>
            </div>

            {item.note && (
              <p className="text-13 text-ink-2 leading-[1.5] mt-2.5 bg-surface-sunken rounded-md p-2.5">{item.note}</p>
            )}

            {item.status !== 'published' && item.moderationReason && (
              <p
                className={`text-12 mt-2.5 rounded-md py-2 px-3 ${
                  item.status === 'rejected' ? 'bg-danger-tint text-danger' : 'bg-warn-tint text-accent-2-ink'
                }`}
              >
                <strong>{item.status === 'rejected' ? 'Motivo:' : 'Em revisão:'}</strong> {item.moderationReason}
              </p>
            )}
          </Card>
        );
      })}
    </div>
  );
}
