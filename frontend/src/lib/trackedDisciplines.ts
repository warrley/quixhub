export const TRACKED_STORAGE_KEY = 'quixhub.trackedDisciplines.v1';

export function parseTrackedIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      result.push(trimmed);
    }
    return result;
  } catch {
    return [];
  }
}

export function toggleTrackedId(ids: readonly string[], id: string): string[] {
  const trimmed = id.trim();
  if (!trimmed) return [...ids];
  const exists = ids.includes(trimmed);
  if (exists) {
    return ids.filter((item) => item !== trimmed);
  }
  return [...new Set([...ids, trimmed])];
}

export function addTrackedIds(ids: readonly string[], toAdd: readonly string[]): string[] {
  const seen = new Set(ids);
  const result = [...ids];
  for (const raw of toAdd) {
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function normalizeLabel(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSemesterKey(semester?: string): number | null {
  if (!semester) return null;
  const m = semester.trim().match(/^(\d{4})\.(\d)$/);
  if (!m) return null;
  return Number(m[1]) * 10 + Number(m[2]);
}

/**
 * Picks the current semester's disciplines from imported transcript entries
 * (preferring `em_andamento`, otherwise the latest semester present) and
 * resolves them to catalog discipline IDs by code or normalized name.
 */
export function matchSemesterDisciplineIds(
  entries: ReadonlyArray<{
    disciplineId?: string;
    disciplineCode?: string;
    disciplineName: string;
    situacao?: string;
    semester?: string;
  }>,
  catalog: ReadonlyArray<{ id: string; code: string; name: string }>,
): string[] {
  const inProgress = entries.filter((e) => e.situacao === 'em_andamento');
  let targetEntries = inProgress;

  if (targetEntries.length === 0) {
    let maxSem = -1;
    for (const e of entries) {
      const key = parseSemesterKey(e.semester);
      if (key !== null && key > maxSem) maxSem = key;
    }
    if (maxSem >= 0) {
      targetEntries = entries.filter((e) => parseSemesterKey(e.semester) === maxSem);
    }
  }

  if (targetEntries.length === 0) return [];

  const byId = new Set(catalog.map((d) => d.id));
  const byCode = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const d of catalog) {
    byCode.set(d.code.trim().toUpperCase(), d.id);
    byName.set(normalizeLabel(d.name), d.id);
  }

  const matched: string[] = [];
  const seen = new Set<string>();
  for (const entry of targetEntries) {
    const id =
      (entry.disciplineId && byId.has(entry.disciplineId) ? entry.disciplineId : undefined) ??
      (entry.disciplineCode ? byCode.get(entry.disciplineCode.trim().toUpperCase()) : undefined) ??
      byName.get(normalizeLabel(entry.disciplineName));
    if (id && !seen.has(id)) {
      seen.add(id);
      matched.push(id);
    }
  }
  return matched;
}

export function serializeTrackedIds(ids: readonly string[]): string {
  return JSON.stringify(parseTrackedIds(JSON.stringify(ids)));
}
