export type BusLetter = 'A' | 'B';
export type BusDirection = 'rodoviaria-campus' | 'campus-rodoviaria';

export interface BusTrip {
  tripNumber: number;
  bus: BusLetter;
  rodoviariaDeparture: string; // HH:MM
  campusDeparture: string; // HH:MM
  monToThuOnly?: boolean;
}

// Official UFC Quixadá inter-campus / rodoviária bus schedule.
export const BUS_TRIPS: readonly BusTrip[] = [
  { tripNumber: 1, bus: 'A', rodoviariaDeparture: '07:15', campusDeparture: '07:30' },
  { tripNumber: 2, bus: 'B', rodoviariaDeparture: '07:45', campusDeparture: '09:20' },
  { tripNumber: 3, bus: 'A', rodoviariaDeparture: '09:35', campusDeparture: '11:10' },
  { tripNumber: 4, bus: 'B', rodoviariaDeparture: '11:25', campusDeparture: '11:40' },
  { tripNumber: 5, bus: 'A', rodoviariaDeparture: '11:55', campusDeparture: '12:10' },
  { tripNumber: 6, bus: 'B', rodoviariaDeparture: '12:25', campusDeparture: '12:40' },
  { tripNumber: 7, bus: 'A', rodoviariaDeparture: '12:55', campusDeparture: '13:10' },
  { tripNumber: 8, bus: 'B', rodoviariaDeparture: '13:30', campusDeparture: '15:15' },
  { tripNumber: 9, bus: 'A', rodoviariaDeparture: '15:30', campusDeparture: '15:45' },
  { tripNumber: 10, bus: 'B', rodoviariaDeparture: '16:00', campusDeparture: '17:00' },
  { tripNumber: 11, bus: 'A', rodoviariaDeparture: '17:35', campusDeparture: '17:50' },
  { tripNumber: 12, bus: 'B', rodoviariaDeparture: '18:05', campusDeparture: '18:20' },
  { tripNumber: 13, bus: 'A', rodoviariaDeparture: '18:35', campusDeparture: '19:15' },
  { tripNumber: 14, bus: 'B', rodoviariaDeparture: '19:30', campusDeparture: '20:15', monToThuOnly: true },
];

export const BUS_SCHEDULE_NOTE = 'OBS.: Viagem 14 apenas de Segunda à Quinta';

export interface QuixadaClock {
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
  weekday: number;
  minutesSinceMidnight: number;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getQuixadaClock(now: Date = new Date()): QuixadaClock {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Fortaleza',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayName = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const hour = hourRaw === 24 ? 0 : hourRaw;

  return {
    weekday: WEEKDAY_INDEX[weekdayName] ?? 1,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatBusTime(hhmm: string): string {
  return hhmm.replace(':', 'h');
}

export function isTripActiveOnWeekday(trip: BusTrip, weekday: number): boolean {
  if (weekday === 0 || weekday === 6) return false;
  if (trip.monToThuOnly && weekday === 5) return false;
  return true;
}

export function getDepartureForDirection(trip: BusTrip, direction: BusDirection): string {
  return direction === 'rodoviaria-campus' ? trip.rodoviariaDeparture : trip.campusDeparture;
}

export interface NextBusResult {
  trip: BusTrip;
  /** True when the trip happens later today; false when today's trips ended or it's a weekend. */
  isToday: boolean;
  minutesUntil: number | null;
  dayLabel: string;
}

export function getNextBusTrip(direction: BusDirection, clock: QuixadaClock = getQuixadaClock()): NextBusResult {
  const activeToday = BUS_TRIPS.filter((t) => isTripActiveOnWeekday(t, clock.weekday));
  const upcomingToday = activeToday.find(
    (t) => toMinutes(getDepartureForDirection(t, direction)) >= clock.minutesSinceMidnight,
  );

  if (upcomingToday) {
    const minutesUntil = toMinutes(getDepartureForDirection(upcomingToday, direction)) - clock.minutesSinceMidnight;
    return {
      trip: upcomingToday,
      isToday: true,
      minutesUntil,
      dayLabel: 'Hoje',
    };
  }

  const nextDayLabel =
    clock.weekday === 5 || clock.weekday === 6 ? 'Segunda-feira' : clock.weekday === 0 ? 'Amanhã (segunda)' : 'Amanhã';

  return {
    trip: BUS_TRIPS[0],
    isToday: false,
    minutesUntil: null,
    dayLabel: nextDayLabel,
  };
}

export function formatCountdown(minutesUntil: number): string {
  if (minutesUntil <= 0) return 'saindo agora';
  if (minutesUntil < 60) return `em ${minutesUntil} min`;
  const hours = Math.floor(minutesUntil / 60);
  const mins = minutesUntil % 60;
  return mins === 0 ? `em ${hours}h` : `em ${hours}h${String(mins).padStart(2, '0')}`;
}
