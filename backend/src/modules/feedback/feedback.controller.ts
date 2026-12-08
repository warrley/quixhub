import { RequestHandler } from 'express';
import { z } from 'zod';
import { moderateComment } from '../../lib/commentModeration.js';
import {
  deleteMyFeedback,
  getComments,
  getDisciplineStats,
  getDisciplineStatsBulk,
  getMyFeedback,
  getOfferingStats,
  listMyFeedback,
  listPendingComments,
  setCommentStatus,
  submitFeedback,
  type CommentStatus,
} from './feedback.service.js';

const uuidSchema = z.string().uuid();

const submitSchema = z
  .object({
    offeringId: z.string().uuid(),
    materialQuality: z.number().int().min(1).max(5).optional(),
    examDifficulty: z.number().int().min(1).max(5).optional(),
    workDifficulty: z.number().int().min(1).max(5).optional(),
    attendance: z.enum(['sempre', 'as_vezes', 'nao_cobra']).optional(),
    groupWork: z.enum(['frequente', 'raro', 'nao_tem']).optional(),
    comment: z.string().max(500, 'O comentário deve ter no máximo 500 caracteres').nullable().optional(),
  })
  .refine(
    (d) =>
      d.materialQuality !== undefined ||
      d.examDifficulty !== undefined ||
      d.workDifficulty !== undefined ||
      d.attendance !== undefined ||
      d.groupWork !== undefined ||
      (typeof d.comment === 'string' && d.comment.trim().length > 0),
    { message: 'Preencha pelo menos um campo antes de enviar' },
  );

export const submit: RequestHandler = async (req, res) => {
  const safeData = submitSchema.safeParse(req.body);
  if (!safeData.success) {
    res.status(400).json({ error: safeData.error.flatten().fieldErrors });
    return;
  }

  const { offeringId, ...input } = safeData.data;
  const userId = req.user!.id;

  let commentStatus: CommentStatus | undefined;
  let moderationReason: string | null | undefined;
  let returnedCommentStatus: CommentStatus | null = null;

  if (input.comment !== undefined) {
    const trimmed = input.comment?.trim() ?? '';
    if (trimmed.length === 0) {
      commentStatus = 'published';
      moderationReason = null;
      returnedCommentStatus = null;
    } else {
      const existing = await getMyFeedback(userId, offeringId);
      if (existing?.comment === trimmed && existing.commentStatus === 'published') {
        commentStatus = 'published';
        moderationReason = null;
        returnedCommentStatus = 'published';
      } else {
        const moderation = await moderateComment(trimmed);
        if (moderation.decision === 'reject') {
          res.status(422).json({
            error: moderation.reason,
            code: 'COMMENT_REJECTED',
          });
          return;
        }
        commentStatus = moderation.decision === 'approve' ? 'published' : 'pending';
        moderationReason = moderation.decision === 'approve' ? null : moderation.reason;
        returnedCommentStatus = commentStatus;
      }
    }
  }

  // One submission per student per offering — resubmitting updates it rather
  // than creating a duplicate (see feedback.service submitFeedback).
  await submitFeedback(userId, offeringId, {
    ...input,
    ...(commentStatus !== undefined ? { commentStatus, moderationReason } : {}),
  });
  res.status(201).json({ ok: true, commentStatus: returnedCommentStatus });
};

export const offeringStats: RequestHandler = async (req, res) => {
  res.json({ stats: await getOfferingStats(req.params.offeringId) });
};

export const offeringComments: RequestHandler = async (req, res) => {
  res.json({ comments: await getComments(req.params.offeringId) });
};

export const disciplineStats: RequestHandler = async (req, res) => {
  res.json({ professors: await getDisciplineStats(req.params.disciplineId) });
};

export const disciplineStatsBulk: RequestHandler = async (req, res) => {
  const ids = String(req.query.ids ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  res.json({ stats: await getDisciplineStatsBulk(ids) });
};

export const myFeedback: RequestHandler = async (req, res) => {
  const row = await getMyFeedback(req.user!.id, req.params.offeringId);
  if (!row) {
    res.json({ feedback: null });
    return;
  }
  res.json({
    feedback: {
      materialQuality: row.materialQuality,
      examDifficulty: row.examDifficulty,
      workDifficulty: row.workDifficulty,
      attendance: row.attendance,
      groupWork: row.groupWork,
      comment: row.comment,
      commentStatus: row.commentStatus,
      moderationReason: row.moderationReason,
    },
  });
};

export const myFeedbackList: RequestHandler = async (req, res) => {
  res.json({ feedback: await listMyFeedback(req.user!.id) });
};

export const deleteFeedback: RequestHandler = async (req, res) => {
  const row = await deleteMyFeedback(req.user!.id, req.params.offeringId);
  if (!row) {
    res.status(404).json({ error: 'No feedback to delete' });
    return;
  }
  res.status(204).end();
};

export const pendingComments: RequestHandler = async (_req, res) => {
  res.json({ comments: await listPendingComments() });
};

export const approveComment: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  const row = await setCommentStatus(safeId.data, 'published');
  if (!row) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  res.json({ ok: true });
};

export const rejectComment: RequestHandler = async (req, res) => {
  const safeId = uuidSchema.safeParse(req.params.id);
  if (!safeId.success) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 300) : undefined;
  const row = await setCommentStatus(safeId.data, 'rejected', reason);
  if (!row) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  res.json({ ok: true });
};
