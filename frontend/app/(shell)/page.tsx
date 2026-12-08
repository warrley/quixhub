'use client';

import {
  ArrowUpRight,
  BookOpen,
  Calculator,
  CalendarDays,
  ChevronRight,
  Compass,
  ExternalLink,
  FolderUp,
  GraduationCap,
  MessageSquareHeart,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Avatar } from '@/components/Avatar';
import { ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { DisciplineCard } from '@/components/DisciplineCard';
import { EmptyState } from '@/components/EmptyState';
import { EventChip } from '@/components/EventChip';
import { Greeting } from '@/components/Greeting';
import { MaterialCard } from '@/components/MaterialCard';
import { MonolithSkyline } from '@/components/QuixadaMotif';
import { BusScheduleCard } from '@/components/bus/BusScheduleCard';
import { MenuTodayCard } from '@/components/menu/MenuTodayCard';
import { CardSkeleton, RowSkeleton } from '@/components/Skeleton';
import { Tag } from '@/components/Tag';
import type { CalendarEvent, Discipline, Material } from '@/data/types';
import { api, type CurrentUser } from '@/lib/api';
import { computeIra, isEntryPredicted } from '@/lib/ira';
import type { CampusStudent } from '@/lib/iraCampus';
import type { CampusSnapshotRequest, CampusSnapshotResponse } from '@/lib/iraCampusApi';
import { normalizeCourse } from '@/lib/iraCampusData';
import { useIra } from '@/lib/iraStore';
import { clampIra } from '@/lib/statistics';
import { useTour } from '@/lib/tourContext';
import { useTrackedDisciplines } from '@/lib/trackedDisciplinesStore';

const CAMPUS_UTILITIES = [
  {
    href: '/materiais/enviar',
    icon: FolderUp,
    tile: 'bg-accent-tint text-accent-dark',
    title: 'Enviar material',
    subtitle: 'Provas e resumos',
    external: false,
  },
  {
    href: '/opinioes?tab=minhas',
    icon: MessageSquareHeart,
    tile: 'bg-accent-2-tint text-accent-2-ink',
    title: 'Minhas opiniões',
    subtitle: 'Status e moderação',
    external: false,
  },
  {
    href: 'https://si3.ufc.br/sigaa',
    icon: GraduationCap,
    tile: 'bg-accent-3-tint text-accent-3-dark',
    title: 'SIGAA UFC',
    subtitle: 'Matrícula e notas',
    external: true,
  },
  {
    href: 'https://si3.ufc.br/public/iniciarConsultaSaldo.do',
    icon: Wallet,
    tile: 'bg-accent-4-tint text-accent-4-dark',
    title: 'Saldo do RU',
    subtitle: 'Cartão e GRU',
    external: true,
  },
] as const;

interface StoredIraIdentity {
  claimed?: CampusStudent | null;
  studentName?: string | null;
}

export default function Home() {
  const { state, ira } = useIra();
  const { trackedIds, hydrated: trackedHydrated } = useTrackedDisciplines();
  const { startPageTour } = useTour();

  const [identity, setIdentity] = useState<StoredIraIdentity>({});
  const [accountUser, setAccountUser] = useState<CurrentUser | null>(null);
  const [snapshot, setSnapshot] = useState<CampusSnapshotResponse | null>(null);
  const [allDisciplines, setAllDisciplines] = useState<Discipline[] | null>(null);
  const [allMaterials, setAllMaterials] = useState<Material[] | null>(null);
  const [myMaterials, setMyMaterials] = useState<Material[] | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[] | null>(null);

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
      .me()
      .then((user) => {
        setAccountUser(user);
        return api.getMyMaterials().then(setMyMaterials).catch(() => setMyMaterials([]));
      })
      .catch(() => {
        setAccountUser(null);
        setMyMaterials(null);
      });
    api
      .getDisciplines()
      .then(setAllDisciplines)
      .catch(() => setAllDisciplines([]));
    api
      .getMaterials()
      .then(setAllMaterials)
      .catch(() => setAllMaterials([]));

    const now = new Date();
    const toIso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 45);
    api
      .getCalendarEvents(toIso(now), toIso(end))
      .then(setCalendarEvents)
      .catch(() => setCalendarEvents([]));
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

  const upcomingEvents = useMemo(() => {
    if (!calendarEvents) return [];
    const trackedOnly = trackedIds.size > 0 ? calendarEvents.filter((e) => trackedIds.has(e.disciplineId)) : [];
    const pool = trackedOnly.length > 0 ? trackedOnly : calendarEvents;
    return pool.slice(0, 3);
  }, [calendarEvents, trackedIds]);

  const resolvedName = identity.studentName?.trim() || accountUser?.name?.trim() || null;
  const firstName = resolvedName ? resolvedName.split(/\s+/)[0] : null;
  const displayCourse = claimedCourse ?? accountUser?.course ?? null;
  const displayedIra = officialIra ?? ira;

  return (
    <div>
      <section
        data-tour="home-hero"
        className="relative overflow-hidden rounded-xl border border-line bg-surface-raised shadow-sm mt-2 mb-8"
      >
        <div className="h-1.5 w-full bg-gradient-monolith" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-hero pointer-events-none" aria-hidden="true" />
        <MonolithSkyline className="absolute right-0 bottom-0 h-[160px] w-[440px] text-accent opacity-70" />

        <div className="relative flex flex-col gap-5 p-5 sm:p-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 font-heading font-bold text-10-5 uppercase tracking-[0.06em] text-accent-2-ink bg-accent-2-tint px-2.5 py-0.5 rounded-full mb-2.5">
              UFC Quixadá · Terra dos Monólitos
            </div>

            {resolvedName && firstName ? (
              <div className="flex items-center gap-4 min-w-0">
                <Avatar name={resolvedName} size="lg" />
                <div className="min-w-0">
                  <p className="text-13 text-ink-2">
                    <Greeting />
                  </p>
                  <h1 className="font-heading font-bold text-25 leading-tight text-ink">{firstName}</h1>
                  <p className="text-12-5 text-ink-2 mt-0.5 truncate">
                    {displayCourse ? `${displayCourse} · Campus Quixadá` : 'Campus de Quixadá'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="min-w-0">
                <p className="text-13 text-ink-2">
                  <Greeting />
                </p>
                <h1 className="font-heading font-bold text-25 leading-tight text-ink">Bem-vindo ao QuixHub</h1>
                <p className="text-13 text-ink-2 mt-1 max-w-[480px] leading-relaxed">
                  Materiais de prova, opiniões anônimas sobre turmas, cardápio do RU e calculadora de IRA da UFC Quixadá.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap mt-4">
              <ButtonLink href="/catalogo" size="sm">
                <BookOpen size={14} aria-hidden="true" /> Explorar disciplinas
              </ButtonLink>
              <ButtonLink href="/materiais/enviar" variant="secondary" size="sm">
                <FolderUp size={14} aria-hidden="true" /> Enviar material
              </ButtonLink>
              <button
                type="button"
                onClick={() => startPageTour('home')}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-line bg-surface/85 text-ink-2 font-heading font-semibold text-12-5 cursor-pointer [transition:background-color_0.15s_ease,color_0.15s_ease,border-color_0.15s_ease] hover:bg-accent-tint hover:text-accent-dark hover:border-accent"
              >
                <Sparkles size={13} aria-hidden="true" /> Tutorial
              </button>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 xl:w-[360px] xl:shrink-0">
            <HeroStat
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
              label="Materiais enviados"
              value={accountUser === null || myMaterials === null ? '—' : String(myMaterials.length)}
              hint={
                accountUser === null
                  ? 'entre para enviar'
                  : myMaterials === null
                    ? 'carregando...'
                    : myMaterials.length === 1
                      ? 'enviado por você'
                      : 'enviados por você'
              }
            />
          </dl>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-8 min-w-0">
          <section data-tour="home-tracked">
            <SectionHeader
              title="Disciplinas acompanhadas"
              action={
                <SectionLink href="/catalogo">
                  <Plus size={14} strokeWidth={2.5} aria-hidden="true" /> Adicionar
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

          <section data-tour="home-materials">
            <SectionHeader
              title="Materiais recentes"
              action={
                <SectionLink href="/materiais">
                  Ver todos <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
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
                  Ver catálogo <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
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
          <section data-tour="home-ru">
            <SectionHeader
              title="Hoje no RU"
              action={
                <SectionLink href="/cardapio">
                  Ver semana <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
                </SectionLink>
              }
            />
            <MenuTodayCard />
          </section>

          <section data-tour="home-bus">
            <SectionHeader title="Ônibus do campus" />
            <BusScheduleCard />
          </section>

          <section data-tour="home-performance">
            <SectionHeader title="Seu desempenho" />
            <PerformanceCard
              ira={displayedIra}
              predictedIra={hasSimulated && ira !== null ? ira : null}
              snapshot={snapshot}
              course={claimedCourse}
            />
          </section>

          <section>
            <SectionHeader
              title="Próximas datas"
              action={
                <SectionLink href="/calendario">
                  Ver agenda <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" />
                </SectionLink>
              }
            />
            {calendarEvents === null ? (
              <div className="flex flex-col gap-2">
                <RowSkeleton />
              </div>
            ) : upcomingEvents.length === 0 ? (
              <Card padding="md" className="flex items-center justify-between gap-3 flex-wrap">
                <span className="inline-flex items-center gap-2 text-12-5 text-ink-2">
                  <CalendarDays size={15} className="text-ink-3 shrink-0" aria-hidden="true" />
                  Nenhuma prova ou entrega marcada.
                </span>
                <ButtonLink href="/calendario" variant="secondary" size="sm">
                  Marcar
                </ButtonLink>
              </Card>
            ) : (
              <div className="flex flex-col gap-2">
                {upcomingEvents.map((ev) => (
                  <EventChip key={ev.id} event={ev} />
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionHeader title="Utilidades do campus" />
            <div className="grid grid-cols-2 gap-2.5">
              {CAMPUS_UTILITIES.map(({ href, icon: Icon, tile, title, subtitle, external }) => {
                const content = (
                  <Card interactive padding="sm" className="h-full flex flex-col justify-between gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${tile}`}>
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      {external ? (
                        <ExternalLink size={13} className="text-ink-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight size={14} className="text-ink-3 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <div>
                      <div className="font-heading font-bold text-13 text-ink leading-snug">{title}</div>
                      <div className="text-11 text-ink-2 mt-0.5">{subtitle}</div>
                    </div>
                  </Card>
                );

                return external ? (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block no-underline text-inherit rounded-lg"
                  >
                    {content}
                  </a>
                ) : (
                  <Link key={href} href={href} className="block no-underline text-inherit rounded-lg">
                    {content}
                  </Link>
                );
              })}
            </div>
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
