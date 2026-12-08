import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computePopoverPosition,
  pageTourStorageKey,
  resolveTourPageKey,
  SYSTEM_TOUR_STORAGE_KEY,
} from '@/lib/tourLogic';

describe('resolveTourPageKey', () => {
  it('maps static routes to their exact tour page key', () => {
    assert.equal(resolveTourPageKey('/'), 'home');
    assert.equal(resolveTourPageKey('/catalogo'), 'catalogo');
    assert.equal(resolveTourPageKey('/opinioes'), 'opinioes');
    assert.equal(resolveTourPageKey('/materiais'), 'materiais');
    assert.equal(resolveTourPageKey('/ira'), 'ira');
    assert.equal(resolveTourPageKey('/cardapio'), 'cardapio');
    assert.equal(resolveTourPageKey('/admin/moderacao'), 'moderacao');
    assert.equal(resolveTourPageKey('/calendario'), 'calendario');
    assert.equal(resolveTourPageKey('/fluxograma'), 'fluxograma');
    assert.equal(resolveTourPageKey('/perfil'), 'perfil');
  });

  it('distinguishes nested detail and creation routes without collisions', () => {
    assert.equal(resolveTourPageKey('/materiais/enviar'), 'materiais-enviar');
    assert.equal(resolveTourPageKey('/materiais/enviar?disciplineId=123'), 'materiais-enviar');
    assert.equal(resolveTourPageKey('/materiais/9f08f8ce-1234-4567-8901-abcdef123456'), 'materiais-detalhe');
    assert.equal(resolveTourPageKey('/opinioes/professor/eng-soft?professor=Michel'), 'opinioes-professor');
    assert.equal(resolveTourPageKey('/opinioes/abc-123'), 'opinioes-turma');
    assert.equal(resolveTourPageKey('/catalogo/qxd0084/'), 'catalogo-detalhe');
  });

  it('returns null for unmapped routes like login or cadastro', () => {
    assert.equal(resolveTourPageKey('/login'), null);
    assert.equal(resolveTourPageKey('/cadastro'), null);
  });

  it('uses stable storage keys', () => {
    assert.equal(SYSTEM_TOUR_STORAGE_KEY, 'quixhub:tour:system:v1');
    assert.equal(pageTourStorageKey('home'), 'quixhub:tour:page:home:v1');
  });
});

describe('computePopoverPosition', () => {
  it('centers the popover when there is no target rect', () => {
    const pos = computePopoverPosition({
      targetRect: null,
      cardWidth: 340,
      cardHeight: 220,
      viewportWidth: 1200,
      viewportHeight: 800,
    });
    assert.equal(pos.placement, 'center');
    assert.equal(pos.left, 430);
    assert.equal(pos.top, 290);
  });

  it('flips from bottom to top when target sits near the bottom edge', () => {
    const pos = computePopoverPosition({
      targetRect: { top: 680, left: 400, width: 200, height: 60 },
      cardWidth: 320,
      cardHeight: 200,
      viewportWidth: 1200,
      viewportHeight: 800,
      preferred: 'bottom',
    });
    assert.equal(pos.placement, 'top');
    assert.ok(pos.top + 200 <= 680);
  });

  it('falls back from right to bottom on narrow mobile viewports (320px)', () => {
    const pos = computePopoverPosition({
      targetRect: { top: 70, left: 16, width: 288, height: 48 },
      cardWidth: 296,
      cardHeight: 190,
      viewportWidth: 320,
      viewportHeight: 640,
      preferred: 'right',
    });
    assert.equal(pos.placement, 'bottom');
    assert.ok(pos.left >= 12);
    assert.ok(pos.left + 296 <= 320 - 12);
  });
});
