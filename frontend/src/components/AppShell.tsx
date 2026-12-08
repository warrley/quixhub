'use client';

import {
  Calculator,
  FolderOpen,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Utensils,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { Avatar } from './Avatar';
import { api, type CurrentUser } from '../lib/api';
import { useTheme } from '../lib/theme';

const NAV_ITEMS = [
  { to: '/', label: 'Início', icon: Home, end: true },
  { to: '/catalogo', label: 'Catálogo', icon: LayoutGrid },
  { to: '/opinioes', label: 'Opiniões', icon: MessageSquare },
  { to: '/materiais', label: 'Materiais', icon: FolderOpen },
  { to: '/ira', label: 'IRA', icon: Calculator },
  { to: '/cardapio', label: 'Cardápio', icon: Utensils },
];

const MOBILE_TAB_BTN =
  'flex-1 min-w-0 flex flex-col items-center justify-center gap-1 no-underline font-heading font-semibold text-10 bg-transparent border-none cursor-pointer';

const ICON_BTN =
  'inline-flex items-center justify-center w-[38px] h-[38px] rounded-full border border-line bg-surface text-ink-2 cursor-pointer [transition:background-color_0.15s_ease,color_0.15s_ease] hover:bg-accent-tint hover:text-accent-dark';

function isActivePath(pathname: string, to: string, end?: boolean) {
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function searchTargetForPath(pathname: string) {
  if (pathname.startsWith('/opinioes')) return '/opinioes';
  if (pathname.startsWith('/materiais')) return '/materiais';
  return '/catalogo';
}

function HeaderSearchFallback() {
  return (
    <div className="flex-1 flex items-center gap-2 border border-line bg-surface rounded-full py-[9px] px-4 text-ink-3 text-13 max-w-[440px]">
      <Search size={16} aria-hidden />
      <span className="text-ink-3 text-13 truncate">Buscar disciplinas, códigos ou materiais...</span>
    </div>
  );
}

function HeaderSearch({ pathname }: { pathname: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchId = useId();
  const urlQuery = searchParams.get('q') ?? '';
  const [value, setValue] = useState(urlQuery);

  useEffect(() => {
    setValue(urlQuery);
  }, [urlQuery]);

  const targetBase = searchTargetForPath(pathname);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = value.trim();
    router.push(q ? `${targetBase}?q=${encodeURIComponent(q)}` : targetBase);
  }

  return (
    <search className="flex-1 max-w-[440px]">
      <form
        action={targetBase}
        method="GET"
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border border-line bg-surface rounded-full py-[7px] pr-2 pl-4 text-ink-3 text-13 focus-within:border-accent"
      >
        <Search size={16} aria-hidden />
        <label htmlFor={searchId} className="sr-only">
          Buscar no QuixHub
        </label>
        <input
          id={searchId}
          name="q"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Buscar disciplinas, códigos ou materiais..."
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          className="border-none bg-transparent outline-none text-ink font-body text-13 flex-1 min-w-0"
        />
        <button
          type="submit"
          aria-label="Buscar"
          className="inline-flex items-center justify-center w-7 h-7 rounded-full text-ink-2 hover:bg-accent-tint hover:text-accent-dark cursor-pointer transition-colors"
        >
          <Search size={15} aria-hidden />
        </button>
      </form>
    </search>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { theme, toggle } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null | undefined>(undefined);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .me()
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.logout();
      setUser(null);
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen">
      <aside className="hidden mid:flex mid:flex-col mid:w-[232px] mid:shrink-0 mid:border-r mid:border-line mid:py-6 mid:px-4 mid:sticky mid:top-0 mid:h-screen mid:bg-surface">
        <div className="flex items-center gap-2.5 px-2 mb-8">
          <div className="w-[30px] h-[30px] rounded-[9px] bg-gradient-brand shadow-glow relative shrink-0 after:content-[''] after:absolute after:-right-[3px] after:-bottom-[3px] after:w-3 after:h-3 after:rounded after:bg-accent-2 after:border-2 after:border-surface" />
          <span className="font-heading font-bold text-lg">QuixHub</span>
        </div>
        <nav aria-label="Navegação principal" className="flex flex-col gap-0.5 flex-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => {
            const active = isActivePath(pathname, to, end);
            return (
              <Link
                key={to}
                href={to}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 py-[11px] px-3 rounded-md text-ink-2 font-heading font-semibold text-13-5 no-underline [transition:background-color_0.15s_ease,color_0.15s_ease] hover:bg-surface-sunken hover:text-ink ${active ? 'bg-accent-tint text-accent-dark font-bold' : ''}`}
              >
                <Icon size={18} strokeWidth={2.25} aria-hidden />
                {label}
              </Link>
            );
          })}
          {user?.role === 'admin' && (
            <Link
              href="/admin/moderacao"
              aria-current={isActivePath(pathname, '/admin/moderacao') ? 'page' : undefined}
              className={`flex items-center gap-3 py-[11px] px-3 rounded-md text-ink-2 font-heading font-semibold text-13-5 no-underline [transition:background-color_0.15s_ease,color_0.15s_ease] hover:bg-surface-sunken hover:text-ink ${isActivePath(pathname, '/admin/moderacao') ? 'bg-accent-tint text-accent-dark font-bold' : ''}`}
            >
              <ShieldCheck size={18} strokeWidth={2.25} aria-hidden />
              Moderação
            </Link>
          )}
        </nav>

        <div className="border-t border-line pt-3">
          {user ? (
            <div className="flex items-center gap-2.5 p-2 rounded-md">
              <Avatar name={user.name} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="font-heading font-semibold text-13 text-ink truncate">{user.name}</div>
                <div className="text-11 text-ink-3 truncate">{user.course ?? user.email}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-label="Sair"
                title="Sair"
                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-ink-3 hover:bg-danger-tint hover:text-danger cursor-pointer border-none bg-transparent transition-colors shrink-0"
              >
                <LogOut size={16} aria-hidden />
              </button>
            </div>
          ) : user === null ? (
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-md border border-line bg-surface-raised text-ink font-heading font-semibold text-13 no-underline [transition:background-color_0.15s_ease,border-color_0.15s_ease] hover:bg-accent-tint hover:text-accent-dark hover:border-accent"
            >
              <LogIn size={16} aria-hidden />
              Entrar
            </Link>
          ) : null}
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-[color-mix(in_oklab,var(--color-bg)_85%,transparent)] backdrop-blur-[10px]">
          {/* Same max-width/padding box as <main>, so the search and the
              page content share a left edge on wide screens. */}
          <div className="flex items-center gap-3 max-w-[1200px] w-full mx-auto pt-4 px-4 pb-3 mid:pt-5 mid:px-8">
            <Suspense fallback={<HeaderSearchFallback />}>
              <HeaderSearch pathname={pathname} />
            </Suspense>
            <div className="flex items-center gap-2 ml-auto">
              {user?.role === 'admin' && (
                <Link
                  href="/admin/moderacao"
                  aria-label="Fila de moderação"
                  title="Moderação"
                  className={`${ICON_BTN} mid:hidden no-underline`}
                >
                  <ShieldCheck size={16} aria-hidden />
                </Link>
              )}
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  aria-label="Sair"
                  title={`Sair (${user.name})`}
                  className={`${ICON_BTN} mid:hidden`}
                >
                  <LogOut size={16} aria-hidden />
                </button>
              ) : user === null ? (
                <Link
                  href="/login"
                  className="mid:hidden inline-flex items-center gap-1.5 h-[38px] px-3 rounded-full border border-line bg-surface text-ink-2 font-heading font-semibold text-12-5 no-underline hover:bg-accent-tint hover:text-accent-dark"
                >
                  <LogIn size={15} aria-hidden />
                  Entrar
                </Link>
              ) : null}
              <button type="button" className={ICON_BTN} onClick={toggle} aria-label="Alternar tema">
                {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pb-[100px] max-w-[1200px] w-full mx-auto mid:px-8 mid:pb-10">{children}</main>
      </div>

      <nav
        aria-label="Navegação móvel"
        className="fixed bottom-0 left-0 right-0 h-[68px] flex items-stretch px-1 bg-[color-mix(in_oklab,var(--color-surface)_92%,transparent)] backdrop-blur-[12px] border-t border-line z-40 mid:hidden"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => {
          const active = isActivePath(pathname, to, end);
          return (
            <Link
              key={to}
              href={to}
              aria-current={active ? 'page' : undefined}
              className={`${MOBILE_TAB_BTN} ${active ? 'text-accent' : 'text-ink-3'}`}
            >
              <Icon size={19} strokeWidth={2.25} aria-hidden />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
