import { MenuParseError, parseMenuPage, type Meal } from './menu.parser.js';

// Weekly RU menu, scraped on demand from the UFC site (there is no API) and
// kept in an in-memory cache. Nothing is persisted: the cache only exists so
// QuixHub doesn't hit the UFC site on every page view, and a restart just
// means the next request refetches.

export const RESTAURANT = {
  id: 5,
  name: 'Restaurante Universitário de Quixadá',
  baseUrl: 'https://ufc2012.ufc.br/restaurante/cardapio/5-restaurante-universitario-de-quixada',
} as const;

const TIME_ZONE = 'America/Fortaleza';
const FETCH_TIMEOUT_MS = 10_000;
// A published menu can still be corrected during the day; an unpublished day
// is the common case for next week's menu, which shows up on its Monday; an
// error is cached briefly so an outage on the UFC side doesn't turn every
// QuixHub page view into another request to it.
const TTL_MS = { published: 3 * 60 * 60_000, not_published: 30 * 60_000, error: 2 * 60_000 } as const;
// How far from the current week the API will go — bounds both the cache size
// and how many upstream requests a client can trigger.
export const WEEKS_BACK = 8;
export const WEEKS_AHEAD = 2;
const WEEKDAYS_SERVED = 5; // segunda a sexta

export type DayMenuStatus = 'published' | 'not_published' | 'error';

export interface DayMenu {
  date: string; // YYYY-MM-DD
  status: DayMenuStatus;
  meals: Meal[];
  sourceUrl: string;
}

export interface WeekMenu {
  restaurant: { id: number; name: string; url: string };
  weekStart: string;
  weekEnd: string;
  today: string;
  prevWeek: string | null;
  nextWeek: string | null;
  days: DayMenu[];
}

// ---------------------------------------------------------------------------
// Dates — plain YYYY-MM-DD strings, with arithmetic done in UTC so the server's
// own time zone never shifts a day.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function todayInFortaleza(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado */
function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** The Monday of the (Monday–Sunday) week containing `date`. */
export function weekStartOf(date: string): string {
  return addDays(date, -((weekday(date) + 6) % 7));
}

/** The week to show when none is asked for: this week, or next week on a weekend (the RU only opens on weekdays). */
export function defaultWeekStart(today: string): string {
  const day = weekday(today);
  return day === 0 || day === 6 ? addDays(weekStartOf(today), 7) : weekStartOf(today);
}

export function weekWindow(today: string): { min: string; max: string } {
  const current = weekStartOf(today);
  return { min: addDays(current, -7 * WEEKS_BACK), max: addDays(current, 7 * WEEKS_AHEAD) };
}

// ---------------------------------------------------------------------------
// Fetching + cache

type CacheEntry = { value: DayMenu; expiresAt: number };
const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<DayMenu>>();

export function clearMenuCache() {
  cache.clear();
  inFlight.clear();
}

export function dayUrl(date: string): string {
  return `${RESTAURANT.baseUrl}/${date}`;
}

async function fetchDay(date: string): Promise<DayMenu> {
  const sourceUrl = dayUrl(date);
  try {
    const res = await fetch(sourceUrl, {
      headers: { 'User-Agent': 'QuixHub (cardapio do RU)', Accept: 'text/html' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`UFC menu page responded ${res.status}`);
    const parsed = parseMenuPage(await res.text());
    return { date, status: parsed.status, meals: parsed.status === 'published' ? parsed.meals : [], sourceUrl };
  } catch (err) {
    const reason = err instanceof MenuParseError ? 'layout changed?' : 'fetch failed';
    console.warn(`[menu] ${date}: ${reason} —`, err instanceof Error ? err.message : err);
    return { date, status: 'error', meals: [], sourceUrl };
  }
}

function pruneCache(today: string) {
  const { min } = weekWindow(today);
  for (const key of cache.keys()) {
    if (key < min) cache.delete(key);
  }
}

/** Never rejects: an upstream failure comes back as `status: 'error'` (or the last good copy, if there is one). */
export async function getDayMenu(date: string): Promise<DayMenu> {
  const now = Date.now();
  const entry = cache.get(date);
  if (entry && entry.expiresAt > now) return entry.value;

  const pending = inFlight.get(date);
  if (pending) return pending;

  const promise = fetchDay(date).then((fresh) => {
    // Stale-if-error: keep serving the last good copy while the UFC site is down.
    const value = fresh.status === 'error' && entry && entry.value.status !== 'error' ? entry.value : fresh;
    cache.set(date, { value, expiresAt: Date.now() + TTL_MS[fresh.status] });
    pruneCache(todayInFortaleza());
    return value;
  });
  inFlight.set(date, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(date);
  }
}

export async function getWeekMenu(weekStart: string, today: string = todayInFortaleza()): Promise<WeekMenu> {
  const start = weekStartOf(weekStart);
  const { min, max } = weekWindow(today);
  const dates = Array.from({ length: WEEKDAYS_SERVED }, (_, i) => addDays(start, i));
  const days = await Promise.all(dates.map(getDayMenu));
  const prev = addDays(start, -7);
  const next = addDays(start, 7);

  return {
    restaurant: { id: RESTAURANT.id, name: RESTAURANT.name, url: RESTAURANT.baseUrl },
    weekStart: start,
    weekEnd: dates[dates.length - 1],
    today,
    prevWeek: prev >= min ? prev : null,
    nextWeek: next <= max ? next : null,
    days,
  };
}
