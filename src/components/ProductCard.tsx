import React, { useState } from 'react';
import { Heart, ShoppingCart, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKz } from '../lib/format';
import { Product } from '../types/store';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { navigate, favorites, toggleFavorite, addToCart } = useStore();
  const [imgFailed, setImgFailed] = useState(false);

  const isFav = favorites.includes(product.id);
  const hasPromo =
    typeof product.promoPrice === 'number' &&
    product.promoPrice > 0 &&
    product.promoPrice < product.price;
  const outOfStock = product.stock <= 0;

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (outOfStock) return;
    // Pick first available variant
    let pickedSize = product.sizes[0] || 'Único';
    let pickedColor = product.colors[0]?.name || 'Padrão';
    if (product.variantStocks && Object.keys(product.variantStocks).length > 0) {
      const availEntry = Object.entries(product.variantStocks).find(([, qty]) => qty > 0);
      if (availEntry) {
        const [s, c] = availEntry[0].split('__');
        if (s) pickedSize = s;
        if (c) pickedColor = c;
      }
    }
    await addToCart(product, pickedSize, pickedColor, 1);
  };

  return (
    <article
      onClick={() => navigate('product', { productId: product.id })}
      className="group relative flex flex-col bg-[#14100C] border border-[#D4AF6A]/20 rounded-xl overflow-hidden cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#D4AF6A]/55"
    >
      {/* Image area (3:4 consistent editorial aspect ratio) */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#1B1611]">
        {product.images[0] && !imgFailed ? (
          <img
            src={product.images[0]}
            alt={product.name}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#1D1711] to-[#110D09] text-[#D4AF6A]/60 p-4 text-center">
            <Sparkles className="w-8 h-8 mb-2" aria-hidden="true" />
            <span className="font-display text-lg text-[#E7CB8F]">{product.name}</span>
          </div>
        )}

        {/* Measured scrim at bottom for price/title legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#080706]/90 via-[#080706]/40 to-transparent"
        />

        {/* Single crisp status badge (matches reference: gold Novo or plum Promoção) */}
        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex items-center gap-1">
          {outOfStock ? (
            <span className="px-2 py-0.5 rounded-full text-[9.5px] sm:text-[11px] font-semibold bg-[#1A1613]/90 text-[#C8BDA9] border border-white/20">
              Esgotado
            </span>
          ) : hasPromo ? (
            <span className="px-2 py-0.5 rounded-full text-[9.5px] sm:text-[11px] font-semibold bg-[#9E2A5C] text-white shadow-sm">
              Promoção
            </span>
          ) : product.isNew ? (
            <span className="px-2 py-0.5 rounded-full text-[9.5px] sm:text-[11px] font-semibold bg-[#D4AF6A] text-[#140F08] shadow-sm">
              Novo
            </span>
          ) : null}
        </div>

        {/* Favorite toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(product.id);
          }}
          aria-label={isFav ? `Remover ${product.name} dos favoritos` : `Adicionar ${product.name} aos favoritos`}
          className={`absolute top-2 left-2 sm:top-3 sm:left-3 w-8 h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
            isFav
              ? 'bg-[#9E2A5C] border-[#B83B72] text-white'
              : 'bg-[#080706]/80 border-white/20 text-[#F5EFE6]/85 hover:border-[#D4AF6A] hover:text-[#E7CB8F]'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
        </button>

        {/* Bottom overlay matching reference card style */}
        <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3.5 flex items-end justify-between gap-1.5 sm:gap-2">
          <div className="min-w-0">
            <h3 className="text-[12.5px] sm:text-[15px] font-semibold text-[#F5EFE6] truncate leading-snug">
              {product.name}
            </h3>
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0 mt-0.5 tabular-nums">
              <span className="text-[12px] sm:text-sm font-semibold text-[#E7CB8F]">
                {formatKz(hasPromo ? product.promoPrice! : product.price)}
              </span>
              {hasPromo && (
                <span className="text-[10px] sm:text-xs text-[#C8BDA9]/70 line-through">
                  {formatKz(product.price)}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={handleQuickAdd}
            aria-label={outOfStock ? 'Produto esgotado' : `Adicionar ${product.name} ao carrinho`}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full shrink-0 border border-[#D4AF6A]/60 bg-[#080706]/85 text-[#E7CB8F] hover:bg-[#D4AF6A] hover:text-[#120E08] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>
    </article>
  );
};
