import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  RecaptchaVerifier,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  CartItem,
  Category,
  Product,
  RouteView,
  StoreSettings,
  UserProfile,
} from '../types/store';
import { DEFAULT_STORE_SETTINGS } from '../lib/constants';
import { auth, testConnection } from '../lib/firebase';
import { makeCartItemId, variantKey } from '../lib/format';
import {
  fetchAdminStatusApi,
  fetchCatalogApi,
  fetchStoreSettingsApi,
  isApiUnavailableError,
  loginAdminCredentialsApi,
  logoutAdminSessionApi,
  setupAdminCredentialsApi,
  syncCustomerProfileApi,
} from '../services/apiClient';
import {
  clearUserCart,
  deleteUserCartItem,
  fetchFavorites,
  fetchUserCart,
  fetchUserProfile,
  setFavorite,
  upsertUserCartItem,
  upsertUserProfile,
} from '../services/storeApi';

const GUEST_CART_KEY = 'bf_guest_cart_v1';
const GUEST_FAVS_KEY = 'bf_guest_favs_v1';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface CatalogFilterPreset {
  categoryId?: string;
  onlyPromos?: boolean;
  onlyNew?: boolean;
  search?: string;
}

interface StoreContextValue {
  // Navigation
  route: RouteView;
  selectedProductId: string | null;
  lastOrderNumber: string | null;
  catalogPreset: CatalogFilterPreset;
  navigate: (route: RouteView, opts?: { productId?: string; orderNumber?: string; preset?: CatalogFilterPreset }) => void;

