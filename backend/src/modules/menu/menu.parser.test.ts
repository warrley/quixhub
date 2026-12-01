import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MenuParseError, parseMenuPage } from './menu.parser.js';

// Fixtures are the `.c-cardapios` block of real pages from the UFC site
// (Quixadá, 01/12/2026 and an unpublished Saturday).
const fixture = (name: string) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('parseMenuPage', () => {
  const published = parseMenuPage(fixture('quixada-published.html'));
  if (published.status !== 'published') throw new Error('expected the published fixture to parse as published');
  const [almoco, jantar] = published.meals;

  it('drops the breakfast table when every category is empty', () => {
    expect(published.meals.map((m) => m.kind)).toEqual(['almoco', 'jantar']);
  });

  it('labels meals from their headings', () => {
    expect(almoco.label).toBe('Almoço');
    expect(jantar.label).toBe('Jantar');
  });

  it('keys categories by CSS class and keeps their visible label', () => {
    expect(almoco.categories.map((c) => c.key)).toEqual([
      'principal',
      'vegetariano',
      'salada',
      'guarnicao',
      'acompanhamento',
      'suco',
      'sobremesa',
    ]);
    expect(almoco.categories.find((c) => c.key === 'guarnicao')?.label).toBe('Guarnição');
  });

  it('splits one item per span.desc', () => {
    expect(almoco.categories.find((c) => c.key === 'acompanhamento')?.items.map((i) => i.name)).toEqual([
      'Arroz branco',
      'Arroz integral',
      'Feijão de corda',
    ]);
  });

  it('attaches allergen spans to the dish right before them, not as separate items', () => {
    const principal = jantar.categories.find((c) => c.key === 'principal')!;
    expect(principal.items).toEqual([
      { name: 'Paçoca de carne', allergens: [] },
      { name: 'Estrogonofe de frango', allergens: ['lactose', 'gluten'] },
    ]);
    expect(jantar.categories.find((c) => c.key === 'vegetariano')?.items).toEqual([
      { name: 'Almondegas de ervilha c/ molho de tomate', allergens: ['gluten'] },
    ]);
  });

  it('reports a day with no menu as not_published', () => {
    expect(parseMenuPage(fixture('quixada-not-published.html'))).toEqual({ status: 'not_published' });
  });

  it('throws when the menu container is missing (layout change or error page)', () => {
    expect(() => parseMenuPage('<html><body><h1>Manutenção</h1></body></html>')).toThrow(MenuParseError);
  });

  it('normalizes whitespace inside item names', () => {
    const html = `<div class="c-cardapios"><h3 id="almoco">Almoço</h3><table class="refeicao almoco"><tr class="item">
      <td class="suco">Suco</td><td class="suco"><span class="desc">  Caju
        e   manga </span></td></tr></table></div>`;
    const parsed = parseMenuPage(html);
    expect(parsed.status === 'published' && parsed.meals[0].categories[0].items[0].name).toBe('Caju e manga');
  });
});
