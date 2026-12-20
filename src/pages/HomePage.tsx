import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Diamond,
  Headphones,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { CategoryIcon } from '../components/CategoryIcon';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { BRAND_IMAGES, CATEGORY_ICON_KEYS } from '../lib/constants';
import { toMs } from '../lib/format';
import { seedCatalogApi } from '../services/apiClient';

const HERO_SLIDES = [
  {
    kicker: 'BOUTIQUE BRUNA FASHION',
    line1: 'Vista a sua',
    accent: 'Essência.',
    subtitle: 'Descubra peças que revelam a sua elegância.',
    cta: 'Explorar Coleção',
    image: BRAND_IMAGES.hero,
    objectClass: 'object-right md:object-center',
    alt: 'Campanha Boutique Bruna Fashion Elegance',
    preset: {},
  },
  {
    kicker: 'BOUTIQUE BRUNA · TALATONA LOGÍSTICA',
    line1: 'Presença que',
    accent: 'Encanta.',
    subtitle: 'Moda feminina pensada para mulheres confiantes, autênticas e inesquecíveis.',
    cta: 'Explorar Coleção',
    image: BRAND_IMAGES.founderWhite,
    objectClass: 'object-center',
    alt: 'Boutique Bruna Fashion em branco elegante',
    preset: {},
  },
  {
    kicker: 'FASHION ELEGANCE · ANGOLA',
    line1: 'O Nosso',
    accent: 'Universo.',
    subtitle: 'Um atendimento dedicado e peças escolhidas a dedo para cada ocasião especial.',
    cta: 'Conhecer a Boutique',
    image: BRAND_IMAGES.founderBurgundy,
    objectClass: 'object-center',
    alt: 'Boutique Bruna Fashion — espaço oficial',
    preset: {},
    route: 'about' as const,
  },
  {
    kicker: 'NOVA COLEÇÃO · EXCLUSIVA',
    line1: 'Detalhes que',
    accent: 'Brilham.',
    subtitle: 'Do corte impecável aos acabamentos dourados, cada look conta uma história.',
    cta: 'Ver Novidades',
    image: BRAND_IMAGES.founderWhiteFull,
    objectClass: 'object-center',
    alt: 'Boutique Bruna Fashion — coleção exclusiva',
    preset: { onlyNew: true },
  },
  {
    kicker: 'LOJA OFICIAL · FASHION ELEGANCE',
    line1: 'A Nossa',
    accent: 'Identidade.',
    subtitle: 'Um espaço pensado para celebrar a sofisticação da mulher angolana.',
    cta: 'Conhecer a Boutique',
    image: BRAND_IMAGES.boutiqueSign,
    objectClass: 'object-center',
    alt: 'Logótipo oficial iluminado Boutique Bruna Fashion',
    preset: {},
    route: 'about' as const,
  },
  {
    kicker: 'EXPERIÊNCIA EXCLUSIVA',
    line1: 'Elegância em',
    accent: 'Cada Detalhe.',
    subtitle: 'Peças selecionadas para ocasiões inesquecíveis e o dia a dia.',
    cta: 'Ver Novidades',
    image: BRAND_IMAGES.boutiqueLounge,
    objectClass: 'object-center',
    alt: 'Lounge da Boutique Bruna Fashion',
    preset: { onlyNew: true },
  },
];

