'use client';

import { ArrowLeft, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { redirect, useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useState } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { MonolithSkyline } from '@/components/QuixadaMotif';
import { StatBar } from '@/components/StatBar';
import { Tag } from '@/components/Tag';
import { ApiError, api } from '@/lib/api';
import { summarizeProfessor } from '@/lib/feedbackSummary';
import { useTour } from '@/lib/tourContext';
import { Skeleton } from '@/components/Skeleton';
import type { Discipline, DisciplineProfessorStats, FeedbackComment, Offering } from '@/data/types';

const ATTENDANCE_LABEL: Record<string, string> = {
  sempre: 'Sempre cobrada',
  as_vezes: 'Às vezes cobrada',
  nao_cobra: 'Não cobra',
};

const GROUP_WORK_LABEL: Record<string, string> = {
  frequente: 'Frequente',
  raro: 'Raro',
  nao_tem: 'Não tem',
};

interface CommentWithSemester extends FeedbackComment {
  semester: string;
}

function PageSkeleton() {
  return (
    <div>
      <Skeleton className="h-[120px] rounded-lg my-2 mb-6" />
      <div className="flex flex-col gap-2.5 max-w-[500px]">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3.5 w-3/5" />
      </div>
    </div>
  );
}

// The "geral" view — a professor's combined record teaching one discipline,
// merged across every semester (offering) they've had it. Contrasts with
// /opinioes/[id], which is always one specific semester's offering.
export default function ProfessorDiscipline() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfessorDisciplineContent />
    </Suspense>
  );
}

