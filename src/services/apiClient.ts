import {
  CartItem,
  Category,
  ContactMessage,
  NewsletterSubscriber,
  Order,
  OrderLookup,
  OrderStatus,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/store';
import { DEFAULT_STORE_SETTINGS } from '../lib/constants';
import { ADMIN_EMAIL, auth } from '../lib/firebase';
import { isValidRasterDataUrl } from '../lib/imageUpload';
import {
  deleteProduct as deleteFirestoreProduct,
  fetchProductById as fetchFirestoreProductById,
  fetchProducts as fetchFirestoreProducts,
  fetchUserOrders,
  lookupOrderStatus,
  placeOrder,
  saveProduct as saveFirestoreProduct,
  sendContactMessage,
  subscribeNewsletter,
} from './storeApi';
import {
  mergeProductsWithOverlay,
  overlayDeleteProduct,
  overlayPatchProduct,
  overlayUpsertProduct,
} from './productOverlay';
import { toMs } from '../lib/format';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

function resolveApiUrl(url: string): string {
  if (!API_BASE_URL || /^https?:\/\//i.test(url)) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? url : `/${url}`}`;
}

export function isApiUnavailableError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.status === 404 || err.status === 405 || err.status === 502 || err.status === 503 || err.status === 0;
  }
  return err instanceof TypeError;
}

export class ApiError extends Error {
  status: number;
  data?: Record<string, unknown>;

  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const { token, headers, ...rest } = options;
  const finalHeaders: Record<string, string> = {
    ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
    ...(headers as Record<string, string> | undefined),
  };
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(resolveApiUrl(url), {
      ...rest,
      headers: finalHeaders,
    });
  } catch {
    throw new ApiError('Não foi possível ligar ao servidor. Verifique a ligação ou tente novamente.', 0);
  }

  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  let parsed: unknown = null;
  let validJson = false;
  if (text) {
    try {
      parsed = JSON.parse(text);
      validJson = true;
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : undefined;
    if (obj && typeof obj.error === 'string' && obj.error) {
      throw new ApiError(obj.error, res.status, obj);
    }
    if (res.status === 404 || res.status === 405 || contentType.includes('text/html')) {
      throw new ApiError('API indisponível neste ambiente.', res.status === 405 ? 405 : 503, obj);
    }
    throw new ApiError('Ocorreu um erro ao comunicar com o servidor.', res.status, obj);
  }

  // Static hosts like Vercel may return index.html with HTTP 200 for /api/* routes.
  if (text && !validJson && contentType.includes('text/html')) {
    throw new ApiError('API indisponível neste ambiente.', 503);
  }

  if (text && !validJson) {
    throw new ApiError('Resposta inválida do servidor.', 502);
  }

  return parsed as T;
}

interface PublicCatalogSnapshot {
  categories: Category[];
  products: Product[];
  settings?: Partial<StoreSettings>;
}

let cachedSnapshotPromise: Promise<PublicCatalogSnapshot | null> | null = null;

async function fetchPublicSnapshot(): Promise<PublicCatalogSnapshot | null> {
  if (!cachedSnapshotPromise) {
    cachedSnapshotPromise = fetch('/catalog-snapshot.json', { cache: 'no-cache' })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as Partial<PublicCatalogSnapshot>;
        if (!Array.isArray(data.categories) || !Array.isArray(data.products)) return null;
        return {
          categories: data.categories,
          products: data.products,
          settings: data.settings,
        };
      })
      .catch(() => null);
  }
  return cachedSnapshotPromise;
}

// ---------- Public Storefront API ----------
export async function fetchStoreSettingsApi(): Promise<StoreSettings> {
  try {
    const remote = await requestJson<Partial<StoreSettings>>('/api/store/settings', {
      cache: 'no-store',
    });
    return {
      ...DEFAULT_STORE_SETTINGS,
      ...remote,
      email: remote.email || DEFAULT_STORE_SETTINGS.email,
      whatsapp: remote.whatsapp || DEFAULT_STORE_SETTINGS.whatsapp,
      instagramUrl: remote.instagramUrl || DEFAULT_STORE_SETTINGS.instagramUrl,
      facebookUrl: remote.facebookUrl || DEFAULT_STORE_SETTINGS.facebookUrl,
      tiktokUrl: remote.tiktokUrl || DEFAULT_STORE_SETTINGS.tiktokUrl,
    };
  } catch {
    const snap = await fetchPublicSnapshot();
    const remote = snap?.settings || {};
    return {
      ...DEFAULT_STORE_SETTINGS,
      ...remote,
      email: remote.email || DEFAULT_STORE_SETTINGS.email,
      whatsapp: remote.whatsapp || DEFAULT_STORE_SETTINGS.whatsapp,
      instagramUrl: remote.instagramUrl || DEFAULT_STORE_SETTINGS.instagramUrl,
      facebookUrl: remote.facebookUrl || DEFAULT_STORE_SETTINGS.facebookUrl,
      tiktokUrl: remote.tiktokUrl || DEFAULT_STORE_SETTINGS.tiktokUrl,
    };
  }
}

