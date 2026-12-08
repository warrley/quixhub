'use client';

import { Check, Download, Eye, Lock, MessageSquare, ShieldAlert, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { MaterialPreview, isPreviewableKind } from '@/components/MaterialPreview';
import { PageHero } from '@/components/PageHero';
import { RowSkeleton } from '@/components/Skeleton';
import { TagButton } from '@/components/Tag';
import { useToast } from '@/components/Toast';
import type { Material, PendingComment } from '@/data/types';
import { ApiError, api } from '@/lib/api';

type QueueState =
  | { kind: 'loading' }
  | { kind: 'unauthenticated' }
  | { kind: 'forbidden' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; materials: Material[]; comments: PendingComment[] };

export default function ModerationQueue() {
  const { show } = useToast();
  const [state, setState] = useState<QueueState>({ kind: 'loading' });
  const [tab, setTab] = useState<'materials' | 'comments'>('materials');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getPendingMaterials(), api.getPendingComments()])
      .then(([materials, comments]) => {
        if (cancelled) return;
        setState({ kind: 'ready', materials, comments });
        if (materials.length === 0 && comments.length > 0) {
          setTab('comments');
        }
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

  async function handleMaterialAction(m: Material, decision: 'approve' | 'reject') {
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
        cur.kind === 'ready'
          ? { ...cur, materials: cur.materials.filter((item) => item.id !== m.id) }
          : cur,
      );
    } catch {
      show('Não foi possível atualizar o material.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCommentAction(c: PendingComment, decision: 'approve' | 'reject') {
    setBusyId(c.id);
    try {
      if (decision === 'approve') {
        await api.approveComment(c.id);
        show('Comentário aprovado e publicado');
      } else {
        await api.rejectComment(c.id);
        show('Comentário rejeitado');
      }
      setState((cur) =>
        cur.kind === 'ready'
          ? { ...cur, comments: cur.comments.filter((item) => item.id !== c.id) }
          : cur,
      );
    } catch {
      show('Não foi possível atualizar o comentário.');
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
      <PageHero
        kicker="Administração · Triagem IA"
        title="Fila de moderação"
        subtitle="Materiais e comentários encaminhados para revisão manual por ambiguidade ou arquivos compactados."
        tourPageKey="moderacao"
      />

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
          description="Sua conta atual não tem permissão para aprovar ou rejeitar envios."
          action={
            <ButtonLink href="/materiais" variant="secondary">
              Voltar para materiais
            </ButtonLink>
          }
        />
      )}

      {state.kind === 'error' && <p className="text-13 text-danger">{state.message}</p>}

      {state.kind === 'ready' && (
        <>
          <div data-tour="moderacao-tabs" className="flex gap-2 flex-wrap mb-5" role="tablist" aria-label="Tipo de fila">
            <TagButton tone={tab === 'materials' ? 'selected' : 'outline'} onClick={() => setTab('materials')}>
              Materiais ({state.materials.length})
            </TagButton>
            <TagButton tone={tab === 'comments' ? 'selected' : 'outline'} onClick={() => setTab('comments')}>
              Comentários ({state.comments.length})
            </TagButton>
          </div>

          <div data-tour="moderacao-list">
            {tab === 'materials' &&
            (state.materials.length === 0 ? (
              <EmptyState
                icon={<Check size={26} />}
                title="Fila de materiais vazia"
                description="Nenhum material aguardando moderação no momento."
              />
            ) : (
              <div className="flex flex-col gap-2.5">
                {state.materials.map((m) => {
                  const busy = busyId === m.id;
                  return (
                    <Card key={m.id} padding="none">
                      <div className="flex items-center gap-3.5 p-4 flex-wrap sm:flex-nowrap">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-13-5">{m.title}</div>
                          <div className="text-11-5 text-ink-2 mt-0.5">
                            {m.disciplineName ?? m.disciplineId} · {m.anonymous ? 'anônimo' : (m.uploader ?? 'aluno')} ·{' '}
                            {m.fileKind}
                          </div>
                          {m.note && <p className="text-12 text-ink-3 mt-1">{m.note}</p>}
                          {m.moderationReason && (
                            <p className="flex items-center gap-1.5 text-12 text-accent-2-ink mt-1.5">
                              <Sparkles size={13} className="shrink-0" aria-hidden />
                              <span>Motivo: {m.moderationReason}</span>
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2 shrink-0 flex-wrap">
                          {isPreviewableKind(m.fileKind) && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              onClick={() => setPreviewMaterial(m)}
                            >
                              <Eye size={15} /> Pré-visualizar
                            </Button>
                          )}
                          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => handleDownload(m)}>
                            <Download size={15} /> Baixar
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => handleMaterialAction(m, 'reject')}
                          >
                            <X size={15} /> Rejeitar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={() => handleMaterialAction(m, 'approve')}
                          >
                            <Check size={15} /> Aprovar
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ))}

          {tab === 'comments' &&
            (state.comments.length === 0 ? (
              <EmptyState
                icon={<MessageSquare size={26} />}
                title="Fila de comentários vazia"
                description="Nenhum comentário aguardando moderação no momento."
              />
            ) : (
              <div className="flex flex-col gap-2.5">
                {state.comments.map((c) => {
                  const busy = busyId === c.id;
                  return (
                    <Card key={c.id} padding="none">
                      <div className="flex items-start gap-3.5 p-4 flex-wrap sm:flex-nowrap">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-13-5">
                            {c.disciplineName}{' '}
                            <span className="text-11-5 font-medium text-ink-3">({c.disciplineCode})</span>
                          </div>
                          <div className="text-11-5 text-ink-2 mt-0.5">
                            {c.professor} · {c.semester} · {new Date(c.createdAt).toLocaleDateString('pt-BR')}
                          </div>
                          <p className="text-13 text-ink leading-[1.55] mt-2.5 bg-surface-sunken rounded-md p-3">
                            {c.comment}
                          </p>
                          {c.moderationReason && (
                            <p className="flex items-center gap-1.5 text-12 text-accent-2-ink mt-2">
                              <Sparkles size={13} className="shrink-0" aria-hidden />
                              <span>Motivo: {c.moderationReason}</span>
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2 shrink-0 flex-wrap">
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={busy}
                            onClick={() => handleCommentAction(c, 'reject')}
                          >
                            <X size={15} /> Rejeitar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={busy}
                            onClick={() => handleCommentAction(c, 'approve')}
                          >
                            <Check size={15} /> Aprovar
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
      <Dialog
        open={previewMaterial !== null}
        size="lg"
        title={previewMaterial?.title ?? ''}
        onClose={() => setPreviewMaterial(null)}
        actions={
          previewMaterial && (
            <>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewMaterial(null)}>
                Fechar
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busyId === previewMaterial.id}
                onClick={async () => {
                  const target = previewMaterial;
                  await handleMaterialAction(target, 'reject');
                  setPreviewMaterial(null);
                }}
              >
                <X size={15} /> Rejeitar
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busyId === previewMaterial.id}
                onClick={async () => {
                  const target = previewMaterial;
                  await handleMaterialAction(target, 'approve');
                  setPreviewMaterial(null);
                }}
              >
                <Check size={15} /> Aprovar
              </Button>
            </>
          )
        }
      >
        {previewMaterial && (
          <MaterialPreview
            materialId={previewMaterial.id}
            title={previewMaterial.title}
            type={previewMaterial.type}
            fileKind={previewMaterial.fileKind}
            compact
          />
        )}
      </Dialog>
    </div>
  );
}
