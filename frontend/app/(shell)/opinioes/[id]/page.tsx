'use client';

import { ArrowLeft, Lock, MessageSquare, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { redirect, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Dialog } from '@/components/Dialog';
import { FeedbackForm } from '@/components/FeedbackForm';
import { MonolithSkyline } from '@/components/QuixadaMotif';
import { StatBar } from '@/components/StatBar';
import { Tag } from '@/components/Tag';
import { useToast } from '@/components/Toast';
import { api } from '@/lib/api';
import { useTour } from '@/lib/tourContext';
import { Skeleton } from '@/components/Skeleton';
import type { FeedbackComment, Offering, OfferingStats, OfferingWithDiscipline } from '@/data/types';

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

export default function OfferingDetail() {
  const params = useParams<{ id: string }>();
  const { show } = useToast();
  const { startPageTour } = useTour();
  const [offering, setOffering] = useState<OfferingWithDiscipline | null | undefined>(undefined);
  const [stats, setStats] = useState<OfferingStats | null>(null);
  const [comments, setComments] = useState<FeedbackComment[]>([]);
  const [siblings, setSiblings] = useState<Offering[]>([]);
  const [hasMyOpinion, setHasMyOpinion] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  function load() {
    api.getOffering(params.id).then(setOffering).catch(() => setOffering(null));
    api.getOfferingStats(params.id).then(setStats);
    api.getOfferingComments(params.id).then(setComments);
    api
      .getMyFeedback(params.id)
      .then((mine) => setHasMyOpinion(Boolean(mine)))
      .catch(() => setHasMyOpinion(false));
  }

  useEffect(load, [params.id]);

  useEffect(() => {
    if (!offering) return;
    api.getOfferingsByDiscipline(offering.disciplineId).then((all) =>
      setSiblings(all.filter((o) => o.professor === offering.professor && o.id !== offering.id)),
    );
  }, [offering]);

  if (offering === null) redirect('/opinioes');
  if (offering === undefined) {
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
            onClick={() => startPageTour('opinioes-turma')}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white/18 hover:bg-white/28 border border-white/25 text-white font-heading font-semibold text-11-5 cursor-pointer transition-colors"
          >
            <Sparkles size={12} aria-hidden="true" /> Como usar
          </button>
        </div>

        <div className="relative z-[1] mt-4">
          <div className="text-11 font-semibold text-white/85">
            {offering.discipline.code} · Semestre {offering.semester}
          </div>
          <h1 className="font-heading font-bold text-xl sm:text-2xl mt-0.5">{offering.discipline.name}</h1>
          <div className="text-13 text-white/90 mt-0.5">{offering.professor}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <Card padding="md" className="mb-6" data-tour="turma-metrics">
            <div className="flex justify-between items-baseline mb-3">
              <span className="font-heading font-bold text-14-5 text-ink">Feedback da turma</span>
              <span className="text-11 font-semibold text-ink-3">{stats?.totalReviews ?? 0} respostas</span>
            </div>

            {stats && stats.totalReviews > 0 ? (
              <>
                <StatBar label="Qualidade do material" value={`${stats.materialQuality.toFixed(1)}/5`} percent={(stats.materialQuality / 5) * 100} tone="var(--color-accent)" />
                <StatBar label="Nível das provas" value={`${stats.examDifficulty.toFixed(1)}/5`} percent={(stats.examDifficulty / 5) * 100} tone="var(--color-warn)" />
                <StatBar label="Nível dos trabalhos" value={`${stats.workDifficulty.toFixed(1)}/5`} percent={(stats.workDifficulty / 5) * 100} tone="var(--color-accent-3)" />
                <div className="flex gap-1.5 mt-3 flex-wrap">
                  {stats.attendance && <Tag tone="accent2">{ATTENDANCE_LABEL[stats.attendance] ?? stats.attendance}</Tag>}
                  {stats.groupWork && <Tag tone="accent3">Trabalho em grupo: {GROUP_WORK_LABEL[stats.groupWork] ?? stats.groupWork}</Tag>}
                </div>
              </>
            ) : (
              <p className="text-13 text-ink-2">Nenhuma opinião ainda — seja o primeiro a avaliar!</p>
            )}
          </Card>

          {siblings.length > 0 && (
            <div className="mb-6">
              <div className="flex justify-between items-baseline mb-2">
                <div className="font-heading font-bold text-13 text-ink">Outros semestres com {offering.professor}</div>
                <Link
                  href={`/opinioes/professor/${offering.disciplineId}?professor=${encodeURIComponent(offering.professor)}`}
                  className="text-11-5 font-semibold text-accent-dark no-underline whitespace-nowrap hover:underline"
                >
                  Ver geral →
                </Link>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {siblings.map((s) => (
                  <Link key={s.id} href={`/opinioes/${s.id}`}>
                    <Tag tone="outline">{s.semester}</Tag>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div data-tour="turma-comments">
            <div className="font-heading font-bold text-14-5 text-ink mb-2">Comentários anônimos</div>
            <div className="flex flex-col gap-2.5">
              {comments.length === 0 && (
                <Card padding="md">
                  <p className="text-13 text-ink-2">Nenhum comentário aprovado ainda para este semestre.</p>
                </Card>
              )}
              {comments.map((c, i) => (
                <Card key={i} padding="sm">
                  <p className="text-13 text-ink leading-[1.55]">{c.comment}</p>
                  <p className="text-11 text-ink-3 mt-1.5">{new Date(c.createdAt).toLocaleDateString('pt-BR')}</p>
                </Card>
              ))}
            </div>
          </div>
        </div>

        <div data-tour="turma-cta">
          <div className="mb-4">
            <Button block onClick={() => setDialogOpen(true)}>
              <MessageSquare size={16} aria-hidden="true" /> {hasMyOpinion ? 'Editar minha opinião' : 'Dar minha opinião'}
            </Button>
          </div>

          <div className="flex gap-2.5 bg-accent-tint border border-line rounded-lg py-3.5 px-4 text-xs leading-[1.55] text-ink-2">
            <Lock size={15} className="shrink-0 mt-0.5 text-accent-dark" aria-hidden="true" />
            <span>
              Sua identidade é protegida por criptografia. Usamos um hash com chave secreta — nem o administrador do
              sistema consegue saber quem você é. Permitido 1 envio editável por turma.
            </span>
          </div>
        </div>
      </div>

      <Dialog
        open={dialogOpen}
        title={hasMyOpinion ? 'Editar minha opinião' : 'Dar minha opinião'}
        onClose={() => setDialogOpen(false)}
      >
        <FeedbackForm
          offeringId={offering.id}
          onSubmitted={(commentStatus) => {
            setDialogOpen(false);
            if (commentStatus === 'pending') {
              show('Opinião salva! Seu comentário entrou em revisão antes de ficar público.');
            } else {
              show('Opinião salva com sucesso!');
            }
            load();
          }}
        />
      </Dialog>
    </div>
  );
}
