import React, { useState } from 'react';
import {
  ChevronDown,
  Headphones,
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingCart,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './BrandLogo';

export const Header: React.FC = () => {
  const {
    route,
    navigate,
    user,
    userProfile,
    openAuthModal,
    categories,
    cartCount,
    favorites,
    setCartDrawerOpen,
  } = useStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL, userProfile?.photoURL]);

  const userPhoto = !avatarFailed ? userProfile?.photoURL || user?.photoURL || '' : '';
  const userDisplayName =
    userProfile?.fullName ||
    user?.displayName ||
    (user?.email ? user.email.split('@')[0] : '') ||
    user?.phoneNumber ||
    'Minha Conta';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('catalog', { preset: { search: searchTerm.trim() } });
    setMobileMenuOpen(false);
  };

  const navLinkClass = (active: boolean) =>
    `px-3 py-1.5 text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer rounded-sm ${
      active
        ? 'gold-btn-gradient font-semibold'
        : 'text-[#F5EFE6]/90 hover:text-[#E7CB8F]'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-[#080706] border-b border-[#D4AF6A]/20">
      {/* Subtle top utility bar matching reference */}
      <div className="hidden md:block border-b border-white/[0.06] bg-[#0B0907]">
        <div className="max-w-7xl mx-auto px-6 h-8 flex items-center justify-between text-[12px] text-[#C8BDA9]">
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
              Entrega em Angola
            </span>
            <span className="text-white/15" aria-hidden="true">|</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
              Encomenda Segura
            </span>
            <span className="text-white/15" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => navigate('track-order')}
              className="inline-flex items-center gap-1.5 hover:text-[#E7CB8F] transition-colors cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
              Acompanhar Encomenda
            </button>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => (user ? navigate('account') : openAuthModal('login'))}
              className="inline-flex items-center gap-2 hover:text-[#E7CB8F] transition-colors cursor-pointer"
            >
              {user && userPhoto ? (
                <img
                  src={userPhoto}
                  alt={userDisplayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-5 h-5 rounded-full object-cover border border-[#D4AF6A]/60 shrink-0"
                />
              ) : (
                <User className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
              )}
              <span className="max-w-[160px] truncate">
                {user ? userDisplayName : 'Entrar / Registrar'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('favorites')}
              className="inline-flex items-center gap-1 hover:text-[#E7CB8F] transition-colors cursor-pointer"
              aria-label="Favoritos"
            >
              <Heart className="w-3.5 h-3.5 text-[#D4AF6A]" aria-hidden="true" />
              {favorites.length > 0 && (
                <span className="text-[11px] tabular-nums text-[#E7CB8F]">{favorites.length}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main header bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 h-14 sm:h-16 md:h-[74px] flex items-center justify-between gap-2 sm:gap-4">
        <BrandLogo compact={false} onClick={() => navigate('home')} />

        {/* Primary Navigation */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Navegação principal">
          <button type="button" onClick={() => navigate('home')} className={navLinkClass(route === 'home')}>
            Início
          </button>
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className={navLinkClass(route === 'catalog')}
          >
            Coleções
          </button>

          {/* Categories dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setCatMenuOpen(true)}
            onMouseLeave={() => setCatMenuOpen(false)}
          >
            <button
              type="button"
              onClick={() => setCatMenuOpen((v) => !v)}
              className="px-3 py-1.5 text-sm whitespace-nowrap shrink-0 inline-flex items-center gap-1 text-[#F5EFE6]/90 hover:text-[#E7CB8F] transition-colors cursor-pointer"
              aria-expanded={catMenuOpen}
            >
              Categorias
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {catMenuOpen && (
              <div className="absolute left-0 top-full pt-2 w-56 z-50">
                <div className="bg-[#120F0C] border border-[#D4AF6A]/30 shadow-2xl py-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('catalog', { preset: { onlyNew: true } });
                      setCatMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-[#E7CB8F] hover:bg-white/5 cursor-pointer"
                  >
                    Novidades
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('catalog', { preset: { onlyPromos: true } });
                      setCatMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-[#F09BBF] hover:bg-white/5 cursor-pointer"
                  >
                    Promoções Especiais
                  </button>
                  <div className="my-1 border-t border-white/10" />
                  {categories.filter((c) => c.active).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        navigate('catalog', { preset: { categoryId: cat.id } });
                        setCatMenuOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-[#F5EFE6]/90 hover:bg-white/5 hover:text-[#E7CB8F] cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  ))}
                  {categories.length === 0 && (
                    <span className="block px-4 py-2 text-xs text-[#C8BDA9]">
                      Sem categorias publicadas
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <button type="button" onClick={() => navigate('about')} className={navLinkClass(route === 'about')}>
            Sobre Nós
          </button>
          <button
            type="button"
            onClick={() => navigate('contacts')}
            className={navLinkClass(route === 'contacts')}
          >
            Contactos
          </button>
        </nav>

        {/* Search + Cart + Mobile menu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 md:gap-3 shrink-0">
          <form onSubmit={handleSearch} className="hidden md:flex items-center relative">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Pesquisar produtos..."
              aria-label="Pesquisar produtos"
              className="w-44 lg:w-56 h-9 pl-4 pr-9 text-sm bg-[#16120E] border border-[#D4AF6A]/25 rounded-full text-[#F5EFE6] placeholder:text-[#C8BDA9]/60 focus:outline-none focus:border-[#D4AF6A]"
            />
            <button
              type="submit"
              aria-label="Pesquisar"
              className="absolute right-2.5 text-[#D4AF6A] hover:text-[#F2DCA8] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('favorites')}
            className="md:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#E7CB8F] relative cursor-pointer hover:bg-white/5"
            aria-label="Favoritos"
          >
            <Heart className="w-[19px] h-[19px]" />
            {favorites.length > 0 && (
              <span className="absolute top-0 right-0 min-w-[16px] h-4 px-1 rounded-full bg-[#9E2A5C] text-[10px] font-bold text-white flex items-center justify-center tabular-nums">
                {favorites.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#D4AF6A]/40 bg-[#14100C] text-[#E7CB8F] hover:bg-[#D4AF6A]/15 flex items-center justify-center transition-colors cursor-pointer"
            aria-label={`Abrir carrinho com ${cartCount} artigos`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9E2A5C] text-[10px] font-semibold text-white flex items-center justify-center tabular-nums">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0E0B08] border-t border-[#D4AF6A]/20 px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-h-[calc(100dvh-3.5rem)] overflow-y-auto space-y-4">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Pesquisar produtos..."
              aria-label="Pesquisar produtos"
              className="w-full h-11 pl-4 pr-11 text-sm bg-[#16120E] border border-[#D4AF6A]/30 rounded-full text-[#F5EFE6] placeholder:text-[#C8BDA9]/60 focus:outline-none focus:border-[#D4AF6A]"
            />
            <button
              type="submit"
              aria-label="Pesquisar"
              className="absolute right-1 top-1 w-9 h-9 rounded-full flex items-center justify-center text-[#D4AF6A] cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {categories.filter((c) => c.active).length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#D4AF6A]/85 px-1">
                Categorias
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.filter((c) => c.active).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      navigate('catalog', { preset: { categoryId: cat.id } });
                      setMobileMenuOpen(false);
                    }}
                    className="px-3.5 py-2 rounded-full text-xs border border-[#D4AF6A]/30 bg-[#16120E] text-[#F5EFE6] active:bg-[#D4AF6A]/20 cursor-pointer"
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {user && (
            <button
              type="button"
              onClick={() => {
                navigate('account');
                setMobileMenuOpen(false);
              }}
              className="w-full flex items-center gap-3 p-3 rounded-xl bg-[#16120E] border border-[#D4AF6A]/25 text-left cursor-pointer"
            >
              {userPhoto ? (
                <img
                  src={userPhoto}
                  alt={userDisplayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-10 h-10 rounded-full object-cover border border-[#D4AF6A]/60 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#D4AF6A]/20 border border-[#D4AF6A]/50 text-[#E7CB8F] font-semibold flex items-center justify-center shrink-0">
                  {userDisplayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F5EFE6] truncate">{userDisplayName}</p>
                <p className="text-xs text-[#C8BDA9] truncate">
                  {user.email || user.phoneNumber || userProfile?.phone || 'Minha Conta'}
                </p>
              </div>
            </button>
          )}

          <div className="flex flex-col">
            {[
              { label: 'Início', action: () => navigate('home') },
              { label: 'Coleções', action: () => navigate('catalog') },
              { label: 'Promoções Especiais', action: () => navigate('catalog', { preset: { onlyPromos: true } }) },
              { label: 'Novidades', action: () => navigate('catalog', { preset: { onlyNew: true } }) },
              { label: 'Favoritos', action: () => navigate('favorites') },
              { label: 'Acompanhar Encomenda', action: () => navigate('track-order') },
              { label: 'Sobre Nós', action: () => navigate('about') },
              { label: 'Contactos', action: () => navigate('contacts') },
              {
                label: user ? 'Minha Conta' : 'Entrar / Registrar',
                action: () => (user ? navigate('account') : openAuthModal('login')),
              },
              {
                label: 'Ver Apresentação',
                action: () => window.dispatchEvent(new Event('bf:show-intro')),
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  item.action();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left py-3 px-2 text-sm text-[#F5EFE6] hover:bg-white/5 hover:text-[#E7CB8F] border-b border-white/[0.06] cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
