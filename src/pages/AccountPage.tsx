import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  LogOut,
  Package,
  Save,
  User as UserIcon,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { ANGOLA_PROVINCES } from '../lib/constants';
import { formatDatePt, formatKz, statusColorClasses } from '../lib/format';
import { fetchMyOrdersApi } from '../services/apiClient';
import { upsertUserProfile } from '../services/storeApi';
import { Order } from '../types/store';

export const AccountPage: React.FC = () => {
  const {
    user,
    userProfile,
    authReady,
    openAuthModal,
    signInWithGoogle,
    logout,
    refreshProfile,
    favorites,
    products,
    notify,
    navigate,
  } = useStore();

  const [tab, setTab] = useState<'profile' | 'orders' | 'favorites'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    whatsapp: '',
    province: 'Luanda',
    municipality: '',
    neighborhood: '',
    address: '',
  });
  const [saving, setSaving] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL, userProfile?.photoURL]);

  useEffect(() => {
    if (userProfile) {
      setForm({
        fullName: userProfile.fullName || '',
        phone: userProfile.phone || '',
        whatsapp: userProfile.whatsapp || '',
        province: userProfile.province || 'Luanda',
        municipality: userProfile.municipality || '',
        neighborhood: userProfile.neighborhood || '',
        address: userProfile.address || '',
      });
    }
  }, [userProfile]);

  useEffect(() => {
    if (!authReady || !user) return;
    setLoadingOrders(true);
    user
      .getIdToken()
      .then((token) => fetchMyOrdersApi(token))
      .then((list) => setOrders(list))
      .catch(() => setOrders([]))
      .finally(() => setLoadingOrders(false));
  }, [authReady, user]);

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-20 text-center text-[#C8BDA9]">
        A carregar a sua conta...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 sm:py-20 text-center space-y-5">
        <UserIcon className="w-12 h-12 text-[#D4AF6A]/60 mx-auto" />
        <h1 className="font-display text-3xl sm:text-4xl text-[#F5EFE6]">Área da Cliente</h1>
        <p className="text-sm text-[#C8BDA9]">
          Inicie sessão ou crie a sua conta com Google, email ou telemóvel para acompanhar encomendas, editar o seu perfil e sincronizar favoritos.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="w-full sm:w-auto gold-btn-gradient px-7 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
          >
            Iniciar Sessão
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('register')}
            className="w-full sm:w-auto px-7 py-2.5 rounded-full border border-[#D4AF6A]/40 text-sm text-[#E7CB8F] hover:bg-white/5 cursor-pointer"
          >
            Criar Conta
          </button>
          <button
            type="button"
            onClick={() => {
              signInWithGoogle().catch(() => {
                openAuthModal('login');
              });
            }}
            className="w-full sm:w-auto px-6 py-2.5 rounded-full border border-white/20 bg-[#1A1510] text-sm text-[#F5EFE6] hover:bg-[#241C14] cursor-pointer"
          >
            Continuar com Google
          </button>
        </div>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.fullName.trim().length < 2) {
      notify('O nome completo deve ter pelo menos 2 caracteres.', 'error');
      return;
    }
    setSaving(true);
    try {
      await upsertUserProfile(user.uid, {
        ...form,
        email: user.email || userProfile?.email || '',
        photoURL: userProfile?.photoURL || user.photoURL || '',
      });
      await refreshProfile();
      notify('Perfil atualizado com sucesso.', 'success');
    } catch {
      notify('Não foi possível guardar as alterações.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const favProducts = products.filter((p) => p.published && favorites.includes(p.id));
  const displayName = userProfile?.fullName || user.displayName || 'Cliente';
  const contactLine = user.email || user.phoneNumber || userProfile?.phone || '';
  const profilePhoto = !avatarFailed ? userProfile?.photoURL || user.photoURL || '' : '';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div className="flex items-center gap-4 min-w-0">
          {profilePhoto ? (
            <img
              src={profilePhoto}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-[#D4AF6A]/65 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#D4AF6A]/15 border-2 border-[#D4AF6A]/55 text-[#E7CB8F] font-display text-2xl flex items-center justify-center shrink-0">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-4xl text-[#F5EFE6] truncate">
              Olá, {displayName}
            </h1>
            {contactLine && (
              <p className="text-xs sm:text-sm text-[#C8BDA9] mt-0.5 truncate">{contactLine}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-white/15 text-xs text-[#C8BDA9] hover:text-white hover:border-white/35 cursor-pointer shrink-0 self-start sm:self-center"
        >
          <LogOut className="w-3.5 h-3.5" />
          Terminar Sessão
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[
          { id: 'orders', label: 'Minhas Encomendas', icon: Package },
          { id: 'profile', label: 'Meu Perfil', icon: UserIcon },
          { id: 'favorites', label: `Favoritos (${favProducts.length})`, icon: Heart },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm transition-colors cursor-pointer ${
                active
                  ? 'gold-btn-gradient font-semibold'
                  : 'text-[#C8BDA9] hover:text-[#F5EFE6] bg-[#120F0C] border border-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingOrders ? (
            <div className="p-8 text-center text-sm text-[#C8BDA9]">A carregar encomendas...</div>
          ) : orders.length === 0 ? (
            <div className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/20 p-12 text-center space-y-4">
              <Package className="w-10 h-10 text-[#D4AF6A]/45 mx-auto" />
              <p className="font-display text-2xl text-[#E7CB8F]">Ainda não tem encomendas</p>
              <p className="text-sm text-[#C8BDA9]">
                Quando registar a sua primeira encomenda, poderá acompanhar aqui todos os detalhes.
              </p>
              <button
                type="button"
                onClick={() => navigate('catalog')}
                className="gold-btn-gradient px-6 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
              >
                Explorar Coleção
              </button>
            </div>
          ) : (
            orders.map((order) => {
              const expanded = expandedOrderId === order.id;
              return (
                <div
                  key={order.id}
                  className="rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedOrderId(expanded ? null : order.id)}
                    className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-4 text-left hover:bg-white/[0.02] cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-[#E7CB8F] tabular-nums">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${statusColorClasses(order.status)}`}
                        >
                          {order.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#C8BDA9]">
                        {formatDatePt(order.createdAt)} · {order.items.reduce((a, b) => a + b.quantity, 0)} artigo(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold text-[#F5EFE6] tabular-nums">
                        {formatKz(order.total)}
                      </span>
                      {expanded ? (
                        <ChevronUp className="w-4 h-4 text-[#D4AF6A]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#D4AF6A]" />
                      )}
                    </div>
                  </button>

                  {expanded && (
                    <div className="px-5 pb-5 pt-3 border-t border-white/10 space-y-4">
                      <div className="space-y-2">
                        {order.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between text-sm gap-4">
                            <span className="text-[#F5EFE6]">
                              {it.quantity}x {it.productName}{' '}
                              <span className="text-xs text-[#C8BDA9]">
                                ({it.size} · {it.color})
                              </span>
                            </span>
                            <span className="text-[#E7CB8F] tabular-nums shrink-0">
                              {formatKz(it.lineTotal)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="text-xs text-[#C8BDA9] bg-[#080706] p-3.5 rounded-lg border border-white/10 space-y-1">
                        <p>
                          <strong className="text-[#F5EFE6]">Entrega:</strong> {order.address},{' '}
                          {order.neighborhood} — {order.municipality}, {order.province}
                        </p>
                        <p>
                          <strong className="text-[#F5EFE6]">Contacto:</strong> {order.phone}
                        </p>
                        {order.notes && (
                          <p>
                            <strong className="text-[#F5EFE6]">Observações:</strong> {order.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/25 p-6 md:p-8 max-w-2xl space-y-4"
        >
          <h2 className="font-display text-2xl text-[#E7CB8F]">Informações Pessoais</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C8BDA9] mb-1">Nome completo</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Telefone</label>
              <input
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">WhatsApp</label>
              <input
                type="tel"
                inputMode="tel"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Província</label>
              <select
                value={form.province}
                onChange={(e) => setForm({ ...form, province: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              >
                {ANGOLA_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Município</label>
              <input
                type="text"
                value={form.municipality}
                onChange={(e) => setForm({ ...form, municipality: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C8BDA9] mb-1">Bairro</label>
              <input
                type="text"
                value={form.neighborhood}
                onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#C8BDA9] mb-1">Endereço</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="gold-btn-gradient px-7 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'A guardar...' : 'Guardar Alterações'}
          </button>
        </form>
      )}

      {tab === 'favorites' && (
        <div>
          {favProducts.length === 0 ? (
            <div className="rounded-2xl bg-[#120F0C] border border-white/10 p-10 text-center text-sm text-[#C8BDA9]">
              Sem produtos favoritos guardados.
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
              {favProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
