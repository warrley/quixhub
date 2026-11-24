'use client';

import { BookOpen, Calculator, Compass, FolderOpen, MessageSquare, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DisciplineCard } from '@/components/DisciplineCard';
import { EmptyState } from '@/components/EmptyState';
import { Greeting } from '@/components/Greeting';
import { CardSkeleton } from '@/components/Skeleton';
import { Tag } from '@/components/Tag';
import type { Discipline } from '@/data/types';
import { api } from '@/lib/api';
import { computeIra, isEntryPredicted } from '@/lib/ira';
import type { CampusStudent } from '@/lib/iraCampus';
import type { CampusSnapshotRequest, CampusSnapshotResponse } from '@/lib/iraCampusApi';
import { normalizeCourse } from '@/lib/iraCampusData';
import { useIra } from '@/lib/iraStore';
import { clampIra } from '@/lib/statistics';
import { useTrackedDisciplines } from '@/lib/trackedDisciplinesStore';

const QUICK_LINKS = [
  {
    href: '/catalogo',
    icon: BookOpen,
    accent: 'var(--gradient-brand)',
    iconTone: 'var(--color-accent)',
    title: 'Catálogo',
    description: 'Encontre disciplinas, ementas e turmas do campus.',
  },
  {
    href: '/opinioes',
    icon: MessageSquare,
    accent: 'var(--gradient-warm)',
    iconTone: 'var(--color-accent-2-ink)',
    title: 'Opiniões',
    description: 'Veja como é a disciplina com cada professor.',
  },
  {
    href: '/materiais',
    icon: FolderOpen,
    accent: 'linear-gradient(180deg, var(--color-accent-4), var(--color-accent-2))',
    iconTone: 'var(--color-accent-4-dark)',
    title: 'Materiais',
    description: 'Provas, resumos e códigos compartilhados pela turma.',
  },
  {
    href: '/ira',
    icon: Calculator,
    accent: 'linear-gradient(180deg, var(--color-accent-3), var(--color-accent))',
    iconTone: 'var(--color-accent-3)',
    title: 'Calculadora de IRA',
    description: 'Importe seu histórico e veja sua posição no curso.',
  },
] as const;

interface StoredIraIdentity {
  claimed?: CampusStudent | null;
  studentName?: string | null;
}

