'use client';

import { ArrowRight, Bus, ChevronDown, Clock } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Card } from '@/components/Card';
import { Tag } from '@/components/Tag';
import {
  BUS_SCHEDULE_NOTE,
  BUS_TRIPS,
  formatBusTime,
  formatCountdown,
  getDepartureForDirection,
  getNextBusTrip,
  getQuixadaClock,
  isTripActiveOnWeekday,
  toMinutes,
  type BusDirection,
} from '@/lib/busSchedule';

const DIRECTION_OPTIONS: Array<{ value: BusDirection; shortLabel: string; originLabel: string }> = [
  { value: 'rodoviaria-campus', shortLabel: 'Rodoviária → Campus', originLabel: 'Saída da Rodoviária' },
  { value: 'campus-rodoviaria', shortLabel: 'Campus → Rodoviária', originLabel: 'Saída do Campus' },
];

export function BusScheduleCard() {
  const [direction, setDirection] = useState<BusDirection>('rodoviaria-campus');
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const tableId = useId();

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 20_000);
    return () => clearInterval(id);
  }, []);

  const clock = now ? getQuixadaClock(now) : null;
  const next = clock ? getNextBusTrip(direction, clock) : null;
  const activeOption = DIRECTION_OPTIONS.find((o) => o.value === direction)!;

  return (
    <Card padding="md" className="flex flex-col gap-3.5">
      <div
        role="group"
        aria-label="Sentido da viagem"
        className="grid grid-cols-2 gap-1 p-1 rounded-md bg-surface-sunken border border-line"
      >
        {DIRECTION_OPTIONS.map((opt) => {
          const active = opt.value === direction;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => setDirection(opt.value)}
              className={`px-2 py-1.5 rounded-sm font-heading font-semibold text-11 cursor-pointer border-none transition-colors truncate ${
                active ? 'bg-surface-raised text-ink shadow-sm' : 'bg-transparent text-ink-2 hover:text-ink'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>

      {next ? (
        <div className="rounded-md border border-accent/35 bg-accent-tint/55 p-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-heading font-bold text-10-5 uppercase tracking-[0.05em] text-accent-dark">
              <Bus size={13} aria-hidden="true" />
              Próxima viagem
            </span>
            <Tag tone={next.isToday ? 'accent' : 'neutral'}>
              <Clock size={11} aria-hidden="true" />
              {next.isToday && next.minutesUntil !== null ? formatCountdown(next.minutesUntil) : next.dayLabel}
            </Tag>
          </div>

          <div className="mt-2 flex items-baseline justify-between gap-2">
            <div className="font-heading font-bold text-22 leading-none text-ink tabular-nums">
              {formatBusTime(getDepartureForDirection(next.trip, direction))}
            </div>
            <div className="text-12 font-semibold text-ink-2">
              Viagem {next.trip.tripNumber} · Ônibus {next.trip.bus}
            </div>
          </div>

          <div className="mt-1.5 flex items-center gap-1.5 text-11-5 text-ink-2 tabular-nums">
            <span>{activeOption.originLabel}</span>
            <ArrowRight size={12} className="text-ink-3 shrink-0" aria-hidden="true" />
            <span>
              {direction === 'rodoviaria-campus'
                ? `Campus ${formatBusTime(next.trip.campusDeparture)}`
                : `Rodoviária ${formatBusTime(next.trip.rodoviariaDeparture)}`}
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-line bg-surface-sunken p-3 text-12-5 text-ink-2">
          Carregando próxima viagem...
        </div>
      )}

      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={tableId}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex items-center justify-between gap-2 w-full px-2.5 py-1.5 rounded-md border border-line bg-surface text-12 font-heading font-semibold text-ink-2 cursor-pointer transition-colors hover:bg-surface-sunken hover:text-ink"
      >
        <span>{expanded ? 'Ocultar todas as viagens' : `Ver todas as ${BUS_TRIPS.length} viagens`}</span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div id={tableId} className="flex flex-col gap-2">
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full border-collapse text-12 tabular-nums">
              <thead>
                <tr className="border-b border-line text-left font-heading font-bold text-10-5 uppercase tracking-[0.04em] text-ink-3">
                  <th scope="col" className="py-1.5 pr-2">
                    Nº
                  </th>
                  <th scope="col" className="py-1.5 px-1.5 text-center">
                    Ônibus
                  </th>
                  <th scope="col" className="py-1.5 px-1.5 text-right">
                    Rodov.
                  </th>
                  <th scope="col" className="py-1.5 pl-1.5 text-right">
                    Campus
                  </th>
                </tr>
              </thead>
              <tbody>
                {BUS_TRIPS.map((trip) => {
                  const isNext = next?.isToday && next.trip.tripNumber === trip.tripNumber;
                  const activeToday = clock ? isTripActiveOnWeekday(trip, clock.weekday) : true;
                  const departedToday =
                    clock && activeToday
                      ? toMinutes(getDepartureForDirection(trip, direction)) < clock.minutesSinceMidnight
                      : false;
                  const dimmed = !activeToday || departedToday;

                  return (
                    <tr
                      key={trip.tripNumber}
                      aria-current={isNext ? 'true' : undefined}
                      className={`border-b border-line/60 last:border-b-0 transition-colors ${
                        isNext
                          ? 'bg-accent-tint/70 text-ink font-semibold'
                          : dimmed
                            ? 'text-ink-3 opacity-55'
                            : 'text-ink-2'
                      }`}
                    >
                      <td className="py-1.5 pr-2 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {isNext && <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />}
                          <span>{trip.tripNumber}</span>
                          {trip.monToThuOnly && (
                            <span className="text-10 font-semibold uppercase tracking-[0.03em] text-accent-2-ink bg-accent-2-tint px-1 py-0.5 rounded">
                              Seg–Qui
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-1.5 px-1.5 text-center">
                        <span
                          className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-11 font-heading font-bold ${
                            trip.bus === 'A'
                              ? 'bg-accent-tint text-accent-dark'
                              : 'bg-accent-3-tint text-accent-3-dark'
                          }`}
                        >
                          {trip.bus}
                        </span>
                      </td>
                      <td
                        className={`py-1.5 px-1.5 text-right ${
                          direction === 'rodoviaria-campus' && isNext ? 'text-accent-dark font-bold' : ''
                        }`}
                      >
                        {formatBusTime(trip.rodoviariaDeparture)}
                      </td>
                      <td
                        className={`py-1.5 pl-1.5 text-right ${
                          direction === 'campus-rodoviaria' && isNext ? 'text-accent-dark font-bold' : ''
                        }`}
                      >
                        {formatBusTime(trip.campusDeparture)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-11 text-ink-2 leading-snug">{BUS_SCHEDULE_NOTE}.</p>
        </div>
      )}
    </Card>
  );
}