export function isFirebaseAdminSignedIn(): boolean {
  const u = auth.currentUser;
  return Boolean(u && u.emailVerified && u.email === ADMIN_EMAIL);
}

async function fetchFirestoreCatalogProducts(includeUnpublished: boolean): Promise<Product[]> {
  try {
    return await fetchFirestoreProducts(includeUnpublished);
  } catch {
    return [];
  }
}

function mergeBaseAndFirestore(
  baseProducts: Product[],
  firestoreProducts: Product[],
  options: { onlyPublished?: boolean } = {},
): Product[] {
  const byId = new Map<string, Product>();
  for (const p of baseProducts) {
    if (p?.id) byId.set(p.id, p);
  }
  // Firestore always wins for shared live state across Dev, Shared, and Vercel links.
  for (const p of firestoreProducts) {
    if (p?.id) byId.set(p.id, p);
  }
  const merged = mergeProductsWithOverlay(Array.from(byId.values()), options);
  return merged.sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
}

export async function fetchCatalogApi(): Promise<{ categories: Category[]; products: Product[] }> {
  try {
    const [data, fsProducts] = await Promise.all([
      requestJson<{
        categories: Category[];
        products: Product[];
        serverlessReadOnly?: boolean;
      }>('/api/store/catalog', {
        cache: 'no-store',
      }),
      fetchFirestoreCatalogProducts(false),
    ]);
    if (data && Array.isArray(data.categories) && Array.isArray(data.products)) {
      return {
        categories: data.categories,
        products: mergeBaseAndFirestore(data.products, fsProducts, { onlyPublished: true }),
      };
    }
    throw new Error('Formato de catálogo inválido.');
  } catch (err) {
    const [snap, fsProducts] = await Promise.all([
      fetchPublicSnapshot(),
      fetchFirestoreCatalogProducts(false),
    ]);
    if (snap || fsProducts.length > 0) {
      return {
        categories: snap?.categories || [],
        products: mergeBaseAndFirestore(snap?.products || [], fsProducts, {
          onlyPublished: true,
        }),
      };
    }
    throw err;
  }
}

export async function fetchProductByIdApi(productId: string): Promise<Product | null> {
  // Check live Firestore first so edits & newly published items resolve identically on every link
  try {
    const live = await fetchFirestoreProductById(productId);
    if (live) return live.published ? live : null;
  } catch {
    // Continue to API / snapshot fallback
  }
  try {
    const prod = await requestJson<Product>(`/api/store/products/${encodeURIComponent(productId)}`, {
      cache: 'no-store',
    });
    if (prod && prod.id) return prod;
    return null;
  } catch (err) {
    const merged = mergeProductsWithOverlay([], { onlyPublished: true }).find(
      (p) => p.id === productId,
    );
    if (merged) return merged;
    if (err instanceof ApiError && err.status === 404) return null;
    const snap = await fetchPublicSnapshot();
    if (snap) {
      return (
        mergeProductsWithOverlay(snap.products, { onlyPublished: true }).find(
          (p) => p.id === productId,
        ) || null
      );
    }
    throw err;
  }
}

export interface PlaceOrderApiPayload {
  clientRequestId?: string;
  customerName: string;
  phone: string;
  whatsapp?: string;
  province: string;
  municipality: string;
  neighborhood: string;
  address: string;
  notes?: string;
  paymentMethod?: string;
  items: CartItem[];
}

