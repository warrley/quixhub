import { Coffee, Leaf, Moon, Sun, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/Card';
import type { Meal, MealKind } from '@/data/types';
import { allergenLabel, containsAvoided } from '@/lib/menu';

const MEAL_ICON: Record<MealKind, LucideIcon> = { desjejum: Coffee, almoco: Sun, jantar: Moon };
const MEAL_TILE: Record<MealKind, string> = {
  desjejum: 'bg-accent-tint text-accent-dark',
  almoco: 'bg-accent-2-tint text-accent-2-ink',
  jantar: 'bg-accent-3-tint text-accent-3-dark',
};

export function AllergenChip({ allergen }: { allergen: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-warn-tint text-warn font-heading font-semibold text-10-5 px-2 py-px whitespace-nowrap">
      {allergenLabel(allergen)}
    </span>
  );
}

/** One meal (almoço, jantar…) as a card; items with an `avoided` allergen are dimmed, not hidden. */
export function MealCard({ meal, avoided }: { meal: Meal; avoided: ReadonlySet<string> }) {
  const Icon = MEAL_ICON[meal.kind];
  return (
    <Card padding="md" className="@container">
      <div className="flex items-center gap-2.5 mb-2">
        <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${MEAL_TILE[meal.kind]}`}>
          <Icon size={18} strokeWidth={2.25} aria-hidden="true" />
        </span>
        <h2 className="font-heading font-bold text-17">{meal.label}</h2>
      </div>

      <dl className="divide-y divide-line">
        {meal.categories.map((category) => {
          const veg = category.key === 'vegetariano';
          return (
            <div key={category.key} className="py-2.5 @sm:grid @sm:grid-cols-[140px_1fr] @sm:gap-3">
              <dt
                className={`flex items-center gap-1 self-start font-heading font-bold text-11 uppercase tracking-[0.03em] mb-1 @sm:mb-0 @sm:pt-[3px] ${veg ? 'text-good' : 'text-ink-3'}`}
              >
                {veg && <Leaf size={12} strokeWidth={2.5} aria-hidden />}
                {category.label}
              </dt>
              <dd>
                <ul className="flex flex-col gap-1">
                  {category.items.map((item, i) => {
                    const dimmed = containsAvoided(item, avoided);
                    return (
                      <li
                        key={`${item.name}-${i}`}
                        className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 text-13-5 leading-snug text-ink [transition:opacity_0.15s_ease] ${dimmed ? 'opacity-40' : ''}`}
                      >
                        <span>{item.name}</span>
                        {item.allergens.map((a) => (
                          <AllergenChip key={a} allergen={a} />
                        ))}
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}