function ProfessorDisciplineContent() {
  const params = useParams<{ disciplineId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const professor = searchParams.get('professor') ?? '';
  const semesterInputId = useId();
  const { startPageTour } = useTour();

  const [discipline, setDiscipline] = useState<Discipline | null | undefined>(undefined);
  const [stats, setStats] = useState<DisciplineProfessorStats | null | undefined>(undefined);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [comments, setComments] = useState<CommentWithSemester[]>([]);
  const [semesterInput, setSemesterInput] = useState('');
  const [semesterError, setSemesterError] = useState('');
  const [creatingOffering, setCreatingOffering] = useState(false);

  useEffect(() => {
    if (!professor) return;
    api
      .getDiscipline(params.disciplineId)
      .then(setDiscipline)
      .catch(() => setDiscipline(null));
    api
      .getDisciplineStats(params.disciplineId)
      .then((all) => setStats(all.find((s) => s.professor === professor) ?? null))
      .catch(() => setStats(null));
    api
      .getOfferingsByDiscipline(params.disciplineId)
      .then((all) => setOfferings(all.filter((o) => o.professor === professor)))
      .catch(() => setOfferings([]));
  }, [params.disciplineId, professor]);

  useEffect(() => {
    if (offerings.length === 0) return;
    Promise.all(
      offerings.map((o) => api.getOfferingComments(o.id).then((cs) => cs.map((c) => ({ ...c, semester: o.semester })))),
    )
      .then((groups) => {
        const merged = groups.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setComments(merged);
      })
      .catch(() => setComments([]));
  }, [offerings]);

  if (!professor || discipline === null) redirect('/opinioes');
  if (discipline === undefined) {
    return <PageSkeleton />;
  }

  const sortedOfferings = [...offerings].sort((a, b) => b.semester.localeCompare(a.semester));

  async function handleGoToSemester(e: React.FormEvent) {
    e.preventDefault();
    const semester = semesterInput.trim();
    if (!/^\d{4}\.\d$/.test(semester)) {
      setSemesterError('Use o formato AAAA.N, ex: 2026.1');
      return;
    }
    setSemesterError('');
    setCreatingOffering(true);
    try {
      const offering = await api.findOrCreateOffering({ disciplineId: params.disciplineId, professor, semester });
      router.push(`/opinioes/${offering.id}`);
    } catch (err) {
      setSemesterError(err instanceof ApiError && err.status === 401 ? 'Faça login para continuar.' : 'Não foi possível abrir essa turma.');
    } finally {
      setCreatingOffering(false);
    }
  }

  return (
    <div>
      <div className="min-h-[144px] rounded-xl relative flex flex-col justify-between p-5 sm:p-6 my-2 mb-6 overflow-hidden text-white bg-gradient-monolith shadow-sm">
        <MonolithSkyline className="absolute right-0 bottom-0 h-[125px] w-[360px] text-white opacity-35" />

        <div className="relative z-[1] flex items-center justify-between gap-3">
          <Link href="/opinioes" className="text-xs font-semibold text-white/90 no-underline flex items-center gap-1 hover:text-white">
            <ArrowLeft size={13} aria-hidden="true" /> Opiniões
          </Link>
          <button
            type="button"
            onClick={() => startPageTour('opinioes-professor')}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white font-heading font-semibold text-11-5 cursor-pointer transition-colors"
          >
            <Sparkles size={12} aria-hidden="true" /> Como usar
          </button>
        </div>

        <div className="relative z-[1] mt-4">
          <div className="text-11 font-semibold text-white/85">{discipline.code} · todos os semestres</div>
          <h1 className="font-heading font-bold text-xl sm:text-2xl mt-0.5">{discipline.name}</h1>
          <div className="text-13 text-white/90 mt-0.5">{professor}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Card padding="md" className="mb-6" data-tour="prof-metrics">
            <div className="flex justify-between items-baseline mb-3">
              <span className="font-heading font-bold text-14-5 text-ink">Feedback geral</span>
              <span className="text-11 font-semibold text-ink-3">{stats?.stats.totalReviews ?? 0} respostas</span>
            </div>

            {stats && stats.stats.totalReviews > 0 ? (
              <>
                <p className="text-13 text-ink-2 mb-3">{summarizeProfessor(stats.stats)}</p>
                <StatBar label="Qualidade do material" value={`${stats.stats.materialQuality.toFixed(1)}/5`} percent={(stats.stats.materialQuality / 5) * 100} tone="var(--color-accent)" />
                <StatBar label="Nível das provas" value={`${stats.stats.examDifficulty.toFixed(1)}/5`} percent={(stats.stats.examDifficulty / 5) * 100} tone="var(--color-warn)" />
                <StatBar label="Nível dos trabalhos" value={`${stats.stats.workDifficulty.toFixed(1)}/5`} percent={(stats.stats.workDifficulty / 5) * 100} tone="var(--color-accent-3)" />
                <div className="flex gap-1.5 mt-3 flex-wrap">
                  {stats.stats.attendance && <Tag tone="accent2">{ATTENDANCE_LABEL[stats.stats.attendance] ?? stats.stats.attendance}</Tag>}
                  {stats.stats.groupWork && <Tag tone="accent3">Trabalho em grupo: {GROUP_WORK_LABEL[stats.stats.groupWork] ?? stats.stats.groupWork}</Tag>}
                </div>
              </>
            ) : (
              <p className="text-13 text-ink-2">Nenhuma opinião ainda — seja o primeiro!</p>
            )}
          </Card>

          {sortedOfferings.length > 0 && (
            <div className="mb-6">
              <div className="font-heading font-bold text-13 text-ink mb-2">Ver um semestre específico</div>
              <div className="flex gap-1.5 flex-wrap">
                {sortedOfferings.map((o) => (
                  <Link key={o.id} href={`/opinioes/${o.id}`}>
                    <Tag tone="outline">{o.semester}</Tag>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="font-heading font-bold text-14-5 text-ink mb-2">Comentários anônimos (todos os semestres)</div>
          <div className="flex flex-col gap-2.5">
            {comments.length === 0 && (
              <Card padding="md">
                <p className="text-13 text-ink-2">Nenhum comentário aprovado ainda.</p>
              </Card>
            )}
            {comments.map((c, i) => (
              <Card key={i} padding="sm">
                <p className="text-13 text-ink leading-[1.55]">{c.comment}</p>
                <p className="text-11 text-ink-3 mt-1.5">
                  {c.semester} · {new Date(c.createdAt).toLocaleDateString('pt-BR')}
                </p>
              </Card>
            ))}
          </div>
        </div>

        <div>
          <Card padding="md" data-tour="prof-semester-form">
            <div className="font-heading font-bold text-14-5 text-ink mb-1.5">Dar minha opinião</div>
            <p className="text-12 text-ink-2 mb-3 leading-[1.5]">
              Escolha um semestre listado ao lado ou digite abaixo no formato AAAA.N para abrir/criar a oferta na hora.
            </p>
            <form onSubmit={handleGoToSemester} className="flex gap-2">
              <label htmlFor={semesterInputId} className="sr-only">
                Semestre cursado (ex: 2026.1)
              </label>
              <input
                id={semesterInputId}
                name="semester"
                value={semesterInput}
                onChange={(e) => {
                  setSemesterInput(e.target.value);
                  if (semesterError) setSemesterError('');
                }}
                placeholder="2026.1"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={semesterError ? true : undefined}
                className="flex-1 min-w-0 border-1-5 border-line bg-surface rounded-md py-2 px-3 text-13 text-ink outline-none focus:border-accent"
              />
              <Button type="submit" disabled={creatingOffering}>
                {creatingOffering ? '...' : 'Ir'}
              </Button>
            </form>
            {semesterError && <p className="text-11-5 text-danger mt-2">{semesterError}</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
