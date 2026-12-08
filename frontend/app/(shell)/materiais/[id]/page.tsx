'use client';

import { ArrowLeft, Download, Lock, ThumbsUp, UserRound } from 'lucide-react';
import Link from 'next/link';
import { redirect, useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { MaterialPreview } from '@/components/MaterialPreview';
import { Skeleton } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import type { Material } from '@/data/types';
import { ApiError, api } from '@/lib/api';

const TYPE_LABEL: Record<string, string> = {
  prova: 'Prova anterior',
  resumo: 'Resumo',
  codigo: 'Código',
  trabalho: 'Trabalho',
};

export default function MaterialDetail() {
  const params = useParams<{ id: string }>();
  const { show } = useToast();
  const [material, setMaterial] = useState<Material | null | undefined>(undefined);
  const [helped, setHelped] = useState(false);
  const [count, setCount] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [voting, setVoting] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setMaterial(undefined);
    api
      .getMaterial(params.id)
      .then((data) => {
        if (cancelled) return;
        setMaterial(data);
        setHelped(Boolean(data.hasVoted));
        setCount(data.helpfulCount);
      })
      .catch(() => {
        if (!cancelled) setMaterial(null);
      });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (material === null) redirect('/materiais');

  if (material === undefined) {
    return (
      <div>
        <Skeleton className="h-4 w-24 my-2 mb-5" />
        <div className="grid grid-cols-1 gap-8 min-[800px]:grid-cols-[1.3fr_1fr]">
          <Skeleton className="aspect-[4/5] max-h-[460px] rounded-lg" />
          <div className="flex flex-col gap-3">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-11 w-full rounded-md mt-2" />
          </div>
        </div>
      </div>
    );
  }

  const disciplineLabel = material.disciplineName ?? material.disciplineId;
  const addedLabel = new Date(`${material.addedAt}T00:00:00`).toLocaleDateString('pt-BR');

  async function handleDownload() {
    if (!material) return;
    setNeedsLogin(false);
    setDownloading(true);
    try {
      await api.downloadMaterial(material.id, material.title);
      show(`Download iniciado — ${material.title}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsLogin(true);
      } else {
        show('Não foi possível baixar o arquivo.');
      }
    } finally {
      setDownloading(false);
    }
  }

  async function handleHelpful() {
    if (!material || helped || voting) return;
    setNeedsLogin(false);
    setVoting(true);
    try {
      await api.markMaterialHelpful(material.id);
      setHelped(true);
      setCount((c) => c + 1);
      show('Obrigado pelo feedback!');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setNeedsLogin(true);
      } else {
        show('Não foi possível registrar seu voto.');
      }
    } finally {
      setVoting(false);
    }
  }

  return (
    <div>
      <Link href="/materiais" className="inline-flex items-center gap-1 text-xs font-semibold text-ink-2 no-underline my-2 mb-5">
        <ArrowLeft size={13} /> Materiais
      </Link>

      <div className="grid grid-cols-1 gap-8 min-[800px]:grid-cols-[1.5fr_1fr]">
        <MaterialPreview
          materialId={material.id}
          title={material.title}
          type={material.type}
          fileKind={material.fileKind}
        />

        <div>
          <div className="font-heading font-bold text-11 mb-1.5" style={{ color: 'var(--color-accent-2-ink)' }}>
            {TYPE_LABEL[material.type]?.toUpperCase()} · {material.fileKind}
          </div>
          <h1 className="font-heading font-bold text-21 mb-2">{material.title}</h1>
          <div className="flex items-center gap-2 text-12-5 text-ink-2 mb-4 flex-wrap">
            <Link href={`/catalogo/${material.disciplineId}`} className="font-semibold text-accent-dark no-underline hover:underline">
              {disciplineLabel}
            </Link>
            <span aria-hidden>·</span>
            <span>{addedLabel}</span>
          </div>

          <div className="flex items-center gap-2 text-12-5 text-ink-2 mb-5">
            <UserRound size={15} />
            {material.anonymous ? 'Enviado anonimamente' : `Enviado por ${material.uploader ?? 'aluno'}`}
          </div>

          {material.note && (
            <div className="border border-line bg-surface rounded-md py-3 px-3.5 text-13 text-ink-2 leading-[1.5] mb-5">
              {material.note}
            </div>
          )}

          <Button type="button" block disabled={downloading} onClick={handleDownload}>
            <Download size={16} /> {downloading ? 'Baixando...' : 'Baixar arquivo'}
          </Button>

          <div className="flex items-center gap-3 mt-5">
            <Button
              type="button"
              variant={helped ? 'primary' : 'secondary'}
              size="sm"
              disabled={helped || voting}
              onClick={handleHelpful}
            >
              <ThumbsUp size={14} /> {helped ? 'Marcado como útil' : 'Isso me ajudou'}
            </Button>
            <span className="text-12-5 text-ink-2 font-semibold">{count} acharam útil</span>
          </div>

          {needsLogin && (
            <div className="flex gap-2 bg-accent-tint border border-line rounded-md py-3 px-3.5 text-13 leading-[1.5] text-ink-2 mt-5">
              <Lock size={15} style={{ flexShrink: 0, color: 'var(--color-accent)' }} />
              <span>
                Você precisa estar logado para baixar arquivos ou avaliar materiais —{' '}
                <Link href="/login" className="underline font-semibold text-accent-dark">
                  clique aqui pra entrar
                </Link>
                .
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
