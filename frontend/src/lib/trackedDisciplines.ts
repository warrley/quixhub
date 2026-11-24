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

export function serializeTrackedIds(ids: readonly string[]): string {
  return JSON.stringify(parseTrackedIds(JSON.stringify(ids)));
}
