'use client';

import { Utensils } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import type { DayMenu } from '@/data/types';
import { api } from '@/lib/api';
import { formatDayMonth, weekdayLong } from '@/lib/menu';

// Compact "Hoje no RU" card for the Home dashboard: main dish + vegetarian
// option per meal. The section header (with the link to /cardapio) belongs to
// the page, so this card fits whichever column it's placed in — meals sit side
// by side only when the card itself is wide enough (container query).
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
    <Card padding="md" className="@container">
      {!day && !failed && (
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-3.5 w-1/4 mt-1" />
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3.5 w-1/4 mt-2" />
          <Skeleton className="h-3.5 w-2/3" />
        </div>
      )}

      {day && (
        <p className="text-12-5 text-ink-2 mb-3">
          {weekdayLong(day.date)}, {formatDayMonth(day.date)}
        </p>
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
        <div className="grid gap-4 @md:grid-cols-2">
          {day.meals.map((meal) => (
            <div key={meal.kind}>
              <h3 className="font-heading font-bold text-11 tracking-[0.03em] uppercase text-accent-2-ink mb-1">{meal.label}</h3>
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
  );
}
