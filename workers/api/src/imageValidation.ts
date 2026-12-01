/**
 * Binary Image Validation for /v1/scan (AUD-011).
 *
 * Decodes base64 safely without Node Buffer, verifies real magic bytes against
 * declared mimeType, enforces max decoded byte size (2 MiB), and extracts &
 * validates pixel dimensions directly from JPEG/PNG/WebP headers.
 */

export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MiB
export const MIN_IMAGE_DIMENSION = 16;
export const MAX_IMAGE_DIMENSION = 4096;

export interface ValidatedImageInfo {
  mimeType: AllowedImageMime;
  byteLength: number;
  width: number;
  height: number;
  cleanBase64: string;
}

export type ImageValidationResult =
  { ok: true; info: ValidatedImageInfo } | { ok: false; error: string };

function decodeBase64ToBytes(
  rawBase64: string,
  declaredMime: AllowedImageMime,
):
  | {
      bytes: Uint8Array;
      cleanBase64: string;
    }
  | { error: string } {
  let clean = rawBase64.trim();

  const dataUriMatch = clean.match(/^data:([^;]+);base64,(.*)$/is);
  if (dataUriMatch) {
    const uriMime = dataUriMatch[1]?.toLowerCase();
    if (uriMime !== declaredMime) {
      return { error: 'Data URI mimeType does not match declared mimeType' };
    }
    clean = dataUriMatch[2] ?? '';
  }

  clean = clean.replace(/\s+/g, '');
  if (clean.length < 16 || clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(clean)) {
    return { error: 'Malformed base64 image payload' };
  }

  // Compute exact decoded byte length before allocating buffer
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const estimatedBytes = (clean.length * 3) / 4 - padding;
  if (estimatedBytes > MAX_IMAGE_BYTES) {
    return { error: `Decoded image exceeds maximum allowed size (${MAX_IMAGE_BYTES} bytes)` };
  }

  try {
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { bytes, cleanBase64: clean };
  } catch {
    return { error: 'Failed to decode base64 image payload' };
  }
}

function readU16BE(b: Uint8Array, off: number): number {
  return ((b[off] ?? 0) << 8) | (b[off + 1] ?? 0);
}

function readU16LE(b: Uint8Array, off: number): number {
  return (b[off] ?? 0) | ((b[off + 1] ?? 0) << 8);
}

function readU24LE(b: Uint8Array, off: number): number {
  return (b[off] ?? 0) | ((b[off + 1] ?? 0) << 8) | ((b[off + 2] ?? 0) << 16);
}

function readU32BE(b: Uint8Array, off: number): number {
  return (
    (((b[off] ?? 0) << 24) |
      ((b[off + 1] ?? 0) << 16) |
      ((b[off + 2] ?? 0) << 8) |
      (b[off + 3] ?? 0)) >>>
    0
  );
}

function readU32LE(b: Uint8Array, off: number): number {
  return (
    ((b[off] ?? 0) |
      ((b[off + 1] ?? 0) << 8) |
      ((b[off + 2] ?? 0) << 16) |
      ((b[off + 3] ?? 0) << 24)) >>>
    0
  );
}

function asciiAt(b: Uint8Array, off: number, len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String.fromCharCode(b[off + i] ?? 0);
  }
  return out;
}

function detectPng(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 24) return null;
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    if (b[i] !== sig[i]) return null;
  }
  if (asciiAt(b, 12, 4) !== 'IHDR') return null;
  return {
    width: readU32BE(b, 16),
    height: readU32BE(b, 20),
  };
}

function detectJpeg(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 11) return null;
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;

  let i = 2;
  while (i + 3 < b.length) {
    if (b[i] !== 0xff) return null;
    while (i < b.length && b[i] === 0xff) i++;
    if (i >= b.length) break;

    const marker = b[i]!;
    i++;

    // Standalone markers (TEM, RST0-7, EOI)
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      continue;
    }

    if (i + 1 >= b.length) break;
    const segLen = readU16BE(b, i);
    if (segLen < 2 || i + segLen > b.length) return null;

    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      if (segLen < 7) return null;
      const height = readU16BE(b, i + 3);
      const width = readU16BE(b, i + 5);
      return { width, height };
    }

    i += segLen;
  }

  return null;
}

function detectWebp(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 30) return null;
  if (asciiAt(b, 0, 4) !== 'RIFF' || asciiAt(b, 8, 4) !== 'WEBP') return null;

  const chunk = asciiAt(b, 12, 4);
  if (chunk === 'VP8 ') {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    const width = readU16LE(b, 26) & 0x3fff;
    const height = readU16LE(b, 28) & 0x3fff;
    return { width, height };
  }
  if (chunk === 'VP8L') {
    if (b[20] !== 0x2f) return null;
    const bits = readU32LE(b, 21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  if (chunk === 'VP8X') {
    const width = readU24LE(b, 24) + 1;
    const height = readU24LE(b, 27) + 1;
    return { width, height };
  }

  return null;
}

/**
 * Validates decoded size, authenticates binary magic bytes matching `declaredMime`,
 * and checks pixel dimensions against bounds.
 */
export function validateScanImage(
  imageBase64: string,
  declaredMime: AllowedImageMime,
): ImageValidationResult {
  const decoded = decodeBase64ToBytes(imageBase64, declaredMime);
  if ('error' in decoded) {
    return { ok: false, error: decoded.error };
  }

  const { bytes, cleanBase64 } = decoded;
  if (bytes.byteLength < 12 || bytes.byteLength > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Decoded image size is out of allowed range' };
  }

  const actualMime: AllowedImageMime | null = detectPng(bytes)
    ? 'image/png'
    : detectJpeg(bytes)
      ? 'image/jpeg'
      : detectWebp(bytes)
        ? 'image/webp'
        : null;

  if (!actualMime) {
    return { ok: false, error: 'Unsupported or corrupted image format (invalid magic bytes)' };
  }

  if (actualMime !== declaredMime) {
    return {
      ok: false,
      error: `Image magic bytes (${actualMime}) do not match declared mimeType (${declaredMime})`,
    };
  }

  const dims =
    actualMime === 'image/png'
      ? detectPng(bytes)
      : actualMime === 'image/jpeg'
        ? detectJpeg(bytes)
        : detectWebp(bytes);

  if (!dims) {
    return { ok: false, error: 'Unable to parse image dimensions from header' };
  }

  if (
    dims.width < MIN_IMAGE_DIMENSION ||
    dims.height < MIN_IMAGE_DIMENSION ||
    dims.width > MAX_IMAGE_DIMENSION ||
    dims.height > MAX_IMAGE_DIMENSION
  ) {
    return {
      ok: false,
      error: `Image dimensions (${dims.width}x${dims.height}) are outside allowed bounds (${MIN_IMAGE_DIMENSION}..${MAX_IMAGE_DIMENSION})`,
    };
  }

  return {
    ok: true,
    info: {
      mimeType: actualMime,
      byteLength: bytes.byteLength,
      width: dims.width,
      height: dims.height,
      cleanBase64,
    },
  };
}
