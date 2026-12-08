'use client';

import { Compass, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import { useTour } from '@/lib/tourContext';

export function TourHelpMenu() {
  const { currentPageKey, currentPageLabel, startPageTour, startSystemTour, resetAllTours } = useTour();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative" data-tour="tour-help-btn">
      <button
        type="button"
        onClick={() => setOpen((cur) => !cur)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Tutoriais e ajuda interativa"
        title="Tutoriais do QuixHub"
        className="inline-flex items-center justify-center gap-1.5 h-[38px] px-3 rounded-full border border-line bg-surface text-ink-2 font-heading font-semibold text-12-5 cursor-pointer [transition:background-color_0.15s_ease,color_0.15s_ease,border-color_0.15s_ease] hover:bg-accent-tint hover:text-accent-dark hover:border-accent"
      >
        <HelpCircle size={16} aria-hidden="true" />
        <span className="hidden sm:inline">Tutorial</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Opções de tutorial"
          className="absolute right-0 mt-2 w-[264px] rounded-lg border border-line-strong bg-surface-raised shadow-lg p-1.5 z-50 [animation:pop_0.14s_ease]"
        >
          {currentPageKey && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                startPageTour(currentPageKey);
              }}
              className="w-full flex items-start gap-2.5 text-left rounded-md px-3 py-2.5 border-none bg-transparent hover:bg-accent-tint text-ink cursor-pointer transition-colors"
            >
              <Sparkles size={16} className="text-accent shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <span className="block font-heading font-bold text-13 text-ink">
                  Tutorial: {currentPageLabel ?? 'esta tela'}
                </span>
                <span className="block text-11 text-ink-2 mt-0.5">Mostra os recursos específicos desta página.</span>
              </span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              startSystemTour();
            }}
            className="w-full flex items-start gap-2.5 text-left rounded-md px-3 py-2.5 border-none bg-transparent hover:bg-surface-sunken text-ink cursor-pointer transition-colors"
          >
            <Compass size={16} className="text-accent-2-dark shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <span className="block font-heading font-bold text-13 text-ink">Tour geral do QuixHub</span>
              <span className="block text-11 text-ink-2 mt-0.5">Apresentação guiada por todo o sistema.</span>
            </span>
          </button>
          <div className="my-1 border-t border-line" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              resetAllTours();
              show('Tutoriais reiniciados! Cada tela exibirá seu guia na próxima visita.');
            }}
            className="w-full flex items-center gap-2.5 text-left rounded-md px-3 py-2 border-none bg-transparent hover:bg-surface-sunken text-ink-2 cursor-pointer transition-colors text-12-5 font-medium"
          >
            <RotateCcw size={14} className="shrink-0" aria-hidden="true" />
            Resetar todos os tutoriais
          </button>
        </div>
      )}
    </div>
  );
}
