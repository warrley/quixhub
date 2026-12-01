import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseTrackedIds, serializeTrackedIds, toggleTrackedId } from '@/lib/trackedDisciplines';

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
});
