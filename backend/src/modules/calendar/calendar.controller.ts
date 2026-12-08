import { RequestHandler } from 'express';
import { z } from 'zod';
import { createEvent, deleteEvent, getEventById, listEvents, setConfirmation } from './calendar.service.js';

const uuidSchema = z.string().uuid();
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (use AAAA-MM-DD)');

const rangeSchema = z.object({ from: isoDateSchema, to: isoDateSchema });

const createEventSchema = z.object({
  disciplineId: z.string().min(1),
  title: z.string().trim().min(2, 'Informe um título para o evento').max(120, 'Título muito longo'),
  date: isoDateSchema,
  kind: z.enum(['prova', 'entrega', 'seminario']),
  linkedMaterialId: z.string().uuid().optional(),
});

export const getEvents: RequestHandler = async (req, res) => {
  const safeData = rangeSchema.safeParse(req.query);
  if (!safeData.success) {
    res.status(400).json({ error: safeData.error.flatten().fieldErrors });
    return;
  }
  const viewer = req.user ? { id: req.user.id, role: req.user.role } : undefined;
  res.json({ events: await listEvents(safeData.data, viewer) });
};

export const getEvent: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  const viewer = req.user ? { id: req.user.id, role: req.user.role } : undefined;
  const event = await getEventById(safeId.data, viewer);
  if (!event) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  res.json({ event });
};

export const create: RequestHandler = async (req, res) => {
  const safeData = createEventSchema.safeParse(req.body);
  if (!safeData.success) {
    res.status(400).json({ error: safeData.error.flatten().fieldErrors });
    return;
  }

  const event = await createEvent({ ...safeData.data, createdById: req.user!.id });
  if (!event) {
    res.status(400).json({ error: 'Disciplina não encontrada' });
    return;
  }
  res.status(201).json({ event });
};

export const confirmEvent: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  const safeData = z.object({ confirmed: z.boolean() }).safeParse(req.body);
  if (!safeData.success) {
    res.status(400).json({ error: safeData.error.flatten().fieldErrors });
    return;
  }

  const ok = await setConfirmation(safeId.data, req.user!.id, safeData.data.confirmed);
  if (!ok) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  res.status(204).end();
};

export const removeEvent: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  const result = await deleteEvent(safeId.data, { id: req.user!.id, role: req.user!.role });
  if (result === 'not_found') {
    res.status(404).json({ error: 'Event not found' });
    return;
  }
  if (result === 'forbidden') {
    res.status(403).json({ error: 'Você só pode excluir eventos criados por você' });
    return;
  }
  res.status(204).end();
};
