'use client';

import { Utensils } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import type { DayMenu } from '@/data/types';
import { api } from '@/lib/api';
import { formatDayMonth, weekdayLong } from '@/lib/menu';

// Compact "Hoje no RU" block for the Home dashboard: main dish + vegetarian
// option per meal, with the full week one click away on /cardapio.
const HIGHLIGHT_KEYS = ['principal', 'vegetariano'];

export function MenuTodayCard() {
  const [day, setDay] = useState<DayMenu | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api
      .getTodayMenu()
      .then(setDay)
      .catch(() => setFailed(true));
  }, []);

  return (
    <section>
      <div className="flex justify-between items-baseline mb-3">
        <h2 className="font-heading font-bold text-14-5">
          Hoje no RU
          {day && (
            <span className="font-body font-normal text-13 text-ink-3">
              {' '}
              · {weekdayLong(day.date)}, {formatDayMonth(day.date)}
            </span>
          )}
        </h2>
        <Link href="/cardapio" className="font-heading font-semibold text-11-5 text-accent no-underline">
          ver semana
        </Link>
      </div>

      <Card padding="md">
        {!day && !failed && (
          <div className="flex flex-col gap-2.5">
            <Skeleton className="h-3.5 w-1/4" />
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3.5 w-1/4 mt-2" />
            <Skeleton className="h-3.5 w-2/3" />
          </div>
        )}

        {(failed || day?.status === 'error') && (
          <p className="text-13 text-ink-2">Não foi possível carregar o cardápio agora.</p>
        )}

        {day?.status === 'not_published' && (
          <div className="flex items-center gap-2.5 text-13 text-ink-2">
            <Utensils size={16} className="text-ink-3 shrink-0" aria-hidden />
            Sem cardápio publicado para hoje.
          </div>
        )}

        {day?.status === 'published' && (
          <div className="grid gap-4 sm:grid-cols-2">
            {day.meals.map((meal) => (
              <div key={meal.kind}>
                <div className="font-heading font-bold text-11 tracking-[0.03em] uppercase text-accent-2-ink mb-1">{meal.label}</div>
                {meal.categories
                  .filter((c) => HIGHLIGHT_KEYS.includes(c.key))
                  .map((c) => (
                    <p key={c.key} className="text-13 leading-[1.5] text-ink">
                      {c.key === 'vegetariano' && <span className="text-good font-semibold">Veg: </span>}
                      {c.items.map((i) => i.name).join(' · ')}
                    </p>
                  ))}
              </div>
            ))}
          </div>
        )}
      </Card>
    </section>
  );
}