export const HomePage: React.FC = () => {
  const {
    categories,
    products,
    settings,
    loadingCatalog,
    navigate,
    isAdmin,
    adminToken,
    refreshCatalog,
    notify,
  } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];

  const publishedProducts = useMemo(
    () =>
      products
        .filter((p) => p.published)
        .sort((a, b) => toMs(b.createdAt) - toMs(a.createdAt)),
    [products],
  );
  const featuredProducts = useMemo(() => {
    const feat = publishedProducts.filter((p) => p.featured);
    return (feat.length > 0 ? feat : publishedProducts).slice(0, 4);
  }, [publishedProducts]);

  const promoProducts = useMemo(
    () =>
      publishedProducts
        .filter((p) => typeof p.promoPrice === 'number' && p.promoPrice > 0 && p.promoPrice < p.price)
        .slice(0, 4),
    [publishedProducts],
  );

  const newProducts = useMemo(() => {
    const featuredIds = new Set(featuredProducts.map((p) => p.id));
    return publishedProducts
      .filter((p) => p.isNew && !featuredIds.has(p.id))
      .slice(0, 8);
  }, [publishedProducts, featuredProducts]);

  const handleCategoryTileClick = (iconKey: string) => {
    if (iconKey === 'new') {
      navigate('catalog', { preset: { onlyNew: true } });
      return;
    }
    const found = categories.find(
      (c) => c.iconKey === iconKey || c.slug.includes(iconKey),
    );
    navigate('catalog', { preset: found ? { categoryId: found.id } : {} });
  };

  const handleSeedCatalog = async () => {
    if (!adminToken) return;
    setSeeding(true);
    try {
      const res = await seedCatalogApi(adminToken);
      await refreshCatalog();
      notify(`Coleção inicial carregada (${res.categories} categorias e ${res.products} peças).`, 'success');
    } catch {
      notify('Não foi possível inicializar o catálogo.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  // Merge DB categories into the 9-icon reference strip
  const categoryStrip = useMemo(() => {
    const activeCats = categories.filter((c) => c.active);
    if (activeCats.length >= 4) {
      return [
        ...activeCats.slice(0, 8).map((c) => ({
          id: c.id,
          label: c.name,
          iconKey: c.iconKey,
          onClick: () => navigate('catalog', { preset: { categoryId: c.id } }),
        })),
        {
          id: 'cat_novidades',
          label: 'Novidades',
          iconKey: 'new',
          onClick: () => navigate('catalog', { preset: { onlyNew: true } }),
        },
      ];
    }
    return CATEGORY_ICON_KEYS.map((item) => ({
      id: item.key,
      label: item.label,
      iconKey: item.key,
      onClick: () => handleCategoryTileClick(item.key),
    }));
  }, [categories, navigate]);

  return (
    <div className="w-full">
      {/* 1. ANIMATED HERO WALLPAPER */}
      <section className="relative isolate w-full min-h-[400px] sm:min-h-[470px] md:min-h-[540px] lg:min-h-[590px] bg-[#080706] overflow-hidden border-b border-[#D4AF6A]/15">
        {HERO_SLIDES.map((slide, idx) => {
          const isActive = idx === slideIdx;
          return (
            <div
              key={slide.image}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                isActive ? 'opacity-100 z-0' : 'opacity-0 pointer-events-none z-0'
              }`}
            >
              {/* Lightweight warm ambient backdrop so vertical real boutique photos blend smoothly without heavy blur filters */}
              {idx > 0 && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(circle_at_75%_45%,rgba(212,175,106,0.22)_0%,rgba(26,20,14,0.85)_48%,#080706_85%)]"
                />
              )}
              <img
                src={slide.image}
                decoding="async"
                alt={slide.alt}
                className={`absolute inset-0 w-full h-full ${
                  idx === 0
                    ? `object-cover ${slide.objectClass}`
                    : 'object-contain object-right md:pr-12 lg:pr-20'
                } ${isActive ? 'hero-kenburns' : ''}`}
              />
            </div>
          );
        })}

        {/* Left-to-right dark obsidian scrim for WCAG contrast on typography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 bg-gradient-to-r from-[#080706] via-[#080706]/82 to-[#080706]/10"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-24 z-10 bg-gradient-to-t from-[#080706] to-transparent"
        />

        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 h-full min-h-[400px] sm:min-h-[470px] md:min-h-[540px] lg:min-h-[590px] flex flex-col justify-center py-10 sm:py-14">
          <div className="max-w-xl space-y-4 sm:space-y-5">
            <div className="flex items-center gap-2.5 sm:gap-3 text-[10.5px] sm:text-xs tracking-[0.2em] sm:tracking-[0.22em] text-[#E7CB8F]">
              <span className="h-px w-6 sm:w-8 bg-[#D4AF6A]/70 shrink-0" aria-hidden="true" />
              <span className="truncate">{currentSlide.kicker}</span>
            </div>

            <h1 className="font-display text-[42px] min-[380px]:text-5xl sm:text-6xl lg:text-[76px] leading-[0.98] text-[#F5EFE6] font-medium">
              {currentSlide.line1}
              <br />
              <span className="italic gold-text-gradient font-semibold">
                {currentSlide.accent}
              </span>
            </h1>

            <p className="text-sm sm:text-base md:text-lg text-[#F5EFE6]/85 max-w-md leading-relaxed">
              {currentSlide.subtitle}
            </p>

            <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  currentSlide.route
                    ? navigate(currentSlide.route)
                    : navigate('catalog', { preset: currentSlide.preset })
                }
                className="gold-btn-gradient min-h-[46px] px-6 sm:px-7 py-3 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2.5 shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                {currentSlide.cta}
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Slider dots */}
          <div className="flex items-center gap-2.5 mt-8 sm:mt-12">
            {HERO_SLIDES.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSlideIdx(i)}
                aria-label={`Ver destaque ${i + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  slideIdx === i ? 'w-7 bg-[#E7CB8F]' : 'w-2 border border-[#D4AF6A]/60 bg-transparent hover:bg-[#D4AF6A]/40'
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 2. CATEGORY ICON STRIP */}
      <section className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 -mt-1 py-6 sm:py-8">
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 sm:gap-2.5 md:gap-3">
          {categoryStrip.map((tile) => (
            <button
              key={tile.id}
              type="button"
              onClick={tile.onClick}
              className="group flex flex-col items-center justify-center gap-2 py-3.5 sm:py-4 px-1.5 sm:px-2 rounded-xl bg-[#0E0B08] border border-[#D4AF6A]/25 hover:border-[#D4AF6A] hover:bg-[#17120D] transition-all cursor-pointer"
            >
              <CategoryIcon
                iconKey={tile.iconKey}
                className="w-6 h-6 sm:w-7 sm:h-7 text-[#D4AF6A] group-hover:text-[#F2DCA8] transition-colors"
              />
              <span className="text-[11px] sm:text-[12px] text-[#F5EFE6]/90 group-hover:text-[#E7CB8F] whitespace-nowrap truncate max-w-full">
                {tile.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. NOSSAS COLEÇÕES (FEATURED PRODUCTS) */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-10 md:py-14">
        <div className="text-center mb-7 sm:mb-10 space-y-2">
          <div className="flex items-center justify-center gap-3 sm:gap-4">
            <span className="hidden sm:block h-px w-20 bg-gradient-to-r from-transparent to-[#D4AF6A]/70" aria-hidden="true" />
            <h2 className="font-display text-3xl md:text-[40px] text-[#F5EFE6] font-semibold">
              Nossas Coleções
            </h2>
            <span className="hidden sm:block h-px w-20 bg-gradient-to-l from-transparent to-[#D4AF6A]/70" aria-hidden="true" />
          </div>
          <p className="text-xs sm:text-sm text-[#C8BDA9]">Moda que inspira, estilo que encanta.</p>
        </div>

        {loadingCatalog ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-[3/4] rounded-xl bg-[#14100C] border border-[#D4AF6A]/15 animate-pulse"
              />
            ))}
          </div>
        ) : featuredProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            <div className="mt-8 sm:mt-10 text-center">
              <button
                type="button"
                onClick={() => navigate('catalog')}
                className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full border border-[#D4AF6A]/45 text-sm text-[#E7CB8F] hover:bg-[#D4AF6A]/10 transition-colors cursor-pointer"
              >
                Ver catálogo completo
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-[#D4AF6A]/25 bg-[#120F0C] p-10 text-center max-w-2xl mx-auto space-y-4">
            <Sparkles className="w-8 h-8 text-[#D4AF6A] mx-auto" />
            <h3 className="font-display text-2xl text-[#E7CB8F]">
              Catálogo pronto para publicação
            </h3>
            <p className="text-sm text-[#C8BDA9] leading-relaxed">
              Ainda não existem produtos publicados na base de dados da Boutique Bruna Fashion.
              {isAdmin
                ? ' Pode carregar a coleção inicial (4 peças editoriais e 8 categorias) com um clique ou cadastrar os seus próprios produtos no painel.'
                : ' A nossa equipa está a preparar o lançamento das novas coleções.'}
            </p>
            {isAdmin && (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeedCatalog}
                  className="gold-btn-gradient px-6 py-2.5 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {seeding ? 'A carregar...' : 'Carregar Coleção Inicial'}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('admin')}
                  className="px-6 py-2.5 rounded-full border border-[#D4AF6A]/40 text-sm text-[#E7CB8F] hover:bg-white/5 cursor-pointer"
                >
                  Abrir Painel Administrativo
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. PROMO BANNER STRIP (matching reference) */}
      <section className="max-w-7xl mx-auto px-4 md:px-6 py-6">
        <div className="relative rounded-2xl overflow-hidden border border-[#D4AF6A]/35 bg-[#120E0A] grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-8 relative min-h-[150px] flex flex-col sm:flex-row items-center justify-between gap-6 px-6 sm:px-10 py-8 overflow-hidden">
            <img
              src={BRAND_IMAGES.promoGift}
              loading="lazy"
              decoding="async"
              alt="Ofertas Especiais Boutique Bruna Fashion"
              className="absolute inset-0 w-full h-full object-cover object-left opacity-80"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#080706]/35 via-[#080706]/75 to-[#120E0A]"
            />
            <div className="relative z-10 md:pl-36 text-center md:text-left">
              <h2 className="font-display italic text-3xl md:text-4xl text-[#F2DCA8] font-semibold">
                Ofertas Especiais
              </h2>
              <p className="text-sm text-[#F5EFE6]/85 mt-1">
                Beleza e economia em um só lugar!
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('catalog', { preset: { onlyPromos: true } })}
              className="relative z-10 gold-btn-gradient px-6 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              Ver Promoções
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#D4AF6A]/25 bg-[#0E0B08]/95 px-4 sm:px-6 py-5 sm:py-6 grid grid-cols-3 gap-2 sm:gap-4 items-center text-center">
            <div className="space-y-1.5 sm:space-y-2">
              <Diamond className="w-5 h-5 sm:w-6 sm:h-6 text-[#D4AF6A] mx-auto" strokeWidth={1.5} />
              <p className="text-[11px] sm:text-[12px] text-[#F5EFE6] leading-tight">
                Qualidade<br />Premium
              </p>
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <Truck className="w-5 h-5 sm:w-6 sm:h-6 text-[#D4AF6A] mx-auto" strokeWidth={1.5} />
              <p className="text-[11px] sm:text-[12px] text-[#F5EFE6] leading-tight">
                Entrega<br />Rápida
              </p>
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <Headphones className="w-5 h-5 sm:w-6 sm:h-6 text-[#D4AF6A] mx-auto" strokeWidth={1.5} />
              <p className="text-[11px] sm:text-[12px] text-[#F5EFE6] leading-tight">
                Suporte<br />Dedicado
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. PROMOS ROW (if additional promo items exist) */}
      {promoProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-10">
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8 border-b border-white/10 pb-3 sm:pb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-[#F5EFE6]">Em Promoção</h2>
              <p className="text-xs sm:text-sm text-[#C8BDA9] mt-0.5">Peças selecionadas com preço reduzido.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('catalog', { preset: { onlyPromos: true } })}
              className="text-xs sm:text-sm text-[#E7CB8F] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              Ver todas
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {promoProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 5b. NOVIDADES ROW */}
      {newProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-10">
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8 border-b border-white/10 pb-3 sm:pb-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl text-[#F5EFE6]">Novidades</h2>
              <p className="text-xs sm:text-sm text-[#C8BDA9] mt-0.5">As peças mais recentes da nossa loja física.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('catalog', { preset: { onlyNew: true } })}
              className="text-xs sm:text-sm text-[#E7CB8F] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              Ver todas
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {newProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 6. SOBRE A BOUTIQUE (concise editorial section) */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 py-10 sm:py-12">
        <div className="rounded-2xl border border-[#D4AF6A]/20 bg-[#100D0A] p-6 sm:p-8 md:p-12 grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
          <div className="md:col-span-5 flex flex-col items-start gap-4">
            <BrandLogo onClick={() => navigate('about')} />
            <div className="text-xs tracking-[0.2em] text-[#D4AF6A]">
              {settings.tagline || 'Elegância · Exclusividade · Estilo'}
            </div>
          </div>
          <div className="md:col-span-7 space-y-4">
            <h2 className="font-display text-3xl md:text-4xl text-[#F5EFE6]">
              {settings.aboutTitle || 'A Arte da Elegância Feminina'}
            </h2>
            <p className="text-sm md:text-base text-[#C8BDA9] leading-relaxed">
              {settings.aboutText}
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('about')}
                className="px-5 py-2 rounded-full border border-[#D4AF6A]/45 text-sm text-[#E7CB8F] hover:bg-[#D4AF6A]/10 cursor-pointer"
              >
                Conhecer a nossa história
              </button>
              <button
                type="button"
                onClick={() => navigate('contacts')}
                className="px-5 py-2 rounded-full text-sm text-[#C8BDA9] hover:text-[#F5EFE6] cursor-pointer"
              >
                Falar connosco
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
