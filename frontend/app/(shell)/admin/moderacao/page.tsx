'use client';

import { Check, Download, Lock, ShieldAlert, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { RowSkeleton } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import type { Material } from '@/data/types';
import { ApiError, api } from '@/lib/api';

type QueueState =
  | { kind: 'loading' }
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; items: Material[] };

export default function ModerationQueue() {
  const { show } = useToast();
  const [state, setState] = useState<QueueState>({ kind: 'loading' });
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getPendingMaterials()
      .then((items) => {
        if (!cancelled) setState({ kind: 'ready', items });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setState({ kind: 'unauthenticated' });
        } else if (err instanceof ApiError && err.status === 403) {
          setState({ kind: 'forbidden' });
        } else {
          setState({ kind: 'error', message: 'Não foi possível carregar a fila de moderação.' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAction(m: Material, decision: 'approve' | 'reject') {
    setBusyId(m.id);
    try {
      if (decision === 'approve') {
        await api.approveMaterial(m.id);
        show('Material aprovado e publicado');
      } else {
        await api.rejectMaterial(m.id);
        show('Material rejeitado');
      }
      setState((cur) =>
        cur.kind === 'ready' ? { kind: 'ready', items: cur.items.filter((item) => item.id !== m.id) } : cur,
      );
    } catch {
      show('Não foi possível atualizar o material.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownload(m: Material) {
    setBusyId(m.id);
    try {
      await api.downloadMaterial(m.id, m.title);
    } catch {
      show('Não foi possível baixar o arquivo.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="font-heading font-bold text-22 my-2 mb-1">Fila de moderação</h1>
      <p className="text-13 text-ink-2 mb-6">Materiais enviados pelos alunos aguardando revisão.</p>

      {state.kind === 'loading' && (
        <div className="flex flex-col gap-2.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <RowSkeleton key={i} />
          ))}
        </div>
      )}

      {state.kind === 'unauthenticated' && (
        <div className="flex gap-2 bg-accent-tint border border-line rounded-md py-3 px-3.5 text-13 leading-[1.5] text-ink-2 max-w-[520px]">
          <Lock size={15} style={{ flexShrink: 0, color: 'var(--color-accent)' }} />
          <span>
            Você precisa estar logado como administrador para acessar a fila de moderação —{' '}
            <Link href="/login" className="underline font-semibold text-accent-dark">
              clique aqui pra entrar
            </Link>
            .
          </span>
        </div>
      )}

      {state.kind === 'forbidden' && (
        <EmptyState
          icon={<ShieldAlert size={26} />}
          title="Acesso restrito a administradores"
          description="Sua conta atual não tem permissão para aprovar ou rejeitar materiais."
          action={
            <ButtonLink href="/materiais" variant="secondary">
              Voltar para materiais
            </ButtonLink>
          }
        />
      )}

      {state.kind === 'error' && <p className="text-13 text-danger">{state.message}</p>}

      {state.kind === 'ready' && state.items.length === 0 && (
        <EmptyState
          icon={<Check size={26} />}
          title="Fila vazia"
          description="Nenhum material aguardando moderação no momento."
        />
      )}

      {state.kind === 'ready' && state.items.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {state.items.map((m) => {
            const busy = busyId === m.id;
            return (
              <Card key={m.id} padding="none">
                <div className="flex items-center gap-3.5 p-4 flex-wrap sm:flex-nowrap">
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-13-5">{m.title}</div>
                    <div className="text-11-5 text-ink-2 mt-0.5">
                      {m.disciplineName ?? m.disciplineId} · {m.anonymous ? 'anônimo' : (m.uploader ?? 'aluno')} · {m.fileKind}
                    </div>
                    {m.note && <p className="text-12 text-ink-3 mt-1">{m.note}</p>}
                  </div>
                  <div className="flex gap-2 shrink-0 flex-wrap">
                    <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => handleDownload(m)}>
                      <Download size={15} /> Baixar
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => handleAction(m, 'reject')}
                    >
                      <X size={15} /> Rejeitar
                    </Button>
                    <Button type="button" size="sm" disabled={busy} onClick={() => handleAction(m, 'approve')}>
                      <Check size={15} /> Aprovar
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
