import type { MenuItem, WeekMenu } from '@/data/types';

// Pure helpers for the RU menu screens. Dates are the backend's plain
// YYYY-MM-DD strings (already in Fortaleza time), so they're split by hand
// instead of going through `new Date(...)`, which would shift them by the
// viewer's time zone.

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEKDAY_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** '2026-12-01' → '01/12' */
export function formatDayMonth(date: string): string {
  const [, m, d] = date.split('-');
  return `${d}/${m}`;
}

export function weekdayShort(date: string): string {
  return WEEKDAY_SHORT[weekdayIndex(date)];
}

export function weekdayLong(date: string): string {
  return WEEKDAY_LONG[weekdayIndex(date)];
}

/** '30/11 a 04/12' */
export function formatWeekRange(start: string, end: string): string {
  return `${formatDayMonth(start)} a ${formatDayMonth(end)}`;
}

/** Today if it's in the week, else the first day with a menu, else the first day. */
export function pickInitialDay(week: WeekMenu): string {
  if (week.days.some((d) => d.date === week.today)) return week.today;
  return (week.days.find((d) => d.status === 'published') ?? week.days[0])?.date ?? week.weekStart;
}

/** Allergens offered as "evitar" filters — the ones the UFC site marks today. */
export const KNOWN_ALLERGENS = ['gluten', 'lactose'] as const;

const ALLERGEN_LABELS: Record<string, string> = { gluten: 'Glúten', lactose: 'Lactose' };

export function allergenLabel(key: string): string {
  return ALLERGEN_LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

export function containsAvoided(item: MenuItem, avoided: ReadonlySet<string>): boolean {
  return item.allergens.some((a) => avoided.has(a));
}