export async function placeOrderApi(
  payload: PlaceOrderApiPayload,
  idToken?: string | null,
  userId?: string | null,
): Promise<{
  orderId: string;
  orderNumber: string;
  total: number;
  stockDeducted: boolean;
}> {
  try {
    return await requestJson('/api/store/orders', {
      method: 'POST',
      token: idToken || undefined,
      body: JSON.stringify({
        clientRequestId: payload.clientRequestId,
        customerName: payload.customerName,
        phone: payload.phone,
        whatsapp: payload.whatsapp,
        province: payload.province,
        municipality: payload.municipality,
        neighborhood: payload.neighborhood,
        address: payload.address,
        notes: payload.notes,
        paymentMethod: payload.paymentMethod,
        items: payload.items.map((it) => ({
          productId: it.productId,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
        })),
      }),
    });
  } catch (err) {
    if (!isApiUnavailableError(err)) {
      throw err;
    }
    // Static host fallback (Vercel): persist order directly in real Firebase Firestore
    const snap = await fetchPublicSnapshot();
    return placeOrder({
      clientRequestId: payload.clientRequestId,
      userId: userId ?? auth.currentUser?.uid ?? null,
      customerName: payload.customerName,
      phone: payload.phone,
      whatsapp: payload.whatsapp,
      province: payload.province,
      municipality: payload.municipality,
      neighborhood: payload.neighborhood,
      address: payload.address,
      notes: payload.notes,
      paymentMethod: payload.paymentMethod,
      items: payload.items,
      fallbackProducts: snap?.products || [],
    });
  }
}

export async function lookupOrderStatusApi(orderNumber: string): Promise<OrderLookup | null> {
  const normalized = orderNumber.trim().toUpperCase();
  try {
    return await requestJson<OrderLookup>(
      `/api/store/orders/lookup/${encodeURIComponent(normalized)}`,
    );
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
      // On static Vercel hosts 404 could mean route doesn't exist — still try Firestore lookup
      return lookupOrderStatus(normalized).catch(() => null);
    }
    if (isApiUnavailableError(err)) {
      return lookupOrderStatus(normalized);
    }
    throw err;
  }
}

export async function fetchMyOrdersApi(idToken: string): Promise<Order[]> {
  try {
    return await requestJson<Order[]>('/api/store/my-orders', {
      token: idToken,
      cache: 'no-store',
    });
  } catch (err) {
    if (isApiUnavailableError(err) && auth.currentUser?.uid) {
      return fetchUserOrders(auth.currentUser.uid);
    }
    throw err;
  }
}

export async function syncCustomerProfileApi(
  profile: Partial<UserProfile>,
  idToken: string,
): Promise<void> {
  await requestJson<{ ok: boolean }>('/api/store/customer-sync', {
    method: 'POST',
    token: idToken,
    body: JSON.stringify({
      fullName: profile.fullName || '',
      email: profile.email || '',
      phone: profile.phone || '',
      whatsapp: profile.whatsapp || '',
      photoURL: profile.photoURL || '',
      province: profile.province || '',
      municipality: profile.municipality || '',
      neighborhood: profile.neighborhood || '',
      address: profile.address || '',
    }),
  });
}

export async function sendContactMessageApi(msg: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}): Promise<void> {
  try {
    await requestJson<{ ok: boolean }>('/api/store/messages', {
      method: 'POST',
      body: JSON.stringify(msg),
    });
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    await sendContactMessage(msg);
  }
}

export async function subscribeNewsletterApi(email: string): Promise<void> {
  try {
    await requestJson<{ ok: boolean }>('/api/store/subscribers', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    await subscribeNewsletter(email);
  }
}

// ---------- Admin Auth API (phone + password only; Bearer token in memory) ----------
export interface AdminStatusResponse {
  needsSetup: boolean;
  configuredViaEnv: boolean;
  authenticated: boolean;
}

export async function fetchAdminStatusApi(token?: string | null): Promise<AdminStatusResponse> {
  return requestJson<AdminStatusResponse>('/api/admin/status', {
    token: token || undefined,
    cache: 'no-store',
  });
}

export async function setupAdminCredentialsApi(
  phone: string,
  password: string,
): Promise<{ token: string }> {
  return requestJson<{ token: string }>('/api/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
  });
}

export async function loginAdminCredentialsApi(
  phone: string,
  password: string,
): Promise<{ token: string }> {
  return requestJson<{ token: string }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
  });
}

export async function logoutAdminSessionApi(token: string): Promise<void> {
  await requestJson<{ ok: boolean }>('/api/admin/logout', {
    method: 'POST',
    token,
  }).catch(() => {});
}

// ---------- Protected Admin Data API ----------
export interface AdminOverviewData {
  categories: Category[];
  products: Product[];
  orders: Order[];
  customers: UserProfile[];
  messages: ContactMessage[];
  subscribers: NewsletterSubscriber[];
  settings: StoreSettings;
  serverlessReadOnly?: boolean;
}

export async function fetchAdminOverviewApi(token: string): Promise<AdminOverviewData> {
  const [data, fsProducts] = await Promise.all([
    requestJson<AdminOverviewData>('/api/admin/overview', {
      token,
      cache: 'no-store',
    }),
    fetchFirestoreCatalogProducts(isFirebaseAdminSignedIn()),
  ]);
  return {
    ...data,
    products: mergeBaseAndFirestore(data.products || [], fsProducts),
  };
}

