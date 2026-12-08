import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addTrackedIds,
  matchSemesterDisciplineIds,
  parseTrackedIds,
  serializeTrackedIds,
  toggleTrackedId,
} from '@/lib/trackedDisciplines';

describe('trackedDisciplines', () => {
  it('parses empty, corrupt, and non-array values safely', () => {
    assert.deepEqual(parseTrackedIds(null), []);
    assert.deepEqual(parseTrackedIds(''), []);
    assert.deepEqual(parseTrackedIds('{invalid'), []);
    assert.deepEqual(parseTrackedIds('{"id":"qxd-1"}'), []);
    assert.deepEqual(parseTrackedIds('42'), []);
  });

  it('deduplicates, trims, and ignores invalid entries when parsing', () => {
    const raw = JSON.stringify(['  qxd-1 ', '', '   ', 123, null, 'qxd-2', 'qxd-1']);
    assert.deepEqual(parseTrackedIds(raw), ['qxd-1', 'qxd-2']);
  });

  it('toggles IDs in and out and ignores empty IDs', () => {
    const added = toggleTrackedId([], 'qxd-1');
    assert.deepEqual(added, ['qxd-1']);

    const addedSecond = toggleTrackedId(added, ' qxd-2 ');
    assert.deepEqual(addedSecond, ['qxd-1', 'qxd-2']);

    const removed = toggleTrackedId(addedSecond, 'qxd-1');
    assert.deepEqual(removed, ['qxd-2']);

    const unchanged = toggleTrackedId(removed, '   ');
    assert.deepEqual(unchanged, ['qxd-2']);
  });

  it('round-trips serialized IDs', () => {
    const serialized = serializeTrackedIds(['qxd-1', 'qxd-2', 'qxd-1']);
    assert.deepEqual(parseTrackedIds(serialized), ['qxd-1', 'qxd-2']);
  });

  it('merges new tracked IDs without duplicating or removing existing ones', () => {
    assert.deepEqual(addTrackedIds(['qxd-1'], ['qxd-2', 'qxd-1', '  qxd-3  ', '']), ['qxd-1', 'qxd-2', 'qxd-3']);
  });

  it('matches current em_andamento semester disciplines by code or normalized name', () => {
    const catalog = [
      { id: 'redes-de-computadores', code: 'QXD0021', name: 'Redes de Computadores' },
      { id: 'aprendizado-de-maquina', code: 'QXD0176', name: 'Aprendizado de Máquina' },
      { id: 'estrutura-de-dados', code: 'QXD0010', name: 'Estrutura de Dados' },
    ];

    const matched = matchSemesterDisciplineIds(
      [
        { disciplineName: 'Estrutura de Dados', disciplineCode: 'QXD0010', situacao: 'aprovado', semester: '2025.2' },
        { disciplineName: 'REDES DE COMPUTADORES', disciplineCode: 'QXD0021', situacao: 'em_andamento', semester: '2026.2' },
        { disciplineName: 'Aprendizado de Maquina', situacao: 'em_andamento', semester: '2026.2' },
      ],
      catalog,
    );

    assert.deepEqual(matched, ['redes-de-computadores', 'aprendizado-de-maquina']);
  });

  it('falls back to the latest semester when no em_andamento entries exist', () => {
    const catalog = [
      { id: 'redes-de-computadores', code: 'QXD0021', name: 'Redes de Computadores' },
      { id: 'estrutura-de-dados', code: 'QXD0010', name: 'Estrutura de Dados' },
    ];

    const matched = matchSemesterDisciplineIds(
      [
        { disciplineName: 'Estrutura de Dados', disciplineCode: 'QXD0010', situacao: 'aprovado', semester: '2025.2' },
        { disciplineName: 'Redes de Computadores', disciplineCode: 'QXD0021', situacao: 'aprovado', semester: '2026.1' },
      ],
      catalog,
    );

    assert.deepEqual(matched, ['redes-de-computadores']);
  });
});
