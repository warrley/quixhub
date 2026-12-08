'use client';

import { UnderConstruction } from '@/components/UnderConstruction';

import { LogOut, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { MonolithSkyline } from '@/components/QuixadaMotif';
import { disciplines } from '@/data/mock';
import { api, type CurrentUser } from '@/lib/api';
import { ACCENT_VAR } from '@/lib/accent';
import { clampIra } from '@/lib/statistics';
import { useTour } from '@/lib/tourContext';
import { useIra } from '@/lib/iraStore';

function Switch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <div
      className={`w-[42px] h-6 rounded-full relative cursor-pointer shrink-0 transition-[background-color] duration-200 ease-out ${on ? 'bg-accent' : 'bg-line'}`}
      onClick={onToggle}
      role="switch"
      aria-checked={on}
      tabIndex={0}
    >
      <div
        className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${on ? 'translate-x-[18px]' : ''}`}
      />
    </div>
  );
}

export default function Profile() {
  if (process.env.NODE_ENV === 'production') {
    return <UnderConstruction />;
  }
  return <ProfileContent />;
}

function ProfileContent() {
  const router = useRouter();
  const { ira } = useIra();
  const { startPageTour } = useTour();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [trackedIds, setTrackedIds] = useState(new Set(disciplines.filter((d) => d.tracked).map((d) => d.id)));
  const [notifs, setNotifs] = useState({ emailDeadlines: true, pushDeadlines: true, weeklyDigest: false });

  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null));
  }, []);

  const displayName = user?.name ?? 'Estudante QuixHub';
  const displayEmail = user?.email ?? 'Entre para sincronizar seu perfil';
  const displayCourse = user?.course ?? 'Campus Quixadá';

  const tracked = disciplines.filter((d) => trackedIds.has(d.id));

  return (
    <div>
      <section className="relative overflow-hidden rounded-xl border border-line bg-surface-raised shadow-sm mt-2 mb-8">
        <div className="absolute inset-0 bg-gradient-hero pointer-events-none" aria-hidden="true" />
        <MonolithSkyline className="absolute right-0 bottom-0 h-[120px] w-[360px] text-accent opacity-45" />
        <div className="relative flex items-center justify-between gap-4 flex-wrap p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <Avatar name={displayName} size="lg" />
            <div>
              <h1 className="font-heading font-bold text-xl text-ink">{displayName}</h1>
              <div className="text-13 text-ink-2">{displayEmail}</div>
              <div className="text-12-5 text-ink-3 mt-0.5">{displayCourse} · UFC Quixadá</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => startPageTour('perfil')}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-line bg-surface/90 text-ink-2 font-heading font-semibold text-12-5 cursor-pointer hover:bg-accent-tint hover:text-accent-dark hover:border-accent transition-colors"
          >
            <Sparkles size={13} aria-hidden="true" /> Como usar
          </button>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 mb-8 max-w-[560px]">
        <Card padding="sm" className="flex flex-col items-center justify-center text-center">
          <div className="font-heading font-bold text-22 mb-0.5 text-ink">{tracked.length}</div>
          <div className="text-11-5 text-ink-3 uppercase tracking-wider font-semibold">Turmas acompanhadas</div>
        </Card>
        <Card padding="sm" className="flex flex-col items-center justify-center text-center">
          <div className="font-heading font-bold text-22 mb-0.5 text-ink">{ira ? clampIra(ira).toFixed(2) : '—'}</div>
          <div className="text-11-5 text-ink-3 uppercase tracking-wider font-semibold">IRA atual</div>
        </Card>
      </div>

      <div className="mb-8 max-w-[560px]">
        <div className="font-heading font-bold text-14-5 mb-3">Disciplinas acompanhadas</div>
        {tracked.length === 0 && (
          <p className="text-13 text-ink-2">
            Nenhuma disciplina acompanhada. <Link href="/catalogo">Explorar catálogo</Link>
          </p>
        )}
        <div className="flex flex-col gap-2">
          {tracked.map((d) => (
            <Card key={d.id} padding="md" accent={ACCENT_VAR[d.accent]} className="flex items-center justify-between gap-3">
              <Link href={`/catalogo/${d.id}`} className="font-semibold text-13 flex-1 no-underline text-inherit hover:underline">
                {d.name}
              </Link>
              <button
                style={{ all: 'unset', cursor: 'pointer', color: 'var(--color-ink-3)', display: 'flex' }}
                onClick={() =>
                  setTrackedIds((cur) => {
                    const next = new Set(cur);
                    next.delete(d.id);
                    return next;
                  })
                }
                aria-label={`Deixar de acompanhar ${d.name}`}
              >
                <X size={16} />
              </button>
            </Card>
          ))}
        </div>
      </div>

      <div className="mb-8 max-w-[560px]">
        <div className="font-heading font-bold text-14-5 mb-3">Notificações</div>
        <div className="flex items-center justify-between py-3 border-b border-line last:border-b-0">
          <div>
            <div className="text-13-5 font-medium">E-mail para prazos</div>
            <div className="text-11-5 text-ink-3 mt-0.5">Receba um lembrete por e-mail próximo dos prazos.</div>
          </div>
          <Switch on={notifs.emailDeadlines} onToggle={() => setNotifs((n) => ({ ...n, emailDeadlines: !n.emailDeadlines }))} />
        </div>
        <div className="flex items-center justify-between py-3 border-b border-line last:border-b-0">
          <div>
            <div className="text-13-5 font-medium">Push para prazos</div>
            <div className="text-11-5 text-ink-3 mt-0.5">Notificação no navegador/app.</div>
          </div>
          <Switch on={notifs.pushDeadlines} onToggle={() => setNotifs((n) => ({ ...n, pushDeadlines: !n.pushDeadlines }))} />
        </div>
        <div className="flex items-center justify-between py-3 border-b border-line last:border-b-0">
          <div>
            <div className="text-13-5 font-medium">Resumo semanal</div>
            <div className="text-11-5 text-ink-3 mt-0.5">Novos materiais e feedback da semana.</div>
          </div>
          <Switch on={notifs.weeklyDigest} onToggle={() => setNotifs((n) => ({ ...n, weeklyDigest: !n.weeklyDigest }))} />
        </div>
      </div>

      <div className="mb-8 max-w-[560px]">
        <div className="font-heading font-bold text-14-5 mb-3">Conta</div>
        <Button variant="ghost" className="text-danger" onClick={() => router.push('/login')}>
          <LogOut size={16} /> Sair da conta
        </Button>
      </div>
    </div>
  );
}
