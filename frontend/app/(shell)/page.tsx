'use client';

import { ArrowUpRight, BookOpen, Calculator, ChevronRight, Compass, FolderOpen, MessageSquare, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Avatar } from '@/components/Avatar';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { DisciplineCard } from '@/components/DisciplineCard';
import { EmptyState } from '@/components/EmptyState';
import { Greeting } from '@/components/Greeting';
import { MaterialCard } from '@/components/MaterialCard';
import { MenuTodayCard } from '@/components/menu/MenuTodayCard';
import { CardSkeleton, RowSkeleton } from '@/components/Skeleton';
import { Tag } from '@/components/Tag';
import type { Discipline, Material } from '@/data/types';
import { api } from '@/lib/api';
import { computeIra, isEntryPredicted } from '@/lib/ira';
import type { CampusStudent } from '@/lib/iraCampus';
import type { CampusSnapshotRequest, CampusSnapshotResponse } from '@/lib/iraCampusApi';
import { normalizeCourse } from '@/lib/iraCampusData';
import { useIra } from '@/lib/iraStore';
import { clampIra } from '@/lib/statistics';
import { useTrackedDisciplines } from '@/lib/trackedDisciplinesStore';

// Shortcuts render as compact rows with a tinted icon tile — deliberately not
// the accent-bar card, so they don't read as one more discipline card.
const QUICK_LINKS = [
  { href: '/catalogo', icon: BookOpen, tile: 'bg-accent-tint text-accent-dark', title: 'Catálogo', description: 'Encontre disciplinas, ementas e turmas do campus.' },
  { href: '/opinioes', icon: MessageSquare, tile: 'bg-accent-2-tint text-accent-2-ink', title: 'Opiniões', description: 'Veja como é a disciplina com cada professor.' },
  { href: '/materiais', icon: FolderOpen, tile: 'bg-accent-4-tint text-accent-4-dark', title: 'Materiais', description: 'Provas, resumos e códigos enviados pela turma.' },
  { href: '/ira', icon: Calculator, tile: 'bg-accent-3-tint text-accent-3-dark', title: 'Calculadora de IRA', description: 'Importe seu histórico e veja sua posição no curso.' },
] as const;

interface StoredIraIdentity {
  claimed?: CampusStudent | null;
  studentName?: string | null;
}