export async function uploadProductImageApi(
  token: string,
  dataUrl: string,
): Promise<{ url: string; storage?: 'server' | 'inline' }> {
  // When global Firestore sync is active, keep the compact compressed data URL
  // directly so images load identically across Dev, Shared, Vercel, and mobile
  // instead of pointing to a single container's local /uploads/ disk path.
  if (isFirebaseAdminSignedIn() && isValidRasterDataUrl(dataUrl)) {
    return { url: dataUrl, storage: 'inline' };
  }
  try {
    return await requestJson<{ url: string; storage?: 'server' | 'inline' }>('/api/admin/upload', {
      method: 'POST',
      token,
      body: JSON.stringify({ dataUrl }),
    });
  } catch (err) {
    if (!isApiUnavailableError(err)) {
      throw err;
    }
    if (!isValidRasterDataUrl(dataUrl)) {
      throw new Error('Formato ou tamanho de imagem inválido para este ambiente. Use JPG, PNG ou WebP mais leve.');
    }
    return { url: dataUrl, storage: 'inline' };
  }
}

export type SavedProductResult = Product & { syncedGlobal?: boolean };
type EphemeralProductResponse = Product & { ephemeral?: boolean; partial?: boolean };

const MAX_FIRESTORE_PRODUCT_BYTES = 900_000;

async function writeProductToFirestoreStrict(product: Product): Promise<string> {
  const estimatedSize = JSON.stringify(product).length;
  if (estimatedSize > MAX_FIRESTORE_PRODUCT_BYTES) {
    throw new Error(
      'As fotografias deste produto são demasiado pesadas para sincronização global (máx. ~850 KB no total). Remova uma foto ou escolha imagens mais leves.',
    );
  }
  return saveFirestoreProduct(product);
}

export async function syncProductToFirestoreApi(product: Product): Promise<void> {
  if (!isFirebaseAdminSignedIn()) {
    throw new Error('Inicie sessão com a conta Google administradora para ativar a sincronização global.');
  }
  await writeProductToFirestoreStrict(product);
}

function buildLocalFallbackProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Product {
  const now = new Date().toISOString();
  return {
    ...product,
    id:
      product.id ||
      `prod_${(product.reference || product.slug || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36)}`,
    createdAt: now,
    updatedAt: now,
  };
}

