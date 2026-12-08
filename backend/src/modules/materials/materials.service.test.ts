import { beforeEach, describe, expect, it } from 'vitest';
import { resetDb } from '../../test/reset-db.js';
import { makeDiscipline, makeUser } from '../../test/factories.js';
import {
  createMaterial,
  getMaterialById,
  getMaterialDetail,
  listByUploader,
  listPending,
  listPublished,
  listPublishedByDiscipline,
  markHelpful,
  setMaterialStatus,
} from './materials.service.js';

beforeEach(resetDb);

async function makeMaterial(overrides: Partial<Parameters<typeof createMaterial>[0]> = {}) {
  const discipline = overrides.disciplineId ? null : await makeDiscipline();
  const uploader = overrides.uploaderId ? null : await makeUser();
  return createMaterial({
    disciplineId: overrides.disciplineId ?? discipline!.id,
    uploaderId: overrides.uploaderId ?? uploader!.id,
    type: overrides.type ?? 'prova',
    title: overrides.title ?? 'Prova 1',
    fileKind: overrides.fileKind ?? 'PDF',
    storageKey: overrides.storageKey ?? 'some/key.pdf',
    anonymous: overrides.anonymous ?? true,
    status: overrides.status ?? 'pending',
  });
}

describe('listPublishedByDiscipline', () => {
  it('only returns published materials for that discipline', async () => {
    const discipline = await makeDiscipline();
    await makeMaterial({ disciplineId: discipline.id, status: 'published', title: 'Published' });
    await makeMaterial({ disciplineId: discipline.id, status: 'pending', title: 'Pending' });
    await makeMaterial({ status: 'published', title: 'Other discipline' });

    const rows = await listPublishedByDiscipline(discipline.id);

    expect(rows.map((r) => r.title)).toEqual(['Published']);
  });

  it('hides the uploader name when anonymous', async () => {
    const discipline = await makeDiscipline();
    const uploader = await makeUser({ name: 'Maria' });
    await makeMaterial({ disciplineId: discipline.id, uploaderId: uploader.id, status: 'published', anonymous: true });
    await makeMaterial({ disciplineId: discipline.id, uploaderId: uploader.id, status: 'published', anonymous: false });

    const rows = await listPublishedByDiscipline(discipline.id);
    const anon = rows.find((r) => r.anonymous);
    const named = rows.find((r) => !r.anonymous);

    expect(anon?.uploader).toBeUndefined();
    expect(named?.uploader).toBe('Maria');
  });
});

describe('listPending', () => {
  it('only returns pending materials, oldest first', async () => {
    await makeMaterial({ status: 'published' });
    const pending = await makeMaterial({ status: 'pending' });

    const rows = await listPending();

    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(pending.id);
  });
});

describe('listByUploader', () => {
  it('returns all statuses for the uploader and excludes other uploaders', async () => {
    const alice = await makeUser();
    const bob = await makeUser();
    const disc = await makeDiscipline();

    await makeMaterial({ disciplineId: disc.id, uploaderId: alice.id, status: 'published', title: 'Pub' });
    await makeMaterial({ disciplineId: disc.id, uploaderId: alice.id, status: 'pending', title: 'Pend' });
    await makeMaterial({ disciplineId: disc.id, uploaderId: alice.id, status: 'rejected', title: 'Rej' });
    await makeMaterial({ disciplineId: disc.id, uploaderId: bob.id, status: 'published', title: 'BobPub' });

    const rows = await listByUploader(alice.id);
    expect(rows.map((r) => r.title).sort()).toEqual(['Pend', 'Pub', 'Rej']);
  });
});

describe('setMaterialStatus', () => {
  it('updates status and returns null for an unknown id', async () => {
    const material = await makeMaterial({ status: 'pending' });

    const pendingWithReason = await setMaterialStatus(material.id, 'pending', 'Revisão manual');
    expect(pendingWithReason?.status).toBe('pending');
    expect(pendingWithReason?.moderationReason).toBe('Revisão manual');

    const approved = await setMaterialStatus(material.id, 'published');
    expect(approved?.status).toBe('published');
    expect(approved?.moderationReason).toBeNull();

    expect(await setMaterialStatus('00000000-0000-0000-0000-000000000000', 'published')).toBeNull();
  });
});

describe('markHelpful', () => {
  it('is idempotent per user — voting twice still counts once', async () => {
    const material = await makeMaterial({ status: 'published' });
    const user = await makeUser();

    await markHelpful(material.id, user.id);
    await markHelpful(material.id, user.id);

    const discipline = await getMaterialById(material.id);
    const [row] = await listPublishedByDiscipline(discipline!.disciplineId);
    expect(row.helpfulCount).toBe(1);
  });
});

describe('listPublished', () => {
  it('lists published materials across disciplines filtered by type and sorted by helpfulCount', async () => {
    const discA = await makeDiscipline({ id: 'disc-a', name: 'Algoritmos', code: 'QXD0001' });
    const discB = await makeDiscipline({ id: 'disc-b', name: 'Bancos', code: 'QXD0002' });
    const voter1 = await makeUser();
    const voter2 = await makeUser();

    const lessHelpful = await makeMaterial({
      disciplineId: discA.id,
      type: 'prova',
      title: 'Prova antiga',
      status: 'published',
    });
    const moreHelpful = await makeMaterial({
      disciplineId: discB.id,
      type: 'prova',
      title: 'Prova muito útil',
      status: 'published',
    });
    await makeMaterial({
      disciplineId: discA.id,
      type: 'resumo',
      title: 'Resumo de aula',
      status: 'published',
    });
    await makeMaterial({
      disciplineId: discA.id,
      type: 'prova',
      title: 'Pendente',
      status: 'pending',
    });

    await markHelpful(moreHelpful.id, voter1.id);
    await markHelpful(moreHelpful.id, voter2.id);
    await markHelpful(lessHelpful.id, voter1.id);

    const provas = await listPublished({ type: 'prova' });
    expect(provas.map((m) => m.title)).toEqual(['Prova muito útil', 'Prova antiga']);
    expect(provas[0].disciplineName).toBe('Bancos');
    expect(provas[0].disciplineCode).toBe('QXD0002');
  });
});

describe('getMaterialDetail', () => {
  it('enforces visibility for pending materials and reports hasVoted for the viewer', async () => {
    const disc = await makeDiscipline({ name: 'Redes', code: 'QXD0099' });
    const owner = await makeUser({ name: 'Owner' });
    const other = await makeUser({ name: 'Other' });
    const admin = await makeUser({ name: 'Admin', role: 'admin' });

    const published = await makeMaterial({
      disciplineId: disc.id,
      uploaderId: owner.id,
      status: 'published',
      title: 'Publicado',
    });
    const pending = await makeMaterial({
      disciplineId: disc.id,
      uploaderId: owner.id,
      status: 'pending',
      title: 'Em revisão',
    });

    await markHelpful(published.id, other.id);

    const anonView = await getMaterialDetail(published.id);
    expect(anonView?.disciplineName).toBe('Redes');
    expect(anonView?.hasVoted).toBe(false);

    const voterView = await getMaterialDetail(published.id, { id: other.id, role: other.role });
    expect(voterView?.hasVoted).toBe(true);

    expect(await getMaterialDetail(pending.id)).toBeNull();
    expect(await getMaterialDetail(pending.id, { id: other.id, role: other.role })).toBeNull();
    expect((await getMaterialDetail(pending.id, { id: owner.id, role: owner.role }))?.title).toBe('Em revisão');
    expect((await getMaterialDetail(pending.id, { id: admin.id, role: admin.role }))?.title).toBe('Em revisão');
  });
});
