import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CartItem,
  Category,
  ContactMessage,
  NewsletterSubscriber,
  Order,
  OrderItem,
  OrderLookup,
  OrderStatus,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/store';
import { DEFAULT_STORE_SETTINGS } from '../lib/constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  generateOrderNumber,
  generateRequestId,
  slugify,
  toMs,
  variantKey,
} from '../lib/format';
import { INITIAL_CATEGORIES, INITIAL_PRODUCTS } from '../lib/seedData';
import { clampStr, FIELD_LIMITS } from '../lib/validation';

// ---------- Categories ----------
export async function fetchCategories(includeInactive = false): Promise<Category[]> {
  const path = 'categories';
  try {
    const q = includeInactive
      ? query(collection(db, path), orderBy('sortOrder', 'asc'), limit(50))
      : query(collection(db, path), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
    return list.sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCategory(
  category: Omit<Category, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const id = category.id || `cat_${slugify(category.name).replace(/-/g, '_') || Date.now()}`;
  const ref = doc(db, 'categories', id);
  try {
    const snap = await getDoc(ref);
    const payload = {
      name: clampStr(category.name, FIELD_LIMITS.categoryName.max),
      slug: slugify(category.slug || category.name),
      iconKey: clampStr(category.iconKey || 'dress', 40),
      description: clampStr(category.description || '', 240),
      sortOrder: Math.max(0, Math.min(1000, Math.round(Number(category.sortOrder) || 0))),
      active: Boolean(category.active),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${categoryId}`);
  }
}

// ---------- Products ----------
export async function fetchProducts(includeUnpublished = false): Promise<Product[]> {
  const path = 'products';
  try {
    const q = includeUnpublished
      ? query(collection(db, path), limit(150))
      : query(collection(db, path), where('published', '==', true), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const path = `products/${productId}`;
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<string> {
  const id =
    product.id ||
    `prod_${slugify(product.reference || product.name).replace(/-/g, '_')}_${Date.now().toString(36)}`;
  const ref = doc(db, 'products', id);
  try {
    const existing = await getDoc(ref);
    const cleanedVariantStocks: Record<string, number> = {};
    let totalStock = 0;
    for (const [k, v] of Object.entries(product.variantStocks || {})) {
      const qty = Math.max(0, Math.round(Number(v) || 0));
      cleanedVariantStocks[k] = qty;
      totalStock += qty;
    }
    const finalStock =
      Object.keys(cleanedVariantStocks).length > 0
        ? totalStock
        : Math.max(0, Math.round(Number(product.stock) || 0));

    const promo =
      product.promoPrice !== undefined &&
      product.promoPrice !== null &&
      Number(product.promoPrice) > 0 &&
      Number(product.promoPrice) < Number(product.price)
        ? Math.round(Number(product.promoPrice))
        : null;

    const safeSlug = slugify(product.slug || product.name);
    const normalizedRef = clampStr(product.reference || 'BF-001', FIELD_LIMITS.reference.max).toUpperCase();
    const safeRef = normalizedRef.length >= 2 ? normalizedRef : 'BF-001';
    const rawName = clampStr(product.name, FIELD_LIMITS.productName.max);
    const safeDesc = clampStr(product.description || '', FIELD_LIMITS.description.max);
    const rawThreshold =
      product.lowStockThreshold !== undefined && product.lowStockThreshold !== null
        ? Math.round(Number(product.lowStockThreshold))
        : 4;

    const payload = {
      name: rawName,
      slug: safeSlug.length >= 2 ? safeSlug : slugify(safeRef) || 'produto',
      reference: safeRef,
      description: safeDesc,
      categoryId: product.categoryId,
      categoryName: clampStr(product.categoryName || 'Coleção', 60),
      price: Math.max(0, Math.round(Number(product.price) || 0)),
      promoPrice: promo,
      images: (product.images || []).filter(Boolean).slice(0, 8),
      sizes: (product.sizes || []).filter(Boolean).slice(0, 15),
      colors: (product.colors || []).slice(0, 15),
      variantStocks: cleanedVariantStocks,
      stock: finalStock,
      lowStockThreshold: Math.max(0, Math.min(1000, Number.isFinite(rawThreshold) ? rawThreshold : 4)),
      published: Boolean(product.published),
      featured: Boolean(product.featured),
      isNew: Boolean(product.isNew),
      soldCount: Math.max(0, Math.round(Number(product.soldCount) || 0)),
      updatedAt: serverTimestamp(),
    };

    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
  }
}

export async function toggleProductPublished(product: Product, published: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'products', product.id), {
      published,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function adjustProductStock(
  product: Product,
  newVariantStocks: Record<string, number>,
  manualStock?: number,
): Promise<void> {
  const cleaned: Record<string, number> = {};
  let sum = 0;
  for (const [k, v] of Object.entries(newVariantStocks)) {
    const qty = Math.max(0, Math.round(Number(v) || 0));
    cleaned[k] = qty;
    sum += qty;
  }
  const finalStock =
    typeof manualStock === 'number' && Object.keys(cleaned).length === 0
      ? Math.max(0, Math.round(manualStock))
      : sum;
  try {
    await updateDoc(doc(db, 'products', product.id), {
      variantStocks: cleaned,
      stock: finalStock,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `products/${productId}`);
  }
}

// Explicit Admin-triggered initial catalog setup (<= 12 docs in one batch, zero fake orders/clients)
export async function initializeStarterCatalog(): Promise<{ categories: number; products: number }> {
  try {
    const batch = writeBatch(db);
    for (const cat of INITIAL_CATEGORIES) {
      batch.set(
        doc(db, 'categories', cat.id),
        { ...cat, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        { merge: true },
      );
    }
    for (const prod of INITIAL_PRODUCTS) {
      batch.set(
        doc(db, 'products', prod.id),
        { ...prod, createdAt: serverTimestamp(), updatedAt: serverTimestamp() },
        { merge: true },
      );
    }
    await batch.commit();
    return { categories: INITIAL_CATEGORIES.length, products: INITIAL_PRODUCTS.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'starter-catalog');
  }
}

// ---------- User Profile ----------
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function upsertUserProfile(
  uid: string,
  data: Partial<Omit<UserProfile, 'uid' | 'role' | 'createdAt' | 'updatedAt'>> & {
    fullName: string;
    email: string;
  },
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    const safePhoto = clampStr(data.photoURL ?? '', 600);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      await updateDoc(ref, {
        fullName: clampStr(data.fullName, FIELD_LIMITS.fullName.max),
        phone: clampStr(data.phone ?? existing.phone ?? '', FIELD_LIMITS.phone.max),
        whatsapp: clampStr(data.whatsapp ?? existing.whatsapp ?? '', FIELD_LIMITS.whatsapp.max),
        photoURL: safePhoto || clampStr(existing.photoURL ?? '', 600),
        province: clampStr(data.province ?? existing.province ?? '', FIELD_LIMITS.province.max),
        municipality: clampStr(data.municipality ?? existing.municipality ?? '', FIELD_LIMITS.municipality.max),
        neighborhood: clampStr(data.neighborhood ?? existing.neighborhood ?? '', FIELD_LIMITS.neighborhood.max),
        address: clampStr(data.address ?? existing.address ?? '', FIELD_LIMITS.address.max),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        role: 'customer',
        fullName: clampStr(data.fullName, FIELD_LIMITS.fullName.max),
        email: clampStr(data.email || '', FIELD_LIMITS.email.max),
        phone: clampStr(data.phone ?? '', FIELD_LIMITS.phone.max),
        whatsapp: clampStr(data.whatsapp ?? '', FIELD_LIMITS.whatsapp.max),
        photoURL: safePhoto,
        province: clampStr(data.province ?? '', FIELD_LIMITS.province.max),
        municipality: clampStr(data.municipality ?? '', FIELD_LIMITS.municipality.max),
        neighborhood: clampStr(data.neighborhood ?? '', FIELD_LIMITS.neighborhood.max),
        address: clampStr(data.address ?? '', FIELD_LIMITS.address.max),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function fetchAllCustomers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

// ---------- Favorites ----------
export async function fetchFavorites(uid: string): Promise<string[]> {
  const path = `users/${uid}/favorites`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => d.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function setFavorite(uid: string, productId: string, active: boolean): Promise<void> {
  const path = `users/${uid}/favorites/${productId}`;
  try {
    if (active) {
      await setDoc(doc(db, path), { productId, createdAt: serverTimestamp() });
    } else {
      await deleteDoc(doc(db, path));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------- Cart Sync ----------
export async function fetchUserCart(uid: string): Promise<CartItem[]> {
  const path = `users/${uid}/cart`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({
      itemId: d.id,
      ...(d.data() as Omit<CartItem, 'itemId'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertUserCartItem(uid: string, item: CartItem): Promise<void> {
  const path = `users/${uid}/cart/${item.itemId}`;
  try {
    await setDoc(doc(db, path), {
      productId: item.productId,
      productName: clampStr(item.productName, 160),
      reference: clampStr(item.reference || '', 64),
      imageUrl: clampStr(item.imageUrl || '', 500),
      size: clampStr(item.size, 32),
      color: clampStr(item.color, 48),
      quantity: Math.max(1, Math.min(50, Math.round(item.quantity))),
      unitPrice: Math.max(0, Math.round(item.unitPrice)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserCartItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/cart/${itemId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearUserCart(uid: string): Promise<void> {
  const path = `users/${uid}/cart`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------- Orders ----------
export interface CreateOrderPayload {
  clientRequestId?: string;
  userId?: string | null;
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
  fallbackProducts?: Product[];
}

export async function placeOrder(payload: CreateOrderPayload): Promise<{
  orderId: string;
  orderNumber: string;
  total: number;
  stockDeducted: boolean;
}> {
  const orderId = payload.clientRequestId || generateRequestId();
  const orderNumber = generateOrderNumber();
  const isGuest = !payload.userId;

  const orderItems: OrderItem[] = payload.items.slice(0, 30).map((it) => ({
    productId: it.productId,
    productName: clampStr(it.productName, 160),
    reference: clampStr(it.reference, 64),
    imageUrl: clampStr(it.imageUrl, 500),
    size: clampStr(it.size, 32),
    color: clampStr(it.color, 48),
    quantity: Math.max(1, Math.min(50, Math.round(it.quantity))),
    unitPrice: Math.max(0, Math.round(it.unitPrice)),
    lineTotal: Math.max(0, Math.round(it.unitPrice) * Math.max(1, Math.min(50, Math.round(it.quantity)))),
  }));

  const totalCount = orderItems.reduce((acc, it) => acc + it.quantity, 0);
  const paymentMethod = clampStr(payload.paymentMethod || '', 60);
  const nowIso = new Date().toISOString();

  // Helper to resolve authoritative prices/stock from Firestore docs or verified fallback snapshot
  const buildFromFallbackCatalog = (): { verifiedItems: OrderItem[]; verifiedSubtotal: number } => {
    const fallbackMap = new Map<string, Product>(
      (payload.fallbackProducts || []).map((p) => [p.id, p]),
    );
    let subtotal = 0;
    const verified: OrderItem[] = [];
    for (const it of orderItems) {
      const prod = fallbackMap.get(it.productId);
      if (prod) {
        if (!prod.published || prod.stock <= 0) {
          throw new Error(`O produto "${prod.name}" encontra-se esgotado.`);
        }
        const unitPrice =
          typeof prod.promoPrice === 'number' && prod.promoPrice > 0 && prod.promoPrice < prod.price
            ? prod.promoPrice
            : prod.price;
        const lineTotal = unitPrice * it.quantity;
        subtotal += lineTotal;
        verified.push({
          ...it,
          productName: clampStr(prod.name, 160),
          reference: clampStr(prod.reference, 64),
          unitPrice,
          lineTotal,
        });
      } else {
        subtotal += it.lineTotal;
        verified.push(it);
      }
    }
    return { verifiedItems: verified, verifiedSubtotal: subtotal };
  };

  try {
    // Check if products exist in Firestore so we can atomically decrement stock when mirrored
    const uniqueProductIds = Array.from(new Set(orderItems.map((it) => it.productId)));
    const prodExistence = await Promise.all(
      uniqueProductIds.map((id) => getDoc(doc(db, 'products', id)).catch(() => null)),
    );
    const allProductsInFirestore =
      prodExistence.length > 0 && prodExistence.every((s) => s !== null && s.exists());

    if (!isGuest && payload.userId && allProductsInFirestore) {
      // Authenticated checkout with mirrored Firestore catalog: atomic transaction
      const result = await runTransaction(db, async (tx) => {
        const existingOrderRef = doc(db, 'orders', orderId);
        const existingOrder = await tx.get(existingOrderRef);
        if (existingOrder.exists()) {
          const data = existingOrder.data() as Order;
          return {
            orderId,
            orderNumber: data.orderNumber,
            total: data.total,
            stockDeducted: data.stockDeducted,
          };
        }

        const byProduct = new Map<string, OrderItem[]>();
        for (const it of orderItems) {
          const list = byProduct.get(it.productId) || [];
          list.push(it);
          byProduct.set(it.productId, list);
        }

        const productSnaps = new Map<string, Product>();
        for (const prodId of byProduct.keys()) {
          const pSnap = await tx.get(doc(db, 'products', prodId));
          if (!pSnap.exists()) {
            throw new Error(`O produto selecionado já não se encontra disponível no catálogo.`);
          }
          productSnaps.set(prodId, { id: pSnap.id, ...(pSnap.data() as Omit<Product, 'id'>) });
        }

        const verifiedItems: OrderItem[] = [];
        let verifiedSubtotal = 0;

        for (const [prodId, itemsForProd] of byProduct.entries()) {
          const prod = productSnaps.get(prodId)!;
          if (!prod.published) {
            throw new Error(`O produto "${prod.name}" está temporariamente indisponível.`);
          }
          const unitPrice =
            typeof prod.promoPrice === 'number' && prod.promoPrice > 0 && prod.promoPrice < prod.price
              ? prod.promoPrice
              : prod.price;

          const newVariantStocks = { ...(prod.variantStocks || {}) };
          let qtyDelta = 0;

          for (const it of itemsForProd) {
            const vKey = variantKey(it.size, it.color);
            const hasVariantMap = Object.keys(newVariantStocks).length > 0;
            if (hasVariantMap && vKey in newVariantStocks) {
              if (newVariantStocks[vKey] < it.quantity) {
                throw new Error(
                  `Stock insuficiente para "${prod.name}" (${it.size} / ${it.color}). Disponível: ${newVariantStocks[vKey]}.`,
                );
              }
              newVariantStocks[vKey] = newVariantStocks[vKey] - it.quantity;
            }
            qtyDelta += it.quantity;

            const lineTotal = unitPrice * it.quantity;
            verifiedSubtotal += lineTotal;
            verifiedItems.push({
              ...it,
              productName: prod.name,
              reference: prod.reference,
              unitPrice,
              lineTotal,
            });
          }

          if (prod.stock < qtyDelta) {
            throw new Error(`Stock insuficiente para "${prod.name}". Disponível: ${prod.stock}.`);
          }

          tx.update(doc(db, 'products', prodId), {
            variantStocks: newVariantStocks,
            stock: prod.stock - qtyDelta,
            soldCount: (prod.soldCount || 0) + qtyDelta,
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(existingOrderRef, {
          orderNumber,
          clientRequestId: orderId,
          userId: payload.userId,
          isGuest: false,
          customerName: clampStr(payload.customerName, FIELD_LIMITS.fullName.max),
          phone: clampStr(payload.phone, FIELD_LIMITS.phone.max),
          whatsapp: clampStr(payload.whatsapp || payload.phone, FIELD_LIMITS.whatsapp.max),
          province: clampStr(payload.province, FIELD_LIMITS.province.max),
          municipality: clampStr(payload.municipality, FIELD_LIMITS.municipality.max),
          neighborhood: clampStr(payload.neighborhood, FIELD_LIMITS.neighborhood.max),
          address: clampStr(payload.address, FIELD_LIMITS.address.max),
          notes: clampStr(payload.notes || '', FIELD_LIMITS.notes.max),
          internalNotes: '',
          paymentMethod,
          items: verifiedItems,
          subtotal: verifiedSubtotal,
          total: verifiedSubtotal,
          status: 'Recebida',
          stockDeducted: true,
          statusHistory: [{ status: 'Recebida', at: nowIso, note: 'Encomenda registada com sucesso.' }],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'orderLookups', orderNumber), {
          orderNumber,
          status: 'Recebida',
          itemCount: totalCount,
          total: verifiedSubtotal,
          province: clampStr(payload.province, FIELD_LIMITS.province.max),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        return { orderId, orderNumber, total: verifiedSubtotal, stockDeducted: true };
      });
      return result;
    }

    // Guest checkout or catalog not yet mirrored into Firestore: save order + PII-free lookup directly to Firestore
    let verifiedItems: OrderItem[] = [];
    let verifiedSubtotal = 0;

    if (allProductsInFirestore) {
      const byProduct = new Map<string, number>();
      for (const it of orderItems) {
        byProduct.set(it.productId, (byProduct.get(it.productId) || 0) + it.quantity);
      }
      for (const it of orderItems) {
        const pSnap = prodExistence[uniqueProductIds.indexOf(it.productId)];
        if (!pSnap || !pSnap.exists()) {
          throw new Error(`O produto "${it.productName}" já não está disponível.`);
        }
        const prod = pSnap.data() as Product;
        if (!prod.published || prod.stock < (byProduct.get(it.productId) || 0)) {
          throw new Error(`Stock insuficiente para "${prod.name}". Disponível: ${prod.stock}.`);
        }
        const vKey = variantKey(it.size, it.color);
        if (prod.variantStocks && vKey in prod.variantStocks && prod.variantStocks[vKey] < it.quantity) {
          throw new Error(`Stock insuficiente para "${prod.name}" (${it.size} / ${it.color}).`);
        }
        const unitPrice =
          typeof prod.promoPrice === 'number' && prod.promoPrice > 0 && prod.promoPrice < prod.price
            ? prod.promoPrice
            : prod.price;
        const lineTotal = unitPrice * it.quantity;
        verifiedSubtotal += lineTotal;
        verifiedItems.push({ ...it, unitPrice, lineTotal, reference: prod.reference, productName: prod.name });
      }
    } else {
      const fallback = buildFromFallbackCatalog();
      verifiedItems = fallback.verifiedItems;
      verifiedSubtotal = fallback.verifiedSubtotal;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      orderNumber,
      clientRequestId: orderId,
      userId: !isGuest && payload.userId ? payload.userId : null,
      isGuest: true,
      customerName: clampStr(payload.customerName, FIELD_LIMITS.fullName.max),
      phone: clampStr(payload.phone, FIELD_LIMITS.phone.max),
      whatsapp: clampStr(payload.whatsapp || payload.phone, FIELD_LIMITS.whatsapp.max),
      province: clampStr(payload.province, FIELD_LIMITS.province.max),
      municipality: clampStr(payload.municipality, FIELD_LIMITS.municipality.max),
      neighborhood: clampStr(payload.neighborhood, FIELD_LIMITS.neighborhood.max),
      address: clampStr(payload.address, FIELD_LIMITS.address.max),
      notes: clampStr(payload.notes || '', FIELD_LIMITS.notes.max),
      internalNotes: '',
      paymentMethod,
      items: verifiedItems,
      subtotal: verifiedSubtotal,
      total: verifiedSubtotal,
      status: 'Recebida',
      stockDeducted: false,
      statusHistory: [
        {
          status: 'Recebida',
          at: nowIso,
          note: isGuest ? 'Encomenda de visitante registada.' : 'Encomenda registada com sucesso.',
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'orderLookups', orderNumber), {
      orderNumber,
      status: 'Recebida',
      itemCount: totalCount,
      total: verifiedSubtotal,
      province: clampStr(payload.province, FIELD_LIMITS.province.max),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return { orderId, orderNumber, total: verifiedSubtotal, stockDeducted: false };
  } catch (err) {
    if (err instanceof Error && !err.message.toLowerCase().includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
  }
}

export async function lookupOrderStatus(orderNumber: string): Promise<OrderLookup | null> {
  const normalized = orderNumber.trim().toUpperCase();
  try {
    const snap = await getDoc(doc(db, 'orderLookups', normalized));
    if (!snap.exists()) return null;
    return snap.data() as OrderLookup;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `orderLookups/${normalized}`);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrders(): Promise<Order[]> {
  try {
    const q = query(collection(db, 'orders'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }))
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function adminUpdateOrderStatus(
  order: Order,
  newStatus: OrderStatus,
  internalNotes: string,
  deductStockNow = false,
): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'orders', order.id);
      const oSnap = await tx.get(orderRef);
      if (!oSnap.exists()) throw new Error('Encomenda não encontrada.');
      const current = oSnap.data() as Order;

      let stockDeducted = current.stockDeducted;
      if (deductStockNow && !current.stockDeducted) {
        for (const it of current.items) {
          const pRef = doc(db, 'products', it.productId);
          const pSnap = await tx.get(pRef);
          if (!pSnap.exists()) continue;
          const prod = pSnap.data() as Product;
          const newVariants = { ...(prod.variantStocks || {}) };
          const vKey = variantKey(it.size, it.color);
          if (vKey in newVariants) {
            newVariants[vKey] = Math.max(0, newVariants[vKey] - it.quantity);
          }
          const newStock = Math.max(0, prod.stock - it.quantity);
          tx.update(pRef, {
            variantStocks: newVariants,
            stock: newStock,
            soldCount: (prod.soldCount || 0) + it.quantity,
            updatedAt: serverTimestamp(),
          });
        }
        stockDeducted = true;
      }

      const history = [...(current.statusHistory || [])];
      if (newStatus !== current.status) {
        history.push({ status: newStatus, at: new Date().toISOString() });
      }
      const trimmedHistory = history.slice(-20);

      tx.update(orderRef, {
        status: newStatus,
        internalNotes: clampStr(internalNotes, FIELD_LIMITS.notes.max),
        stockDeducted,
        statusHistory: trimmedHistory,
        updatedAt: serverTimestamp(),
      });

      const lookupRef = doc(db, 'orderLookups', current.orderNumber);
      const lSnap = await tx.get(lookupRef);
      if (lSnap.exists()) {
        tx.update(lookupRef, {
          status: newStatus,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    if (err instanceof Error && !err.message.toLowerCase().includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
  }
}

// ---------- Store Settings ----------
export async function fetchStoreSettings(): Promise<StoreSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    const remote = snap.data() as Partial<StoreSettings>;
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

export async function saveStoreSettings(settings: Omit<StoreSettings, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'store'), {
      storeName: clampStr(settings.storeName || DEFAULT_STORE_SETTINGS.storeName, 100),
      tagline: clampStr(settings.tagline || '', 160),
      phone: clampStr(settings.phone || '', 40),
      whatsapp: clampStr(settings.whatsapp || '', 40),
      email: clampStr(settings.email || '', 160),
      address: clampStr(settings.address || '', 260),
      city: clampStr(settings.city || '', 100),
      openingHours: clampStr(settings.openingHours || '', 200),
      instagramUrl: clampStr(settings.instagramUrl || '', 240),
      facebookUrl: clampStr(settings.facebookUrl || '', 240),
      tiktokUrl: clampStr(settings.tiktokUrl || '', 240),
      youtubeUrl: clampStr(settings.youtubeUrl || '', 240),
      aboutTitle: clampStr(settings.aboutTitle || '', 160),
      aboutText: clampStr(settings.aboutText || '', 2000),
      deliveryNote: clampStr(settings.deliveryNote || '', 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/store');
  }
}

// ---------- Messages & Newsletter ----------
export async function sendContactMessage(msg: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
}): Promise<void> {
  const id = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await setDoc(doc(db, 'messages', id), {
      name: clampStr(msg.name, FIELD_LIMITS.fullName.max),
      email: clampStr(msg.email, FIELD_LIMITS.email.max),
      phone: clampStr(msg.phone || '', FIELD_LIMITS.phone.max),
      subject: clampStr(msg.subject || '', 120),
      message: clampStr(msg.message, FIELD_LIMITS.message.max),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `messages/${id}`);
  }
}

export async function fetchContactMessages(): Promise<ContactMessage[]> {
  try {
    const snap = await getDocs(query(collection(db, 'messages'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ContactMessage, 'id'>) }))
      .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }
}

export async function markMessageRead(msg: ContactMessage, read: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', msg.id), {
      read,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `messages/${msg.id}`);
  }
}

export async function subscribeNewsletter(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const id = `sub_${normalized.replace(/[^a-z0-9]/g, '_').slice(0, 90)}`;
  try {
    await setDoc(doc(db, 'subscribers', id), {
      email: clampStr(normalized, FIELD_LIMITS.email.max),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `subscribers/${id}`);
  }
}

export async function fetchSubscribers(): Promise<NewsletterSubscriber[]> {
  try {
    const snap = await getDocs(query(collection(db, 'subscribers'), limit(200)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsletterSubscriber, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscribers');
  }
}
