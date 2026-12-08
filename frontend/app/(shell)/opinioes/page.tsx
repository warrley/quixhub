'use client';

import { CheckCircle2, Clock3, Lock, MessageSquare, Search, X, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { MiniBars } from '@/components/MiniBars';
import { PageHero } from '@/components/PageHero';
import { CardSkeleton, RowSkeleton } from '@/components/Skeleton';
import { Tag, TagButton } from '@/components/Tag';
import { ACCENT_VAR } from '@/lib/accent';
import { ApiError, api } from '@/lib/api';
import { summarizeProfessor } from '@/lib/feedbackSummary';
import type { DisciplineProfessorStats, MyFeedbackItem, OfferingSearchResult } from '@/data/types';

interface ProfessorRow {
  professor: string;
  // one entry per offering (semester) of this professor+discipline, newest first
  semesters: { offeringId: string; semester: string }[];
  stats?: DisciplineProfessorStats['stats'];
}

interface DisciplineGroup {
  disciplineId: string;
  disciplineName: string;
  disciplineCode: string;
  disciplineAccent: OfferingSearchResult['disciplineAccent'];
  professors: ProfessorRow[];
}

type MyOpinionsState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'unauthenticated' }
  | { kind: 'error' }
  | { kind: 'ready'; items: MyFeedbackItem[] };

const ATTENDANCE_LABEL: Record<string, string> = {
  sempre: 'Presença: sempre',
  as_vezes: 'Presença: às vezes',
  nao_cobra: 'Não cobra presença',
};

const GROUP_WORK_LABEL: Record<string, string> = {
  frequente: 'Grupo: frequente',
  raro: 'Grupo: raro',
  nao_tem: 'Sem trabalho em grupo',
};

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}

// useSearchParams() (used below to seed the search box from ?q=) requires a
// Suspense boundary, or Next.js can't statically prerender this page.
export default function Opinioes() {
  return (
    <Suspense fallback={<SkeletonGrid />}>
      <OpinioesContent />
    </Suspense>
  );
}

function OpinioesContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const initialTab = searchParams.get('tab') === 'minhas' ? 'mine' : 'explore';
  const [tab, setTab] = useState<'explore' | 'mine'>(initialTab);
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [results, setResults] = useState<OfferingSearchResult[]>([]);
  const [statsByDiscipline, setStatsByDiscipline] = useState<Record<string, DisciplineProfessorStats[]>>({});
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [myState, setMyState] = useState<MyOpinionsState>({ kind: 'idle' });

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    setLoading(true);
    api
      .searchOfferings(debouncedQuery)
      .then(setResults)
      .finally(() => setLoading(false));
  }, [debouncedQuery]);

  useEffect(() => {
    if (tab !== 'mine') return;
    let cancelled = false;
    setMyState({ kind: 'loading' });
    api
      .getMyFeedbackList()
      .then((items) => {
        if (!cancelled) setMyState({ kind: 'ready', items });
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

  // Groups by discipline, then by professor within it — a professor teaching
  // the same discipline across several semesters is ONE row (the "geral"
  // level), with each semester as a separate, clickable pill (the specific
  // offering level). Never one row per raw offering, or the same professor
  // would repeat once per semester they've taught it.
  const groups = useMemo<DisciplineGroup[]>(() => {
    const byDiscipline = new Map<
      string,
      { disciplineName: string; disciplineCode: string; disciplineAccent: OfferingSearchResult['disciplineAccent']; byProfessor: Map<string, ProfessorRow> }
    >();

    for (const o of results) {
      const disciplineEntry = byDiscipline.get(o.disciplineId) ?? {
        disciplineName: o.disciplineName,
        disciplineCode: o.disciplineCode,
        disciplineAccent: o.disciplineAccent,
        byProfessor: new Map<string, ProfessorRow>(),
      };
      const professorRow = disciplineEntry.byProfessor.get(o.professor) ?? { professor: o.professor, semesters: [] };
      professorRow.semesters.push({ offeringId: o.id, semester: o.semester });
      disciplineEntry.byProfessor.set(o.professor, professorRow);
      byDiscipline.set(o.disciplineId, disciplineEntry);
    }

    return [...byDiscipline.entries()]
      .map(([disciplineId, { disciplineName, disciplineCode, disciplineAccent, byProfessor }]) => ({
        disciplineId,
        disciplineName,
        disciplineCode,
        disciplineAccent,
        professors: [...byProfessor.values()]
          .map((p) => ({ ...p, semesters: [...p.semesters].sort((a, b) => b.semester.localeCompare(a.semester)) }))
          .sort((a, b) => a.professor.localeCompare(b.professor)),
      }))
      .sort((a, b) => a.disciplineName.localeCompare(b.disciplineName));
  }, [results]);

  // Most-discussed disciplines first — recomputed whenever stats arrive, since
  // `groups` above is ordered alphabetically and knows nothing about review counts.
  const sortedGroups = useMemo(() => {
    const reviewCount = (g: DisciplineGroup) =>
      (statsByDiscipline[g.disciplineId] ?? []).reduce((sum, s) => sum + s.stats.totalReviews, 0);
    return [...groups].sort((a, b) => reviewCount(b) - reviewCount(a));
  }, [groups, statsByDiscipline]);

  // Gates the skeleton until every visible discipline's stats have loaded, so
  // the list never flashes in alphabetical order before jumping to the
  // most-opinions sort once `sortedGroups` can finally tell them apart.
  useEffect(() => {
    const missing = groups.map((g) => g.disciplineId).filter((id) => !(id in statsByDiscipline));
    if (missing.length === 0) {
      setStatsLoading(false);
      return;
    }
    setStatsLoading(true);
    api.getDisciplineStatsBulk(missing).then((stats) => {
      setStatsByDiscipline((prev) => ({ ...prev, ...stats }));
      setStatsLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);

  const showSkeleton = loading || statsLoading;

  return (
    <div>
      <PageHero
        kicker="Avaliação Ética & Anônima"
        title="Opiniões de turmas"
        subtitle="Como é a disciplina com cada professor — estruturado, construtivo e protegido por criptografia."
        badge={
          <Tag tone="accent" icon={<Lock size={12} aria-hidden="true" />}>
            Hash SHA-256
          </Tag>
        }
        tourPageKey="opinioes"
      />

      <div data-tour="opinioes-tabs" className="flex gap-2 flex-wrap mb-5" role="tablist" aria-label="Seções de opiniões">
        <TagButton tone={tab === 'explore' ? 'selected' : 'outline'} onClick={() => setTab('explore')}>
          Explorar turmas
        </TagButton>
        <TagButton tone={tab === 'mine' ? 'selected' : 'outline'} onClick={() => setTab('mine')}>
          Minhas opiniões
        </TagButton>
      </div>

      {tab === 'mine' ? (
        <MyOpinionsPanel state={myState} onExplore={() => setTab('explore')} />
      ) : (
        <>
          <div data-tour="opinioes-search" className="flex gap-2.5 mb-6 flex-wrap">
            <div className="flex-1 min-w-[220px] flex items-center gap-2.5 border border-line bg-surface rounded-md py-11px px-15px text-ink-3 focus-within:border-accent">
              <Search size={16} aria-hidden="true" />
              <input
                placeholder="Buscar disciplina, código ou professor..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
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
          </div>

          {showSkeleton && <SkeletonGrid />}

          {!showSkeleton && groups.length === 0 && (
            <EmptyState
              icon={<MessageSquare size={26} />}
              title="Nenhuma opinião ainda"
              description="Nenhuma turma encontrada para essa busca — limpe o filtro ou explore outras disciplinas."
            />
          )}

          {!showSkeleton && sortedGroups.length > 0 && (
            <div data-tour="opinioes-list" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {sortedGroups.map((group) => {
                const stats = statsByDiscipline[group.disciplineId] ?? [];
                const statsByProfessor = new Map(stats.map((s) => [s.professor, s]));
                return (
                  <Card key={group.disciplineId} padding="md" accent={ACCENT_VAR[group.disciplineAccent]}>
                    <div className="flex justify-between items-baseline gap-2 mb-3">
                      <div className="font-heading font-bold text-14-5 text-ink">{group.disciplineName}</div>
                      <span className="font-mono text-10-5 font-semibold text-ink-3 bg-surface-sunken border border-line px-2 py-0.5 rounded-full shrink-0">
                        {group.disciplineCode}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2">
                      {group.professors.map((p) => {
                        const s = statsByProfessor.get(p.professor);
                        const generalHref = `/opinioes/professor/${group.disciplineId}?professor=${encodeURIComponent(p.professor)}`;
                        return (
                          <div
                            key={p.professor}
                            className="border border-line rounded-md py-2.5 px-3 bg-surface/60 [transition:box-shadow_0.18s_ease,border-color_0.18s_ease,transform_0.18s_ease] hover:shadow-md hover:border-line-strong hover:-translate-y-0.5"
                          >
                            <Link href={generalHref} className="block no-underline text-inherit cursor-pointer">
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="font-semibold text-13 text-ink">{p.professor}</div>
                                <Tag tone={s ? 'accent' : 'neutral'}>
                                  {s ? `${s.stats.totalReviews} opiniões` : 'Sem opiniões ainda'}
                                </Tag>
                              </div>
                              {s && (
                                <div className="mt-2.5">
                                  <p className="text-11-5 text-ink-2 mb-2">{summarizeProfessor(s.stats)}</p>
                                  <MiniBars stats={s.stats} />
                                </div>
                              )}
                            </Link>
                            {p.semesters.length > 0 && (
                              <div className="flex gap-1.5 flex-wrap mt-2 pt-2 border-t border-line">
                                {p.semesters.map((sem) => (
                                  <Link key={sem.offeringId} href={`/opinioes/${sem.offeringId}`} className="no-underline">
                                    <TagButton tone="outline">{sem.semester}</TagButton>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MyOpinionsPanel({ state, onExplore }: { state: MyOpinionsState; onExplore: () => void }) {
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
        <Lock size={15} style={{ flexShrink: 0, color: 'var(--color-accent)' }} />
        <span>
          Faça login para acompanhar as opiniões que você enviou e o status da moderação —{' '}
          <Link href="/login" className="underline font-semibold text-accent-dark">
            clique aqui pra entrar
          </Link>
          .
        </span>
      </div>
    );
  }

  if (state.kind === 'error') {
    return <p className="text-13 text-danger">Não foi possível carregar suas opiniões.</p>;
  }

  if (state.items.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare size={26} />}
        title="Você ainda não enviou opiniões"
        description="Escolha uma disciplina, professor e semestre para ajudar os próximos alunos. É permitido 1 envio por turma (você pode editar quando quiser)."
        action={
          <TagButton tone="selected" onClick={onExplore}>
            Explorar turmas
          </TagButton>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {state.items.map((item) => {
        const hasComment = Boolean(item.comment && item.comment.trim().length > 0);
        const metrics = [
          item.materialQuality !== null ? `Material ${item.materialQuality}/5` : null,
          item.examDifficulty !== null ? `Provas ${item.examDifficulty}/5` : null,
          item.workDifficulty !== null ? `Trabalhos ${item.workDifficulty}/5` : null,
          item.attendance ? ATTENDANCE_LABEL[item.attendance] ?? item.attendance : null,
          item.groupWork ? GROUP_WORK_LABEL[item.groupWork] ?? item.groupWork : null,
        ].filter(Boolean);

        return (
          <Card key={item.offeringId} padding="md">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="font-heading font-bold text-14-5 text-ink">
                  {item.disciplineName}{' '}
                  <span className="text-11 font-semibold text-ink-3">({item.disciplineCode})</span>
                </div>
                <div className="text-12-5 text-ink-2 mt-0.5">
                  {item.professor} · {item.semester} · {new Date(item.createdAt).toLocaleDateString('pt-BR')}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {!hasComment || item.commentStatus === 'published' ? (
                  <Tag tone="good" icon={<CheckCircle2 size={13} aria-hidden />}>
                    Publicado
                  </Tag>
                ) : item.commentStatus === 'pending' ? (
                  <Tag tone="warn" icon={<Clock3 size={13} aria-hidden />}>
                    Comentário em revisão
                  </Tag>
                ) : (
                  <Tag tone="danger" icon={<XCircle size={13} aria-hidden />}>
                    Comentário não aprovado
                  </Tag>
                )}
                <ButtonLink href={`/opinioes/${item.offeringId}`} variant="secondary" size="sm">
                  Editar / Ver turma
                </ButtonLink>
              </div>
            </div>

            {metrics.length > 0 && (
              <div className="flex gap-1.5 flex-wrap mt-3">
                {metrics.map((m) => (
                  <Tag key={m} tone="neutral">
                    {m}
                  </Tag>
                ))}
              </div>
            )}

            {hasComment && (
              <p className="text-13 text-ink leading-[1.55] mt-3 bg-surface-sunken rounded-md p-3">{item.comment}</p>
            )}

            {hasComment && item.commentStatus !== 'published' && item.moderationReason && (
              <p
                className={`text-12 mt-2.5 rounded-md py-2 px-3 ${
                  item.commentStatus === 'rejected'
                    ? 'bg-danger-tint text-danger'
                    : 'bg-warn-tint text-accent-2-ink'
                }`}
              >
                <strong>{item.commentStatus === 'rejected' ? 'Motivo:' : 'Em revisão:'}</strong>{' '}
                {item.moderationReason}
              </p>
            )}
          </Card>
        );
      })}
    </div>
  );
}
