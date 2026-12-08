import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';

// Local-disk storage for now (no S3/MinIO dependency) — swap this file for an
// S3-backed implementation later if/when that's actually needed; nothing
// outside this module knows how materials are stored.
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? './uploads');

function sanitizeFileName(fileName: string) {
  const base = path.posix.basename(fileName.replace(/\\/g, '/')).trim();
  const safe = base.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
  return safe.slice(0, 120) || 'arquivo';
}

export function buildObjectKey(disciplineId: string, fileName: string) {
  return path.posix.join('materials', disciplineId, `${randomUUID()}-${sanitizeFileName(fileName)}`);
}

export function resolveStoragePath(storageKey: string) {
  const resolved = path.resolve(UPLOAD_DIR, storageKey);
  if (!resolved.startsWith(UPLOAD_DIR)) throw new Error('Invalid storage key');
  return resolved;
}

export async function ensureUploadDir(storageKey: string) {
  const dir = path.dirname(resolveStoragePath(storageKey));
  await mkdir(dir, { recursive: true });
}

export async function deleteStoredFile(storageKey: string) {
  try {
    await unlink(resolveStoragePath(storageKey));
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') {
      throw err;
    }
  }
}

export { UPLOAD_DIR };
