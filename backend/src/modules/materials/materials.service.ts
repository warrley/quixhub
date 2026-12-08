import { and, count, eq } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { materialHelpfulVotes, materials } from '../../db/schema.js';

type NewMaterial = typeof materials.$inferInsert;
type MaterialType = NewMaterial['type'];

async function withDerived(
  row: typeof materials.$inferSelect & {
    uploader: { name: string };
    discipline?: { name: string; code: string };
  },
  viewerUserId?: string,
) {
  const [helpful] = await db
    .select({ value: count() })
    .from(materialHelpfulVotes)
    .where(eq(materialHelpfulVotes.materialId, row.id));

  const hasVoted = viewerUserId
    ? !!(await db.query.materialHelpfulVotes.findFirst({
        where: and(eq(materialHelpfulVotes.materialId, row.id), eq(materialHelpfulVotes.userId, viewerUserId)),
      }))
    : false;

  return {
    id: row.id,
    disciplineId: row.disciplineId,
    disciplineName: row.discipline?.name,
    disciplineCode: row.discipline?.code,
    type: row.type,
    title: row.title,
    fileKind: row.fileKind,
    note: row.note,
    helpfulCount: helpful?.value ?? 0,
    hasVoted,
    addedAt: row.createdAt.toISOString().slice(0, 10),
    anonymous: row.anonymous,
    uploader: row.anonymous ? undefined : row.uploader.name,
    status: row.status,
    moderationReason: row.moderationReason,
  };
}

export async function listPublished(
  filters: { disciplineId?: string; type?: MaterialType } = {},
  viewerUserId?: string,
) {
  const conditions = [eq(materials.status, 'published')];
  if (filters.disciplineId) conditions.push(eq(materials.disciplineId, filters.disciplineId));
  if (filters.type) conditions.push(eq(materials.type, filters.type));

  const rows = await db.query.materials.findMany({
    where: and(...conditions),
    with: { uploader: true, discipline: true },
    orderBy: (m, { desc }) => desc(m.createdAt),
  });
  const derived = await Promise.all(rows.map((row) => withDerived(row, viewerUserId)));
  return derived.sort((a, b) => b.helpfulCount - a.helpfulCount || b.addedAt.localeCompare(a.addedAt));
}

export async function listPublishedByDiscipline(disciplineId: string, viewerUserId?: string) {
  return listPublished({ disciplineId }, viewerUserId);
}

export async function listPending() {
  const rows = await db.query.materials.findMany({
    where: eq(materials.status, 'pending'),
    with: { uploader: true, discipline: true },
    orderBy: (m, { asc }) => asc(m.createdAt),
  });
  return Promise.all(rows.map((row) => withDerived(row)));
}

export async function listByUploader(uploaderId: string) {
  const rows = await db.query.materials.findMany({
    where: eq(materials.uploaderId, uploaderId),
    with: { uploader: true, discipline: true },
    orderBy: (m, { desc }) => desc(m.createdAt),
  });
  return Promise.all(rows.map((row) => withDerived(row, uploaderId)));
}

export async function getMaterialById(id: string) {
  return db.query.materials.findFirst({ where: eq(materials.id, id) });
}

export async function getMaterialDetail(id: string, viewer?: { id: string; role: string }) {
  const row = await db.query.materials.findFirst({
    where: eq(materials.id, id),
    with: { uploader: true, discipline: true },
  });
  if (!row) return null;
  const isOwnerOrAdmin = viewer ? row.uploaderId === viewer.id || viewer.role === 'admin' : false;
  if (row.status !== 'published' && !isOwnerOrAdmin) return null;
  return withDerived(row, viewer?.id);
}

export async function createMaterial(input: NewMaterial) {
  const [row] = await db.insert(materials).values(input).returning();
  return row;
}

export async function setMaterialStatus(
  id: string,
  status: 'published' | 'pending' | 'rejected',
  reason?: string | null,
) {
  const moderationReason =
    status === 'published'
      ? null
      : status === 'rejected'
        ? (reason?.trim() || 'Material não aprovado pela moderação.')
        : (reason?.trim() || null);

  const [row] = await db
    .update(materials)
    .set({
      status,
      moderationReason,
    })
    .where(eq(materials.id, id))
    .returning();
  return row ?? null;
}

export async function markHelpful(materialId: string, userId: string) {
  await db
    .insert(materialHelpfulVotes)
    .values({ materialId, userId })
    .onConflictDoNothing({ target: [materialHelpfulVotes.materialId, materialHelpfulVotes.userId] });
}
