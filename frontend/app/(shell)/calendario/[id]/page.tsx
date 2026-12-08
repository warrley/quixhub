'use client';

import { ArrowLeft, CalendarDays, CircleCheck, CircleDashed, Lock, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { redirect, useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import { Tag } from '@/components/Tag';
import { useToast } from '@/components/Toast';
import type { CalendarEvent } from '@/data/types';
import { ACCENT_VAR } from '@/lib/accent';
import { ApiError, api } from '@/lib/api';

const KIND_LABEL: Record<CalendarEvent['kind'], string> = {
  prova: 'Prova',
  entrega: 'Entrega',
  seminario: 'Seminário',
};

export default function EventDetail() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { show } = useToast();

  const [event, setEvent] = useState<CalendarEvent | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getCalendarEvent(params.id)
      .then((ev) => {
        if (!cancelled) setEvent(ev);
      })
      .catch(() => {
        if (!cancelled) setEvent(null);
      });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (event === null) redirect('/calendario');

  if (event === undefined) {
    return (
      <div>
        <Skeleton className="h-4 w-24 my-2 mb-5" />
        <Skeleton className="h-[220px] max-w-[520px] rounded-xl" />
      </div>
    );
  }

  const dateLabel = new Date(`${event.date}T00:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  async function handleToggleConfirm() {
    if (!event || busy) return;
    const nextConfirmed = !event.confirmed;
    setBusy(true);
    setNeedsLogin(false);
    try {
      await api.setCalendarConfirmation(event.id, nextConfirmed);
      setEvent((cur) =>
        cur
          ? {
              ...cur,
              confirmed: nextConfirmed,
              confirmations: Math.max(0, cur.confirmations + (nextConfirmed ? 1 : -1)),
            }
          : cur,
      );
      show(nextConfirmed ? 'Data confirmada!' : 'Confirmação removida.');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsLogin(true);
      } else {
        show('Não foi possível atualizar sua confirmação.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!event || busy) return;
    if (!window.confirm('Excluir este evento do calendário?')) return;
    setBusy(true);
    try {
      await api.deleteCalendarEvent(event.id);
      show('Evento excluído.');
      router.push('/calendario');
    } catch {
      show('Não foi possível excluir o evento.');
      setBusy(false);
    }
  }

  const accent = event.disciplineAccent ? ACCENT_VAR[event.disciplineAccent] : 'var(--color-accent)';

  return (
    <div>
      <Link
        href="/calendario"
        className="inline-flex items-center gap-1 text-xs font-semibold text-ink-2 no-underline my-2 mb-5 hover:text-ink"
      >
        <ArrowLeft size={13} aria-hidden="true" /> Calendário
      </Link>

      <Card className="max-w-[540px]" padding="md" accent={accent}>
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Tag tone="accent">{KIND_LABEL[event.kind]}</Tag>
            {event.disciplineCode && <Tag tone="neutral">{event.disciplineCode}</Tag>}
          </div>
          {event.isOwner && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-danger hover:bg-danger-tint"
              disabled={busy}
              onClick={handleDelete}
            >
              <Trash2 size={14} aria-hidden="true" /> Excluir
            </Button>
          )}
        </div>

        <h1 className="font-heading font-bold text-21 text-ink mb-1.5">{event.title}</h1>

        {event.disciplineName && (
          <div className="text-13 text-ink-2 mb-4">
            <Link href={`/catalogo/${event.disciplineId}`} className="font-semibold text-accent-dark no-underline hover:underline">
              {event.disciplineName}
            </Link>
          </div>
        )}

        <div className="flex items-center gap-2 text-13-5 text-ink font-semibold mb-5 capitalize">
          <CalendarDays size={16} className="text-accent shrink-0" aria-hidden="true" />
          {dateLabel}
        </div>

        {event.linkedMaterialId && (
          <div className="mb-5">
            <ButtonLink href={`/materiais/${event.linkedMaterialId}`} variant="secondary" size="sm">
              Ver material vinculado{event.linkedMaterialTitle ? `: ${event.linkedMaterialTitle}` : ''}
            </ButtonLink>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 flex-wrap pt-4 border-t border-line">
          <div className="flex items-center gap-2 flex-wrap">
            {event.confirmations >= 3 || event.confirmed ? (
              <Tag tone="good" icon={<CircleCheck size={13} aria-hidden="true" />}>
                {event.confirmations >= 3 ? 'Confirmado' : 'Você confirmou'}
              </Tag>
            ) : (
              <Tag tone="warn" icon={<CircleDashed size={13} aria-hidden="true" />}>
                Aguardando confirmações
              </Tag>
            )}
            <span className="text-12-5 text-ink-2 tabular-nums">
              {event.confirmations} {event.confirmations === 1 ? 'aluno confirmou' : 'alunos confirmaram'}
            </span>
          </div>

          <Button
            type="button"
            size="sm"
            variant={event.confirmed ? 'secondary' : 'primary'}
            disabled={busy}
            onClick={handleToggleConfirm}
          >
            {event.confirmed ? 'Remover confirmação' : 'Confirmar data'}
          </Button>
        </div>

        {needsLogin && (
          <div className="flex gap-2 bg-accent-tint border border-line rounded-md py-2.5 px-3 text-12-5 text-ink-2 mt-4">
            <Lock size={15} className="shrink-0 mt-0.5 text-accent-dark" aria-hidden="true" />
            <span>
              Faça login para confirmar datas no calendário —{' '}
              <Link href="/login" className="underline font-semibold text-accent-dark">
                entrar agora
              </Link>
              .
            </span>
          </div>
        )}
      </Card>
    </div>
  );
}
