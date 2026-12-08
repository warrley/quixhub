'use client';

import { ArrowLeft, ArrowRight, BookmarkCheck, Clock, Plus, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { redirect, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { MaterialCard } from '@/components/MaterialCard';
import { MiniBars } from '@/components/MiniBars';
import { MonolithSkyline } from '@/components/QuixadaMotif';
import { Tag } from '@/components/Tag';
import { useToast } from '@/components/Toast';
import { api } from '@/lib/api';
import { summarizeProfessor } from '@/lib/feedbackSummary';
import { useTour } from '@/lib/tourContext';
import { useTrackedDisciplines } from '@/lib/trackedDisciplinesStore';
import { RowSkeleton, Skeleton } from '@/components/Skeleton';
import type { Discipline, DisciplineProfessorStats, Material } from '@/data/types';

const ACCENT_GRADIENT: Record<string, string> = {
  accent: 'var(--gradient-cta)',
  accent2: 'var(--gradient-warm)',
  accent3: 'linear-gradient(135deg, var(--color-accent-3), var(--color-accent))',
  accent4: 'linear-gradient(135deg, var(--color-accent-4), var(--color-accent-2))',
};

export default function DisciplineDetail() {
  const params = useParams<{ id: string }>();
  const [discipline, setDiscipline] = useState<Discipline | null | undefined>(undefined);
  const [professors, setProfessors] = useState<DisciplineProfessorStats[]>([]);
  const [relatedMaterials, setRelatedMaterials] = useState<Material[]>([]);
  const { isTracked, toggleTracked } = useTrackedDisciplines();
  const { show } = useToast();
  const { startPageTour } = useTour();

  useEffect(() => {
    api
      .getDiscipline(params.id)
      .then(setDiscipline)
      .catch(() => setDiscipline(null));
    api
      .getDisciplineStats(params.id)
      .then(setProfessors)
      .catch(() => setProfessors([]));
    api
      .getMaterialsByDiscipline(params.id)
      .then(setRelatedMaterials)
      .catch(() => setRelatedMaterials([]));
  }, [params.id]);

  if (discipline === null) redirect('/catalogo');

  if (discipline === undefined) {
    return (
      <div>
        <Skeleton className="h-[150px] rounded-lg my-2 mb-6" />
        <div className="grid grid-cols-1 gap-8 min-[860px]:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-2/3 mt-1" />
            <Skeleton className="h-3 w-16 mt-1" />
          </div>
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-11 w-full rounded-md" />
            <RowSkeleton />
            <RowSkeleton />
          </div>
        </div>
      </div>
    );
  }

  const tracked = isTracked(discipline.id);

  return (
    <div>
      <div
        className="min-h-[156px] rounded-xl relative flex flex-col justify-between p-5 sm:p-6 my-2 mb-6 overflow-hidden text-white shadow-sm before:content-[''] before:absolute before:inset-0 before:[background:radial-gradient(120%_160%_at_100%_0%,oklch(100%_0_0_/_18%),transparent_60%)]"
        style={{ background: ACCENT_GRADIENT[discipline.accent] }}
      >
        <MonolithSkyline className="absolute right-0 bottom-0 h-[130px] w-[360px] text-white opacity-35" />

        <div className="relative z-[1] flex items-center justify-between gap-3">
          <Link href="/catalogo" className="text-xs font-semibold text-white/90 no-underline flex items-center gap-1 hover:text-white">
            <ArrowLeft size={13} aria-hidden="true" /> Catálogo
          </Link>
          <button
            type="button"
            onClick={() => startPageTour('catalogo-detalhe')}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white font-heading font-semibold text-11-5 cursor-pointer transition-colors"
          >
            <Sparkles size={12} aria-hidden="true" /> Como usar
          </button>
        </div>

        <div className="relative z-[1] flex items-end justify-between gap-4 flex-wrap mt-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-md bg-white/22 border-1-5 border-white/50 flex items-center justify-center font-heading font-bold text-xl shrink-0">
              {discipline.name
                .split(' ')
                .map((w) => w[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="font-mono font-bold text-11 bg-white/20 px-2 py-0.5 rounded-full">
                  {discipline.code}
                </span>
                {discipline.workload > 0 && (
                  <span className="inline-flex items-center gap-1 text-11 font-semibold text-white/90">
                    <Clock size={12} aria-hidden="true" /> {discipline.workload}h
                  </span>
                )}
              </div>
              <h1 className="font-heading font-bold text-xl sm:text-2xl leading-tight">{discipline.name}</h1>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Card padding="md" className="mb-6">
            <div className="font-heading font-bold text-12-5 text-ink mb-2">Ementa e visão geral</div>
            <p className="text-13-5 leading-[1.6] text-ink-2 mb-4">{discipline.description}</p>

            <div className="font-heading font-bold text-12-5 text-ink mb-2">Pré-requisitos</div>
            {discipline.prerequisites.length > 0 ? (
              <div className="flex gap-1.5 flex-wrap">
                {discipline.prerequisites.map((pre) => (
                  <Tag key={pre} tone="neutral">
                    {pre}
                  </Tag>
                ))}
              </div>
            ) : (
              <div className="text-13 text-ink-3">Nenhum pré-requisito obrigatório.</div>
            )}
          </Card>

          <div data-tour="disciplina-materials">
            <div className="flex justify-between items-baseline mb-2.5">
              <span className="font-heading font-bold text-14-5 text-ink">Materiais recentes</span>
              <Link
                href={`/materiais/enviar?disciplineId=${encodeURIComponent(discipline.id)}`}
                className="text-12 font-semibold text-accent-dark no-underline hover:underline"
              >
                + Enviar material
              </Link>
            </div>
            <div className="flex flex-col gap-2">
              {relatedMaterials.length === 0 && (
                <Card padding="md">
                  <p className="text-13 text-ink-2">Nenhum material publicado ainda — seja o primeiro a enviar!</p>
                </Card>
              )}
              {relatedMaterials.map((m) => (
                <MaterialCard key={m.id} material={m} />
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="mb-6" data-tour="disciplina-track">
            <Button
              type="button"
              block
              variant={tracked ? 'secondary' : 'primary'}
              onClick={() => {
                const nowTracked = toggleTracked(discipline.id);
                show(nowTracked ? 'Disciplina adicionada aos acompanhamentos' : 'Disciplina removida dos acompanhamentos');
              }}
            >
              {tracked ? (
                <>
                  <BookmarkCheck size={16} aria-hidden="true" /> Acompanhando
                </>
              ) : (
                <>
                  <Plus size={16} aria-hidden="true" /> Acompanhar disciplina
                </>
              )}
            </Button>
          </div>

          <div className="mb-6" data-tour="disciplina-professors">
            <div className="flex justify-between items-baseline mb-3">
              <span className="font-heading font-bold text-14-5 text-ink">Opiniões por professor</span>
              <span className="text-11 font-semibold text-ink-3">{discipline.responses} respostas</span>
            </div>

            {professors.length === 0 && (
              <Card padding="md" className="mb-4">
                <p className="text-13 text-ink-2">Nenhuma opinião registrada ainda para esta disciplina.</p>
              </Card>
            )}

            <div className="flex flex-col gap-2.5 mb-4">
              {professors.map((p) => (
                <Link
                  key={p.professor}
                  href={`/opinioes/professor/${discipline.id}?professor=${encodeURIComponent(p.professor)}`}
                  className="flex flex-col gap-2 bg-surface-raised border border-line rounded-lg py-3.5 px-4 no-underline text-inherit shadow-xs [transition:border-color_0.15s_ease,box-shadow_0.15s_ease] hover:border-line-strong hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="font-semibold text-13 text-ink">{p.professor}</div>
                    <div className="text-11 text-ink-3">{p.stats.totalReviews} opiniões · {p.semesters.join(', ')}</div>
                  </div>
                  <p className="text-11-5 text-ink-2">{summarizeProfessor(p.stats)}</p>
                  <MiniBars stats={p.stats} />
                </Link>
              ))}
            </div>

            <Link
              href={`/opinioes?q=${encodeURIComponent(discipline.name)}`}
              className="flex items-center gap-1.5 text-13 font-semibold text-accent-dark no-underline hover:underline"
            >
              Ver todas as opiniões <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
