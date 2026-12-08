'use client';

import { CalendarDays, ChevronLeft, ChevronRight, Compass, Lock, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { EventChip } from '@/components/EventChip';
import { SelectField, TextField } from '@/components/Field';
import { PageHero } from '@/components/PageHero';
import { RowSkeleton } from '@/components/Skeleton';
import { TagButton } from '@/components/Tag';
import { useToast } from '@/components/Toast';
import type { CalendarEvent, Discipline } from '@/data/types';
import { ApiError, api } from '@/lib/api';
import { useTrackedDisciplines } from '@/lib/trackedDisciplinesStore';

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const DISCIPLINE_DOT: Record<string, string> = {
  accent: 'var(--color-accent)',
  accent2: 'var(--color-accent-2)',
  accent3: 'var(--color-accent-3)',
  accent4: 'var(--color-accent-4)',
};

function toLocalIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function Calendar() {
  const { trackedIds, hydrated: trackedHydrated } = useTrackedDisciplines();
  const { show } = useToast();

  const todayIso = useMemo(() => toLocalIso(new Date()), []);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [disciplines, setDisciplines] = useState<Discipline[]>([]);
  const [scope, setScope] = useState<'tracked' | 'all'>('tracked');
  const [scopeInitialized, setScopeInitialized] = useState(false);
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [form, setForm] = useState<{
    title: string;
    disciplineId: string;
    date: string;
    kind: CalendarEvent['kind'];
  }>({
    title: '',
    disciplineId: '',
    date: todayIso,
    kind: 'prova',
  });

  // Default to "Minhas disciplinas" when user follows at least one, or "Todas" otherwise.
  useEffect(() => {
    if (!trackedHydrated || scopeInitialized) return;
    setScope(trackedIds.size > 0 ? 'tracked' : 'all');
    setScopeInitialized(true);
  }, [trackedHydrated, trackedIds.size, scopeInitialized]);

  useEffect(() => {
    api
      .getDisciplines()
      .then((list) => {
        const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
        setDisciplines(sorted);
      })
      .catch(() => setDisciplines([]));
  }, []);

  const monthRange = useMemo(() => {
    const from = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    return { from: toLocalIso(from), to: toLocalIso(to) };
  }, [cursor]);

  useEffect(() => {
    let cancelled = false;
    setEvents(null);
    api
      .getCalendarEvents(monthRange.from, monthRange.to)
      .then((list) => {
        if (!cancelled) setEvents(list);
      })
      .catch(() => {
        if (!cancelled) setEvents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [monthRange.from, monthRange.to]);

  const disciplineMap = useMemo(() => new Map(disciplines.map((d) => [d.id, d])), [disciplines]);
  const trackedDisciplines = useMemo(
    () => disciplines.filter((d) => trackedIds.has(d.id)),
    [disciplines, trackedIds],
  );

  // Pick a sensible default tracked discipline when opening the modal.
  function openCreateDialog() {
    setFormError(null);
    setNeedsLogin(false);
    const defaultDisc =
      (selectedDisciplineId && trackedIds.has(selectedDisciplineId) ? selectedDisciplineId : null) ??
      trackedDisciplines[0]?.id ??
      '';
    setForm((cur) => ({
      ...cur,
      disciplineId: trackedIds.has(cur.disciplineId) ? cur.disciplineId : defaultDisc,
      date: selectedDay ?? todayIso,
    }));
    setDialogOpen(true);
  }

  const scopedEvents = useMemo(() => {
    if (!events) return [];
    let list = events;
    if (scope === 'tracked') {
      list = list.filter((e) => trackedIds.has(e.disciplineId));
    }
    if (selectedDisciplineId) {
      list = list.filter((e) => e.disciplineId === selectedDisciplineId);
    }
    return list;
  }, [events, scope, trackedIds, selectedDisciplineId]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of scopedEvents) {
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return map;
  }, [scopedEvents]);

  const displayedEvents = useMemo(
    () => (selectedDay ? scopedEvents.filter((e) => e.date === selectedDay) : scopedEvents),
    [scopedEvents, selectedDay],
  );

  const days = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { date: Date; inMonth: boolean }[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ date: new Date(year, month, i - startOffset + 1), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date;
      cells.push({ date: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1), inMonth: false });
    }
    return cells;
  }, [cursor]);

  const monthLabel = cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  async function handleCreateEvent(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNeedsLogin(false);

    if (!form.title.trim()) {
      setFormError('Informe um título para o evento.');
      return;
    }
    if (!form.disciplineId || !trackedIds.has(form.disciplineId)) {
      setFormError('Selecione uma das disciplinas que você segue.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createCalendarEvent({
        title: form.title.trim(),
        disciplineId: form.disciplineId,
        date: form.date,
        kind: form.kind,
      });
      setEvents((cur) =>
        [...(cur ?? []), created].sort((a, b) => a.date.localeCompare(b.date)),
      );
      setDialogOpen(false);
      setForm({ title: '', disciplineId: form.disciplineId, date: form.date, kind: 'prova' });
      show('Evento adicionado ao calendário!');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsLogin(true);
      } else {
        setFormError(err instanceof ApiError ? err.message : 'Não foi possível adicionar o evento.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHero
        kicker="Agenda Colaborativa · UFC Quixadá"
        title="Calendário"
        subtitle="Provas, entregas e seminários das disciplinas que você acompanha no campus."
        tourPageKey="calendario"
        actions={
          <Button size="sm" onClick={openCreateDialog} data-tour="calendario-add">
            <Plus size={15} aria-hidden="true" /> Marcar evento
          </Button>
        }
      />

      <div
        data-tour="calendario-filter"
        className="flex items-center justify-between gap-3 flex-wrap mb-5"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <TagButton
            tone={scope === 'tracked' ? 'selected' : 'outline'}
            onClick={() => {
              setScope('tracked');
              setSelectedDisciplineId(null);
            }}
          >
            Minhas disciplinas ({trackedIds.size})
          </TagButton>
          <TagButton
            tone={scope === 'all' ? 'selected' : 'outline'}
            onClick={() => {
              setScope('all');
              setSelectedDisciplineId(null);
            }}
          >
            Todas do campus
          </TagButton>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Mês anterior"
            onClick={() => {
              setSelectedDay(null);
              setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1));
            }}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <span className="font-heading font-bold text-14-5 min-w-[148px] text-center capitalize text-ink">
            {monthLabel}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Próximo mês"
            onClick={() => {
              setSelectedDay(null);
              setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1));
            }}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {scope === 'tracked' && trackedHydrated && trackedIds.size === 0 ? (
        <div className="mb-6">
          <EmptyState
            icon={<Compass size={26} />}
            title="Você ainda não segue nenhuma disciplina"
            description="Acompanhe suas cadeiras no catálogo para ver aqui apenas as provas e entregas delas — ou visualize todas do campus."
            action={
              <div className="flex gap-2 flex-wrap justify-center">
                <ButtonLink href="/catalogo" size="sm">
                  Explorar catálogo
                </ButtonLink>
                <Button type="button" variant="secondary" size="sm" onClick={() => setScope('all')}>
                  Ver todas do campus
                </Button>
              </div>
            }
          />
        </div>
      ) : (
        <>
          {trackedDisciplines.length > 0 && scope === 'tracked' && (
            <div className="flex gap-1.5 flex-wrap mb-4">
              {trackedDisciplines.map((d) => {
                const active = selectedDisciplineId === d.id;
                return (
                  <TagButton
                    key={d.id}
                    tone={active ? 'selected' : 'outline'}
                    onClick={() => setSelectedDisciplineId(active ? null : d.id)}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: active ? 'currentColor' : DISCIPLINE_DOT[d.accent] }}
                      aria-hidden="true"
                    />
                    {d.name}
                  </TagButton>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-6 items-start">
            <div data-tour="calendario-grid" className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((w) => (
                <div key={w} className="text-center text-10-5 font-bold text-ink-3 pb-1 uppercase">
                  {w}
                </div>
              ))}
              {days.map(({ date, inMonth }) => {
                const iso = toLocalIso(date);
                const dayEvents = inMonth ? (eventsByDate.get(iso) ?? []) : [];
                const isSelected = selectedDay === iso;
                const isToday = iso === todayIso;
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={!inMonth}
                    onClick={() => setSelectedDay(isSelected ? null : iso)}
                    className={`aspect-square rounded-md border p-1.5 flex flex-col items-start justify-between text-left min-h-[54px] sm:min-h-[64px] [transition:border-color_0.15s_ease,background-color_0.15s_ease] ${
                      !inMonth
                        ? 'border-line/50 bg-surface-sunken/40 opacity-35 cursor-default'
                        : isSelected
                          ? 'border-accent bg-accent-tint shadow-xs cursor-pointer'
                          : isToday
                            ? 'border-accent bg-surface-raised shadow-[0_0_0_1px_var(--color-accent)] cursor-pointer'
                            : 'border-line bg-surface-raised hover:border-line-strong cursor-pointer'
                    }`}
                  >
                    <span
                      className={`text-11 font-bold tabular-nums ${
                        isToday ? 'text-accent-dark' : 'text-ink-2'
                      }`}
                    >
                      {date.getDate()}
                    </span>
                    <div className="flex gap-1 flex-wrap w-full">
                      {dayEvents.slice(0, 4).map((ev) => {
                        const d = disciplineMap.get(ev.disciplineId);
                        return (
                          <span
                            key={ev.id}
                            title={ev.title}
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ background: d ? DISCIPLINE_DOT[d.accent] : 'var(--color-accent)' }}
                          />
                        );
                      })}
                      {dayEvents.length > 4 && (
                        <span className="text-10 font-bold text-ink-3 leading-none">+{dayEvents.length - 4}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div data-tour="calendario-events" className="lg:sticky lg:top-6">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-heading font-bold text-15 text-ink">
                  {selectedDay
                    ? `Eventos em ${new Date(`${selectedDay}T00:00:00`).toLocaleDateString('pt-BR')}`
                    : `Eventos em ${monthLabel}`}
                </h2>
                {selectedDay && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedDay(null)}>
                    Ver mês todo
                  </Button>
                )}
              </div>

              {events === null ? (
                <div className="flex flex-col gap-2.5">
                  <RowSkeleton />
                  <RowSkeleton />
                </div>
              ) : displayedEvents.length === 0 ? (
                <Card padding="md" className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2.5 text-13 text-ink-2">
                    <CalendarDays size={18} className="text-ink-3 shrink-0" aria-hidden="true" />
                    <span>Nenhum evento marcado para esse período.</span>
                  </div>
                  <Button type="button" variant="secondary" size="sm" onClick={openCreateDialog}>
                    <Plus size={14} aria-hidden="true" /> Marcar primeiro evento
                  </Button>
                </Card>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {displayedEvents.map((event) => (
                    <EventChip key={event.id} event={event} discipline={disciplineMap.get(event.disciplineId)} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <Dialog open={dialogOpen} title="Marcar evento no calendário" onClose={() => setDialogOpen(false)}>
        <form onSubmit={handleCreateEvent} className="flex flex-col gap-1">
          {needsLogin && (
            <div className="flex gap-2 bg-accent-tint border border-line rounded-md py-2.5 px-3 text-12-5 text-ink-2 mb-3">
              <Lock size={15} className="shrink-0 mt-0.5 text-accent-dark" aria-hidden="true" />
              <span>
                Faça login para marcar ou confirmar eventos —{' '}
                <Link href="/login" className="underline font-semibold text-accent-dark">
                  entrar agora
                </Link>
                .
              </span>
            </div>
          )}

          <TextField
            label="Título"
            placeholder="Ex: AP1 — Estruturas de Dados"
            value={form.title}
            maxLength={120}
            onChange={(e) => {
              setFormError(null);
              setForm((f) => ({ ...f, title: e.target.value }));
            }}
            required
          />

          {trackedDisciplines.length === 0 ? (
            <div className="flex flex-col gap-2 bg-surface-sunken border border-line rounded-md py-3 px-3.5 text-12-5 text-ink-2 mb-3">
              <span>
                Você só pode marcar eventos nas disciplinas que segue. Siga pelo menos uma disciplina no catálogo primeiro.
              </span>
              <div>
                <ButtonLink href="/catalogo" size="sm" onClick={() => setDialogOpen(false)}>
                  Ir para o catálogo
                </ButtonLink>
              </div>
            </div>
          ) : (
            <SelectField
              label="Disciplina"
              value={form.disciplineId}
              onChange={(e) => {
                setFormError(null);
                setForm((f) => ({ ...f, disciplineId: e.target.value }));
              }}
              required
            >
              <option value="" disabled>
                Selecione uma disciplina que você segue
              </option>
              {trackedDisciplines.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </SelectField>
          )}

          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Tipo"
              value={form.kind}
              onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value as CalendarEvent['kind'] }))}
            >
              <option value="prova">Prova</option>
              <option value="entrega">Entrega / Trabalho</option>
              <option value="seminario">Seminário</option>
            </SelectField>

            <TextField
              label="Data"
              type="date"
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              required
            />
          </div>

          <p className="text-11-5 text-ink-3 leading-relaxed mb-3">
            Outros alunos da disciplina podem confirmar a data para dar mais segurança à turma.
          </p>

          {formError && (
            <p role="alert" className="text-12-5 text-danger bg-danger-tint rounded-md py-2 px-3 mb-3">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 mt-1">
            <Button type="button" variant="secondary" size="sm" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={submitting || trackedDisciplines.length === 0}>
              {submitting ? 'Salvando...' : 'Salvar evento'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