export async function saveProductApi(
  token: string,
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<SavedProductResult> {
  let saved: Product;
  try {
    const res = product.id
      ? await requestJson<EphemeralProductResponse>(
          `/api/admin/products/${encodeURIComponent(product.id)}`,
          {
            method: 'PUT',
            token,
            body: JSON.stringify(product),
          },
        )
      : await requestJson<EphemeralProductResponse>('/api/admin/products', {
          method: 'POST',
          token,
          body: JSON.stringify(product),
        });
    if (res.ephemeral) {
      const { ephemeral: _e, partial: _p, ...cleanProduct } = res;
      saved = cleanProduct;
      overlayUpsertProduct(cleanProduct);
    } else {
      saved = res;
    }
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    saved = buildLocalFallbackProduct(product);
    overlayUpsertProduct(saved);
  }

  if (isFirebaseAdminSignedIn()) {
    await writeProductToFirestoreStrict(saved);
    return { ...saved, syncedGlobal: true };
  }
  return { ...saved, syncedGlobal: false };
}

export async function toggleProductPublishedApi(
  token: string,
  productId: string,
  published: boolean,
  currentProduct?: Product,
): Promise<SavedProductResult> {
  let updated: Product;
  try {
    const res = await requestJson<EphemeralProductResponse>(
      `/api/admin/products/${encodeURIComponent(productId)}/publish`,
      {
        method: 'PATCH',
        token,
        body: JSON.stringify({ published }),
      },
    );
    if (res.ephemeral) {
      const { ephemeral: _e, partial, ...clean } = res;
      if (partial) {
        overlayPatchProduct(productId, { published, updatedAt: clean.updatedAt });
        updated = currentProduct
          ? { ...currentProduct, published, updatedAt: clean.updatedAt }
          : (clean as Product);
      } else {
        overlayUpsertProduct(clean);
        updated = clean;
      }
    } else {
      updated = res;
    }
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    const now = new Date().toISOString();
    overlayPatchProduct(productId, { published, updatedAt: now });
    updated = currentProduct
      ? { ...currentProduct, published, updatedAt: now }
      : ({ id: productId, published, updatedAt: now } as Product);
  }

  if (isFirebaseAdminSignedIn() && updated.name) {
    await writeProductToFirestoreStrict(updated);
    return { ...updated, syncedGlobal: true };
  }
  return { ...updated, syncedGlobal: false };
}

export async function adjustProductStockApi(
  token: string,
  productId: string,
  variantStocks: Record<string, number>,
  stock?: number,
  currentProduct?: Product,
): Promise<SavedProductResult> {
  let updated: Product;
  try {
    const res = await requestJson<EphemeralProductResponse>(
      `/api/admin/products/${encodeURIComponent(productId)}/stock`,
      {
        method: 'PATCH',
        token,
        body: JSON.stringify({ variantStocks, stock }),
      },
    );
    if (res.ephemeral) {
      const { ephemeral: _e, partial, ...clean } = res;
      if (partial) {
        overlayPatchProduct(productId, {
          variantStocks: clean.variantStocks,
          stock: clean.stock,
          updatedAt: clean.updatedAt,
        });
        updated = currentProduct
          ? {
              ...currentProduct,
              variantStocks: clean.variantStocks,
              stock: clean.stock,
              updatedAt: clean.updatedAt,
            }
          : (clean as Product);
      } else {
        overlayUpsertProduct(clean);
        updated = clean;
      }
    } else {
      updated = res;
    }
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    const now = new Date().toISOString();
    const total =
      Object.keys(variantStocks).length > 0
        ? Object.values(variantStocks).reduce((acc, q) => acc + Math.max(0, Math.round(q)), 0)
        : Math.max(0, Math.round(stock ?? 0));
    overlayPatchProduct(productId, { variantStocks, stock: total, updatedAt: now });
    updated = currentProduct
      ? { ...currentProduct, variantStocks, stock: total, updatedAt: now }
      : ({ id: productId, variantStocks, stock: total, updatedAt: now } as Product);
  }

  if (isFirebaseAdminSignedIn() && updated.name) {
    await writeProductToFirestoreStrict(updated);
    return { ...updated, syncedGlobal: true };
  }
  return { ...updated, syncedGlobal: false };
}

export async function deleteProductApi(token: string, productId: string): Promise<void> {
  try {
    const res = await requestJson<{ ok: boolean; ephemeral?: boolean }>(
      `/api/admin/products/${encodeURIComponent(productId)}`,
      {
        method: 'DELETE',
        token,
      },
    );
    if (res?.ephemeral) {
      overlayDeleteProduct(productId);
    }
  } catch (err) {
    if (!isApiUnavailableError(err)) throw err;
    overlayDeleteProduct(productId);
  }

  if (isFirebaseAdminSignedIn()) {
    await deleteFirestoreProduct(productId);
  }
}

export async function saveCategoryApi(
  token: string,
  cat: Omit<Category, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<Category> {
  if (cat.id) {
    return requestJson<Category>(`/api/admin/categories/${encodeURIComponent(cat.id)}`, {
      method: 'PUT',
      token,
      body: JSON.stringify(cat),
    });
  }
  return requestJson<Category>('/api/admin/categories', {
    method: 'POST',
    token,
    body: JSON.stringify(cat),
  });
}

export async function deleteCategoryApi(token: string, categoryId: string): Promise<void> {
  await requestJson<{ ok: boolean }>(
    `/api/admin/categories/${encodeURIComponent(categoryId)}`,
    {
      method: 'DELETE',
      token,
    },
  );
}

export async function updateOrderApi(
  token: string,
  orderId: string,
  status: OrderStatus,
  internalNotes: string,
  deductStockNow = false,
): Promise<Order> {
  return requestJson<Order>(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ status, internalNotes, deductStockNow }),
  });
}

export async function markMessageReadApi(
  token: string,
  messageId: string,
  read: boolean,
): Promise<ContactMessage> {
  return requestJson<ContactMessage>(`/api/admin/messages/${encodeURIComponent(messageId)}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ read }),
  });
}

export async function saveSettingsApi(
  token: string,
  settings: Omit<StoreSettings, 'updatedAt'>,
): Promise<StoreSettings> {
  return requestJson<StoreSettings>('/api/admin/settings', {
    method: 'PUT',
    token,
    body: JSON.stringify(settings),
  });
}

export async function seedCatalogApi(
  token: string,
): Promise<{ categories: number; products: number }> {
  return requestJson<{ categories: number; products: number }>('/api/admin/seed', {
    method: 'POST',
    token,
  });
}
