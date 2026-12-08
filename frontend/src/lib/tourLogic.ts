export type TourPageKey =
  | 'home'
  | 'catalogo'
  | 'catalogo-detalhe'
  | 'opinioes'
  | 'opinioes-turma'
  | 'opinioes-professor'
  | 'materiais'
  | 'materiais-detalhe'
  | 'materiais-enviar'
  | 'ira'
  | 'cardapio'
  | 'moderacao'
  | 'calendario'
  | 'fluxograma'
  | 'perfil';

export type TourPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center';

export interface TourStep {
  id: string;
  title: string;
  description: string;
  /** `data-tour` value of the element to highlight; omitted renders a centered card. */
  target?: string;
  placement?: TourPlacement;
  badge?: string;
}

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface PopoverPlacementResult {
  top: number;
  left: number;
  placement: TourPlacement;
}

export const SYSTEM_TOUR_STORAGE_KEY = 'quixhub:tour:system:v1';

export function pageTourStorageKey(pageKey: TourPageKey): string {
  return `quixhub:tour:page:${pageKey}:v1`;
}

export function resolveTourPageKey(pathname: string): TourPageKey | null {
  const clean = pathname.split('?')[0].replace(/\/+$/, '') || '/';

  if (clean === '/') return 'home';
  if (clean === '/catalogo') return 'catalogo';
  if (clean.startsWith('/catalogo/')) return 'catalogo-detalhe';

  if (clean === '/opinioes') return 'opinioes';
  if (clean.startsWith('/opinioes/professor/')) return 'opinioes-professor';
  if (clean.startsWith('/opinioes/')) return 'opinioes-turma';

  if (clean === '/materiais') return 'materiais';
  if (clean === '/materiais/enviar') return 'materiais-enviar';
  if (clean.startsWith('/materiais/')) return 'materiais-detalhe';

  if (clean === '/ira') return 'ira';
  if (clean === '/cardapio') return 'cardapio';
  if (clean === '/admin/moderacao') return 'moderacao';
  if (clean === '/calendario') return 'calendario';
  if (clean === '/fluxograma') return 'fluxograma';
  if (clean === '/perfil') return 'perfil';

  return null;
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Computes viewport-clamped coordinates for a tour popover tethered to
 * `targetRect`, flipping sides automatically when space is tight so the
 * spotlighted control remains visible on desktop and 320px viewports alike.
 */
export function computePopoverPosition(params: {
  targetRect: RectBox | null;
  cardWidth: number;
  cardHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  preferred?: TourPlacement;
  gap?: number;
  margin?: number;
}): PopoverPlacementResult {
  const {
    targetRect,
    cardWidth,
    cardHeight,
    viewportWidth,
    viewportHeight,
    preferred = 'bottom',
    gap = 14,
    margin = 12,
  } = params;

  const maxLeft = Math.max(margin, viewportWidth - cardWidth - margin);
  const maxTop = Math.max(margin, viewportHeight - cardHeight - margin);

  if (!targetRect || preferred === 'center') {
    return {
      top: clamp(Math.round((viewportHeight - cardHeight) / 2), margin, maxTop),
      left: clamp(Math.round((viewportWidth - cardWidth) / 2), margin, maxLeft),
      placement: 'center',
    };
  }

  const targetBottom = targetRect.top + targetRect.height;
  const targetRight = targetRect.left + targetRect.width;
  const spaceAbove = targetRect.top - margin;
  const spaceBelow = viewportHeight - targetBottom - margin;
  const spaceLeft = targetRect.left - margin;
  const spaceRight = viewportWidth - targetRight - margin;

  // On narrow screens, horizontal left/right placement rarely fits beside a target.
  const canPlaceHorizontally = viewportWidth >= cardWidth + 140;

  let chosen: TourPlacement = preferred;
  if (chosen === 'right' && (!canPlaceHorizontally || spaceRight < cardWidth + gap)) {
    chosen = canPlaceHorizontally && spaceLeft >= cardWidth + gap ? 'left' : spaceBelow >= cardHeight + gap ? 'bottom' : 'top';
  } else if (chosen === 'left' && (!canPlaceHorizontally || spaceLeft < cardWidth + gap)) {
    chosen = canPlaceHorizontally && spaceRight >= cardWidth + gap ? 'right' : spaceBelow >= cardHeight + gap ? 'bottom' : 'top';
  } else if (chosen === 'bottom' && spaceBelow < cardHeight + gap) {
    chosen = spaceAbove >= cardHeight + gap ? 'top' : spaceBelow >= spaceAbove ? 'bottom' : 'top';
  } else if (chosen === 'top' && spaceAbove < cardHeight + gap) {
    chosen = spaceBelow >= cardHeight + gap ? 'bottom' : spaceAbove >= spaceBelow ? 'top' : 'bottom';
  }

  const centerX = targetRect.left + targetRect.width / 2 - cardWidth / 2;
  const centerY = targetRect.top + targetRect.height / 2 - cardHeight / 2;

  if (chosen === 'right') {
    return {
      top: clamp(Math.round(centerY), margin, maxTop),
      left: clamp(Math.round(targetRight + gap), margin, maxLeft),
      placement: 'right',
    };
  }
  if (chosen === 'left') {
    return {
      top: clamp(Math.round(centerY), margin, maxTop),
      left: clamp(Math.round(targetRect.left - cardWidth - gap), margin, maxLeft),
      placement: 'left',
    };
  }
  if (chosen === 'top') {
    return {
      top: clamp(Math.round(targetRect.top - cardHeight - gap), margin, maxTop),
      left: clamp(Math.round(centerX), margin, maxLeft),
      placement: 'top',
    };
  }

  return {
    top: clamp(Math.round(targetBottom + gap), margin, maxTop),
    left: clamp(Math.round(centerX), margin, maxLeft),
    placement: 'bottom',
  };
}
