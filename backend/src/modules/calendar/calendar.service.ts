import { and, count, eq, gte, inArray, lt } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { calendarConfirmations, calendarEvents, disciplines, materials } from '../../db/schema.js';

type NewEvent = typeof calendarEvents.$inferInsert;

export interface CalendarViewer {
  id: string;
  role: string;
}

async function enrichEvents(rows: (typeof calendarEvents.$inferSelect)[], viewer?: CalendarViewer) {
  if (rows.length === 0) return [];

  const eventIds = rows.map((r) => r.id);
  const discIds = [...new Set(rows.map((r) => r.disciplineId))];
  const matIds = [...new Set(rows.map((r) => r.linkedMaterialId).filter((v): v is string => Boolean(v)))];

  const [confRows, discRows, matRows, myConfRows] = await Promise.all([
    db
      .select({ eventId: calendarConfirmations.eventId, value: count() })
      .from(calendarConfirmations)
      .where(inArray(calendarConfirmations.eventId, eventIds))
      .groupBy(calendarConfirmations.eventId),
    db
      .select({ id: disciplines.id, name: disciplines.name, code: disciplines.code, accent: disciplines.accent })
      .from(disciplines)
      .where(inArray(disciplines.id, discIds)),
    matIds.length > 0
      ? db.select({ id: materials.id, title: materials.title }).from(materials).where(inArray(materials.id, matIds))
      : Promise.resolve([]),
    viewer
      ? db
          .select({ eventId: calendarConfirmations.eventId })
          .from(calendarConfirmations)
          .where(and(inArray(calendarConfirmations.eventId, eventIds), eq(calendarConfirmations.userId, viewer.id)))
      : Promise.resolve([]),
  ]);

  const confByEvent = new Map(confRows.map((c) => [c.eventId, c.value]));
  const discById = new Map(discRows.map((d) => [d.id, d]));
  const matById = new Map(matRows.map((m) => [m.id, m.title]));
  const myConfSet = new Set(myConfRows.map((c) => c.eventId));

  return rows.map((row) => {
    const disc = discById.get(row.disciplineId);
    return {
      id: row.id,
      disciplineId: row.disciplineId,
      disciplineName: disc?.name,
      disciplineCode: disc?.code,
      disciplineAccent: disc?.accent,
      title: row.title,
      date: row.date,
      kind: row.kind,
      linkedMaterialId: row.linkedMaterialId ?? undefined,
      linkedMaterialTitle: row.linkedMaterialId ? matById.get(row.linkedMaterialId) : undefined,
      confirmations: confByEvent.get(row.id) ?? 0,
      confirmed: myConfSet.has(row.id),
      isOwner: viewer ? row.createdById === viewer.id || viewer.role === 'admin' : false,
    };
  });
}

export async function listEvents(range: { from: string; to: string }, viewer?: CalendarViewer | string) {
  const normalizedViewer = typeof viewer === 'string' ? { id: viewer, role: 'student' } : viewer;
  const rows = await db.query.calendarEvents.findMany({
    where: and(gte(calendarEvents.date, range.from), lt(calendarEvents.date, range.to)),
    orderBy: (e, { asc }) => asc(e.date),
  });
  return enrichEvents(rows, normalizedViewer);
}

export async function getEventById(id: string, viewer?: CalendarViewer) {
  const row = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, id) });
  if (!row) return null;
  const [enriched] = await enrichEvents([row], viewer);
  return enriched ?? null;
}

export async function createEvent(input: NewEvent) {
  const disc = await db.query.disciplines.findFirst({ where: eq(disciplines.id, input.disciplineId) });
  if (!disc) return null;

  const [row] = await db.insert(calendarEvents).values(input).returning();
  await db
    .insert(calendarConfirmations)
    .values({ eventId: row.id, userId: input.createdById })
    .onConflictDoNothing({ target: [calendarConfirmations.eventId, calendarConfirmations.userId] });

  const [enriched] = await enrichEvents([row], { id: input.createdById, role: 'student' });
  return enriched;
}

export async function setConfirmation(eventId: string, userId: string, confirmed: boolean): Promise<boolean> {
  const existing = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, eventId) });
  if (!existing) return false;

  if (confirmed) {
    await db.insert(calendarConfirmations).values({ eventId, userId }).onConflictDoNothing({
      target: [calendarConfirmations.eventId, calendarConfirmations.userId],
    });
  } else {
    await db
      .delete(calendarConfirmations)
      .where(and(eq(calendarConfirmations.eventId, eventId), eq(calendarConfirmations.userId, userId)));
  }
  return true;
}

export async function deleteEvent(
  eventId: string,
  viewer: CalendarViewer,
): Promise<'not_found' | 'forbidden' | 'deleted'> {
  const existing = await db.query.calendarEvents.findFirst({ where: eq(calendarEvents.id, eventId) });
  if (!existing) return 'not_found';
  if (existing.createdById !== viewer.id && viewer.role !== 'admin') return 'forbidden';

  await db.delete(calendarEvents).where(eq(calendarEvents.id, eventId));
  return 'deleted';
}
