import type { CSSProperties } from 'react';

const LOGO_BOX: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-[30px] h-[30px] rounded-[9px]',
  md: 'w-[34px] h-[34px] rounded-[10px]',
  lg: 'w-[42px] h-[42px] rounded-[12px]',
};

/**
 * Emblema do QuixHub inspirado na Pedra da Galinha Choca, no sol do sertão
 * central e nas águas do Açude do Cedro (UFC Campus Quixadá).
 */
export function QuixadaLogoMark({
  size = 'sm',
  variant = 'brand',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'brand' | 'light';
  className?: string;
}) {
  const surfaceClass =
    variant === 'light'
      ? 'bg-white/20 border-1-5 border-white/50 text-white'
      : 'bg-gradient-monolith shadow-glow text-white';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center relative shrink-0 overflow-hidden ${LOGO_BOX[size]} ${surfaceClass} ${className ?? ''}`}
    >
      <svg viewBox="0 0 32 32" className="w-[82%] h-[82%]" fill="none" aria-hidden="true">
        {/* Sol do sertão */}
        <circle cx="22.5" cy="9.5" r="3.4" fill="#fbbf24" opacity="0.95" />
        {/* Silhueta dos monólitos / Galinha Choca */}
        <path
          d="M2.5 23.5 L6.5 17.5 C8.2 14.8 11.4 13.8 13.5 16.2 C14.6 17.4 15.8 16.5 16.8 14.2 C17.9 11.7 20.8 11.4 22.1 13.7 L25.2 19.2 L29.5 23.5 Z"
          fill="currentColor"
          fillOpacity="0.92"
        />
        {/* Espelho d'água do Açude Cedro */}
        <path
          d="M3.5 26.2 Q10 24.8 16 26.2 T28.5 26.2"
          stroke="#fde68a"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.9"
        />
      </svg>
    </span>
  );
}

/**
 * Horizonte decorativo dos monólitos de Quixadá (Pedra da Galinha Choca,
 * Cruzeiro e barragem do Açude Cedro) para banners e telas de destaque.
 */
export function MonolithSkyline({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 640 160"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      style={style}
      className={`pointer-events-none select-none ${className ?? ''}`}
    >
      {/* Sol e auréola sobre o sertão */}
      <circle cx="520" cy="46" r="24" fill="currentColor" fillOpacity="0.1" />
      <circle cx="520" cy="46" r="14" fill="currentColor" fillOpacity="0.16" />

      {/* Cadeia distante de serras e inselbergs */}
      <path
        d="M0 132 Q55 96 108 114 T224 106 Q268 78 312 104 T435 112 Q505 82 565 110 L640 124 L640 160 L0 160 Z"
        fill="currentColor"
        fillOpacity="0.08"
      />

      {/* Galinha Choca (pico característico) & Pedra do Cruzeiro em primeiro plano */}
      <path
        d="M120 160 L165 112 C178 97 198 92 212 105 C224 116 236 108 244 88 C254 62 284 58 296 82 L322 126 L362 118 C382 114 402 96 420 74 C434 56 456 58 468 79 L496 122 L538 104 C554 97 572 104 586 124 L618 160 Z"
        fill="currentColor"
        fillOpacity="0.14"
      />

      {/* Arcos sutis da barragem do Açude Cedro */}
      <path
        d="M20 148 Q160 138 320 148 T620 148"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.16"
        fill="none"
      />
      <path
        d="M90 155 Q240 147 390 155 T600 155"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.12"
        fill="none"
      />
    </svg>
  );
}
