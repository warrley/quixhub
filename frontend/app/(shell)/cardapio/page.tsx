'use client';

import { ChevronLeft, ChevronRight, CloudOff, ExternalLink, MilkOff, UtensilsCrossed, WheatOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { MealCard } from '@/components/menu/MealCard';
import { PageHero } from '@/components/PageHero';
import { Skeleton } from '@/components/Skeleton';
import { TagButton } from '@/components/Tag';
import type { WeekMenu } from '@/data/types';
import { api } from '@/lib/api';
import { allergenLabel, formatDayMonth, formatWeekRange, KNOWN_ALLERGENS, pickInitialDay, weekdayShort } from '@/lib/menu';

const AVOID_STORAGE_KEY = 'quixhub:cardapio:evitar';
const ALLERGEN_ICON = { gluten: WheatOff, lactose: MilkOff } as const;

const CARD_LINKS = [
  { href: 'https://si3.ufc.br/public/iniciarConsultaSaldo.do', label: 'Consultar saldo do cartão' },
  { href: 'https://si3.ufc.br/public/geraGRU.jsf', label: 'Inserir créditos' },
];

function ExternalAnchor({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 font-heading font-semibold text-12-5 text-accent no-underline hover:underline"
    >
      {children}
      <ExternalLink size={12} aria-hidden />
    </a>
  );
}

function readAvoided(): Set<string> {
  try {
    const raw = window.localStorage.getItem(AVOID_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

export default function Cardapio() {
  // undefined → let the backend pick (this week, or next week on weekends).
  const [requestedWeek, setRequestedWeek] = useState<string | undefined>(undefined);
  const [week, setWeek] = useState<WeekMenu | null>(null);
  const [homeWeek, setHomeWeek] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [avoided, setAvoided] = useState<Set<string>>(new Set());

  useEffect(() => setAvoided(readAvoided()), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    api
      .getWeekMenu(requestedWeek)
      .then((w) => {
        if (cancelled) return;
        setWeek(w);
        setSelectedDate(pickInitialDay(w));
        if (requestedWeek === undefined) setHomeWeek(w.weekStart);
      })
      .catch(() => !cancelled && setLoadError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [requestedWeek, reloadKey]);

  function toggleAvoided(allergen: string) {
    setAvoided((prev) => {
      const next = new Set(prev);
      if (next.has(allergen)) next.delete(allergen);
      else next.add(allergen);
      try {
        window.localStorage.setItem(AVOID_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // Private mode / blocked storage — the filter just won't be remembered.
      }
      return next;
    });
  }

  const selectedDay = week?.days.find((d) => d.date === selectedDate) ?? null;

  return (
    <div>
      <PageHero
        kicker="Restaurante Universitário · Cedro"
        title="Cardápio do RU"
        subtitle={week?.restaurant.name ?? 'Restaurante Universitário de Quixadá — almoço e jantar da semana.'}
        tourPageKey="cardapio"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {CARD_LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-line bg-surface/90 text-ink-2 font-heading font-semibold text-12 no-underline hover:bg-accent-tint hover:text-accent-dark hover:border-accent transition-colors"
              >
                {l.label === 'Consultar saldo do cartão' ? 'Saldo do cartão' : 'Inserir créditos'}
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            ))}
          </div>
        }
      />

      <div data-tour="cardapio-controls" className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Semana anterior"
            disabled={loading || !week?.prevWeek}
            onClick={() => week?.prevWeek && setRequestedWeek(week.prevWeek)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <div className="font-heading font-semibold text-14-5 min-w-[150px] text-center">
            {week ? `Semana de ${formatWeekRange(week.weekStart, week.weekEnd)}` : <Skeleton className="h-4 w-[150px]" />}
          </div>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Próxima semana"
            disabled={loading || !week?.nextWeek}
            onClick={() => week?.nextWeek && setRequestedWeek(week.nextWeek)}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
          {week && homeWeek && week.weekStart !== homeWeek && (
            <Button variant="ghost" size="sm" onClick={() => setRequestedWeek(undefined)}>
              Semana atual
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap" role="group" aria-label="Evitar alérgenos">
          <span className="text-12-5 text-ink-3">Evitar:</span>
          {KNOWN_ALLERGENS.map((a) => {
            const Icon = ALLERGEN_ICON[a];
            const active = avoided.has(a);
            return (
              <TagButton
                key={a}
                tone={active ? 'selected' : 'outline'}
                aria-pressed={active}
                icon={<Icon size={13} aria-hidden="true" />}
                onClick={() => toggleAvoided(a)}
              >
                {allergenLabel(a)}
              </TagButton>
            );
          })}
        </div>
      </div>

      {loadError ? (
        <EmptyState
          icon={<CloudOff size={26} />}
          title="Não foi possível carregar"
          description="O QuixHub não conseguiu buscar o cardápio agora. Tente de novo em alguns instantes."
          action={
            <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
              Tentar de novo
            </Button>
          }
        />
      ) : (
        <>
          <div data-tour="cardapio-days" className="grid grid-cols-5 gap-2 mb-5" role="group" aria-label="Dia da semana">
            {week && !loading
              ? week.days.map((d) => {
                  const active = d.date === selectedDate;
                  const isToday = d.date === week.today;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      aria-pressed={active}
                      aria-label={`${weekdayShort(d.date)} ${formatDayMonth(d.date)}${isToday ? ' (hoje)' : ''}`}
                      onClick={() => setSelectedDate(d.date)}
                      className={`relative flex flex-col items-center gap-0.5 rounded-lg border py-2.5 cursor-pointer font-heading [transition:background-color_0.15s_ease,border-color_0.15s_ease,color_0.15s_ease,transform_0.12s_ease] hover:-translate-y-px focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--color-accent-tint)] ${
                        active
                          ? 'bg-accent border-transparent text-ink-inverse shadow-sm'
                          : 'bg-surface-raised border-line text-ink hover:border-line-strong'
                      } ${!active && d.status !== 'published' ? 'opacity-60' : ''}`}
                    >
                      <span className="font-bold text-13-5">{weekdayShort(d.date)}</span>
                      <span className={`text-11-5 font-semibold ${active ? '' : 'text-ink-3'}`}>{formatDayMonth(d.date)}</span>
                      {isToday && (
                        <span
                          className={`mt-0.5 text-10 font-bold uppercase tracking-[0.04em] px-1.5 py-px rounded-full ${
                            active ? 'bg-white/20 text-white' : 'bg-accent-tint text-accent-dark'
                          }`}
                        >
                          Hoje
                        </span>
                      )}
                    </button>
                  );
                })
              : Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[66px] rounded-lg" />)}
          </div>

          <div data-tour="cardapio-meals">
            {(loading || !selectedDay) && (
              <div className="grid gap-4 lg:grid-cols-2">
                {[0, 1].map((i) => (
                  <div key={i} className="border border-line rounded-lg p-5 flex flex-col gap-3">
                    <Skeleton className="h-5 w-1/3" />
                    {Array.from({ length: 6 }).map((_, j) => (
                      <Skeleton key={j} className="h-3.5 w-full" />
                    ))}
                  </div>
                ))}
              </div>
            )}

            {!loading && selectedDay?.status === 'published' && (
              <div className={`grid gap-4 ${selectedDay.meals.length > 1 ? 'lg:grid-cols-2' : ''}`}>
                {selectedDay.meals.map((meal) => (
                  <MealCard key={meal.kind} meal={meal} avoided={avoided} />
                ))}
              </div>
            )}

            {!loading && selectedDay?.status === 'not_published' && (
              <EmptyState
                icon={<UtensilsCrossed size={26} />}
                title="Cardápio não publicado"
                description="O RU ainda não publicou o cardápio deste dia, ou não haverá expediente."
              />
            )}

            {!loading && selectedDay?.status === 'error' && (
              <EmptyState
                icon={<CloudOff size={26} />}
                title="Site do RU indisponível"
                description="O site da UFC não respondeu para este dia. Tente de novo em alguns minutos ou veja direto na fonte."
                action={<ExternalAnchor href={selectedDay.sourceUrl}>Abrir no site da UFC</ExternalAnchor>}
              />
            )}
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-8 pt-4 border-t border-line">
        <span className="text-12-5 text-ink-3">
          Fonte:{' '}
          <ExternalAnchor href={selectedDay?.sourceUrl ?? week?.restaurant.url ?? 'https://ufc2012.ufc.br/restaurante'}>
            site do RU da UFC
          </ExternalAnchor>
        </span>
        {CARD_LINKS.map((l) => (
          <ExternalAnchor key={l.href} href={l.href}>
            {l.label}
          </ExternalAnchor>
        ))}
      </div>
    </div>
  );
}
