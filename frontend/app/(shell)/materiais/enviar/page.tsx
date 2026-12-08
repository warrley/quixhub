'use client';

import { Clock3, Lock } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '@/components/Button';
import { SelectField, TextareaField, TextField } from '@/components/Field';
import { ModerationBadge } from '@/components/ModerationBadge';
import { Skeleton } from '@/components/Skeleton';
import { UploadDropzone } from '@/components/UploadDropzone';
import type { Discipline, MaterialType } from '@/data/types';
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
  const [submitted, setSubmitted] = useState(false);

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
      await api.uploadMaterial(formData);
      setSubmitted(true);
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

  if (submitted) {
    return (
      <div className="max-w-[420px] flex flex-col items-center text-center py-10 gap-3">
        <div className="w-16 h-16 rounded-xl bg-gradient-warm flex items-center justify-center text-accent-2-ink shadow-glow-warm mb-2">
          <Clock3 size={26} />
        </div>
        <div className="font-heading font-bold text-lg">Material enviado!</div>
        <p className="text-13-5 text-ink-2 leading-[1.55]">
          Seu material entrou na fila de moderação e fica <strong>oculto para os outros alunos</strong> até ser
          aprovado. Isso costuma levar até 24h.
        </p>
        <ModerationBadge />
        <div className="flex gap-2 mt-4">
          <ButtonLink href="/materiais" variant="secondary">
            Voltar para materiais
          </ButtonLink>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSubmitted(false);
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
      <h1 className="font-heading font-bold text-22 my-2 mb-1">Enviar material</h1>
      <p className="text-13 text-ink-2 mb-6">Ajude a turma — todo envio passa por uma moderação rápida antes de ficar público.</p>

      {unauthenticated && (
        <div className="flex gap-2 bg-accent-tint border border-line rounded-md py-3 px-3.5 text-13 leading-[1.5] text-ink-2 mb-5 max-w-[480px]">
          <Lock size={15} style={{ flexShrink: 0, color: 'var(--color-accent)' }} />
          <span>
            Você precisa estar logado para enviar materiais —{' '}
            <Link href="/login" className="underline font-semibold text-accent-dark">
              clique aqui pra entrar
            </Link>
            .
          </span>
        </div>
      )}

      <form className="max-w-[480px]" onSubmit={handleSubmit} noValidate>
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

        <div className="mb-4">
          <UploadDropzone
            fileName={file?.name}
            onFile={handleSelectFile}
            accept={ACCEPTED_TYPES}
            hint="PDF, ZIP, imagens ou código · até 25MB"
          />
        </div>

        <TextareaField
          label="Nota (opcional)"
          name="note"
          placeholder="Algum contexto sobre o material?"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        <div className="flex items-center gap-2.5 mb-5">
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

        {error && (
          <p role="alert" className="text-13 text-danger mb-4">
            {error}
          </p>
        )}

        <Button type="submit" block disabled={submitting}>
          {submitting ? 'Enviando...' : 'Enviar para moderação'}
        </Button>
      </form>
    </div>
  );
}
