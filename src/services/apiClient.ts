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

  const res = await fetch(url, {
    ...rest,
    headers: finalHeaders,
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : undefined;
    const message =
      (obj && typeof obj.error === 'string' && obj.error) ||
      'Ocorreu um erro ao comunicar com o servidor.';
    throw new ApiError(message, res.status, obj);
  }

  return parsed as T;
}

// ---------- Public Storefront API ----------
export async function fetchStoreSettingsApi(): Promise<StoreSettings> {
  try {
    const remote = await requestJson<Partial<StoreSettings>>('/api/store/settings');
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
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function fetchCatalogApi(): Promise<{ categories: Category[]; products: Product[] }> {
  return requestJson<{ categories: Category[]; products: Product[] }>('/api/store/catalog');
}

export async function fetchProductByIdApi(productId: string): Promise<Product | null> {
  try {
    return await requestJson<Product>(`/api/store/products/${encodeURIComponent(productId)}`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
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
  items: CartItem[];
}

export async function placeOrderApi(
  payload: PlaceOrderApiPayload,
  idToken?: string | null,
): Promise<{
  orderId: string;
  orderNumber: string;
  total: number;
  stockDeducted: boolean;
}> {
  return requestJson('/api/store/orders', {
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
      items: payload.items.map((it) => ({
        productId: it.productId,
        size: it.size,
        color: it.color,
        quantity: it.quantity,
      })),
    }),
  });
}

export async function lookupOrderStatusApi(orderNumber: string): Promise<OrderLookup | null> {
  const normalized = orderNumber.trim().toUpperCase();
  try {
    return await requestJson<OrderLookup>(
      `/api/store/orders/lookup/${encodeURIComponent(normalized)}`,
    );
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
      return null;
    }
    throw err;
  }
}

export async function fetchMyOrdersApi(idToken: string): Promise<Order[]> {
  return requestJson<Order[]>('/api/store/my-orders', {
    token: idToken,
  });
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
  await requestJson<{ ok: boolean }>('/api/store/messages', {
    method: 'POST',
    body: JSON.stringify(msg),
  });
}

export async function subscribeNewsletterApi(email: string): Promise<void> {
  await requestJson<{ ok: boolean }>('/api/store/subscribers', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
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
  return requestJson<AdminOverviewData>('/api/admin/overview', { token });
}

export async function uploadProductImageApi(
  token: string,
  dataUrl: string,
): Promise<{ url: string }> {
  return requestJson<{ url: string }>('/api/admin/upload', {
    method: 'POST',
    token,
    body: JSON.stringify({ dataUrl }),
  });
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
