import { Product } from '../types/store';
import { toMs } from '../lib/format';

const OVERLAY_STORAGE_KEY = 'bf_serverless_products_overlay_v1';

interface ProductOverlayState {
  upserted: Record<string, Product>;
  patches: Record<string, Partial<Product>>;
  deletedIds: string[];
}

let memoryState: ProductOverlayState | null = null;

function emptyState(): ProductOverlayState {
  return { upserted: {}, patches: {}, deletedIds: [] };
}

function readOverlay(): ProductOverlayState {
  if (memoryState) return memoryState;
  try {
    const raw = localStorage.getItem(OVERLAY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProductOverlayState>;
      memoryState = {
        upserted: parsed.upserted && typeof parsed.upserted === 'object' ? parsed.upserted : {},
        patches: parsed.patches && typeof parsed.patches === 'object' ? parsed.patches : {},
        deletedIds: Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
      };
      return memoryState;
    }
  } catch {
    // Ignore storage read errors in strict private contexts
  }
  memoryState = emptyState();
  return memoryState;
}

function writeOverlay(state: ProductOverlayState): void {
  memoryState = state;
  try {
    localStorage.setItem(OVERLAY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded (e.g., many inline images) — keep in-memory state active
  }
}

export function overlayUpsertProduct(product: Product): void {
  const state = readOverlay();
  const next: ProductOverlayState = {
    upserted: { ...state.upserted, [product.id]: product },
    patches: { ...state.patches },
    deletedIds: state.deletedIds.filter((id) => id !== product.id),
  };
  delete next.patches[product.id];
  writeOverlay(next);
}

export function overlayPatchProduct(productId: string, patch: Partial<Product>): void {
  const state = readOverlay();
  if (state.upserted[productId]) {
    writeOverlay({
      ...state,
      upserted: {
        ...state.upserted,
        [productId]: { ...state.upserted[productId], ...patch },
      },
    });
    return;
  }
  writeOverlay({
    ...state,
    patches: {
      ...state.patches,
      [productId]: { ...(state.patches[productId] || {}), ...patch },
    },
  });
}

export function overlayDeleteProduct(productId: string): void {
  const state = readOverlay();
  const nextUpserted = { ...state.upserted };
  const nextPatches = { ...state.patches };
  delete nextUpserted[productId];
  delete nextPatches[productId];
  const deletedSet = new Set(state.deletedIds);
  deletedSet.add(productId);
  writeOverlay({
    upserted: nextUpserted,
    patches: nextPatches,
    deletedIds: Array.from(deletedSet),
  });
}

export function mergeProductsWithOverlay(
  baseProducts: Product[],
  options: { onlyPublished?: boolean } = {},
): Product[] {
  const state = readOverlay();
  const deletedSet = new Set(state.deletedIds);
  const byId = new Map<string, Product>();

  for (const prod of baseProducts) {
    if (!prod?.id || deletedSet.has(prod.id)) continue;
    const patch = state.patches[prod.id];
    byId.set(prod.id, patch ? { ...prod, ...patch } : prod);
  }

  for (const prod of Object.values(state.upserted)) {
    if (!prod?.id || deletedSet.has(prod.id)) continue;
    const patch = state.patches[prod.id];
    byId.set(prod.id, patch ? { ...prod, ...patch } : prod);
  }

  const list = Array.from(byId.values());
  const filtered = options.onlyPublished ? list.filter((p) => p.published) : list;
  return filtered.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
}
