/**
 * Client-side image compression via HTML5 <canvas>.
 * Re-encoding strips EXIF metadata (including GPS coordinates) and keeps
 * encrypted attachments well within serverless body size limits.
 */

export const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_COMPRESSED_BYTES = 950 * 1024; // ~950 KB target ceiling
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_DIMENSION = 1280;

/**
 * @param {File} file
 * @returns {Promise<{ bytes: Uint8Array, mimeType: string, width: number, height: number, originalSize: number, compressedSize: number, previewUrl: string }>}
 */
export async function compressImage(file) {
  if (!file || !ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('UNSUPPORTED_IMAGE_TYPE');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('IMAGE_TOO_LARGE');
  }

  const bitmap = await loadImageBitmap(file);
  const { width, height } = fitInsideBox(bitmap.width, bitmap.height, MAX_DIMENSION);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('CANVAS_UNAVAILABLE');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === 'function') {
    bitmap.close();
  }

  // Try WebP first, fall back to JPEG if browser lacks WebP encoding
  const preferredMime = supportsWebpEncode(canvas) ? 'image/webp' : 'image/jpeg';
  let quality = 0.8;
  let blob = await canvasToBlob(canvas, preferredMime, quality);

  // Progressively lower quality if still above ceiling
  while (blob.size > MAX_COMPRESSED_BYTES && quality > 0.42) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, preferredMime, quality);
  }

  // If still oversized, scale dimensions down further
  if (blob.size > MAX_COMPRESSED_BYTES) {
    const scaled = fitInsideBox(width, height, 880);
    canvas.width = scaled.width;
    canvas.height = scaled.height;
    const sctx = canvas.getContext('2d');
    const source = await loadImageBitmap(blob);
    sctx.drawImage(source, 0, 0, scaled.width, scaled.height);
    if (typeof source.close === 'function') {
      source.close();
    }
    blob = await canvasToBlob(canvas, preferredMime, 0.72);
  }

  if (blob.size > MAX_COMPRESSED_BYTES) {
    throw new Error('IMAGE_COMPRESS_LIMIT');
  }

  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const previewUrl = URL.createObjectURL(blob);

  return {
    bytes,
    mimeType: blob.type || preferredMime,
    width: canvas.width,
    height: canvas.height,
    originalSize: file.size,
    compressedSize: bytes.length,
    previewUrl,
  };
}

export function formatBytes(bytes, locale = 'en') {
  if (bytes < 1024) {
    return `${new Intl.NumberFormat(locale).format(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(bytes / 1024)} KB`;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(bytes / (1024 * 1024))} MB`;
}

function fitInsideBox(w, h, maxDim) {
  if (w <= maxDim && h <= maxDim) {
    return { width: w, height: h };
  }
  const ratio = Math.min(maxDim / w, maxDim / h);
  return {
    width: Math.max(1, Math.round(w * ratio)),
    height: Math.max(1, Math.round(h * ratio)),
  };
}

function supportsWebpEncode(canvas) {
  try {
    return canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    return false;
  }
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('IMAGE_ENCODE_FAILED'));
        else resolve(blob);
      },
      mimeType,
      quality,
    );
  });
}

async function loadImageBitmap(source) {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(source);
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(source);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('IMAGE_LOAD_FAILED'));
    };
    img.src = url;
  });
}
