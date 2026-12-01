import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDays,
  clearMenuCache,
  defaultWeekStart,
  getDayMenu,
  getWeekMenu,
  isIsoDate,
  todayInFortaleza,
  weekStartOf,
  weekWindow,
} from './menu.service.js';

const published = fs.readFileSync(new URL('./fixtures/quixada-published.html', import.meta.url), 'utf8');
const notPublished = fs.readFileSync(new URL('./fixtures/quixada-not-published.html', import.meta.url), 'utf8');

const htmlResponse = (body: string) => new Response(body, { status: 200, headers: { 'Content-Type': 'text/html' } });

describe('dates', () => {
  it('uses the Fortaleza date, not UTC', () => {
    // 02:30 UTC on 02/12 is still 23:30 on 01/12 in Fortaleza (UTC-3).
    expect(todayInFortaleza(new Date('2026-12-02T02:30:00Z'))).toBe('2026-12-01');
  });

  it('finds the Monday of a week', () => {
    expect(weekStartOf('2026-11-30')).toBe('2026-11-30');
    expect(weekStartOf('2026-12-04')).toBe('2026-11-30');
    expect(weekStartOf('2026-12-06')).toBe('2026-11-30'); // domingo
    expect(weekStartOf('2027-01-01')).toBe('2026-12-28'); // across a year boundary
  });

  it('defaults to next week on weekends', () => {
    expect(defaultWeekStart('2026-12-01')).toBe('2026-11-30');
    expect(defaultWeekStart('2026-12-05')).toBe('2026-12-07');
    expect(defaultWeekStart('2026-12-06')).toBe('2026-12-07');
  });

  it('rejects impossible dates', () => {
    expect(isIsoDate('2026-12-01')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('01/12/2026')).toBe(false);
  });

  it('allows 8 weeks back and 2 ahead', () => {
    expect(weekWindow('2026-12-01')).toEqual({ min: '2026-10-05', max: '2026-12-14' });
  });
});

describe('getWeekMenu / getDayMenu', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    clearMenuCache();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('fetches Monday to Friday and reports each day status', async () => {
    fetchMock.mockImplementation(async (url) =>
      htmlResponse(String(url).endsWith('2026-12-04') ? notPublished : published),
    );

    const week = await getWeekMenu('2026-12-02', '2026-12-01');

    expect(week.weekStart).toBe('2026-11-30');
    expect(week.weekEnd).toBe('2026-12-04');
    expect(week.days.map((d) => d.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']);
    expect(week.days.map((d) => d.status)).toEqual(['published', 'published', 'published', 'published', 'not_published']);
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain(
      'https://ufc2012.ufc.br/restaurante/cardapio/5-restaurante-universitario-de-quixada/2026-11-30',
    );
  });

  it('serves repeat requests from the cache', async () => {
    fetchMock.mockImplementation(async () => htmlResponse(published));

    await getWeekMenu('2026-11-30', '2026-12-01');
    await getWeekMenu('2026-11-30', '2026-12-01');

    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('shares one upstream request between concurrent callers', async () => {
    fetchMock.mockImplementation(async () => htmlResponse(published));

    await Promise.all([getDayMenu('2026-12-01'), getDayMenu('2026-12-01'), getDayMenu('2026-12-01')]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refetches an unpublished day sooner than a published one', async () => {
    fetchMock.mockImplementation(async () => htmlResponse(notPublished));
    await getDayMenu('2026-12-07');

    vi.setSystemTime(new Date('2026-12-01T12:31:00Z'));
    fetchMock.mockImplementation(async () => htmlResponse(published));

    expect((await getDayMenu('2026-12-07')).status).toBe('published');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports error (without throwing) when the UFC site is down', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const day = await getDayMenu('2026-12-01');

    expect(day).toMatchObject({ date: '2026-12-01', status: 'error', meals: [] });
  });

  it('reports error when the page layout is unrecognizable', async () => {
    fetchMock.mockImplementation(async () => htmlResponse('<html><body>Em manutenção</body></html>'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect((await getDayMenu('2026-12-01')).status).toBe('error');
  });

  it('keeps serving the last good copy when a refresh fails', async () => {
    fetchMock.mockImplementation(async () => htmlResponse(published));
    await getDayMenu('2026-12-01');

    vi.setSystemTime(new Date('2026-12-01T16:00:00Z')); // past the 3h TTL
    fetchMock.mockResolvedValue(new Response('', { status: 503 }));
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const day = await getDayMenu('2026-12-01');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(day.status).toBe('published');
  });

  it('only links to weeks inside the allowed window', async () => {
    fetchMock.mockImplementation(async () => htmlResponse(notPublished));
    const today = '2026-12-01';
    const { min, max } = weekWindow(today);

    expect((await getWeekMenu(min, today)).prevWeek).toBeNull();
    expect((await getWeekMenu(max, today)).nextWeek).toBeNull();
    expect((await getWeekMenu('2026-11-30', today)).prevWeek).toBe(addDays('2026-11-30', -7));
  });
});
