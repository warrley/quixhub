import { BookOpen, Calculator, FolderOpen, MessageSquare, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MonolithSkyline, QuixadaLogoMark } from './QuixadaMotif';

const HIGHLIGHTS = [
  { icon: FolderOpen, text: 'Provas e resumos aprovados com pré-visualização' },
  { icon: MessageSquare, text: 'Opiniões de turmas 100% anônimas por criptografia' },
  { icon: Calculator, text: 'IRA e simulador local sem enviar seu histórico' },
  { icon: BookOpen, text: 'Cardápio do RU e catálogo completo do campus' },
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex bg-bg">
      <div className="hidden mid:flex mid:flex-col mid:justify-between mid:w-[44%] mid:p-10 mid:bg-gradient-monolith mid:relative mid:overflow-hidden mid:text-white">
        <div
          aria-hidden="true"
          className="absolute rounded-full blur-[70px] opacity-30 pointer-events-none w-[320px] h-[320px] bg-accent-2 -top-20 -right-[60px]"
        />
        <div
          aria-hidden="true"
          className="absolute rounded-full blur-[70px] opacity-25 pointer-events-none w-[240px] h-[240px] bg-accent-3 -bottom-[60px] -left-10"
        />
        <MonolithSkyline className="absolute inset-x-0 bottom-0 w-full h-[180px] text-white opacity-35" />

        <div className="flex items-center justify-between gap-3 relative z-[1]">
          <Link href="/" className="flex items-center gap-2.5 no-underline text-white">
            <QuixadaLogoMark size="md" variant="light" />
            <span className="font-heading font-bold text-xl">QuixHub</span>
          </Link>
          <span className="text-10-5 font-heading font-bold uppercase tracking-[0.06em] px-2.5 py-1 rounded-full bg-white/15 border border-white/25">
            UFC Quixadá · Sertão Central
          </span>
        </div>

        <div className="relative z-[1] max-w-[400px] my-8">
          <div className="font-heading font-extrabold text-3xl leading-[1.18] mb-3">
            A rotina do Campus de Quixadá em um só lugar.
          </div>
          <p className="text-sm leading-[1.6] opacity-90 mb-6">
            Da Pedra da Galinha Choca até a hora do RU: materiais de estudo, termômetro real de disciplinas e análises
            do seu IRA feitas por quem também cursa a UFC Quixadá.
          </p>

          <ul className="flex flex-col gap-2.5 list-none p-0 m-0">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5 text-13 text-white/95">
                <span className="w-7 h-7 rounded-md bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                  <Icon size={14} aria-hidden="true" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-[1] flex items-center gap-6">
          <div className="flex flex-col gap-0.5">
            <span className="font-heading font-extrabold text-21">6 cursos</span>
            <span className="text-11-5 opacity-85">grade completa do campus</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-heading font-extrabold text-21">100%</span>
            <span className="text-11-5 opacity-85">opiniões com SHA-256</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 font-heading font-extrabold text-21">
              <ShieldCheck size={19} aria-hidden="true" /> IA ética
            </span>
            <span className="text-11-5 opacity-85">curadoria automática</span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-[420px]">
          <Link href="/" className="flex items-center gap-2.5 mb-6 no-underline text-ink mid:hidden">
            <QuixadaLogoMark size="md" />
            <div>
              <span className="block font-heading font-bold text-19 leading-none">QuixHub</span>
              <span className="block font-heading font-semibold text-10 uppercase tracking-[0.06em] text-ink-3 mt-1">
                UFC Quixadá
              </span>
            </div>
          </Link>
          <div className="bg-surface-raised border border-line rounded-xl shadow-md p-6 sm:p-7">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