export default function Home() {
  const router = useRouter();
  const searchId = useId();
  const { state, ira } = useIra();
  const { trackedIds, hydrated: trackedHydrated } = useTrackedDisciplines();

  const [searchInput, setSearchInput] = useState('');
  const [identity, setIdentity] = useState<StoredIraIdentity>({});
  const [snapshot, setSnapshot] = useState<CampusSnapshotResponse | null>(null);
  const [allDisciplines, setAllDisciplines] = useState<Discipline[] | null>(null);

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

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = searchInput.trim();
    router.push(q ? `/catalogo?q=${encodeURIComponent(q)}` : '/catalogo');
  }

  const trimmedName = identity.studentName?.trim();
  const firstName = trimmedName ? trimmedName.split(/\s+/)[0] : null;
  const displayedIra = officialIra ?? ira;
  const topPercent = snapshot?.available ? Math.max(0.1, 100 - snapshot.distribution.percentile) : null;

  return (
    <div>
      {trimmedName && firstName ? (
        <div className="flex items-center gap-3 my-2 mb-5">
          <Avatar name={trimmedName} size="lg" />
          <div>
            <div className="text-12-5 text-ink-2 mb-px">
              <Greeting />
            </div>
            <div className="font-heading font-bold text-22">{firstName}</div>
          </div>
        </div>
      ) : (
        <div className="my-2 mb-5">
          <div className="text-12-5 text-ink-2 mb-px">
            <Greeting />
          </div>
          <h1 className="font-heading font-bold text-22 mb-0.5">Bem-vindo ao QuixHub</h1>
          <p className="text-13 text-ink-2">Materiais, opiniões de turmas e calculadora de IRA da UFC Quixadá.</p>
        </div>
      )}

      <search className="mb-8">
        <form
          action="/catalogo"
          method="GET"
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-2.5 border border-line bg-surface rounded-md py-2 pr-2 pl-4 text-ink-3 shadow-sm"
        >
          <Search size={16} aria-hidden />
          <label htmlFor={searchId} className="sr-only">
            Buscar disciplinas, códigos ou professores
          </label>
          <input
            id={searchId}
            name="q"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar disciplinas, códigos ou professores..."
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            className="border-none outline-none bg-transparent flex-1 min-w-0 font-body text-13-5 text-ink"
          />
          <Button type="submit" size="sm">
            Buscar
          </Button>
        </form>
      </search>

      <div className="grid grid-cols-1 sm:grid-cols-2 min-[1000px]:grid-cols-4 gap-4 mb-8">
        {QUICK_LINKS.map(({ href, icon: Icon, accent, iconTone, title, description }) => (
          <Link key={href} href={href} className="block h-full" style={{ textDecoration: 'none', color: 'inherit' }}>
            <Card interactive padding="md" accent={accent} className="h-full pl-6">
              <div className="flex items-center gap-2.5 mb-2">
                <Icon size={18} style={{ color: iconTone }} />
                <div className="font-heading font-bold text-14-5">{title}</div>
              </div>
              <p className="text-13 text-ink-3 leading-snug">{description}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mb-8">
        <div className="flex justify-between items-baseline mb-3">
          <span className="font-heading font-bold text-14-5">Seu desempenho</span>
          <Link href="/ira" className="font-heading font-semibold text-11-5 text-accent no-underline hover:underline">
            Ver painel completo →
          </Link>
        </div>
        <Card padding="md" className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="text-13 text-ink-3 mb-1">IRA atual</div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-heading font-bold text-2xl text-ink tabular-nums">
                {displayedIra !== null ? clampIra(displayedIra).toFixed(4) : '—'}
              </span>
              {hasSimulated && ira !== null && (
                <Tag tone="accent2">Previsão: {clampIra(ira).toFixed(4)}</Tag>
              )}
            </div>
          </div>
          {snapshot?.available && topPercent !== null && (
            <div className="text-right">
              <div className="text-13 text-ink-3 mb-1.5">
                {snapshot.distribution.rank}º de {snapshot.distribution.totalCount}{' '}
                {claimedCourse ? `(${claimedCourse})` : '(Campus)'}
              </div>
              <Tag tone="accent3">Top {topPercent.toFixed(1)}%</Tag>
            </div>
          )}
          {ira === null && (
            <Link href="/ira" className="shrink-0">
              <Button variant="secondary">Importar histórico / Calcular IRA</Button>
            </Link>
          )}
        </Card>
      </div>

      <div className="mb-8">
        <div className="flex justify-between items-baseline mb-3">
          <span className="font-heading font-bold text-14-5">Disciplinas acompanhadas</span>
          <Link href="/catalogo" className="font-heading font-semibold text-11-5 text-accent no-underline hover:underline">
            adicionar mais
          </Link>
        </div>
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
            action={
              <Link href="/catalogo">
                <Button>Explorar catálogo</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {trackedDisciplines.map((d) => (
              <DisciplineCard key={d.id} discipline={d} />
            ))}
          </div>
        )}
      </div>

      <div className="mb-6">
        <div className="flex justify-between items-baseline mb-3">
          <span className="font-heading font-bold text-14-5">Disciplinas em destaque</span>
          <Link href="/catalogo" className="font-heading font-semibold text-11-5 text-accent no-underline hover:underline">
            ver catálogo
          </Link>
        </div>
        {allDisciplines === null ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : featuredDisciplines.length === 0 ? (
          <p className="text-13 text-ink-2">Nenhuma disciplina disponível no momento.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {featuredDisciplines.map((d) => (
              <DisciplineCard key={d.id} discipline={d} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
