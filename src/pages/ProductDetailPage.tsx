import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { formatKz, variantKey } from '../lib/format';
import { fetchProductByIdApi } from '../services/apiClient';
import { Product } from '../types/store';

export const ProductDetailPage: React.FC = () => {
  const {
    selectedProductId,
    products,
    navigate,
    addToCart,
    setCartDrawerOpen,
    favorites,
    toggleFavorite,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!selectedProductId) {
        setLoading(false);
        return;
      }
      const cached = products.find((p) => p.id === selectedProductId);
      if (cached) {
        setProduct(cached);
        setLoading(false);
      } else {
        setLoading(true);
        try {
          const fetched = await fetchProductByIdApi(selectedProductId);
          if (active) setProduct(fetched);
        } catch {
          if (active) setProduct(null);
        } finally {
          if (active) setLoading(false);
        }
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [selectedProductId, products]);

  // Select first available variant automatically
  useEffect(() => {
    if (!product) return;
    setActiveImageIdx(0);
    setQuantity(1);
    const hasVariants = product.variantStocks && Object.keys(product.variantStocks).length > 0;
    if (hasVariants) {
      const firstAvail = Object.entries(product.variantStocks).find(([, qty]) => qty > 0);
      if (firstAvail) {
        const [s, c] = firstAvail[0].split('__');
        setSelectedSize(s || product.sizes[0] || 'Único');
        setSelectedColor(c || product.colors[0]?.name || 'Padrão');
        return;
      }
    }
    setSelectedSize(product.sizes[0] || 'Único');
    setSelectedColor(product.colors[0]?.name || 'Padrão');
  }, [product?.id]);

  const variantStock = useMemo(() => {
    if (!product) return 0;
    const hasVariants = product.variantStocks && Object.keys(product.variantStocks).length > 0;
    if (!hasVariants) return product.stock;
    const key = variantKey(selectedSize, selectedColor);
    if (key in product.variantStocks) return product.variantStocks[key];
    return product.stock > 0 ? product.stock : 0;
  }, [product, selectedSize, selectedColor]);

  const isSizeAvailable = (size: string) => {
    if (!product) return false;
    const hasVariants = product.variantStocks && Object.keys(product.variantStocks).length > 0;
    if (!hasVariants) return product.stock > 0;
    return product.colors.length > 0
      ? product.colors.some((c) => (product.variantStocks[variantKey(size, c.name)] || 0) > 0)
      : (product.variantStocks[variantKey(size, 'Padrão')] || 0) > 0;
  };

  const isColorAvailable = (colorName: string) => {
    if (!product) return false;
    const hasVariants = product.variantStocks && Object.keys(product.variantStocks).length > 0;
    if (!hasVariants) return product.stock > 0;
    if (selectedSize) {
      const key = variantKey(selectedSize, colorName);
      if (key in product.variantStocks) return product.variantStocks[key] > 0;
    }
    return Object.entries(product.variantStocks).some(
      ([k, qty]) => k.endsWith(`__${colorName}`) && qty > 0,
    );
  };

  const related = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p.published && p.id !== product.id)
      .sort((a, b) => (a.categoryId === product.categoryId ? -1 : b.categoryId === product.categoryId ? 1 : 0))
      .slice(0, 4);
  }, [product, products]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 animate-pulse">
          <div className="aspect-[3/4] rounded-2xl bg-[#14100C]" />
          <div className="space-y-4">
            <div className="h-10 w-2/3 bg-[#14100C] rounded" />
            <div className="h-6 w-1/3 bg-[#14100C] rounded" />
            <div className="h-28 w-full bg-[#14100C] rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#E7CB8F]">Produto não encontrado</h1>
        <p className="text-sm text-[#C8BDA9]">
          A peça procurada pode ter sido removida ou estar temporariamente oculta.
        </p>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="gold-btn-gradient px-6 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
        >
          Voltar ao Catálogo
        </button>
      </div>
    );
  }

  const hasPromo =
    typeof product.promoPrice === 'number' &&
    product.promoPrice > 0 &&
    product.promoPrice < product.price;
  const activePrice = hasPromo ? product.promoPrice! : product.price;
  const isFav = favorites.includes(product.id);
  const canBuy = product.published && variantStock > 0;

  const handleAdd = async () => {
    const ok = await addToCart(product, selectedSize, selectedColor, quantity);
    if (ok) setCartDrawerOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 md:py-12 space-y-12 sm:space-y-16">
      <button
        type="button"
        onClick={() => navigate('catalog')}
        className="inline-flex items-center gap-2 text-sm text-[#C8BDA9] hover:text-[#E7CB8F] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar ao Catálogo
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#14100C] border border-[#D4AF6A]/25 relative">
            {product.images[activeImageIdx] ? (
              <img
                src={product.images[activeImageIdx]}
                alt={product.name}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#D4AF6A]/50">
                <Sparkles className="w-10 h-10 mb-2" />
                <span className="font-display text-2xl">{product.name}</span>
              </div>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-[3/4] rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                    idx === activeImageIdx ? 'border-[#D4AF6A]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    loading="lazy"
                    decoding="async"
                    alt={`${product.name} vista ${idx + 1}`}
                    className="w-full h-full object-cover object-center"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase module */}
        <div className="lg:col-span-6 space-y-6 lg:sticky lg:top-32">
          <div className="space-y-2">
            <div className="text-xs text-[#C8BDA9] flex items-center gap-2">
              <span>{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Ref. {product.reference}</span>
              {hasPromo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F09BBF] font-semibold">Promoção</span>
                </>
              )}
              {product.isNew && !hasPromo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#E7CB8F] font-semibold">Novo</span>
                </>
              )}
            </div>

            <h1 className="font-display text-4xl md:text-5xl text-[#F5EFE6] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 pt-1 tabular-nums">
              <span className="text-2xl md:text-3xl font-semibold text-[#E7CB8F]">
                {formatKz(activePrice)}
              </span>
              {hasPromo && (
                <span className="text-base text-[#C8BDA9]/70 line-through">
                  {formatKz(product.price)}
                </span>
              )}
            </div>
          </div>

          <p className="text-sm md:text-base text-[#C8BDA9] leading-relaxed border-t border-white/10 pt-5">
            {product.description}
          </p>

          {/* Size selector */}
          {product.sizes.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#F5EFE6] font-medium">Tamanho</span>
                <span className="text-[#C8BDA9]">{selectedSize}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => {
                  const avail = isSizeAvailable(size);
                  const active = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={!avail}
                      onClick={() => {
                        setSelectedSize(size);
                        setQuantity(1);
                      }}
                      className={`min-w-[48px] px-3.5 py-2 text-sm rounded-lg border transition-colors ${
                        active
                          ? 'gold-btn-gradient border-transparent font-semibold cursor-pointer'
                          : avail
                            ? 'border-[#D4AF6A]/35 text-[#F5EFE6] hover:border-[#D4AF6A] cursor-pointer'
                            : 'border-white/10 text-[#C8BDA9]/35 line-through cursor-not-allowed'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Color selector */}
          {product.colors.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#F5EFE6] font-medium">Cor</span>
                <span className="text-[#C8BDA9]">{selectedColor}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {product.colors.map((color) => {
                  const avail = isColorAvailable(color.name);
                  const active = selectedColor === color.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      disabled={!avail}
                      onClick={() => {
                        setSelectedColor(color.name);
                        setQuantity(1);
                      }}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs transition-colors ${
                        active
                          ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#F2DCA8] cursor-pointer'
                          : avail
                            ? 'border-white/15 text-[#F5EFE6] hover:border-[#D4AF6A]/50 cursor-pointer'
                            : 'border-white/10 text-[#C8BDA9]/35 line-through cursor-not-allowed opacity-55'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-white/30 flex items-center justify-center"
                        style={{ backgroundColor: color.hex }}
                        aria-hidden="true"
                      >
                        {active && <Check className="w-2.5 h-2.5 text-white drop-shadow" />}
                      </span>
                      {color.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stock & quantity */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="text-xs flex items-center justify-between">
              <span className="text-[#C8BDA9]">Disponibilidade</span>
              <span
                className={
                  variantStock <= 0
                    ? 'text-[#F09BBF] font-semibold'
                    : variantStock <= product.lowStockThreshold
                      ? 'text-amber-300 font-semibold'
                      : 'text-emerald-300 font-semibold'
                }
              >
                {variantStock <= 0
                  ? 'Indisponível nesta combinação'
                  : variantStock <= product.lowStockThreshold
                    ? `Últimas ${variantStock} unidade(s)`
                    : `Em stock (${variantStock} disponíveis)`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center h-12 border border-[#D4AF6A]/35 rounded-full bg-[#14100C]">
                <button
                  type="button"
                  disabled={!canBuy || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-full flex items-center justify-center text-[#E7CB8F] disabled:opacity-40 cursor-pointer"
                  aria-label="Diminuir quantidade"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold tabular-nums text-[#F5EFE6]">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={!canBuy || quantity >= variantStock}
                  onClick={() => setQuantity((q) => Math.min(variantStock, q + 1))}
                  className="w-11 h-full flex items-center justify-center text-[#E7CB8F] disabled:opacity-40 cursor-pointer"
                  aria-label="Aumentar quantidade"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!canBuy}
                onClick={handleAdd}
                className="flex-1 min-w-[150px] h-12 gold-btn-gradient rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <ShoppingBag className="w-4 h-4" />
                {canBuy ? 'Adicionar ao Carrinho' : 'Esgotado'}
              </button>

              <button
                type="button"
                onClick={() => toggleFavorite(product.id)}
                aria-label={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                className={`w-12 h-12 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  isFav
                    ? 'bg-[#9E2A5C] border-[#B83B72] text-white'
                    : 'border-[#D4AF6A]/40 text-[#E7CB8F] hover:bg-white/5'
                }`}
              >
                <Heart className={`w-5 h-5 ${isFav ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#120F0C] border border-white/10 text-xs text-[#C8BDA9] leading-relaxed">
            Pagamento disponível por <strong className="text-[#E7CB8F]">Multicaixa Express</strong> ou{' '}
            <strong className="text-[#E7CB8F]">Transferência Bancária (IBAN)</strong> no momento de
            finalizar a encomenda.
          </div>
        </div>
      </div>

      {/* Related products */}
      {related.length > 0 && (
        <section className="pt-8 border-t border-white/10 space-y-6">
          <h2 className="font-display text-3xl text-[#F5EFE6]">Produtos Relacionados</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
