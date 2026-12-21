export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_RAW_FILE_BYTES = 15 * 1024 * 1024; // 15 MB raw input (mobile cameras)
export const MAX_SERVER_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB decoded (matches server.ts)
export const MAX_INLINE_DATA_URL_LEN = 1_200_000; // ~900 KB decoded raster image

export const SAFE_RASTER_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isValidRasterDataUrl(value: string): boolean {
  const s = value.trim();
  return s.length > 0 && s.length <= MAX_INLINE_DATA_URL_LEN && SAFE_RASTER_DATA_URL_REGEX.test(s);
}

function estimateBase64Bytes(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return 0;
  const b64 = dataUrl.slice(idx + 1);
  return Math.floor((b64.length * 3) / 4);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Erro ao ler o ficheiro selecionado.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível processar esta imagem.'));
    img.src = src;
  });
}

function encodeCanvas(
  img: HTMLImageElement,
  maxDimension: number,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): string {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error('Dimensões de imagem inválidas.');
  }
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível preparar a imagem para envio.');
  }
  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas.toDataURL(mimeType, quality);
}

function pickPreferredOutputMime(originalMime: string): 'image/webp' | 'image/jpeg' {
  // Prefer JPEG for maximum cross-browser compatibility (older Safari / mobile WebViews),
  // while allowing WebP when the browser supports it and the input is already WebP.
  if (originalMime === 'image/webp') {
    try {
      const probe = document.createElement('canvas').toDataURL('image/webp');
      if (probe.startsWith('data:image/webp')) return 'image/webp';
    } catch {
      // Fallback to JPEG
    }
  }
  return 'image/jpeg';
}

export async function prepareImageForUpload(file: File): Promise<string> {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    throw new Error('Formato inválido. Escolha uma fotografia JPG, PNG ou WebP.');
  }
  if (file.size === 0) {
    throw new Error('O ficheiro selecionado está vazio.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('A fotografia deve ter no máximo 15 MB.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined') {
    return rawDataUrl;
  }

  // Keep already-compact valid PNGs (preserves transparency cleanly)
  if (
    mime === 'image/png' &&
    SAFE_RASTER_DATA_URL_REGEX.test(rawDataUrl) &&
    rawDataUrl.length <= 380_000
  ) {
    return rawDataUrl;
  }

  const img = await loadImage(rawDataUrl);
  const outputMime = pickPreferredOutputMime(mime);

  // Progressive compression passes so smartphone photos become fast, crisp, and
  // fit safely within both Express /uploads and serverless/inline storage limits.
  const passes: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1280, quality: 0.82 },
    { maxDim: 1120, quality: 0.76 },
    { maxDim: 960, quality: 0.7 },
    { maxDim: 800, quality: 0.62 },
  ];

  let candidate = rawDataUrl;
  for (const pass of passes) {
    const encoded = encodeCanvas(img, pass.maxDim, outputMime, pass.quality);
    if (SAFE_RASTER_DATA_URL_REGEX.test(encoded)) {
      candidate = encoded;
      if (encoded.length <= 520_000) {
        return encoded;
      }
    }
  }

  if (
    SAFE_RASTER_DATA_URL_REGEX.test(candidate) &&
    estimateBase64Bytes(candidate) <= MAX_SERVER_UPLOAD_BYTES
  ) {
    return candidate;
  }

  throw new Error('Não foi possível comprimir a fotografia para um tamanho seguro. Tente outra imagem.');
}
