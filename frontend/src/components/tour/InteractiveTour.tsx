'use client';

import { ArrowLeft, ArrowRight, Compass, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button';
import { useTour } from '@/lib/tourContext';
import { computePopoverPosition, type RectBox } from '@/lib/tourLogic';

function findVisibleTarget(targetName: string): HTMLElement | null {
  const matches = document.querySelectorAll<HTMLElement>(`[data-tour="${targetName}"]`);
  for (const el of matches) {
    const rect = el.getBoundingClientRect();
    const style = window.getComputedStyle(el);
    if (rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden') {
      return el;
    }
  }
  return null;
}

export function InteractiveTour() {
  const {
    activeMode,
    steps,
    stepIndex,
    currentPageLabel,
    nextStep,
    prevStep,
    closeTour,
    switchToPageTourFromSystem,
  } = useTour();

  const maskId = useId();
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 80, left: 16 });
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1200, h: 800 });

  const step = activeMode ? steps[stepIndex] : undefined;

  const measureAndPlace = useCallback(() => {
    if (!step) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ w: vw, h: vh });

    const targetEl = step.target ? findVisibleTarget(step.target) : null;
    const rect: RectBox | null = targetEl
      ? (() => {
          const r = targetEl.getBoundingClientRect();
          return { top: r.top, left: r.left, width: r.width, height: r.height };
        })()
      : null;

    setTargetRect(rect);

    const cardRect = cardRef.current?.getBoundingClientRect();
    const cardWidth = cardRect && cardRect.width > 0 ? cardRect.width : Math.min(360, vw - 24);
    const cardHeight = cardRect && cardRect.height > 0 ? cardRect.height : 240;

    const placed = computePopoverPosition({
      targetRect: rect,
      cardWidth,
      cardHeight,
      viewportWidth: vw,
      viewportHeight: vh,
      preferred: step.placement ?? 'bottom',
    });
    setCoords({ top: placed.top, left: placed.left });
  }, [step]);

  // Capture focus origin on open, restore focus when closed.
  useEffect(() => {
    if (activeMode) {
      if (document.activeElement instanceof HTMLElement) {
        lastFocusedRef.current = document.activeElement;
      }
      window.setTimeout(() => {
        const nextBtn = cardRef.current?.querySelector<HTMLButtonElement>('[data-tour-next]');
        (nextBtn ?? cardRef.current)?.focus();
      }, 30);
    } else if (lastFocusedRef.current) {
      lastFocusedRef.current.focus();
      lastFocusedRef.current = null;
    }
  }, [activeMode]);

  // Scroll highlighted element smoothly into view on step change.
  useEffect(() => {
    if (!step?.target) {
      measureAndPlace();
      return;
    }
    const targetEl = findVisibleTarget(step.target);
    if (targetEl) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      targetEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
    }
    const t = window.setTimeout(measureAndPlace, 120);
    return () => window.clearTimeout(t);
  }, [step, stepIndex, measureAndPlace]);

  useLayoutEffect(() => {
    if (!step) return;
    measureAndPlace();
  }, [step, stepIndex, measureAndPlace]);

  useEffect(() => {
    if (!step) return;
    const update = () => measureAndPlace();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [step, measureAndPlace]);

  useEffect(() => {
    if (!step) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextStep();
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        e.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, stepIndex, closeTour, nextStep, prevStep]);

  if (!activeMode || !step) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;
  const pad = 8;
  const hole = targetRect
    ? {
        x: Math.max(4, targetRect.left - pad),
        y: Math.max(4, targetRect.top - pad),
        width: targetRect.width + pad * 2,
        height: targetRect.height + pad * 2,
      }
    : null;

  const modeLabel =
    activeMode === 'system' ? 'Tour do QuixHub' : `Tutorial · ${currentPageLabel ?? 'Tela atual'}`;

  return (
    <div className="fixed inset-0 z-[150]">
      {/* Dimmed backdrop with SVG spotlight cutout */}
      <svg
        width={viewport.w}
        height={viewport.h}
        aria-hidden="true"
        onClick={closeTour}
        className="fixed inset-0 w-full h-full cursor-pointer"
      >
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            {hole && <rect x={hole.x} y={hole.y} width={hole.width} height={hole.height} rx="14" fill="black" />}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="oklch(12% 0.03 262 / 58%)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Spotlight ring around target */}
      {hole && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-[14px] [animation:pulseRing_2.2s_ease-in-out_infinite]"
          style={{
            top: hole.y,
            left: hole.x,
            width: hole.width,
            height: hole.height,
          }}
        />
      )}

      {/* Floating Tour Card */}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ top: coords.top, left: coords.left }}
        className="fixed w-[min(368px,calc(100vw-24px))] bg-surface-raised border border-line-strong rounded-xl shadow-lg p-5 z-[151] [animation:pop_0.18s_ease]"
      >
        <div className="flex items-start justify-between gap-2 mb-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-accent-tint text-accent-dark font-heading font-bold text-10-5 px-2.5 py-1 uppercase tracking-[0.04em]">
            {activeMode === 'system' ? <Compass size={12} aria-hidden="true" /> : <Sparkles size={12} aria-hidden="true" />}
            <span>{step.badge ?? modeLabel}</span>
          </div>
          <button
            type="button"
            onClick={closeTour}
            aria-label="Fechar tutorial"
            className="inline-flex items-center justify-center w-7 h-7 rounded-full text-ink-3 hover:bg-surface-sunken hover:text-ink cursor-pointer border-none bg-transparent transition-colors"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <h2 id={titleId} className="font-heading font-bold text-17 text-ink leading-snug mb-1.5">
          {step.title}
        </h2>
        <p className="text-13 text-ink-2 leading-[1.55] mb-4">{step.description}</p>

        {/* Step progress pills */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full [transition:width_0.2s_ease,background-color_0.2s_ease] ${
                  i === stepIndex ? 'w-5 bg-accent' : i < stepIndex ? 'w-2 bg-accent-3' : 'w-1.5 bg-line-strong'
                }`}
              />
            ))}
          </div>
          <span className="text-11 font-semibold text-ink-3 tabular-nums">
            {modeLabel} · {stepIndex + 1}/{steps.length}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Button type="button" variant="ghost" size="sm" onClick={closeTour}>
            Pular
          </Button>

          <div className="flex items-center gap-2 ml-auto">
            {!isFirst && (
              <Button type="button" variant="secondary" size="sm" onClick={prevStep}>
                <ArrowLeft size={14} aria-hidden="true" />
                Voltar
              </Button>
            )}
            {isLast && activeMode === 'system' && currentPageLabel && (
              <Button type="button" variant="secondary" size="sm" onClick={switchToPageTourFromSystem}>
                Ver guia desta tela
              </Button>
            )}
            <Button data-tour-next="1" type="button" size="sm" onClick={nextStep}>
              {isLast ? 'Concluir' : (
                <>
                  Próximo
                  <ArrowRight size={14} aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
