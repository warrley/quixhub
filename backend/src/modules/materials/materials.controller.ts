import { access, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { RequestHandler } from 'express';
import { z } from 'zod';
import { compressUploadedFile } from '../../lib/fileCompression.js';
import { moderateMaterial } from '../../lib/materialModeration.js';
import { buildObjectKey, deleteStoredFile, ensureUploadDir, resolveStoragePath } from '../../lib/storage.js';
import { getDisciplineById } from '../disciplines/disciplines.service.js';
import {
  createMaterial,
  getMaterialById,
  getMaterialDetail,
  listByUploader,
  listPending,
  listPublished,
  markHelpful,
  setMaterialStatus,
} from './materials.service.js';

const materialTypeSchema = z.enum(['prova', 'resumo', 'codigo', 'trabalho']);
const uuidSchema = z.string().uuid();

const listMaterialsSchema = z.object({
  disciplineId: z.string().min(1).optional(),
  type: materialTypeSchema.optional(),
});

const createMaterialSchema = z.object({
  disciplineId: z.string().min(1),
  type: materialTypeSchema,
  title: z.string().min(1),
  fileKind: z.string().min(1),
  note: z.string().optional(),
  anonymous: z
    .union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')])
    .default(true),
  autoApprove: z
    .union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')])
    .default(false),
});

export const listMaterials: RequestHandler = async (req, res) => {
  const safeData = listMaterialsSchema.safeParse({
    disciplineId: typeof req.query.disciplineId === 'string' && req.query.disciplineId ? req.query.disciplineId : undefined,
    type: typeof req.query.type === 'string' && req.query.type ? req.query.type : undefined,
  });
  if (!safeData.success) {
    res.status(400).json({ error: safeData.error.flatten().fieldErrors });
    return;
  }
  res.json({ materials: await listPublished(safeData.data, req.user?.id) });
};

export const getMaterial: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const material = await getMaterialDetail(
    safeId.data,
    req.user ? { id: req.user.id, role: req.user.role } : undefined,
  );
  if (!material) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  res.json({ material });
};

export const pending: RequestHandler = async (_req, res) => {
  res.json({ materials: await listPending() });
};

export const mine: RequestHandler = async (req, res) => {
  res.json({ materials: await listByUploader(req.user!.id) });
};

async function runBackgroundModeration(params: {
  materialId: string;
  storageKey: string;
  moderationInput: Parameters<typeof moderateMaterial>[0];
}) {
  try {
    const moderation = await moderateMaterial(params.moderationInput);
    if (moderation.decision === 'approve') {
      await setMaterialStatus(params.materialId, 'published');
      return;
    }
    if (moderation.decision === 'reject') {
      await setMaterialStatus(params.materialId, 'rejected', moderation.reason);
      await deleteStoredFile(params.storageKey).catch((err) => {
        console.warn('[materials] failed to delete rejected file:', err instanceof Error ? err.message : err);
      });
      return;
    }
    await setMaterialStatus(params.materialId, 'pending', moderation.reason);
  } catch (err) {
    console.warn(
      '[materials] background moderation failed:',
      err instanceof Error ? err.message : err,
    );
  }
}

export const create: RequestHandler = async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'file is required' });
    return;
  }

  const safeData = createMaterialSchema.safeParse(req.body);
  if (!safeData.success) {
    res.status(400).json({ error: safeData.error.flatten().fieldErrors });
    return;
  }

  const { autoApprove, ...input } = safeData.data;
  const discipline = await getDisciplineById(input.disciplineId);
  if (!discipline) {
    res.status(400).json({ error: 'Disciplina não encontrada' });
    return;
  }

  const prepared = await compressUploadedFile({
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
    buffer: req.file.buffer,
  });

  const storageKey = buildObjectKey(input.disciplineId, prepared.fileName);
  await ensureUploadDir(storageKey);
  await writeFile(resolveStoragePath(storageKey), prepared.buffer);

  const shouldAutoApprove = autoApprove && req.user!.role === 'admin';

  const material = await createMaterial({
    ...input,
    fileKind: prepared.fileKind ?? input.fileKind,
    storageKey,
    uploaderId: req.user!.id,
    status: shouldAutoApprove ? 'published' : 'pending',
    moderationReason: null,
  });

  if (!shouldAutoApprove) {
    void runBackgroundModeration({
      materialId: material.id,
      storageKey,
      moderationInput: {
        disciplineName: discipline.name,
        disciplineCode: discipline.code,
        disciplineDescription: discipline.description,
        type: input.type,
        title: input.title,
        note: input.note,
        fileName: prepared.fileName,
        mimeType: prepared.mimeType,
        buffer: prepared.buffer,
      },
    });
  }

  res.status(201).json({ material });
};

const PREVIEW_MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.py': 'text/plain; charset=utf-8',
  '.c': 'text/plain; charset=utf-8',
  '.cpp': 'text/plain; charset=utf-8',
  '.h': 'text/plain; charset=utf-8',
  '.hpp': 'text/plain; charset=utf-8',
  '.java': 'text/plain; charset=utf-8',
  '.js': 'text/plain; charset=utf-8',
  '.jsx': 'text/plain; charset=utf-8',
  '.ts': 'text/plain; charset=utf-8',
  '.tsx': 'text/plain; charset=utf-8',
  '.sql': 'text/plain; charset=utf-8',
  '.json': 'text/plain; charset=utf-8',
  '.csv': 'text/plain; charset=utf-8',
  '.html': 'text/plain; charset=utf-8',
  '.css': 'text/plain; charset=utf-8',
};

export const previewMaterial: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const material = await getMaterialById(safeId.data);
  if (!material) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const isOwnerOrAdmin = material.uploaderId === req.user!.id || req.user!.role === 'admin';
  if (material.status !== 'published' && !isOwnerOrAdmin) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const ext = path.extname(material.storageKey).toLowerCase();
  const mime = PREVIEW_MIME_BY_EXT[ext];
  if (!mime) {
    res.status(415).json({ error: 'Preview not supported for this file type' });
    return;
  }
  const filePath = resolveStoragePath(material.storageKey);
  try {
    await access(filePath);
  } catch {
    res.status(404).json({ error: 'Material file not found' });
    return;
  }
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(filePath);
};

export const downloadMaterial: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const material = await getMaterialById(safeId.data);
  if (!material) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const isOwnerOrAdmin = material.uploaderId === req.user!.id || req.user!.role === 'admin';
  if (material.status !== 'published' && !isOwnerOrAdmin) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const filePath = resolveStoragePath(material.storageKey);
  try {
    await access(filePath);
  } catch {
    res.status(404).json({ error: 'Material file not found' });
    return;
  }
  const ext = path.extname(material.storageKey);
  const downloadName =
    ext && !material.title.toLowerCase().endsWith(ext.toLowerCase()) ? `${material.title}${ext}` : material.title;
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
  res.download(filePath, downloadName);
};

export const helpful: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const material = await getMaterialById(safeId.data);
  if (!material || material.status !== 'published') {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  await markHelpful(safeId.data, req.user!.id);
  res.status(204).end();
};

export const approve: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const material = await setMaterialStatus(safeId.data, 'published');
  if (!material) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  res.json({ material });
};

export const reject: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 300) : undefined;
  const material = await setMaterialStatus(safeId.data, 'rejected', reason);
  if (!material) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  await deleteStoredFile(material.storageKey).catch((err) => {
    console.warn('[materials] failed to delete rejected file:', err instanceof Error ? err.message : err);
  });
  res.json({ material });
};
