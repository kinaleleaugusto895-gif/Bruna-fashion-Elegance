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
import { auth } from '../lib/firebase';
import { isValidRasterDataUrl } from '../lib/imageUpload';
import {
  fetchUserOrders,
  lookupOrderStatus,
  placeOrder,
  sendContactMessage,
  subscribeNewsletter,
} from './storeApi';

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

export async function fetchCatalogApi(): Promise<{ categories: Category[]; products: Product[] }> {
  try {
    const data = await requestJson<{ categories: Category[]; products: Product[] }>('/api/store/catalog', {
      cache: 'no-store',
    });
    if (data && Array.isArray(data.categories) && Array.isArray(data.products)) {
      return data;
    }
    throw new Error('Formato de catálogo inválido.');
  } catch (err) {
    const snap = await fetchPublicSnapshot();
    if (snap) {
      return { categories: snap.categories, products: snap.products };
    }
    throw err;
  }
}

export async function fetchProductByIdApi(productId: string): Promise<Product | null> {
  try {
    const prod = await requestJson<Product>(`/api/store/products/${encodeURIComponent(productId)}`);
    if (prod && prod.id) return prod;
    return null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    const snap = await fetchPublicSnapshot();
    if (snap) {
      return snap.products.find((p) => p.id === productId) || null;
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
}

export async function fetchAdminOverviewApi(token: string): Promise<AdminOverviewData> {
  return requestJson<AdminOverviewData>('/api/admin/overview', { token, cache: 'no-store' });
}

export async function uploadProductImageApi(
  token: string,
  dataUrl: string,
): Promise<{ url: string; storage?: 'server' | 'inline' }> {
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

export async function saveProductApi(
  token: string,
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<Product> {
  if (product.id) {
    return requestJson<Product>(`/api/admin/products/${encodeURIComponent(product.id)}`, {
      method: 'PUT',
      token,
      body: JSON.stringify(product),
    });
  }
  return requestJson<Product>('/api/admin/products', {
    method: 'POST',
    token,
    body: JSON.stringify(product),
  });
}

export async function toggleProductPublishedApi(
  token: string,
  productId: string,
  published: boolean,
): Promise<Product> {
  return requestJson<Product>(
    `/api/admin/products/${encodeURIComponent(productId)}/publish`,
    {
      method: 'PATCH',
      token,
      body: JSON.stringify({ published }),
    },
  );
}

export async function adjustProductStockApi(
  token: string,
  productId: string,
  variantStocks: Record<string, number>,
  stock?: number,
): Promise<Product> {
  return requestJson<Product>(
    `/api/admin/products/${encodeURIComponent(productId)}/stock`,
    {
      method: 'PATCH',
      token,
      body: JSON.stringify({ variantStocks, stock }),
    },
  );
}

export async function deleteProductApi(token: string, productId: string): Promise<void> {
  await requestJson<{ ok: boolean }>(
    `/api/admin/products/${encodeURIComponent(productId)}`,
    {
      method: 'DELETE',
      token,
    },
  );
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
