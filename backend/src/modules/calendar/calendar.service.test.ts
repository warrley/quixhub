import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from '../../test/reset-db.js';
import { makeDiscipline, makeUser } from '../../test/factories.js';
import { createEvent, deleteEvent, getEventById, listEvents, setConfirmation } from './calendar.service.js';

beforeEach(resetDb);

describe('listEvents', () => {
  it('only returns events within the [from, to) range', async () => {
    const discipline = await makeDiscipline({ name: 'Cálculo II', code: 'QXD0005' });
    const user = await makeUser();
    await createEvent({ disciplineId: discipline.id, title: 'Inside', date: '2026-07-20', kind: 'prova', createdById: user.id });
    await createEvent({ disciplineId: discipline.id, title: 'Outside', date: '2026-08-01', kind: 'prova', createdById: user.id });

    const rows = await listEvents({ from: '2026-07-01', to: '2026-08-01' });

    expect(rows.map((r) => r.title)).toEqual(['Inside']);
    expect(rows[0].disciplineName).toBe('Cálculo II');
    expect(rows[0].disciplineCode).toBe('QXD0005');
  });

  it('reports confirmed and isOwner only for the requesting user', async () => {
    const discipline = await makeDiscipline();
    const user = await makeUser();
    const otherUser = await makeUser();
    const event = await createEvent({
      disciplineId: discipline.id,
      title: 'Prova',
      date: '2026-07-20',
      kind: 'prova',
      createdById: user.id,
    });
    expect(event).not.toBeNull();

    const [asUser] = await listEvents({ from: '2026-07-01', to: '2026-08-01' }, { id: user.id, role: user.role });
    const [asOther] = await listEvents(
      { from: '2026-07-01', to: '2026-08-01' },
      { id: otherUser.id, role: otherUser.role },
    );

    expect(asUser.confirmed).toBe(true);
    expect(asUser.confirmations).toBe(1);
    expect(asUser.isOwner).toBe(true);
    expect(asOther.confirmed).toBe(false);
    expect(asOther.confirmations).toBe(1);
    expect(asOther.isOwner).toBe(false);
  });
});

describe('setConfirmation', () => {
  it('is idempotent when confirming twice and removes the row when unconfirmed', async () => {
    const discipline = await makeDiscipline();
    const user = await makeUser();
    const event = (await createEvent({
      disciplineId: discipline.id,
      title: 'Prova',
      date: '2026-07-20',
      kind: 'prova',
      createdById: user.id,
    }))!;

    await setConfirmation(event.id, user.id, true);
    let [row] = await listEvents({ from: '2026-07-01', to: '2026-08-01' }, user.id);
    expect(row.confirmations).toBe(1);

    await setConfirmation(event.id, user.id, false);
    [row] = await listEvents({ from: '2026-07-01', to: '2026-08-01' }, user.id);
    expect(row.confirmations).toBe(0);
    expect(row.confirmed).toBe(false);
  });
});

describe('getEventById & deleteEvent', () => {
  it('fetches an event by id and enforces owner/admin delete permissions', async () => {
    const discipline = await makeDiscipline();
    const owner = await makeUser();
    const other = await makeUser();
    const admin = await makeUser({ role: 'admin' });
    const created = (await createEvent({
      disciplineId: discipline.id,
      title: 'Seminário Final',
      date: '2026-07-22',
      kind: 'seminario',
      createdById: owner.id,
    }))!;

    const fetched = await getEventById(created.id, { id: owner.id, role: owner.role });
    expect(fetched?.title).toBe('Seminário Final');
    expect(fetched?.isOwner).toBe(true);

    expect(await deleteEvent(created.id, { id: other.id, role: other.role })).toBe('forbidden');
    expect(await deleteEvent(created.id, { id: admin.id, role: admin.role })).toBe('deleted');
    expect(await getEventById(created.id)).toBeNull();
  });
});
