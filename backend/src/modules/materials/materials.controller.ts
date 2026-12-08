import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { RequestHandler } from 'express';
import { z } from 'zod';
import { moderateMaterial } from '../../lib/materialModeration.js';
import { buildObjectKey, ensureUploadDir, resolveStoragePath } from '../../lib/storage.js';
import { getDisciplineById } from '../disciplines/disciplines.service.js';
import {
  createMaterial,
  getMaterialById,
  getMaterialDetail,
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

  const input = safeData.data;
  const discipline = await getDisciplineById(input.disciplineId);
  if (!discipline) {
    res.status(400).json({ error: 'Disciplina não encontrada' });
    return;
  }

  const moderation = await moderateMaterial({
    disciplineName: discipline.name,
    disciplineCode: discipline.code,
    disciplineDescription: discipline.description,
    type: input.type,
    title: input.title,
    note: input.note,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
    buffer: req.file.buffer,
  });

  if (moderation.decision === 'reject') {
    res.status(422).json({
      error: moderation.reason,
      code: 'MATERIAL_REJECTED',
    });
    return;
  }

  const storageKey = buildObjectKey(input.disciplineId, req.file.originalname);
  await ensureUploadDir(storageKey);
  await writeFile(resolveStoragePath(storageKey), req.file.buffer);

  const status = moderation.decision === 'approve' ? 'published' : 'pending';
  const moderationReason = moderation.decision === 'approve' ? null : moderation.reason;

  const material = await createMaterial({
    ...input,
    storageKey,
    uploaderId: req.user!.id,
    status,
    moderationReason,
  });
  res.status(201).json({ material });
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
  const ext = path.extname(material.storageKey);
  const downloadName =
    ext && !material.title.toLowerCase().endsWith(ext.toLowerCase()) ? `${material.title}${ext}` : material.title;
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
  res.download(resolveStoragePath(material.storageKey), downloadName);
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
  const material = await setMaterialStatus(safeId.data, 'rejected');
  if (!material) {
    res.status(404).json({ error: 'Material not found' });
    return;
  }
  res.json({ material });
};
