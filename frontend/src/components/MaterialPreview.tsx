'use client';

import { Code2, ExternalLink, FileText, Lock } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Skeleton } from './Skeleton';
import type { MaterialType } from '@/data/types';
import { ApiError, api } from '@/lib/api';

const TYPE_GRADIENT: Record<MaterialType, string> = {
  prova: 'var(--gradient-cta)',
  resumo: 'var(--gradient-warm)',
  codigo: 'linear-gradient(135deg, var(--color-accent-3), var(--color-accent))',
  trabalho: 'linear-gradient(135deg, var(--color-accent-4), var(--color-accent-2))',
};

const IMAGE_KINDS = new Set(['PNG', 'JPG', 'JPEG', 'WEBP']);
const TEXT_KINDS = new Set([
  'TXT',
  'MD',
  'PY',
  'C',
  'CPP',
  'H',
  'HPP',
  'JAVA',
  'JS',
  'JSX',
  'TS',
  'TSX',
  'SQL',
  'JSON',
  'CSV',
  'HTML',
  'CSS',
]);

const MAX_TEXT_PREVIEW_BYTES = 120_000;

export function isPreviewableKind(fileKind: string): boolean {
  const k = fileKind.trim().toUpperCase();
  return k === 'PDF' || IMAGE_KINDS.has(k) || TEXT_KINDS.has(k);
}

type PreviewState =
  | { kind: 'loading' }
  | { kind: 'unauthenticated' }
  | { kind: 'unsupported'; message: string }
  | { kind: 'pdf'; url: string }
  | { kind: 'image'; url: string }
  | { kind: 'text'; text: string; truncated: boolean };

function CoverFallback({
  type,
  subtitle,
  action,
}: {
  type: MaterialType;
  subtitle: string;
  action?: React.ReactNode;
}) {
  const Icon = type === 'codigo' ? Code2 : FileText;
  return (
    <div
      className="aspect-[4/5] max-h-[460px] rounded-lg flex flex-col items-center justify-center text-white/95 shadow-lg relative overflow-hidden p-6 text-center gap-3"
      style={{ background: TYPE_GRADIENT[type] }}
    >
      <div className="absolute inset-0 [background-image:repeating-linear-gradient(135deg,rgba(255,255,255,0.08)_0_2px,transparent_2px_24px)]" />
      <Icon size={64} strokeWidth={1.25} className="relative" />
      <p className="relative text-12-5 text-white/90 max-w-[260px] leading-[1.45]">{subtitle}</p>
      {action && <div className="relative">{action}</div>}
    </div>
  );
}