  // Customer Auth (Google / Email / Phone SMS for public shoppers only)
  user: User | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  authModalOpen: boolean;
  authModalTab: 'login' | 'register' | 'reset';
  openAuthModal: (tab?: 'login' | 'register' | 'reset') => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string, phone?: string) => Promise<void>;
  startPhoneSignIn: (phone: string, containerId: string) => Promise<void>;
  confirmPhoneCode: (code: string, fullName?: string) => Promise<void>;
  clearPhoneRecaptcha: () => void;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  // Admin Auth (STRICTLY phone + password, bearer token in memory ONLY)
  adminToken: string | null;
  isAdmin: boolean;
  adminStatusReady: boolean;
  adminNeedsSetup: boolean;
  adminConfiguredViaEnv: boolean;
  refreshAdminStatus: () => Promise<void>;
  setupAdmin: (phone: string, password: string) => Promise<void>;
  loginAdmin: (phone: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;

  // Data
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
  loadingCatalog: boolean;
  refreshCatalog: () => Promise<void>;
  refreshSettings: () => Promise<void>;

  // Cart
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (product: Product, size: string, color: string, quantity?: number) => Promise<boolean>;
  updateCartQuantity: (itemId: string, quantity: number) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  clearCart: () => Promise<void>;

  // Favorites
  favorites: string[];
  toggleFavorite: (productId: string) => Promise<void>;

  // Toasts
  toasts: ToastMessage[];
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: number) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function normalizePhoneE164(raw: string): string {
  const cleaned = raw.trim().replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    return `+${cleaned.slice(1).replace(/\D/g, '')}`;
  }
  if (cleaned.startsWith('00')) {
    return `+${cleaned.slice(2).replace(/\D/g, '')}`;
  }
  const digits = cleaned.replace(/\D/g, '');
  // Auto-format standard 9-digit Angolan mobile numbers (e.g. 923456789 -> +244923456789)
  if (digits.length === 9 && digits.startsWith('9')) {
    return `+244${digits}`;
  }
  if (digits.startsWith('244') && digits.length === 12) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<RouteView>('home');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [lastOrderNumber, setLastOrderNumber] = useState<string | null>(null);
  const [catalogPreset, setCatalogPreset] = useState<CatalogFilterPreset>({});

  // Customer Firebase auth
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register' | 'reset'>('login');
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const phoneConfirmationRef = useRef<ConfirmationResult | null>(null);
  const pendingPhoneRef = useRef<string>('');

  // Admin auth (strictly in-memory — never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminStatusReady, setAdminStatusReady] = useState(false);
  const [adminNeedsSetup, setAdminNeedsSetup] = useState(false);
  const [adminConfiguredViaEnv, setAdminConfiguredViaEnv] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => readLocalJson<CartItem[]>(GUEST_CART_KEY, []));
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => readLocalJson<string[]>(GUEST_FAVS_KEY, []));
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isAdmin = Boolean(adminToken);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback(
    (
      nextRoute: RouteView,
      opts?: { productId?: string; orderNumber?: string; preset?: CatalogFilterPreset },
    ) => {
      setRoute(nextRoute);
      if (opts?.productId !== undefined) setSelectedProductId(opts.productId);
      if (opts?.orderNumber !== undefined) setLastOrderNumber(opts.orderNumber);
      if (opts?.preset !== undefined) setCatalogPreset(opts.preset);
      else if (nextRoute !== 'catalog') setCatalogPreset({});
      window.scrollTo(0, 0);
      const hash =
        nextRoute === 'home'
          ? ''
          : nextRoute === 'product' && opts?.productId
            ? `#produto/${opts.productId}`
            : nextRoute === 'admin'
              ? '#admin'
              : `#${nextRoute}`;
      if (window.location.hash !== hash) {
        window.history.replaceState(null, '', hash || window.location.pathname);
      }
    },
    [],
  );

  // Restore hash route on boot
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash.startsWith('produto/')) {
      setSelectedProductId(hash.replace('produto/', ''));
      setRoute('product');
    } else if (
      ['catalog', 'cart', 'checkout', 'track-order', 'account', 'favorites', 'about', 'contacts', 'admin'].includes(
        hash,
      )
    ) {
      setRoute(hash as RouteView);
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    const data = await fetchStoreSettingsApi();
    setSettings(data);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const data = await fetchCatalogApi();
      setCategories(data.categories || []);
      setProducts(data.products || []);
    } catch (err) {
      console.error('Erro ao carregar catálogo:', err);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    try {
      let status;
      try {
        status = await fetchAdminStatusApi(adminToken);
      } catch (firstErr) {
        if (!isApiUnavailableError(firstErr)) throw firstErr;
        await new Promise((resolve) => window.setTimeout(resolve, 800));
        status = await fetchAdminStatusApi(adminToken);
      }
      setAdminNeedsSetup(status.needsSetup);
      setAdminConfiguredViaEnv(status.configuredViaEnv);
      if (adminToken && !status.authenticated) {
        setAdminToken(null);
      }
    } catch (err) {
      if (!isApiUnavailableError(err)) {
        console.error('Erro ao verificar estado administrativo:', err);
      }
    } finally {
      setAdminStatusReady(true);
    }
  }, [adminToken]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setUserProfile(null);
      return;
    }
    const profile = await fetchUserProfile(auth.currentUser.uid);
    setUserProfile(profile);
    if (profile) {
      try {
        const idToken = await auth.currentUser.getIdToken();
        await syncCustomerProfileApi(profile, idToken);
      } catch {
        // Non-blocking sync
      }
    }
  }, []);

  // Boot storefront catalog, settings, admin status, and Firebase customer connection
  useEffect(() => {
    testConnection();
    refreshSettings();
    refreshCatalog();
  }, [refreshSettings, refreshCatalog]);

  useEffect(() => {
    refreshAdminStatus();
  }, [refreshAdminStatus]);

  // Refresh public catalog when tab regains focus (throttled to avoid extra reads)
  useEffect(() => {
    let lastRefresh = Date.now();
    const handleFocus = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastRefresh < 15_000) return;
      lastRefresh = now;
      refreshCatalog();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleFocus);
    };
  }, [refreshCatalog]);

  // Customer Auth listener (never grants admin rights)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Ensure customer profile exists & sync to backend store (works for Google, Email, and Phone SMS)
        try {
          let profile = await fetchUserProfile(currentUser.uid);
          const fallbackName =
            currentUser.displayName ||
            (currentUser.email ? currentUser.email.split('@')[0] : '') ||
            (currentUser.phoneNumber ? `Cliente ${currentUser.phoneNumber.slice(-4)}` : 'Cliente');
          const resolvedEmail = currentUser.email || profile?.email || '';
          const resolvedPhone = currentUser.phoneNumber || profile?.phone || '';
          const resolvedPhoto = currentUser.photoURL || profile?.photoURL || '';

          if (!profile) {
            await upsertUserProfile(currentUser.uid, {
              fullName: fallbackName,
              email: resolvedEmail,
              phone: resolvedPhone,
              whatsapp: resolvedPhone,
              photoURL: resolvedPhoto,
            });
            profile = await fetchUserProfile(currentUser.uid);
          } else if (
            (currentUser.photoURL && profile.photoURL !== currentUser.photoURL) ||
            (currentUser.phoneNumber && !profile.phone) ||
            (currentUser.email && !profile.email)
          ) {
            await upsertUserProfile(currentUser.uid, {
              fullName: profile.fullName || fallbackName,
              email: resolvedEmail,
              phone: resolvedPhone,
              whatsapp: profile.whatsapp || resolvedPhone,
              photoURL: resolvedPhoto,
              province: profile.province,
              municipality: profile.municipality,
              neighborhood: profile.neighborhood,
              address: profile.address,
            });
            profile = await fetchUserProfile(currentUser.uid);
          }

          setUserProfile(profile);
          const idToken = await currentUser.getIdToken();
          await syncCustomerProfileApi(
            profile || {
              fullName: fallbackName,
              email: resolvedEmail,
              phone: resolvedPhone,
              whatsapp: resolvedPhone,
              photoURL: resolvedPhoto,
            },
            idToken,
          ).catch(() => {});
        } catch (err) {
          console.error('Erro ao sincronizar perfil:', err);
        }

        // Sync favorites
        try {
          const remoteFavs = await fetchFavorites(currentUser.uid);
          const localFavs = readLocalJson<string[]>(GUEST_FAVS_KEY, []);
          const mergedFavs = Array.from(new Set([...remoteFavs, ...localFavs]));
          for (const pid of localFavs) {
            if (!remoteFavs.includes(pid)) {
              await setFavorite(currentUser.uid, pid, true).catch(() => {});
            }
          }
          localStorage.removeItem(GUEST_FAVS_KEY);
          setFavorites(mergedFavs);
        } catch {
          // Keep current local favs if error
        }

        // Sync cart
        try {
          const remoteCart = await fetchUserCart(currentUser.uid);
          const localCart = readLocalJson<CartItem[]>(GUEST_CART_KEY, []);
          const map = new Map<string, CartItem>();
          remoteCart.forEach((it) => map.set(it.itemId, it));
          for (const it of localCart) {
            const existing = map.get(it.itemId);
            const merged = existing
              ? { ...existing, quantity: Math.min(50, existing.quantity + it.quantity) }
              : it;
            map.set(it.itemId, merged);
            await upsertUserCartItem(currentUser.uid, merged).catch(() => {});
          }
          localStorage.removeItem(GUEST_CART_KEY);
          setCart(Array.from(map.values()));
        } catch {
          // Keep local cart if sync fails
        }
      } else {
        setUserProfile(null);
        setCart(readLocalJson<CartItem[]>(GUEST_CART_KEY, []));
        setFavorites(readLocalJson<string[]>(GUEST_FAVS_KEY, []));
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Persist guest cart & favorites locally
  useEffect(() => {
    if (!user && authReady) {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
    }
  }, [cart, user, authReady]);

  useEffect(() => {
    if (!user && authReady) {
      localStorage.setItem(GUEST_FAVS_KEY, JSON.stringify(favorites));
    }
  }, [favorites, user, authReady]);

  // Customer Auth actions
  const openAuthModal = useCallback((tab: 'login' | 'register' | 'reset' = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const clearPhoneRecaptcha = useCallback(() => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore cleanup errors when DOM container unmounted
      }
      recaptchaVerifierRef.current = null;
    }
    phoneConfirmationRef.current = null;
  }, []);

  const closeAuthModal = useCallback(() => {
    clearPhoneRecaptcha();
    setAuthModalOpen(false);
  }, [clearPhoneRecaptcha]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const gUser = cred.user;
    const existing = await fetchUserProfile(gUser.uid).catch(() => null);
    const profilePayload = {
      fullName: existing?.fullName || gUser.displayName || gUser.email?.split('@')[0] || 'Cliente',
      email: gUser.email || existing?.email || '',
      phone: existing?.phone || gUser.phoneNumber || '',
      whatsapp: existing?.whatsapp || existing?.phone || gUser.phoneNumber || '',
      photoURL: gUser.photoURL || existing?.photoURL || '',
      province: existing?.province,
      municipality: existing?.municipality,
      neighborhood: existing?.neighborhood,
      address: existing?.address,
    };
    await upsertUserProfile(gUser.uid, profilePayload).catch(() => {});
    const updatedProfile = await fetchUserProfile(gUser.uid).catch(() => null);
    if (updatedProfile) setUserProfile(updatedProfile);
    const idToken = await gUser.getIdToken();
    await syncCustomerProfileApi(profilePayload, idToken).catch(() => {});
    setAuthModalOpen(false);
    notify('Sessão iniciada com sucesso.', 'success');
  }, [notify]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setAuthModalOpen(false);
      notify('Bem-vinda de volta à Boutique Bruna Fashion.', 'success');
    },
    [notify],
  );

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string, phone = '') => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: fullName.trim() });
      const normalizedPhone = phone.trim();
      await upsertUserProfile(cred.user.uid, {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: normalizedPhone,
        whatsapp: normalizedPhone,
        photoURL: cred.user.photoURL || '',
      });
      const idToken = await cred.user.getIdToken();
      await syncCustomerProfileApi(
        {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: normalizedPhone,
          whatsapp: normalizedPhone,
          photoURL: cred.user.photoURL || '',
        },
        idToken,
      ).catch(() => {});
      setAuthModalOpen(false);
      notify('Conta criada com sucesso. Seja bem-vinda!', 'success');
    },
    [notify],
  );

  const startPhoneSignIn = useCallback(
    async (rawPhone: string, containerId: string) => {
      const normalized = normalizePhoneE164(rawPhone);
      if (!/^\+[1-9]\d{7,14}$/.test(normalized)) {
        throw new Error('auth/invalid-phone-number');
      }
      const container = document.getElementById(containerId);
      if (!container) {
        throw new Error('auth/captcha-check-failed');
      }
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore stale verifier cleanup
        }
        recaptchaVerifierRef.current = null;
      }
      container.innerHTML = '';
      const verifier = new RecaptchaVerifier(auth, containerId, {
        size: 'normal',
      });
      recaptchaVerifierRef.current = verifier;
      try {
        const confirmation = await signInWithPhoneNumber(auth, normalized, verifier);
        phoneConfirmationRef.current = confirmation;
        pendingPhoneRef.current = normalized;
      } catch (err) {
        try {
          verifier.clear();
        } catch {
          // Ignore
        }
        recaptchaVerifierRef.current = null;
        throw err;
      }
    },
    [],
  );

  const confirmPhoneCode = useCallback(
    async (code: string, fullName = '') => {
      const confirmation = phoneConfirmationRef.current;
      if (!confirmation) {
        throw new Error('auth/code-expired');
      }
      const digits = code.replace(/\D/g, '');
      if (digits.length !== 6) {
        throw new Error('auth/invalid-verification-code');
      }
      const cred = await confirmation.confirm(digits);
      const pUser = cred.user;
      const trimmedName = fullName.trim();
      if (trimmedName.length >= 2 && pUser.displayName !== trimmedName) {
        await updateProfile(pUser, { displayName: trimmedName }).catch(() => {});
      }
      const existing = await fetchUserProfile(pUser.uid).catch(() => null);
      const resolvedPhone = pUser.phoneNumber || pendingPhoneRef.current || existing?.phone || '';
      const resolvedName =
        trimmedName ||
        existing?.fullName ||
        pUser.displayName ||
        (resolvedPhone ? `Cliente ${resolvedPhone.slice(-4)}` : 'Cliente');
      const profilePayload = {
        fullName: resolvedName,
        email: pUser.email || existing?.email || '',
        phone: resolvedPhone,
        whatsapp: existing?.whatsapp || resolvedPhone,
        photoURL: pUser.photoURL || existing?.photoURL || '',
        province: existing?.province,
        municipality: existing?.municipality,
        neighborhood: existing?.neighborhood,
        address: existing?.address,
      };
      await upsertUserProfile(pUser.uid, profilePayload).catch(() => {});
      const updatedProfile = await fetchUserProfile(pUser.uid).catch(() => null);
      if (updatedProfile) setUserProfile(updatedProfile);
      const idToken = await pUser.getIdToken();
      await syncCustomerProfileApi(profilePayload, idToken).catch(() => {});
      clearPhoneRecaptcha();
      setAuthModalOpen(false);
      notify('Sessão iniciada com o seu número de telemóvel.', 'success');
    },
    [clearPhoneRecaptcha, notify],
  );

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    notify('Sessão terminada com segurança.', 'info');
    if (route === 'account') {
      navigate('home');
    }
  }, [navigate, notify, route]);

  // Admin Auth actions (phone + password ONLY)
  const setupAdmin = useCallback(
    async (phone: string, password: string) => {
      const res = await setupAdminCredentialsApi(phone, password);
      setAdminToken(res.token);
      setAdminNeedsSetup(false);
      setAdminStatusReady(true);
      notify('Credenciais de administrador configuradas com sucesso.', 'success');
    },
    [notify],
  );

  const loginAdmin = useCallback(
    async (phone: string, password: string) => {
      const res = await loginAdminCredentialsApi(phone, password);
      setAdminToken(res.token);
      setAdminNeedsSetup(false);
      setAdminStatusReady(true);
      notify('Sessão administrativa iniciada.', 'success');
    },
    [notify],
  );

  const logoutAdmin = useCallback(async () => {
    const tokenToRevoke = adminToken;
    setAdminToken(null);
    if (tokenToRevoke) {
      await logoutAdminSessionApi(tokenToRevoke);
    }
    notify('Sessão administrativa terminada.', 'info');
  }, [adminToken, notify]);

  // Cart actions
  const addToCart = useCallback(
    async (product: Product, size: string, color: string, quantity = 1): Promise<boolean> => {
      if (!product.published || product.stock <= 0) {
        notify('Este produto encontra-se esgotado.', 'error');
        return false;
      }
      const chosenSize = size || product.sizes[0] || 'Único';
      const chosenColor = color || product.colors[0]?.name || 'Padrão';
      const vKey = variantKey(chosenSize, chosenColor);
      const hasVariantMap = product.variantStocks && Object.keys(product.variantStocks).length > 0;
      const availableForVariant =
        hasVariantMap && vKey in product.variantStocks ? product.variantStocks[vKey] : product.stock;

      if (availableForVariant <= 0) {
        notify('A combinação de tamanho e cor selecionada está esgotada.', 'error');
        return false;
      }

      const itemId = makeCartItemId(product.id, chosenSize, chosenColor);
      const unitPrice =
        typeof product.promoPrice === 'number' && product.promoPrice > 0 && product.promoPrice < product.price
          ? product.promoPrice
          : product.price;

      const existing = cart.find((c) => c.itemId === itemId);
      const targetQty = (existing?.quantity || 0) + quantity;
      if (targetQty > availableForVariant) {
        notify(`Quantidade máxima disponível para esta opção: ${availableForVariant}.`, 'error');
        return false;
      }

      const newItem: CartItem = {
        itemId,
        productId: product.id,
        productName: product.name,
        reference: product.reference,
        imageUrl: product.images[0] || '',
        size: chosenSize,
        color: chosenColor,
        quantity: targetQty,
        unitPrice,
      };

      setCart((prev) => {
        const idx = prev.findIndex((c) => c.itemId === itemId);
        if (idx >= 0) {
          const clone = [...prev];
          clone[idx] = newItem;
          return clone;
        }
        return [...prev, newItem];
      });

      if (user) {
        upsertUserCartItem(user.uid, newItem).catch(() => {});
      }
      notify(`"${product.name}" adicionado ao carrinho.`, 'success');
      return true;
    },
    [cart, notify, user],
  );

  const updateCartQuantity = useCallback(
    async (itemId: string, quantity: number) => {
      const target = cart.find((c) => c.itemId === itemId);
      if (!target) return;
      if (quantity <= 0) {
        setCart((prev) => prev.filter((c) => c.itemId !== itemId));
        if (user) deleteUserCartItem(user.uid, itemId).catch(() => {});
        return;
      }
      const prod = products.find((p) => p.id === target.productId);
      if (prod) {
        const vKey = variantKey(target.size, target.color);
        const maxQty =
          prod.variantStocks && vKey in prod.variantStocks ? prod.variantStocks[vKey] : prod.stock;
        if (quantity > maxQty) {
          notify(`Apenas ${maxQty} unidade(s) disponíveis em stock.`, 'error');
          return;
        }
      }
      const updated = { ...target, quantity: Math.min(50, quantity) };
      setCart((prev) => prev.map((c) => (c.itemId === itemId ? updated : c)));
      if (user) upsertUserCartItem(user.uid, updated).catch(() => {});
    },
    [cart, notify, products, user],
  );

  const removeFromCart = useCallback(
    async (itemId: string) => {
      setCart((prev) => prev.filter((c) => c.itemId !== itemId));
      if (user) deleteUserCartItem(user.uid, itemId).catch(() => {});
      notify('Artigo removido do carrinho.', 'info');
    },
    [notify, user],
  );

  const clearCart = useCallback(async () => {
    setCart([]);
    localStorage.removeItem(GUEST_CART_KEY);
    if (user) await clearUserCart(user.uid).catch(() => {});
  }, [user]);

  // Favorites
  const toggleFavorite = useCallback(
    async (productId: string) => {
      const isFav = favorites.includes(productId);
      setFavorites((prev) => (isFav ? prev.filter((id) => id !== productId) : [...prev, productId]));
      if (user) {
        try {
          await setFavorite(user.uid, productId, !isFav);
        } catch {
          notify('Não foi possível atualizar os favoritos.', 'error');
        }
      }
      notify(isFav ? 'Removido dos favoritos.' : 'Adicionado aos favoritos.', 'info');
    },
    [favorites, notify, user],
  );

  const cartCount = useMemo(() => cart.reduce((acc, it) => acc + it.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0), [cart]);

  const value = useMemo<StoreContextValue>(
    () => ({
      route,
      selectedProductId,
      lastOrderNumber,
      catalogPreset,
      navigate,
      user,
      userProfile,
      authReady,
      authModalOpen,
      authModalTab,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      startPhoneSignIn,
      confirmPhoneCode,
      clearPhoneRecaptcha,
      resetPassword,
      logout,
      refreshProfile,
      adminToken,
      isAdmin,
      adminStatusReady,
      adminNeedsSetup,
      adminConfiguredViaEnv,
      refreshAdminStatus,
      setupAdmin,
      loginAdmin,
      logoutAdmin,
      categories,
      products,
      settings,
      loadingCatalog,
      refreshCatalog,
      refreshSettings,
      cart,
      cartCount,
      cartSubtotal,
      cartDrawerOpen,
      setCartDrawerOpen,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      favorites,
      toggleFavorite,
      toasts,
      notify,
      dismissToast,
    }),
    [
      addToCart,
      adminConfiguredViaEnv,
      adminNeedsSetup,
      adminStatusReady,
      adminToken,
      authModalOpen,
      authModalTab,
      authReady,
      cart,
      cartCount,
      cartDrawerOpen,
      cartSubtotal,
      catalogPreset,
      categories,
      clearCart,
      clearPhoneRecaptcha,
      closeAuthModal,
      confirmPhoneCode,
      dismissToast,
      favorites,
      isAdmin,
      lastOrderNumber,
      loadingCatalog,
      loginAdmin,
      logout,
      logoutAdmin,
      navigate,
      notify,
      openAuthModal,
      products,
      refreshAdminStatus,
      refreshCatalog,
      refreshProfile,
      refreshSettings,
      registerWithEmail,
      removeFromCart,
      resetPassword,
      route,
      selectedProductId,
      settings,
      setupAdmin,
      signInWithEmail,
      signInWithGoogle,
      startPhoneSignIn,
      toasts,
      toggleFavorite,
      updateCartQuantity,
      user,
      userProfile,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider.');
  return ctx;
}
