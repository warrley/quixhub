import * as cheerio from 'cheerio';

// Parses one day's page of the UFC RU menu site
// (ufc2012.ufc.br/restaurante/cardapio/<restaurant>/<YYYY-MM-DD>) — a Joomla
// component that server-renders one `table.refeicao.<meal>` per meal, one
// `tr.item` per category, and one `span.desc` per dish. Allergen warnings are
// extra `span.desc.<allergen>` siblings right after the dish they belong to.
// Keys come from CSS classes (`almoco`, `guarnicao`, `gluten`) rather than the
// visible labels, since those are less likely to be reworded.

export type MealKind = 'desjejum' | 'almoco' | 'jantar';

export interface MenuItem {
  name: string;
  /** Allergen keys taken from the source's CSS classes, e.g. `lactose`, `gluten`. */
  allergens: string[];
}

export interface MenuCategory {
  /** Stable key from the source's CSS class, e.g. `principal`, `vegetariano`. */
  key: string;
  label: string;
  items: MenuItem[];
}

export interface Meal {
  kind: MealKind;
  label: string;
  categories: MenuCategory[];
}

export type ParsedMenuPage = { status: 'published'; meals: Meal[] } | { status: 'not_published' };

export class MenuParseError extends Error {}

const MEAL_KINDS: readonly MealKind[] = ['desjejum', 'almoco', 'jantar'];
const MEAL_LABELS: Record<MealKind, string> = { desjejum: 'Desjejum', almoco: 'Almoço', jantar: 'Jantar' };

const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

export function parseMenuPage(html: string): ParsedMenuPage {
  const $ = cheerio.load(html);
  const root = $('.c-cardapios');
  // No container at all means the page layout changed (or we got an error
  // page) — surface that instead of reporting "no menu today".
  if (root.length === 0) throw new MenuParseError('Menu container (.c-cardapios) not found');

  const meals: Meal[] = [];
  root.find('table.refeicao').each((_, table) => {
    const kind = MEAL_KINDS.find((k) => $(table).hasClass(k));
    if (!kind) return;

    const categories: MenuCategory[] = [];
    $(table)
      .find('tr.item')
      .each((_, row) => {
        const cells = $(row).find('td');
        if (cells.length < 2) return;
        const labelCell = cells.eq(0);
        const itemsCell = cells.eq(1);

        const items: MenuItem[] = [];
        itemsCell.find('span.desc').each((_, span) => {
          const extraClasses = ($(span).attr('class') ?? '').split(/\s+/).filter((c) => c && c !== 'desc');
          if (extraClasses.length > 0) {
            // " (Contém Glúten)" — tag the dish right before it.
            items.at(-1)?.allergens.push(...extraClasses);
            return;
          }
          const name = clean($(span).text());
          if (name) items.push({ name, allergens: [] });
        });
        if (items.length === 0) return;

        const label = clean(labelCell.text());
        const key = (itemsCell.attr('class') ?? labelCell.attr('class') ?? label).trim().split(/\s+/)[0];
        categories.push({ key, label, items });
      });

    // The breakfast table is often rendered with every category empty — drop
    // it rather than showing a meal with nothing in it.
    if (categories.length > 0) {
      meals.push({ kind, label: clean($(`h3#${kind}`).first().text()) || MEAL_LABELS[kind], categories });
    }
  });

  return meals.length > 0 ? { status: 'published', meals } : { status: 'not_published' };
}
