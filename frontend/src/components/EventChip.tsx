import { CircleCheck, CircleDashed } from 'lucide-react';
import Link from 'next/link';
import type { CalendarEvent, Discipline } from '../data/types';

const KIND_GRADIENT: Record<CalendarEvent['kind'], string> = {
  prova: 'linear-gradient(180deg, var(--color-accent), var(--color-accent-3))',
  entrega: 'linear-gradient(180deg, var(--color-accent-2), var(--color-accent-4))',
  seminario: 'var(--color-warn)',
};

const KIND_LABEL: Record<CalendarEvent['kind'], string> = {
  prova: 'Prova',
  entrega: 'Entrega',
  seminario: 'Seminário',
};

function formatDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  const weekday = d.toLocaleDateString('pt-BR', { weekday: 'short' });
  const day = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  return `${weekday}, ${day}`;
}

export function EventChip({ event, discipline }: { event: CalendarEvent; discipline?: Discipline }) {
  const disciplineLabel = discipline?.name ?? event.disciplineName;
  const confText =
    event.confirmations >= 3 || event.confirmed
      ? `${event.confirmations} ${event.confirmations === 1 ? 'confirmação' : 'confirmações'}`
      : `${event.confirmations} conf. (aguardando mais alunos)`;

  return (
    <Link
      href={`/calendario/${event.id}`}
      className="flex items-center gap-2.5 bg-surface-raised border border-line rounded-md px-3.5 py-2.5 no-underline text-inherit [transition:border-color_0.15s_ease,transform_0.15s_ease,box-shadow_0.15s_ease] hover:border-line-strong hover:shadow-xs hover:translate-x-0.5"
    >
      <span className="w-1 self-stretch min-h-[30px] rounded-full shrink-0" style={{ background: KIND_GRADIENT[event.kind] }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-13 text-ink truncate">{event.title}</span>
          <span className="text-10 font-heading font-bold uppercase tracking-[0.03em] px-1.5 py-0.5 rounded bg-surface-sunken text-ink-2 shrink-0">
            {KIND_LABEL[event.kind]}
          </span>
        </div>
        <div className={`text-11 flex items-center gap-1 mt-0.5 flex-wrap ${event.confirmations >= 3 || event.confirmed ? 'text-good' : 'text-ink-2'}`}>
          {event.confirmations >= 3 || event.confirmed ? (
            <CircleCheck size={12} aria-hidden="true" />
          ) : (
            <CircleDashed size={12} aria-hidden="true" />
          )}
          <span>{formatDate(event.date)}</span>
          <span aria-hidden="true">·</span>
          <span>{confText}</span>
          {disciplineLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-ink-3 truncate">{disciplineLabel}</span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
