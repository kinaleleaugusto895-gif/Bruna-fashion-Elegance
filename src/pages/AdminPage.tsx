import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Boxes,
  Eye,
  EyeOff,
  FolderKanban,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Package,
  Phone,
  Plus,
  Save,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { BrandLogo } from '../components/BrandLogo';
import { useStore } from '../context/StoreContext';
import { CATEGORY_ICON_KEYS } from '../lib/constants';
import { formatDatePt, formatKz, slugify, statusColorClasses, toDateObj } from '../lib/format';
import {
  ApiError,
  adjustProductStockApi,
  deleteCategoryApi,
  fetchAdminOverviewApi,
  markMessageReadApi,
  saveCategoryApi,
  saveSettingsApi,
  seedCatalogApi,
  updateOrderApi,
} from '../services/apiClient';
import {
  Category,
  ContactMessage,
  NewsletterSubscriber,
  ORDER_STATUSES,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/store';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'stock'
  | 'orders'
  | 'customers'
  | 'messages'
  | 'settings';

export const AdminPage: React.FC = () => {
  const {
    adminToken,
    isAdmin,
    adminStatusReady,
    adminNeedsSetup,
    adminConfiguredViaEnv,
    setupAdmin,
    loginAdmin,
    logoutAdmin,
    navigate,
    settings,
    refreshCatalog,
    refreshSettings,
    notify,
  } = useStore();

  // Login / First-run setup form state (phone + password ONLY — no Google or email)
  const [authPhone, setAuthPhone] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authPasswordConfirm, setAuthPasswordConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Admin panel data loaded strictly from protected /api/admin/overview
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Orders filter
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderStatusDraft, setOrderStatusDraft] = useState<OrderStatus>('Recebida');
  const [orderNotesDraft, setOrderNotesDraft] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState(false);

  // Category editor
  const [catForm, setCatForm] = useState<{
    id?: string;
    name: string;
    iconKey: string;
    description: string;
    sortOrder: number;
    active: boolean;
  }>({ name: '', iconKey: 'dress', description: '', sortOrder: 1, active: true });

  // Settings form
  const [settingsForm, setSettingsForm] = useState<Omit<StoreSettings, 'updatedAt'>>({
    storeName: settings.storeName,
    tagline: settings.tagline,
    phone: settings.phone || '',
    whatsapp: settings.whatsapp || '',
    email: settings.email || '',
    address: settings.address || '',
    city: settings.city || '',
    openingHours: settings.openingHours || '',
    instagramUrl: settings.instagramUrl || '',
    facebookUrl: settings.facebookUrl || '',
    tiktokUrl: settings.tiktokUrl || '',
    youtubeUrl: settings.youtubeUrl || '',
    aboutTitle: settings.aboutTitle || '',
    aboutText: settings.aboutText || '',
    deliveryNote: settings.deliveryNote || '',
  });
  const [seeding, setSeeding] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!adminToken) return;
    setLoadingAdmin(true);
    try {
      const data = await fetchAdminOverviewApi(adminToken);
      setAdminCategories(data.categories || []);
      setAdminProducts(data.products || []);
      setOrders(data.orders || []);
      setCustomers(data.customers || []);
      setMessages(data.messages || []);
      setSubscribers(data.subscribers || []);
      setSettingsForm({
        storeName: data.settings.storeName,
        tagline: data.settings.tagline,
        phone: data.settings.phone || '',
        whatsapp: data.settings.whatsapp || '',
        email: data.settings.email || '',
        address: data.settings.address || '',
        city: data.settings.city || '',
        openingHours: data.settings.openingHours || '',
        instagramUrl: data.settings.instagramUrl || '',
        facebookUrl: data.settings.facebookUrl || '',
        tiktokUrl: data.settings.tiktokUrl || '',
        youtubeUrl: data.settings.youtubeUrl || '',
        aboutTitle: data.settings.aboutTitle || '',
        aboutText: data.settings.aboutText || '',
        deliveryNote: data.settings.deliveryNote || '',
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        notify('A sessão administrativa expirou. Inicie sessão novamente.', 'error');
        await logoutAdmin();
      } else {
        notify('Erro ao sincronizar dados administrativos.', 'error');
      }
    } finally {
      setLoadingAdmin(false);
    }
  }, [adminToken, logoutAdmin, notify]);

  useEffect(() => {
    if (adminToken) {
      loadAdminData();
    }
  }, [adminToken, loadAdminData]);

  // Refresh both admin overview and live public storefront catalog after mutations
  const syncAfterMutation = useCallback(async () => {
    await Promise.all([loadAdminData(), refreshCatalog()]);
  }, [loadAdminData, refreshCatalog]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!authPhone.trim() || !authPassword) {
      setAuthError('Preencha o número de telefone e a palavra-passe.');
      return;
    }
    if (adminNeedsSetup) {
      if (authPassword.length < 8) {
        setAuthError('A palavra-passe deve ter pelo menos 8 caracteres.');
        return;
      }
      if (authPassword !== authPasswordConfirm) {
        setAuthError('As palavras-passe não coincidem.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      if (adminNeedsSetup) {
        await setupAdmin(authPhone, authPassword);
      } else {
        await loginAdmin(authPhone, authPassword);
      }
      setAuthPassword('');
      setAuthPasswordConfirm('');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Número ou palavra-passe incorretos.',
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Derived real metrics
  const outOfStockProducts = useMemo(
    () => adminProducts.filter((p) => p.stock <= 0),
    [adminProducts],
  );
  const lowStockProducts = useMemo(
    () => adminProducts.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold),
    [adminProducts],
  );
  const topSelling = useMemo(
    () => [...adminProducts].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0)).slice(0, 5),
    [adminProducts],
  );

  const chartData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      const d = toDateObj(o.createdAt);
      if (!d) continue;
      const key = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([dia, encomendas]) => ({ dia, encomendas }));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter && o.status !== orderStatusFilter) return false;
      if (q && !`${o.orderNumber} ${o.customerName} ${o.phone}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const handleSeed = async () => {
    if (!adminToken) return;
    setSeeding(true);
    try {
      const res = await seedCatalogApi(adminToken);
      await syncAfterMutation();
      notify(
        `Catálogo inicial carregado: ${res.categories} categorias e ${res.products} produtos.`,
        'success',
      );
    } catch {
      notify('Erro ao inicializar catálogo.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleUpdateOrder = async (deductStockNow = false) => {
    if (!selectedOrder || !adminToken) return;
    setUpdatingOrder(true);
    try {
      await updateOrderApi(
        adminToken,
        selectedOrder.id,
        orderStatusDraft,
        orderNotesDraft,
        deductStockNow,
      );
      await syncAfterMutation();
      setSelectedOrder(null);
      notify('Estado da encomenda atualizado.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível atualizar a encomenda.', 'error');
    } finally {
      setUpdatingOrder(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || catForm.name.trim().length < 2) return;
    try {
      await saveCategoryApi(adminToken, {
        id: catForm.id,
        name: catForm.name,
        slug: slugify(catForm.name),
        iconKey: catForm.iconKey,
        description: catForm.description,
        sortOrder: catForm.sortOrder,
        active: catForm.active,
      });
      setCatForm({
        name: '',
        iconKey: 'dress',
        description: '',
        sortOrder: adminCategories.length + 1,
        active: true,
      });
      await syncAfterMutation();
      notify('Categoria guardada.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao guardar categoria.', 'error');
    }
  };

  const handleDeleteCategory = async (c: Category) => {
    if (!adminToken) return;
    if (!window.confirm(`Eliminar a categoria "${c.name}"?`)) return;
    try {
      await deleteCategoryApi(adminToken, c.id);
      await syncAfterMutation();
      notify('Categoria eliminada.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao eliminar categoria.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      await saveSettingsApi(adminToken, settingsForm);
      await Promise.all([refreshSettings(), loadAdminData()]);
      notify('Configurações da loja atualizadas.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao guardar configurações.', 'error');
    }
  };

  // Loading status check
  if (!adminStatusReady) {
    return (
      <div className="min-h-screen bg-[#080706] flex items-center justify-center text-[#C8BDA9] text-sm">
        A verificar acesso administrativo...
      </div>
    );
  }

  // Phone + Password ONLY gate (no Google login, no email login)
  if (!isAdmin || !adminToken) {
    return (
      <div className="min-h-[100dvh] bg-[#080706] flex items-center justify-center p-4 sm:p-6">
        <form
          onSubmit={handleAuthSubmit}
          className="max-w-md w-full rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/35 p-6 sm:p-8 space-y-6"
        >
          <div className="text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#D4AF6A]/15 border border-[#D4AF6A]/40 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5 text-[#E7CB8F]" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-3xl text-[#F5EFE6]">
                {adminNeedsSetup ? 'Configurar Administrador' : 'Acesso Administrativo'}
              </h1>
              <p className="text-xs text-[#C8BDA9] leading-relaxed">
                {adminNeedsSetup
                  ? 'Defina o número de telefone e a palavra-passe do administrador para ativar o painel. Na Vercel, configure ADMIN_PHONE, ADMIN_PASSWORD e SESSION_SECRET em Settings → Environment Variables e faça redeploy.'
                  : 'Entre com o seu número de telefone e palavra-passe de administrador.'}
              </p>
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-[#9E2A5C]/20 border border-[#9E2A5C]/50 text-xs text-[#F5C6DB]">
              {authError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1.5">Número de Telefone</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#D4AF6A]/70 absolute left-3 top-3" />
                <input
                  type="tel"
                  required
                  autoComplete="username"
                  value={authPhone}
                  onChange={(e) => setAuthPhone(e.target.value)}
                  placeholder="Ex: 9XXXXXXXX"
                  className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/30 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1.5">Palavra-passe</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={adminNeedsSetup ? 'new-password' : 'current-password'}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder={adminNeedsSetup ? 'Mínimo 8 caracteres' : 'Introduza a palavra-passe'}
                  className="w-full h-10 pl-3 pr-10 rounded-lg bg-[#080706] border border-[#D4AF6A]/30 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-[#C8BDA9] hover:text-[#E7CB8F] cursor-pointer"
                  aria-label={showPassword ? 'Ocultar palavra-passe' : 'Ver palavra-passe'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {adminNeedsSetup && (
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1.5">Confirmar Palavra-passe</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={authPasswordConfirm}
                  onChange={(e) => setAuthPasswordConfirm(e.target.value)}
                  placeholder="Repita a palavra-passe"
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/30 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="submit"
              disabled={authSubmitting}
              className="gold-btn-gradient py-2.5 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {authSubmitting
                ? 'A validar...'
                : adminNeedsSetup
                  ? 'Ativar Painel Administrativo'
                  : 'Entrar no Painel'}
            </button>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="py-2.5 rounded-full border border-white/15 text-xs text-[#C8BDA9] hover:text-white cursor-pointer"
            >
              Voltar à Loja
            </button>
          </div>

          {!adminNeedsSetup && adminConfiguredViaEnv && (
            <p className="text-[11px] text-center text-[#C8BDA9]/60">
              Acesso protegido por credenciais seguras do servidor.
            </p>
          )}
        </form>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ElementType }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: `Encomendas (${orders.length})`, icon: ShoppingBag },
    { id: 'products', label: 'Produtos', icon: Package },
    { id: 'categories', label: 'Categorias', icon: FolderKanban },
    { id: 'stock', label: 'Stock', icon: Boxes },
    { id: 'customers', label: 'Clientes', icon: Users },
    { id: 'messages', label: `Mensagens (${messages.filter((m) => !m.read).length})`, icon: Mail },
    { id: 'settings', label: 'Contactos & Loja', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#080706] text-[#F5EFE6] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-[#0D0A08] border-b lg:border-b-0 lg:border-r border-[#D4AF6A]/20 p-4 flex flex-col gap-5">
        <div className="flex items-center justify-between lg:block space-y-2">
          <BrandLogo compact onClick={() => navigate('home')} />
          <p className="hidden lg:block text-[11px] text-[#D4AF6A]/80 tracking-widest uppercase">
            Painel de Gestão
          </p>
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'gold-btn-gradient font-semibold'
                    : 'text-[#C8BDA9] hover:text-[#F5EFE6] hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col gap-2 mt-auto pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2 px-3 py-2 text-xs text-[#C8BDA9] hover:text-[#E7CB8F] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ver Loja Pública
          </button>
          <button
            type="button"
            onClick={logoutAdmin}
            className="flex items-center gap-2 px-3 py-2 text-xs text-[#C8BDA9] hover:text-[#F09BBF] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Terminar Sessão
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 lg:hidden border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-xs text-[#E7CB8F] inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Loja Pública
          </button>
          <button type="button" onClick={logoutAdmin} className="text-xs text-[#C8BDA9] cursor-pointer">
            Sair
          </button>
        </div>

        {loadingAdmin && (
          <div className="text-xs text-[#D4AF6A]">A sincronizar dados da loja...</div>
        )}

        {/* DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl md:text-4xl text-[#F5EFE6]">
                  Dashboard Executivo
                </h1>
                <p className="text-xs text-[#C8BDA9] mt-1">
                  Indicadores reais da Boutique Bruna Fashion.
                </p>
              </div>
              {adminProducts.length === 0 && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeed}
                  className="gold-btn-gradient px-5 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  {seeding ? 'A carregar...' : 'Carregar Coleção Inicial'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total de Encomendas', value: orders.length, sub: `${orders.filter((o) => o.status === 'Recebida').length} novas` },
                { label: 'Produtos Cadastrados', value: adminProducts.length, sub: `${adminProducts.filter((p) => p.published).length} publicados` },
                { label: 'Produtos sem Stock', value: outOfStockProducts.length, sub: `${lowStockProducts.length} com stock baixo`, alert: outOfStockProducts.length > 0 },
                { label: 'Clientes Registadas', value: customers.length, sub: `${subscribers.length} na newsletter` },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="p-5 rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 space-y-1.5"
                >
                  <p className="text-xs text-[#C8BDA9]">{kpi.label}</p>
                  <p className={`text-3xl font-semibold tabular-nums ${kpi.alert ? 'text-[#F09BBF]' : 'text-[#E7CB8F]'}`}>
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-[#C8BDA9]/70">{kpi.sub}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 p-6 rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#E7CB8F]">
                  <BarChart3 className="w-4 h-4" />
                  Evolução de Encomendas
                </div>
                {chartData.length > 0 ? (
                  <div className="h-60 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="dia" stroke="#C8BDA9" fontSize={11} />
                        <YAxis allowDecimals={false} stroke="#C8BDA9" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#120F0C',
                            borderColor: 'rgba(212,175,106,0.4)',
                            color: '#F5EFE6',
                          }}
                        />
                        <Bar dataKey="encomendas" fill="#D4AF6A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-48 flex items-center justify-center text-xs text-[#C8BDA9]">
                    O gráfico aparecerá automaticamente quando surgirem as primeiras encomendas.
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 p-6 rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 space-y-4">
                <h3 className="text-sm font-semibold text-[#E7CB8F]">Mais Vendidos</h3>
                {topSelling.length > 0 ? (
                  <div className="space-y-3">
                    {topSelling.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-xs gap-3 border-b border-white/[0.06] pb-2">
                        <span className="truncate text-[#F5EFE6]">{p.name}</span>
                        <span className="tabular-nums text-[#E7CB8F] shrink-0">
                          {p.soldCount || 0} vend.
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#C8BDA9]">Sem produtos registados.</p>
                )}
              </div>
            </div>

            <div className="p-6 rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#E7CB8F]">Encomendas Recentes</h3>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs text-[#C8BDA9] hover:text-[#E7CB8F] cursor-pointer"
                >
                  Ver todas
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="text-xs text-[#C8BDA9]">Nenhuma encomenda recebida ainda.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[#C8BDA9] border-b border-white/10">
                        <th className="text-left py-2 pr-3">Código</th>
                        <th className="text-left py-2 px-3">Cliente</th>
                        <th className="text-left py-2 px-3">Total</th>
                        <th className="text-left py-2 pl-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 6).map((o) => (
                        <tr key={o.id} className="border-b border-white/[0.05]">
                          <td className="py-2.5 pr-3 font-medium text-[#E7CB8F] tabular-nums">{o.orderNumber}</td>
                          <td className="py-2.5 px-3">{o.customerName}</td>
                          <td className="py-2.5 px-3 tabular-nums">{formatKz(o.total)}</td>
                          <td className="py-2.5 pl-3">
                            <span className={`px-2 py-0.5 rounded-full border text-[10px] ${statusColorClasses(o.status)}`}>
                              {o.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PRODUCTS */}
        {tab === 'products' && (
          <AdminProductsTab
            adminToken={adminToken}
            products={adminProducts}
            categories={adminCategories}
            onChanged={syncAfterMutation}
            notify={notify}
          />
        )}

        {/* CATEGORIES */}
        {tab === 'categories' && (
          <div className="space-y-6">
            <h2 className="font-display text-3xl text-[#F5EFE6]">Categorias</h2>
            <form
              onSubmit={handleSaveCategory}
              className="rounded-xl bg-[#120F0C] border border-[#D4AF6A]/25 p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
            >
              <div className="md:col-span-4">
                <label className="block text-xs text-[#C8BDA9] mb-1">Nome</label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-[#C8BDA9] mb-1">Ícone</label>
                <select
                  value={catForm.iconKey}
                  onChange={(e) => setCatForm({ ...catForm, iconKey: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                >
                  {CATEGORY_ICON_KEYS.map((k) => (
                    <option key={k.key} value={k.key}>{k.label}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-[#C8BDA9] mb-1">Ordem</label>
                <input
                  type="number"
                  min={0}
                  value={catForm.sortOrder}
                  onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] tabular-nums"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="submit"
                  className="w-full h-10 gold-btn-gradient rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {catForm.id ? 'Atualizar' : 'Adicionar'}
                </button>
              </div>
            </form>

            <div className="rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 divide-y divide-white/[0.06]">
              {adminCategories.map((c) => (
                <div key={c.id} className="px-4 py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <span className="font-medium text-[#F5EFE6]">{c.name}</span>
                    <span className="text-xs text-[#C8BDA9] ml-2">ordem {c.sortOrder}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setCatForm({
                          id: c.id,
                          name: c.name,
                          iconKey: c.iconKey,
                          description: c.description || '',
                          sortOrder: c.sortOrder,
                          active: c.active,
                        })
                      }
                      className="text-xs text-[#E7CB8F] hover:underline cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c)}
                      className="p-1.5 text-[#C8BDA9] hover:text-[#F09BBF] cursor-pointer"
                      aria-label={`Eliminar ${c.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {adminCategories.length === 0 && (
                <div className="p-8 text-center text-xs text-[#C8BDA9]">Sem categorias cadastradas.</div>
              )}
            </div>
          </div>
        )}

        {/* STOCK */}
        {tab === 'stock' && (
          <div className="space-y-6">
            <h2 className="font-display text-3xl text-[#F5EFE6]">Controlo de Stock</h2>

            {(outOfStockProducts.length > 0 || lowStockProducts.length > 0) && (
              <div className="p-4 rounded-xl bg-[#9E2A5C]/15 border border-[#9E2A5C]/45 flex items-start gap-3 text-xs text-[#F5C6DB]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  {outOfStockProducts.length} produto(s) esgotado(s) e {lowStockProducts.length} com stock baixo precisam de atenção.
                </div>
              </div>
            )}

            <div className="space-y-4">
              {adminProducts.map((p) => (
                <div key={p.id} className="rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-medium text-[#F5EFE6]">{p.name}</h3>
                      <p className="text-xs text-[#C8BDA9]">Ref. {p.reference}</p>
                    </div>
                    <span className={`text-sm font-semibold tabular-nums ${p.stock <= 0 ? 'text-[#F09BBF]' : p.stock <= p.lowStockThreshold ? 'text-amber-300' : 'text-emerald-300'}`}>
                      Total: {p.stock} un.
                    </span>
                  </div>

                  {Object.keys(p.variantStocks || {}).length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                      {Object.entries(p.variantStocks).map(([k, qty]) => {
                        const [s, c] = k.split('__');
                        return (
                          <div key={k} className="p-2.5 rounded-lg bg-[#080706] border border-white/10 flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-[#C8BDA9]">
                              {s} · {c}
                            </span>
                            <input
                              type="number"
                              min={0}
                              defaultValue={qty}
                              onBlur={async (e) => {
                                const nextQty = Math.max(0, Math.round(Number(e.target.value) || 0));
                                if (nextQty === qty) return;
                                try {
                                  await adjustProductStockApi(
                                    adminToken,
                                    p.id,
                                    {
                                      ...p.variantStocks,
                                      [k]: nextQty,
                                    },
                                    undefined,
                                    p,
                                  );
                                  await syncAfterMutation();
                                  notify(`Stock de ${p.name} atualizado.`, 'success');
                                } catch {
                                  notify('Erro ao ajustar stock.', 'error');
                                }
                              }}
                              className="w-14 h-7 px-1.5 rounded bg-[#14100C] border border-[#D4AF6A]/30 text-right text-[#F5EFE6] tabular-nums"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-3xl text-[#F5EFE6]">Gestão de Encomendas</h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Código, cliente ou telefone..."
                  className="h-9 px-3.5 rounded-full bg-[#120F0C] border border-[#D4AF6A]/30 text-xs text-[#F5EFE6]"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-full bg-[#120F0C] border border-[#D4AF6A]/30 text-xs text-[#F5EFE6]"
                >
                  <option value="">Todos os estados</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedOrder && (
              <div className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/45 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h3 className="font-display text-2xl text-[#E7CB8F] tabular-nums">
                      {selectedOrder.orderNumber}
                    </h3>
                    <p className="text-xs text-[#C8BDA9]">
                      {selectedOrder.customerName} · {selectedOrder.phone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="text-xs text-[#C8BDA9] hover:text-white cursor-pointer"
                  >
                    Fechar detalhe
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#080706] p-4 rounded-xl border border-white/10">
                  <div>
                    <span className="text-[#C8BDA9] block">Morada</span>
                    <span className="text-[#F5EFE6]">
                      {selectedOrder.address}, {selectedOrder.neighborhood} — {selectedOrder.municipality}, {selectedOrder.province}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#C8BDA9] block">Stock</span>
                    <span className={selectedOrder.stockDeducted ? 'text-emerald-300' : 'text-amber-300'}>
                      {selectedOrder.stockDeducted ? 'Já deduzido automaticamente' : 'Pendente de baixa manual'}
                    </span>
                  </div>
                  {selectedOrder.paymentMethod && (
                    <div>
                      <span className="text-[#C8BDA9] block">Método de Pagamento</span>
                      <span className="text-[#E7CB8F] font-semibold">{selectedOrder.paymentMethod}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 text-sm">
                  {selectedOrder.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between gap-4 border-b border-white/[0.06] pb-2">
                      <span>
                        {it.quantity}x {it.productName} ({it.size} · {it.color})
                      </span>
                      <span className="text-[#E7CB8F] tabular-nums">{formatKz(it.lineTotal)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-semibold pt-1">
                    <span>Total</span>
                    <span className="text-[#E7CB8F] tabular-nums">{formatKz(selectedOrder.total)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#C8BDA9] mb-1">Atualizar Estado</label>
                    <select
                      value={orderStatusDraft}
                      onChange={(e) => setOrderStatusDraft(e.target.value as OrderStatus)}
                      className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/30 text-sm text-[#F5EFE6]"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8BDA9] mb-1">Observações internas</label>
                    <input
                      type="text"
                      value={orderNotesDraft}
                      onChange={(e) => setOrderNotesDraft(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/30 text-sm text-[#F5EFE6]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 justify-end">
                  {!selectedOrder.stockDeducted && (
                    <button
                      type="button"
                      disabled={updatingOrder}
                      onClick={() => handleUpdateOrder(true)}
                      className="px-5 py-2 rounded-full border border-emerald-500/50 text-xs text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                    >
                      Atualizar &amp; Baixar Stock
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={updatingOrder}
                    onClick={() => handleUpdateOrder(false)}
                    className="gold-btn-gradient px-6 py-2 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {updatingOrder ? 'A guardar...' : 'Guardar Alterações'}
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-[#D4AF6A]/20 bg-[#120F0C]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#C8BDA9]">
                    <th className="text-left p-3.5">Código</th>
                    <th className="text-left p-3.5">Cliente</th>
                    <th className="text-left p-3.5">Data</th>
                    <th className="text-left p-3.5">Total</th>
                    <th className="text-left p-3.5">Estado</th>
                    <th className="text-right p-3.5">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((o) => (
                    <tr key={o.id} className="border-b border-white/[0.06] hover:bg-white/[0.02]">
                      <td className="p-3.5 font-semibold text-[#E7CB8F] tabular-nums">{o.orderNumber}</td>
                      <td className="p-3.5">
                        <div className="text-[#F5EFE6]">{o.customerName}</div>
                        <div className="text-[#C8BDA9]">{o.province} · {o.phone}</div>
                      </td>
                      <td className="p-3.5 text-[#C8BDA9]">{formatDatePt(o.createdAt)}</td>
                      <td className="p-3.5 tabular-nums font-semibold">{formatKz(o.total)}</td>
                      <td className="p-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full border text-[11px] ${statusColorClasses(o.status)}`}>
                          {o.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrder(o);
                            setOrderStatusDraft(o.status);
                            setOrderNotesDraft(o.internalNotes || '');
                          }}
                          className="text-[#E7CB8F] hover:underline cursor-pointer"
                        >
                          Gerir
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-[#C8BDA9]">
                        Nenhuma encomenda encontrada.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMERS */}
        {tab === 'customers' && (
          <div className="space-y-6">
            <h2 className="font-display text-3xl text-[#F5EFE6]">Clientes Registadas</h2>
            <div className="overflow-x-auto rounded-xl border border-[#D4AF6A]/20 bg-[#120F0C]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#C8BDA9]">
                    <th className="text-left p-3.5">Nome</th>
                    <th className="text-left p-3.5">Contacto</th>
                    <th className="text-left p-3.5">Encomendas</th>
                    <th className="text-left p-3.5">Registo</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => {
                    const custOrders = orders.filter((o) => o.userId === c.uid).length;
                    return (
                      <tr key={c.uid} className="border-b border-white/[0.06]">
                        <td className="p-3.5 font-medium text-[#F5EFE6]">{c.fullName}</td>
                        <td className="p-3.5 text-[#C8BDA9]">
                          <div>{c.email}</div>
                          {c.phone && <div className="tabular-nums">{c.phone}</div>}
                        </td>
                        <td className="p-3.5 tabular-nums text-[#E7CB8F]">{custOrders}</td>
                        <td className="p-3.5 text-[#C8BDA9]">{formatDatePt(c.createdAt)}</td>
                      </tr>
                    );
                  })}
                  {customers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-[#C8BDA9]">
                        Ainda não existem clientes registadas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* MESSAGES & SUBSCRIBERS */}
        {tab === 'messages' && (
          <div className="space-y-6">
            <h2 className="font-display text-3xl text-[#F5EFE6]">Mensagens &amp; Newsletter</h2>
            <div className="space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-5 rounded-xl border ${m.read ? 'bg-[#0E0B08] border-white/10' : 'bg-[#14100C] border-[#D4AF6A]/45'} space-y-2`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold text-[#F5EFE6]">{m.name}</span> ·{' '}
                      <span className="text-[#C8BDA9]">{m.email}</span>
                      {m.phone && <span className="text-[#C8BDA9]"> · {m.phone}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await markMessageReadApi(adminToken, m.id, !m.read);
                        await loadAdminData();
                      }}
                      className="text-[#E7CB8F] hover:underline cursor-pointer"
                    >
                      {m.read ? 'Marcar como não lida' : 'Marcar como lida'}
                    </button>
                  </div>
                  {m.subject && <p className="text-xs font-semibold text-[#E7CB8F]">{m.subject}</p>}
                  <p className="text-sm text-[#C8BDA9] leading-relaxed">{m.message}</p>
                </div>
              ))}
              {messages.length === 0 && (
                <div className="p-8 rounded-xl bg-[#120F0C] border border-white/10 text-center text-xs text-[#C8BDA9]">
                  Nenhuma mensagem recebida.
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-[#E7CB8F]">
                Subscritores da Newsletter ({subscribers.length})
              </h3>
              <div className="flex flex-wrap gap-2 text-xs text-[#C8BDA9]">
                {subscribers.map((s) => (
                  <span key={s.id} className="px-3 py-1 rounded-full bg-[#080706] border border-white/10">
                    {s.email}
                  </span>
                ))}
                {subscribers.length === 0 && <span>Sem inscrições até ao momento.</span>}
              </div>
            </div>
          </div>
        )}

        {/* STORE SETTINGS */}
        {tab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="space-y-6">
            <h2 className="font-display text-3xl text-[#F5EFE6]">Contactos &amp; Informações da Loja</h2>
            <p className="text-xs text-[#C8BDA9]">
              O número do WhatsApp é usado apenas no ícone/link de conversa e permanece oculto na loja pública.
            </p>
            <div className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/25 p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Nome da Loja</label>
                <input
                  type="text"
                  required
                  value={settingsForm.storeName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Slogan</label>
                <input
                  type="text"
                  value={settingsForm.tagline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Telefone público (opcional — deixe vazio para ocultar)</label>
                <input
                  type="tel"
                  value={settingsForm.phone}
                  onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                  placeholder="Vazio para manter oculto"
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">WhatsApp (usado apenas no ícone/link)</label>
                <input
                  type="tel"
                  value={settingsForm.whatsapp}
                  onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })}
                  placeholder="+244 ..."
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Email de Contacto</label>
                <input
                  type="email"
                  value={settingsForm.email}
                  onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Cidade / País</label>
                <input
                  type="text"
                  value={settingsForm.city}
                  onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Endereço físico</label>
                <input
                  type="text"
                  value={settingsForm.address}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Horário de atendimento</label>
                <input
                  type="text"
                  value={settingsForm.openingHours}
                  onChange={(e) => setSettingsForm({ ...settingsForm, openingHours: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Instagram (URL completo)</label>
                <input
                  type="url"
                  value={settingsForm.instagramUrl}
                  onChange={(e) => setSettingsForm({ ...settingsForm, instagramUrl: e.target.value })}
                  placeholder="https://instagram.com/..."
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Facebook (URL completo)</label>
                <input
                  type="url"
                  value={settingsForm.facebookUrl}
                  onChange={(e) => setSettingsForm({ ...settingsForm, facebookUrl: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">TikTok (URL completo)</label>
                <input
                  type="url"
                  value={settingsForm.tiktokUrl}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tiktokUrl: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">YouTube (URL completo)</label>
                <input
                  type="url"
                  value={settingsForm.youtubeUrl}
                  onChange={(e) => setSettingsForm({ ...settingsForm, youtubeUrl: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-[#C8BDA9] mb-1">Título &quot;Sobre Nós&quot;</label>
                <input
                  type="text"
                  value={settingsForm.aboutTitle}
                  onChange={(e) => setSettingsForm({ ...settingsForm, aboutTitle: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-[#C8BDA9] mb-1">Texto Institucional</label>
                <textarea
                  rows={4}
                  value={settingsForm.aboutText}
                  onChange={(e) => setSettingsForm({ ...settingsForm, aboutText: e.target.value })}
                  className="w-full p-3 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="gold-btn-gradient px-7 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              Guardar Configurações
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
