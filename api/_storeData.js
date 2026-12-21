import fs from 'node:fs';
import path from 'node:path';

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_DATA_IMAGE_URL_LEN = 1_200_000;

export function readStaticStore() {
  const empty = {
    categories: [],
    products: [],
    orders: [],
    customers: [],
    messages: [],
    subscribers: [],
    settings: {},
  };
  try {
    const storePath = path.resolve(process.cwd(), 'data', 'store.json');
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        return { ...empty, ...parsed };
      }
    }
  } catch {
    // Fallback to empty defaults if snapshot cannot be read
  }
  return empty;
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function clamp(val, max) {
  return String(val ?? '').trim().slice(0, max);
}

export function safeImageUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (s.startsWith('/src/assets/') || s.startsWith('/assets/') || s.startsWith('/uploads/')) {
    return s.slice(0, 500);
  }
  if (s.length <= MAX_DATA_IMAGE_URL_LEN && SAFE_DATA_IMAGE_REGEX.test(s)) {
    return s;
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeProductPayload(body, categories, existing, forcedId) {
  const now = new Date().toISOString();
  const name = clamp(body?.name ?? existing?.name, 160);
  if (name.length < 2) {
    throw new Error('Indique o nome do produto.');
  }

  const reference = clamp(body?.reference || existing?.reference || 'BF-001', 64).toUpperCase();
  const categoryId = clamp(body?.categoryId || existing?.categoryId, 128);
  const category = (categories || []).find((c) => c.id === categoryId);
  const categoryName = category?.name || clamp(body?.categoryName || existing?.categoryName || '', 60);
  if (!categoryId || !categoryName) {
    throw new Error('Selecione uma categoria válida.');
  }

  const price = Math.max(0, Math.round(Number(body?.price ?? existing?.price ?? 0) || 0));
  const rawPromo = body?.promoPrice;
  const promoNum =
    rawPromo !== null && rawPromo !== undefined && rawPromo !== ''
      ? Math.round(Number(rawPromo))
      : null;
  const promoPrice = promoNum && promoNum > 0 && promoNum < price ? promoNum : null;

  const images = Array.isArray(body?.images)
    ? body.images.map((u) => safeImageUrl(u)).filter(Boolean).slice(0, 8)
    : Array.isArray(existing?.images)
      ? existing.images
      : [];

  const sizes = Array.isArray(body?.sizes)
    ? body.sizes.map((s) => clamp(s, 32)).filter(Boolean).slice(0, 15)
    : Array.isArray(existing?.sizes)
      ? existing.sizes
      : ['Único'];

  const colors = Array.isArray(body?.colors)
    ? body.colors
        .map((c) => {
          const cName = clamp(c?.name, 48);
          const hex = /^#[0-9a-fA-F]{6}$/.test(String(c?.hex || '')) ? String(c.hex) : '#D4AF6A';
          return cName ? { name: cName, hex } : null;
        })
        .filter(Boolean)
        .slice(0, 15)
    : Array.isArray(existing?.colors)
      ? existing.colors
      : [{ name: 'Padrão', hex: '#D4AF6A' }];

  const rawVariants =
    body?.variantStocks && typeof body.variantStocks === 'object' ? body.variantStocks : {};
  const variantStocks = {};
  let totalStock = 0;
  for (const [k, v] of Object.entries(rawVariants)) {
    const qty = Math.max(0, Math.round(Number(v) || 0));
    variantStocks[clamp(k, 80)] = qty;
    totalStock += qty;
  }
  const stock =
    Object.keys(variantStocks).length > 0
      ? totalStock
      : Math.max(0, Math.round(Number(body?.stock ?? existing?.stock ?? 0) || 0));

  const id =
    existing?.id ||
    forcedId ||
    clamp(body?.id, 128) ||
    `prod_${slugify(reference || name).replace(/-/g, '_')}_${Date.now().toString(36)}`;

  return {
    id,
    name,
    slug: slugify(body?.slug || name),
    reference,
    description: clamp(body?.description ?? existing?.description ?? '', 2000),
    categoryId,
    categoryName,
    price,
    promoPrice,
    images,
    sizes: sizes.length > 0 ? sizes : ['Único'],
    colors: colors.length > 0 ? colors : [{ name: 'Padrão', hex: '#D4AF6A' }],
    variantStocks,
    stock,
    lowStockThreshold: Math.max(
      0,
      Math.min(1000, Math.round(Number(body?.lowStockThreshold ?? existing?.lowStockThreshold ?? 4) || 0)),
    ),
    published: body?.published !== undefined ? Boolean(body.published) : (existing?.published ?? true),
    featured: body?.featured !== undefined ? Boolean(body.featured) : (existing?.featured ?? false),
    isNew: body?.isNew !== undefined ? Boolean(body.isNew) : (existing?.isNew ?? false),
    soldCount: Math.max(0, Math.round(Number(existing?.soldCount ?? body?.soldCount ?? 0) || 0)),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}
