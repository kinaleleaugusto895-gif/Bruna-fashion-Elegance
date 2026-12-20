import React from 'react';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';

export const FavoritesPage: React.FC = () => {
  const { favorites, products, navigate } = useStore();
  const favProducts = products.filter((p) => p.published && favorites.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
      <div className="border-b border-white/10 pb-4 sm:pb-5">
        <h1 className="font-display text-3xl sm:text-4xl text-[#F5EFE6]">Meus Favoritos</h1>
        <p className="text-xs sm:text-sm text-[#C8BDA9] mt-1 tabular-nums">
          {favProducts.length} {favProducts.length === 1 ? 'peça guardada' : 'peças guardadas'}
        </p>
      </div>

      {favProducts.length === 0 ? (
        <div className="rounded-2xl border border-[#D4AF6A]/20 bg-[#120F0C] p-10 sm:p-14 text-center space-y-4">
          <Heart className="w-12 h-12 text-[#9E2A5C]/60 mx-auto" />
          <h2 className="font-display text-2xl text-[#E7CB8F]">
            A sua lista de favoritos está vazia
          </h2>
          <p className="text-sm text-[#C8BDA9] max-w-md mx-auto">
            Clique no coração nas peças que mais gosta para as guardar aqui e voltar quando quiser.
          </p>
          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="gold-btn-gradient px-7 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
          >
            Descobrir Coleções
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {favProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};
