import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { DayMenu, WeekMenu } from '@/data/types';
import {
  allergenLabel,
  containsAvoided,
  formatDayMonth,
  formatWeekRange,
  pickInitialDay,
  weekdayLong,
  weekdayShort,
} from './menu';

const day = (date: string, status: DayMenu['status']): DayMenu => ({ date, status, meals: [], sourceUrl: '' });

const week = (today: string, statuses: DayMenu['status'][]): WeekMenu => ({
  restaurant: { id: 5, name: 'RU', url: '' },
  weekStart: '2026-11-30',
  weekEnd: '2026-12-04',
  today,
  prevWeek: null,
  nextWeek: null,
  days: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d, i) => day(d, statuses[i])),
});

describe('date formatting', () => {
  it('formats without going through the local time zone', () => {
    assert.equal(formatDayMonth('2026-12-01'), '01/12');
    assert.equal(weekdayShort('2026-12-01'), 'Ter');
    assert.equal(weekdayLong('2026-12-06'), 'Domingo');
    assert.equal(formatWeekRange('2026-11-30', '2026-12-04'), '30/11 a 04/12');
  });
});

describe('pickInitialDay', () => {
  it('selects today when it is in the week', () => {
    assert.equal(pickInitialDay(week('2026-12-02', ['published', 'published', 'published', 'published', 'published'])), '2026-12-02');
  });

  it('falls back to the first published day for another week', () => {
    assert.equal(
      pickInitialDay(week('2026-12-12', ['not_published', 'published', 'published', 'published', 'published'])),
      '2026-12-01',
    );
  });

  it('falls back to Monday when nothing is published', () => {
    assert.equal(
      pickInitialDay(week('2026-12-12', ['not_published', 'not_published', 'error', 'not_published', 'not_published'])),
      '2026-11-30',
    );
  });
});

describe('allergens', () => {
  it('labels known allergens and capitalizes unknown ones', () => {
    assert.equal(allergenLabel('gluten'), 'Glúten');
    assert.equal(allergenLabel('ovo'), 'Ovo');
  });

  it('flags items containing an avoided allergen', () => {
    const item = { name: 'Estrogonofe de frango', allergens: ['lactose', 'gluten'] };
    assert.equal(containsAvoided(item, new Set(['gluten'])), true);
    assert.equal(containsAvoided(item, new Set()), false);
    assert.equal(containsAvoided({ name: 'Arroz', allergens: [] }, new Set(['gluten'])), false);
  });
});
