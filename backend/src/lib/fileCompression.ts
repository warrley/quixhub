import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

const COMPRESSIBLE_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const COMPRESSIBLE_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_DIMENSION = 2000;
const MAX_IMAGE_INPUT_PIXELS = 40_000_000;
const WEBP_QUALITY = 82;

const PDF_COMPRESSION_MIN_BYTES = 1_000_000; // 1 MB — smaller text PDFs are already tightly compressed
const PDF_COMPRESSION_TIMEOUT_MS = 20_000;

export interface CompressFileInput {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

export interface CompressedFileResult {
  fileName: string;
  mimeType: string;
  fileKind: string | null;
  buffer: Buffer;
  compressed: boolean;
  originalBytes: number;
  finalBytes: number;
}

function replaceExtension(fileName: string, newExt: string): string {
  const ext = path.extname(fileName);
  const base = ext ? fileName.slice(0, -ext.length) : fileName;
  return `${base || 'arquivo'}${newExt}`;
}

async function compressImage(input: CompressFileInput): Promise<CompressedFileResult> {
  const originalBytes = input.buffer.length;
  try {
    const output = await sharp(input.buffer, { limitInputPixels: MAX_IMAGE_INPUT_PIXELS })
      .rotate() // Apply EXIF orientation so phone camera exam photos stay upright
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();

    if (output.length < originalBytes) {
      return {
        fileName: replaceExtension(input.fileName, '.webp'),
        mimeType: 'image/webp',
        fileKind: 'WEBP',
        buffer: output,
        compressed: true,
        originalBytes,
        finalBytes: output.length,
      };
    }
  } catch (err) {
    console.warn(
      '[fileCompression] image compression skipped:',
      err instanceof Error ? err.message : err,
    );
  }

  return {
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileKind: null,
    buffer: input.buffer,
    compressed: false,
    originalBytes,
    finalBytes: originalBytes,
  };
}

async function compressLargePdf(input: CompressFileInput): Promise<CompressedFileResult> {
  const originalBytes = input.buffer.length;
  if (originalBytes < PDF_COMPRESSION_MIN_BYTES) {
    return {
      fileName: input.fileName,
      mimeType: input.mimeType,
      fileKind: null,
      buffer: input.buffer,
      compressed: false,
      originalBytes,
      finalBytes: originalBytes,
    };
  }

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'quixhub-pdf-'));
  const inPath = path.join(tmpDir, 'in.pdf');
  const outPath = path.join(tmpDir, 'out.pdf');

  try {
    await writeFile(inPath, input.buffer);
    await execFileAsync(
      'gs',
      [
        '-sDEVICE=pdfwrite',
        '-dCompatibilityLevel=1.4',
        '-dPDFSETTINGS=/ebook',
        '-dNOPAUSE',
        '-dQUIET',
        '-dBATCH',
        '-dSAFER',
        `-sOutputFile=${outPath}`,
        inPath,
      ],
      { timeout: PDF_COMPRESSION_TIMEOUT_MS },
    );

    const output = await readFile(outPath);
    const hasPdfHeader = output.subarray(0, 5).toString('ascii') === '%PDF-';
    // Only keep compressed PDF if it meaningfully saves space (>= 5% smaller)
    if (hasPdfHeader && output.length > 0 && output.length < originalBytes * 0.95) {
      return {
        fileName: input.fileName,
        mimeType: 'application/pdf',
        fileKind: 'PDF',
        buffer: output,
        compressed: true,
        originalBytes,
        finalBytes: output.length,
      };
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') {
      console.warn(
        '[fileCompression] PDF compression skipped:',
        err instanceof Error ? err.message : err,
      );
    }
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }

  return {
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileKind: null,
    buffer: input.buffer,
    compressed: false,
    originalBytes,
    finalBytes: originalBytes,
  };
}

export async function compressUploadedFile(input: CompressFileInput): Promise<CompressedFileResult> {
  const ext = path.extname(input.fileName).toLowerCase();

  if (COMPRESSIBLE_IMAGE_EXTS.has(ext) || COMPRESSIBLE_IMAGE_MIMES.has(input.mimeType.toLowerCase())) {
    return compressImage(input);
  }

  if (ext === '.pdf' || input.mimeType.toLowerCase() === 'application/pdf') {
    return compressLargePdf(input);
  }

  return {
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileKind: null,
    buffer: input.buffer,
    compressed: false,
    originalBytes: input.buffer.length,
    finalBytes: input.buffer.length,
  };
}