export function MaterialPreview({
  materialId,
  title,
  type,
  fileKind,
  compact = false,
}: {
  materialId: string;
  title: string;
  type: MaterialType;
  fileKind: string;
  compact?: boolean;
}) {
  const [state, setState] = useState<PreviewState>(() =>
    isPreviewableKind(fileKind)
      ? { kind: 'loading' }
      : {
          kind: 'unsupported',
          message: `Pré-visualização indisponível para arquivos .${fileKind.toLowerCase()} — use o botão Baixar.`,
        },
  );

  useEffect(() => {
    if (!isPreviewableKind(fileKind)) {
      setState({
        kind: 'unsupported',
        message: `Pré-visualização indisponível para arquivos .${fileKind.toLowerCase()} — use o botão Baixar.`,
      });
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setState({ kind: 'loading' });

    api
      .fetchMaterialPreview(materialId)
      .then(async ({ blob, contentType }) => {
        if (cancelled) return;
        const normalizedType = contentType.toLowerCase();
        const kindUpper = fileKind.trim().toUpperCase();

        if (normalizedType.includes('application/pdf') || kindUpper === 'PDF') {
          const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
          objectUrl = URL.createObjectURL(pdfBlob);
          setState({ kind: 'pdf', url: objectUrl });
          return;
        }

        if (normalizedType.startsWith('image/') || IMAGE_KINDS.has(kindUpper)) {
          objectUrl = URL.createObjectURL(blob);
          setState({ kind: 'image', url: objectUrl });
          return;
        }

        if (normalizedType.startsWith('text/') || TEXT_KINDS.has(kindUpper)) {
          const truncated = blob.size > MAX_TEXT_PREVIEW_BYTES;
          const slice = truncated ? blob.slice(0, MAX_TEXT_PREVIEW_BYTES) : blob;
          const text = await slice.text();
          if (!cancelled) setState({ kind: 'text', text, truncated });
          return;
        }

        setState({
          kind: 'unsupported',
          message: 'Pré-visualização indisponível para este formato — use o botão Baixar.',
        });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setState({ kind: 'unauthenticated' });
        } else if (err instanceof ApiError && err.status === 415) {
          setState({
            kind: 'unsupported',
            message: 'Pré-visualização indisponível para este formato — use o botão Baixar.',
          });
        } else {
          setState({
            kind: 'unsupported',
            message: 'Não foi possível carregar a pré-visualização — use o botão Baixar.',
          });
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [materialId, fileKind]);

  const heightClass = compact ? 'h-[420px]' : 'h-[520px]';

  if (state.kind === 'loading') {
    return <Skeleton className={`w-full ${heightClass} rounded-lg`} />;
  }

  if (state.kind === 'unauthenticated') {
    return (
      <CoverFallback
        type={type}
        subtitle="Faça login para pré-visualizar e baixar este material."
        action={
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/20 hover:bg-white/30 text-white py-2 px-3.5 rounded-md no-underline backdrop-blur-xs"
          >
            <Lock size={13} /> Entrar para visualizar
          </Link>
        }
      />
    );
  }

  if (state.kind === 'unsupported') {
    return <CoverFallback type={type} subtitle={state.message} />;
  }

  if (state.kind === 'pdf') {
    return (
      <div className="border border-line bg-surface rounded-lg overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-line bg-surface-sunken text-11-5 text-ink-2">
          <span className="font-semibold">Pré-visualização · PDF</span>
          <a
            href={state.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-accent-dark no-underline hover:underline"
          >
            Abrir em nova aba <ExternalLink size={12} />
          </a>
        </div>
        <iframe src={state.url} title={`Pré-visualização de ${title}`} className={`w-full ${heightClass} border-0 bg-white`} />
      </div>
    );
  }

  if (state.kind === 'image') {
    return (
      <div className="border border-line bg-surface rounded-lg overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-3.5 py-2 border-b border-line bg-surface-sunken text-11-5 text-ink-2">
          <span className="font-semibold">Pré-visualização · {fileKind}</span>
          <a
            href={state.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-accent-dark no-underline hover:underline"
          >
            Abrir em tela cheia <ExternalLink size={12} />
          </a>
        </div>
        <div className="bg-surface-sunken flex items-center justify-center p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={state.url}
            alt={`Pré-visualização de ${title}`}
            className={`max-w-full ${compact ? 'max-h-[420px]' : 'max-h-[520px]'} object-contain rounded`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="border border-line bg-surface rounded-lg overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-line bg-surface-sunken text-11-5 text-ink-2">
        <span className="font-semibold">Pré-visualização · {fileKind}</span>
        {state.truncated && <span className="text-ink-3">Mostrando primeiros 120 KB</span>}
      </div>
      <pre
        className={`${heightClass} overflow-auto m-0 p-4 text-12 leading-[1.55] font-mono text-ink bg-surface whitespace-pre-wrap break-words`}
      >
        <code>{state.text}</code>
      </pre>
    </div>
  );
}

export function LocalFilePreview({ file }: { file: File }) {
  const ext = file.name.split('.').pop()?.toUpperCase() ?? '';
  const [preview, setPreview] = useState<
    | { kind: 'none' }
    | { kind: 'image'; url: string }
    | { kind: 'pdf'; url: string }
    | { kind: 'text'; text: string; truncated: boolean }
  >({ kind: 'none' });

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    if (file.type.startsWith('image/') || IMAGE_KINDS.has(ext)) {
      objectUrl = URL.createObjectURL(file);
      setPreview({ kind: 'image', url: objectUrl });
    } else if (file.type === 'application/pdf' || ext === 'PDF') {
      objectUrl = URL.createObjectURL(file);
      setPreview({ kind: 'pdf', url: objectUrl });
    } else if (file.type.startsWith('text/') || TEXT_KINDS.has(ext)) {
      const truncated = file.size > 40_000;
      const slice = truncated ? file.slice(0, 40_000) : file;
      slice.text().then((text) => {
        if (!cancelled) setPreview({ kind: 'text', text, truncated });
      });
    } else {
      setPreview({ kind: 'none' });
    }

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, ext]);

  if (preview.kind === 'none') return null;

  const sizeKb = file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`;

  return (
    <div className="border border-line bg-surface rounded-md overflow-hidden mb-4">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-line bg-surface-sunken text-11 text-ink-2">
        <span className="font-semibold truncate">Pré-visualização · {file.name}</span>
        <span className="text-ink-3 shrink-0 ml-2">{sizeKb}</span>
      </div>
      {preview.kind === 'image' && (
        <div className="bg-surface-sunken flex items-center justify-center p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.url} alt={file.name} className="max-h-[240px] max-w-full object-contain rounded" />
        </div>
      )}
      {preview.kind === 'pdf' && (
        <iframe src={preview.url} title={`Pré-visualização de ${file.name}`} className="w-full h-[280px] border-0 bg-white" />
      )}
      {preview.kind === 'text' && (
        <pre className="max-h-[200px] overflow-auto m-0 p-3 text-11-5 leading-[1.5] font-mono text-ink bg-surface whitespace-pre-wrap break-words">
          <code>{preview.text}</code>
        </pre>
      )}
    </div>
  );
}