export default function Home() {
  const { state, ira } = useIra();
  const { trackedIds, hydrated: trackedHydrated } = useTrackedDisciplines();

  const [identity, setIdentity] = useState<StoredIraIdentity>({});
  const [snapshot, setSnapshot] = useState<CampusSnapshotResponse | null>(null);
  const [allDisciplines, setAllDisciplines] = useState<Discipline[] | null>(null);
  const [allMaterials, setAllMaterials] = useState<Material[] | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('quixhub-ira-identity');
      if (raw) {
        const parsed = JSON.parse(raw) as StoredIraIdentity;
        setIdentity({
          claimed: parsed.claimed ?? null,
          studentName: typeof parsed.studentName === 'string' ? parsed.studentName : null,
        });
      }
    } catch {
      // ignore invalid stored state
    }
  }, []);

  useEffect(() => {
    api
      .getDisciplines()
      .then(setAllDisciplines)
      .catch(() => setAllDisciplines([]));
    api
      .getMaterials()
      .then(setAllMaterials)
      .catch(() => setAllMaterials([]));
  }, []);

  const hasSimulated = useMemo(() => state.entries.some((e) => isEntryPredicted(e)), [state.entries]);
  const officialIra = useMemo(
    () => (hasSimulated ? computeIra(state.entries.filter((e) => !isEntryPredicted(e))) : ira),
    [hasSimulated, state.entries, ira],
  );
  const hasPdf = useMemo(() => state.entries.some((e) => e.source === 'pdf'), [state.entries]);
  const claimedCourse = normalizeCourse(identity.claimed?.course);

  useEffect(() => {
    if (ira === null) {
      setSnapshot(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const payload: CampusSnapshotRequest = {
        ira: officialIra ?? ira,
        referenceIra: officialIra ?? ira,
        ghostIra: null,
        predictedIra: hasSimulated ? ira : null,
        course: claimedCourse,
        myCourse: claimedCourse,
        group: 'ativos',
        rankingFilter: {
          scope: claimedCourse ? 'curso' : 'campus',
          cohort: 'ativos',
          fromIngresso: '2023.1',
          toIngresso: '2026.1',
        },
        podiumSize: 5,
        usePredictedRanking: false,
        ingresso: identity.claimed?.ingresso ?? null,
        inferredIngresso: null,
        claimed: identity.claimed ?? null,
        hasPdf,
      };
      try {
        const res = await fetch('/api/ira/campus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as CampusSnapshotResponse;
        setSnapshot(data);
      } catch {
        // ignore aborted or offline fetch
      }
    }, 60);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [ira, officialIra, hasSimulated, claimedCourse, identity.claimed, hasPdf]);

  const trackedDisciplines = useMemo(() => {
    if (!allDisciplines) return [];
    return allDisciplines.filter((d) => trackedIds.has(d.id));
  }, [allDisciplines, trackedIds]);

  const featuredDisciplines = useMemo(() => {
    if (!allDisciplines) return [];
    return [...allDisciplines]
      .filter((d) => !trackedIds.has(d.id))
      .sort((a, b) => b.materialsCount + b.responses - (a.materialsCount + a.responses))
      .slice(0, 4);
  }, [allDisciplines, trackedIds]);

  const recentMaterials = useMemo(() => {
    if (!allMaterials) return [];
    const trackedOnly = trackedIds.size > 0 ? allMaterials.filter((m) => trackedIds.has(m.disciplineId)) : [];
    const pool = trackedOnly.length > 0 ? trackedOnly : allMaterials;
    return [...pool].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, 4);
  }, [allMaterials, trackedIds]);

  const trackedMaterialsTotal = useMemo(
    () => trackedDisciplines.reduce((sum, d) => sum + d.materialsCount, 0),
    [trackedDisciplines],
  );

  const trimmedName = identity.studentName?.trim();
  const firstName = trimmedName ? trimmedName.split(/\s+/)[0] : null;
  const displayedIra = officialIra ?? ira;
  const percentile = snapshot?.available ? snapshot.distribution.percentile : null;
  const topPercent = percentile !== null ? Math.max(0.1, 100 - percentile) : null;

  return (
    <div>
      <section className="relative overflow-hidden rounded-xl border border-line bg-surface-raised shadow-sm mt-2 mb-8">
        <div className="absolute inset-0 bg-gradient-hero pointer-events-none" aria-hidden />
        <div className="relative flex flex-col gap-5 p-5 mid:p-6 xl:flex-row xl:items-center xl:justify-between">
          {trimmedName && firstName ? (
            <div className="flex items-center gap-4 min-w-0">
              <Avatar name={trimmedName} size="lg" />
              <div className="min-w-0">
                <p className="text-13 text-ink-2">
                  <Greeting />
                </p>
                <h1 className="font-heading font-bold text-25 leading-tight text-ink">{firstName}</h1>
                <p className="text-12-5 text-ink-2 mt-0.5 truncate">
                  {claimedCourse ? `${claimedCourse} · UFC Quixadá` : 'UFC Quixadá'}
                </p>
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <p className="text-13 text-ink-2">
                <Greeting />
              </p>
              <h1 className="font-heading font-bold text-25 leading-tight text-ink">Bem-vindo ao QuixHub</h1>
              <p className="text-12-5 text-ink-2 mt-0.5">
                Materiais, opiniões de turmas e calculadora de IRA da UFC Quixadá.
              </p>
            </div>
          )}

          {/* Phones get the first stat on its own full-width row — three
              tiles side by side at 390px truncate every label. */}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3 xl:w-[520px] xl:shrink-0">
            <HeroStat
              className="col-span-2 sm:col-span-1"
              label="Acompanhadas"
              value={trackedHydrated && allDisciplines !== null ? String(trackedDisciplines.length) : '—'}
              hint={
                trackedDisciplines.length > 0
                  ? trackedDisciplines.length === 1
                    ? 'disciplina ativa'
                    : 'disciplinas ativas'
                  : 'explore o catálogo'
              }
            />
            <HeroStat
              label="Materiais"
              value={
                allMaterials === null
                  ? '—'
                  : String(trackedDisciplines.length > 0 ? trackedMaterialsTotal : allMaterials.length)
              }
              hint={trackedDisciplines.length > 0 ? 'nas suas disciplinas' : 'publicados pela turma'}
            />
            <HeroStat
              label="Seu IRA"
              value={displayedIra !== null ? clampIra(displayedIra).toFixed(2) : '—'}
              hint={topPercent !== null ? `Top ${topPercent.toFixed(1)}%` : displayedIra !== null ? 'calculado' : 'importe o SIGAA'}
            />
          </dl>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-8 min-w-0">
          <section>
            <SectionHeader
              title="Disciplinas acompanhadas"
              action={
                <SectionLink href="/catalogo">
                  <Plus size={14} strokeWidth={2.5} /> Adicionar
                </SectionLink>
              }
            />
            {!trackedHydrated || (trackedIds.size > 0 && allDisciplines === null) ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <CardSkeleton />
                <CardSkeleton />
              </div>
            ) : trackedDisciplines.length === 0 ? (
              <EmptyState
                icon={<Compass size={26} />}
                title="Nenhuma disciplina"
                description="Acompanhe disciplinas do catálogo para acessá-las rapidamente aqui."
                action={<ButtonLink href="/catalogo">Explorar catálogo</ButtonLink>}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {trackedDisciplines.map((d) => (
                  <DisciplineCard key={d.id} discipline={d} />
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionHeader
              title="Materiais recentes"
              action={
                <SectionLink href="/materiais">
                  Ver todos <ChevronRight size={14} strokeWidth={2.5} />
                </SectionLink>
              }
            />
            {allMaterials === null ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <RowSkeleton />
                <RowSkeleton />
              </div>
            ) : recentMaterials.length === 0 ? (
              <Card padding="md" className="flex items-center justify-between flex-wrap gap-3">
                <p className="text-13 text-ink-2">Ainda não há materiais publicados — que tal enviar o primeiro?</p>
                <ButtonLink href="/materiais/enviar" variant="secondary" size="sm">
                  Enviar material
                </ButtonLink>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentMaterials.map((m) => (
                  <MaterialCard key={m.id} material={m} />
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionHeader
              title="Disciplinas em destaque"
              action={
                <SectionLink href="/catalogo">
                  Ver catálogo <ChevronRight size={14} strokeWidth={2.5} />
                </SectionLink>
              }
            />
            {allDisciplines === null ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <CardSkeleton key={i} />
                ))}
              </div>
            ) : featuredDisciplines.length === 0 ? (
              <Card padding="md">
                <p className="text-13 text-ink-2">Nenhuma disciplina disponível no momento.</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {featuredDisciplines.map((d) => (
                  <DisciplineCard key={d.id} discipline={d} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-8 min-w-0">
          <section>
            <SectionHeader
              title="Hoje no RU"
              action={
                <SectionLink href="/cardapio">
                  Ver semana <ChevronRight size={14} strokeWidth={2.5} />
                </SectionLink>
              }
            />
            <MenuTodayCard />
          </section>

          <section>
            <SectionHeader title="Seu desempenho" />
            <PerformanceCard
              ira={displayedIra}
              predictedIra={hasSimulated && ira !== null ? ira : null}
              snapshot={snapshot}
              course={claimedCourse}
            />
          </section>

          <section>
            <SectionHeader title="Atalhos" />
            <Card padding="none">
              <ul className="divide-y divide-line">
                {QUICK_LINKS.map(({ href, icon: Icon, tile, title, description }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="group flex items-center gap-3 px-4 py-3.5 no-underline text-inherit [transition:background-color_0.15s_ease] hover:bg-surface-sunken focus-visible:-outline-offset-2"
                    >
                      <span className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${tile}`}>
                        <Icon size={18} />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-heading font-bold text-13-5 text-ink">{title}</span>
                        <span className="block text-xs text-ink-2 leading-snug mt-px">{description}</span>
                      </span>
                      <ArrowUpRight
                        size={16}
                        className="shrink-0 text-ink-3 [transition:color_0.15s_ease,transform_0.15s_ease] group-hover:text-accent group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}

function HeroStat({ label, value, hint, className }: { label: string; value: string; hint: string; className?: string }) {
  return (
    <div
      className={`min-w-0 rounded-md border border-line bg-[color-mix(in_oklab,var(--color-surface)_75%,transparent)] px-3 py-2.5 sm:px-4 sm:py-3 ${className ?? ''}`}
    >
      <dt className="font-heading font-bold text-10-5 uppercase tracking-[0.04em] text-ink-2 truncate">{label}</dt>
      <dd className="font-heading font-bold text-17 sm:text-19 text-ink mt-0.5 truncate tabular-nums">{value}</dd>
      <dd className="text-11 sm:text-11-5 text-ink-2 truncate" title={hint}>
        {hint}
      </dd>
    </div>
  );
}

function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    // min-h matches a header that has a SectionLink, so headers with and
    // without an action line up when the two columns sit side by side.
    <div className="flex items-center justify-between gap-3 mb-3 min-h-8">
      <h2 className="font-heading font-bold text-17 text-ink">{title}</h2>
      {action}
    </div>
  );
}

// Padded and offset so the visible text stays flush with the section edge
// while the tap/hover target is comfortably larger than the 12.5px label.
function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 -mr-2 py-1.5 px-2 rounded-md font-heading font-semibold text-12-5 text-accent no-underline [transition:background-color_0.15s_ease] hover:bg-accent-tint"
    >
      {children}
    </Link>
  );
}

function PerformanceCard({
  ira,
  predictedIra,
  snapshot,
  course,
}: {
  ira: number | null;
  predictedIra: number | null;
  snapshot: CampusSnapshotResponse | null;
  course: string | null;
}) {
  if (ira === null) {
    return (
      <Card padding="md">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-md bg-accent-3-tint text-accent-3-dark flex items-center justify-center shrink-0">
            <Calculator size={18} />
          </span>
          <div>
            <h3 className="font-heading font-bold text-14-5 text-ink">Descubra seu IRA</h3>
            <p className="text-13 text-ink-2 leading-snug mt-1">
              Importe o histórico do SIGAA e veja sua posição entre os alunos do curso.
            </p>
          </div>
        </div>
        <ButtonLink href="/ira" block className="mt-4">
          Calcular IRA
        </ButtonLink>
      </Card>
    );
  }

  const percentile = snapshot?.available ? snapshot.distribution.percentile : null;
  const topPercent = percentile !== null ? Math.max(0.1, 100 - percentile) : null;
  const scopeLabel = course ?? 'Campus';

  return (
    <Card padding="md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-12-5 font-semibold text-ink-2">IRA atual</div>
          <div className="font-heading font-bold text-28 leading-tight text-ink tabular-nums">
            {clampIra(ira).toFixed(2)}
          </div>
          {predictedIra !== null && (
            <div className="mt-1.5">
              <Tag tone="accent2">Previsão: {clampIra(predictedIra).toFixed(2)}</Tag>
            </div>
          )}
        </div>
        {topPercent !== null && <Tag tone="accent3">Top {topPercent.toFixed(1)}%</Tag>}
      </div>
      {snapshot?.available && percentile !== null && (
        <div className="mt-4">
          <div
            className="relative h-2 rounded-full bg-surface-sunken"
            role="img"
            aria-label={`Melhor que ${Math.round(percentile)}% dos alunos (${scopeLabel})`}
          >
            <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-brand" style={{ width: `${percentile}%` }} />
            <div
              className="absolute top-1/2 w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface-raised border-2 border-accent shadow-sm"
              style={{ left: `${percentile}%` }}
            />
          </div>
          <p className="text-xs text-ink-2 mt-2">
            {snapshot.distribution.rank}º de {snapshot.distribution.totalCount} ({scopeLabel}) · Melhor que{' '}
            {Math.round(percentile)}%.
          </p>
        </div>
      )}
      <Link
        href="/ira"
        className="inline-flex items-center gap-1 mt-3 -ml-2 py-1.5 px-2 rounded-md font-heading font-semibold text-12-5 text-accent no-underline hover:bg-accent-tint"
      >
        Ver análise completa <ChevronRight size={14} strokeWidth={2.5} />
      </Link>
    </Card>
  );
}
