import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { compressUploadedFile } from './fileCompression.js';
import { buildObjectKey, deleteStoredFile, ensureUploadDir, resolveStoragePath } from './storage.js';

describe('compressUploadedFile', () => {
  it('resizes oversized images and converts them to smaller WebP', async () => {
    const width = 2600;
    const height = 1800;
    // Generate realistic high-entropy photo-like RGB pixels so the PNG is multi-MB
    const raw = randomBytes(width * height * 3);
    const bigPng = await sharp(raw, { raw: { width, height, channels: 3 } })
      .png({ compressionLevel: 1 })
      .toBuffer();

    const result = await compressUploadedFile({
      fileName: 'prova-foto.png',
      mimeType: 'image/png',
      buffer: bigPng,
    });

    expect(result.compressed).toBe(true);
    expect(result.fileName).toBe('prova-foto.webp');
    expect(result.mimeType).toBe('image/webp');
    expect(result.fileKind).toBe('WEBP');
    expect(result.finalBytes).toBeLessThan(result.originalBytes);

    const meta = await sharp(result.buffer).metadata();
    expect(meta.format).toBe('webp');
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(2000);
  });

  it('gracefully keeps original bytes when an image buffer is invalid', async () => {
    const corrupt = Buffer.from('not a real png file');

    const result = await compressUploadedFile({
      fileName: 'quebrada.png',
      mimeType: 'image/png',
      buffer: corrupt,
    });

    expect(result.compressed).toBe(false);
    expect(result.fileName).toBe('quebrada.png');
    expect(result.buffer.equals(corrupt)).toBe(true);
  });

  it('leaves non-image, non-large-PDF files untouched', async () => {
    const code = Buffer.from('int main() { return 0; }\n');

    const result = await compressUploadedFile({
      fileName: 'arvore.c',
      mimeType: 'text/plain',
      buffer: code,
    });

    expect(result.compressed).toBe(false);
    expect(result.buffer.equals(code)).toBe(true);
  });
});

describe('deleteStoredFile', () => {
  it('deletes an existing stored file and ignores missing files', async () => {
    const key = buildObjectKey('test-cleanup', 'rejeitado.txt');
    await ensureUploadDir(key);
    await writeFile(resolveStoragePath(key), Buffer.from('temp'));

    await expect(deleteStoredFile(key)).resolves.toBeUndefined();
    // Second call (already deleted -> ENOENT) should not throw
    await expect(deleteStoredFile(key)).resolves.toBeUndefined();
  });
});
