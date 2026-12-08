'use client';

import { CheckCircle2, Clock3, Lock, ShieldCheck, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '@/components/Button';
import { Card } from '@/components/Card';
import { SelectField, TextareaField, TextField } from '@/components/Field';
import { LocalFilePreview } from '@/components/MaterialPreview';
import { ModerationBadge } from '@/components/ModerationBadge';
import { PageHero } from '@/components/PageHero';
import { Skeleton } from '@/components/Skeleton';
import { UploadDropzone } from '@/components/UploadDropzone';
import type { Discipline, Material, MaterialType } from '@/data/types';
import { ApiError, api } from '@/lib/api';

const ACCEPTED_TYPES = '.pdf,.zip,.rar,.7z,.png,.jpg,.jpeg,.webp,.md,.txt,.py,.c,.cpp,.java,.js,.ts,.sql';
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function titleFromFilename(name: string) {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

function fileKindFromName(name: string) {
  const ext = name.split('.').pop()?.trim().toUpperCase();
  if (!ext || ext === name.toUpperCase()) return 'ARQUIVO';
  return ext.slice(0, 12);
}

function UploadSkeleton() {
  return (
    <div className="max-w-[480px] flex flex-col gap-4">
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-12 w-full rounded-md" />
      <Skeleton className="h-36 w-full rounded-lg" />
      <Skeleton className="h-11 w-full rounded-md" />
    </div>
  );
}

export default function Upload() {
  return (
    <Suspense fallback={<UploadSkeleton />}>
      <UploadContent />
    </Suspense>
  );
}

function UploadContent() {
  const searchParams = useSearchParams();
  const initialDisciplineId = searchParams.get('disciplineId') ?? '';
  const anonId = useId();

  const [disciplines, setDisciplines] = useState<Discipline[] | null>(null);
  const [disciplineId, setDisciplineId] = useState(initialDisciplineId);
  const [type, setType] = useState<MaterialType | ''>('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [anonymous, setAnonymous] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedMaterial, setSubmittedMaterial] = useState<Material | null>(null);

  useEffect(() => {
    api
      .getDisciplines()
      .then((list) => setDisciplines([...list].sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => setDisciplines([]));
    api
      .me()
      .then(() => setUnauthenticated(false))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) setUnauthenticated(true);
      });
  }, []);

  useEffect(() => {
    if (initialDisciplineId) setDisciplineId(initialDisciplineId);
  }, [initialDisciplineId]);

  useEffect(() => {
    if (!submittedMaterial || submittedMaterial.status !== 'pending' || submittedMaterial.moderationReason) {
      return;
    }
    let cancelled = false;
    let attempts = 0;
    const interval = setInterval(() => {
      attempts += 1;
      if (attempts > 15) {
        clearInterval(interval);
        return;
      }
      api
        .getMaterial(submittedMaterial.id)
        .then((latest) => {
          if (cancelled) return;
          if (latest.status !== 'pending' || latest.moderationReason) {
            setSubmittedMaterial(latest);
            clearInterval(interval);
          }
        })
        .catch(() => {});
    }, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [submittedMaterial]);

  const disciplineList = useMemo(() => disciplines ?? [], [disciplines]);

  function handleSelectFile(nextFile: File) {
    setError(null);
    if (nextFile.size > MAX_UPLOAD_BYTES) {
      setError(`O arquivo "${nextFile.name}" ultrapassa o limite de 25MB.`);
      return;
    }
    setFile(nextFile);
    if (!title.trim()) {
      setTitle(titleFromFilename(nextFile.name));
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setUnauthenticated(false);

    if (!disciplineId) {
      setError('Selecione a disciplina do material.');
      return;
    }
    if (!type) {
      setError('Selecione o tipo do material.');
      return;
    }
    if (!title.trim()) {
      setError('Informe um título para o material.');
      return;
    }
    if (!file) {
      setError('Escolha um arquivo para enviar.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('disciplineId', disciplineId);
    formData.append('type', type);
    formData.append('title', title.trim());
    formData.append('fileKind', fileKindFromName(file.name));
    formData.append('anonymous', String(anonymous));
    if (note.trim()) {
      formData.append('note', note.trim());
    }

    setSubmitting(true);
    try {
      const created = await api.uploadMaterial(formData);
      setSubmittedMaterial(created);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUnauthenticated(true);
      } else {
        setError(err instanceof ApiError ? err.message : 'Não foi possível enviar o material. Tente novamente.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedMaterial) {
    const published = submittedMaterial.status === 'published';
    const rejected = submittedMaterial.status === 'rejected';
    const analyzing = submittedMaterial.status === 'pending' && !submittedMaterial.moderationReason;

    return (
      <div className="max-w-[460px] flex flex-col items-center text-center py-10 gap-3">
        <div
          className={`w-16 h-16 rounded-xl flex items-center justify-center mb-2 ${
            published
              ? 'bg-good-tint text-good'
              : rejected
                ? 'bg-danger-tint text-danger'
                : 'bg-gradient-warm text-accent-2-ink shadow-glow-warm'
          }`}
        >
          {published ? <CheckCircle2 size={28} /> : rejected ? <XCircle size={28} /> : <Clock3 size={26} />}
        </div>
        <div className="font-heading font-bold text-lg">
          {published
            ? 'Material publicado!'
            : rejected
              ? 'Material não aprovado'
              : analyzing
                ? 'Material enviado! Analisando em segundo plano...'
                : 'Material enviado para revisão!'}
        </div>
        <p className="text-13-5 text-ink-2 leading-[1.55]">
          {published ? (
            <>Seu material foi validado automaticamente e já está disponível para toda a turma.</>
          ) : rejected ? (
            <>A análise automática identificou um problema com este envio e ele não foi publicado.</>
          ) : analyzing ? (
            <>
              Você já pode sair desta página — nossa IA está analisando o arquivo e você pode acompanhar o resultado em{' '}
              <strong>Meus envios</strong>.
            </>
          ) : (
            <>
              Seu material entrou na fila de moderação e fica <strong>oculto para os outros alunos</strong> até ser
              aprovado.
            </>
          )}
        </p>
        {!published && submittedMaterial.moderationReason && (
          <p
            className={`text-12 rounded-md py-2 px-3 leading-[1.45] ${
              rejected ? 'bg-danger-tint text-danger' : 'bg-warn-tint text-accent-2-ink'
            }`}
          >
            {submittedMaterial.moderationReason}
          </p>
        )}
        {!published && !rejected && <ModerationBadge />}
        <div className="flex gap-2 mt-4 flex-wrap justify-center">
          <ButtonLink
            href={published ? `/materiais/${submittedMaterial.id}` : '/materiais?tab=meus'}
            variant="secondary"
          >
            {published ? 'Ver material publicado' : 'Acompanhar em Meus envios'}
          </ButtonLink>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSubmittedMaterial(null);
              setFile(null);
              setTitle('');
              setNote('');
              setError(null);
            }}
          >
            Enviar outro
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHero
        kicker="Contribua com a Turma · UFC Quixadá"
        title="Enviar material"
        subtitle="Nossa IA analisa a compatibilidade com a disciplina para publicar na hora. Fotos e PDFs pesados são comprimidos automaticamente."
        tourPageKey="materiais-enviar"
      />

      {unauthenticated && (
        <div className="flex gap-2 bg-accent-tint border border-line rounded-md py-3 px-3.5 text-13 leading-[1.5] text-ink-2 mb-5 max-w-[540px]">
          <Lock size={15} className="shrink-0 mt-0.5 text-accent-dark" aria-hidden="true" />
          <span>
            Você precisa estar logado para enviar materiais —{' '}
            <Link href="/login" className="underline font-semibold text-accent-dark">
              clique aqui pra entrar
            </Link>
            .
          </span>
        </div>
      )}

      <Card padding="md" className="max-w-[540px]">
        <form onSubmit={handleSubmit} noValidate>
          <div data-tour="upload-metadata">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SelectField
                label="Disciplina"
                name="disciplineId"
                value={disciplineId}
                onChange={(e) => {
                  setDisciplineId(e.target.value);
                  if (error) setError(null);
                }}
                required
              >
                <option value="" disabled>
                  {disciplines === null ? 'Carregando...' : 'Selecione'}
                </option>
                {disciplineList.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </SelectField>
              <SelectField
                label="Tipo"
                name="type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value as MaterialType);
                  if (error) setError(null);
                }}
                required
              >
                <option value="" disabled>
                  Selecione
                </option>
                <option value="prova">Prova anterior</option>
                <option value="resumo">Resumo</option>
                <option value="codigo">Código</option>
                <option value="trabalho">Trabalho</option>
              </SelectField>
            </div>

            <TextField
              label="Título"
              name="title"
              placeholder="Ex: Prova 1 — 2025.2"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              required
            />
          </div>

          <div data-tour="upload-dropzone">
            <div className="mb-4">
              <UploadDropzone
                fileName={file?.name}
                onFile={handleSelectFile}
                accept={ACCEPTED_TYPES}
                hint="PDF, ZIP, imagens ou código · até 25MB (otimização automática)"
              />
            </div>

            {file && <LocalFilePreview file={file} />}
          </div>

          <div data-tour="upload-privacy">
            <TextareaField
              label="Nota (opcional)"
              name="note"
              placeholder="Algum contexto sobre o material?"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <div className="flex items-center gap-2.5 mb-4">
              <input
                id={anonId}
                name="anonymous"
                type="checkbox"
                checked={anonymous}
                onChange={(e) => setAnonymous(e.target.checked)}
                className="w-4 h-4 accent-[var(--color-accent)] cursor-pointer"
              />
              <label htmlFor={anonId} className="text-13 text-ink-2 cursor-pointer">
                Enviar anonimamente
              </label>
            </div>

            <div className="flex items-start gap-2 text-12 text-ink-2 bg-surface-sunken border border-line rounded-md py-2.5 px-3 mb-5">
              <ShieldCheck size={15} className="text-good shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Materiais compatíveis são publicados na hora; arquivos fora do tema ou com dados pessoais são bloqueados.
              </span>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-12-5 text-danger bg-danger-tint rounded-md py-2.5 px-3 mb-4 leading-[1.45]">
              {error}
            </p>
          )}

          <Button type="submit" block disabled={submitting}>
            {submitting ? 'Analisando e enviando...' : 'Enviar material'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
