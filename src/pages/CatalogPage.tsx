import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { toMs } from '../lib/format';

const PAGE_SIZE = 8;

type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'popular';

export const CatalogPage: React.FC = () => {
  const { products, categories, catalogPreset, loadingCatalog } = useStore();

  const [search, setSearch] = useState(catalogPreset.search || '');
  const [selectedCat, setSelectedCat] = useState(catalogPreset.categoryId || '');
  const [onlyPromos, setOnlyPromos] = useState(Boolean(catalogPreset.onlyPromos));
  const [onlyNew, setOnlyNew] = useState(Boolean(catalogPreset.onlyNew));
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSearch(catalogPreset.search || '');
    setSelectedCat(catalogPreset.categoryId || '');
    setOnlyPromos(Boolean(catalogPreset.onlyPromos));
    setOnlyNew(Boolean(catalogPreset.onlyNew));
    setPage(1);
  }, [catalogPreset]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.published) return false;
      if (selectedCat && p.categoryId !== selectedCat) return false;
      if (onlyPromos && !(typeof p.promoPrice === 'number' && p.promoPrice > 0 && p.promoPrice < p.price)) {
        return false;
      }
      if (onlyNew && !p.isNew) return false;
      if (onlyInStock && p.stock <= 0) return false;
      if (
        q &&
        !`${p.name} ${p.reference} ${p.categoryName} ${p.description}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const priceOf = (p: typeof list[number]) =>
      typeof p.promoPrice === 'number' && p.promoPrice > 0 && p.promoPrice < p.price
        ? p.promoPrice
        : p.price;

    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return priceOf(a) - priceOf(b);
      if (sortBy === 'price_desc') return priceOf(b) - priceOf(a);
      if (sortBy === 'popular') return (b.soldCount || 0) - (a.soldCount || 0);
      return toMs(b.createdAt) - toMs(a.createdAt);
    });
  }, [products, search, selectedCat, onlyPromos, onlyNew, onlyInStock, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const clearFilters = () => {
    setSearch('');
    setSelectedCat('');
    setOnlyPromos(false);
    setOnlyNew(false);
    setOnlyInStock(false);
    setSortBy('newest');
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5 sm:pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl text-[#F5EFE6]">
            {onlyPromos ? 'Promoções Especiais' : onlyNew ? 'Novidades' : 'Catálogo de Coleções'}
          </h1>
          <p className="text-xs sm:text-sm text-[#C8BDA9] mt-1 tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'peça encontrada' : 'peças encontradas'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-[#D4AF6A] absolute left-3 top-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Nome, referência ou categoria..."
              className="h-10 w-full sm:w-64 pl-9 pr-3 bg-[#14100C] border border-[#D4AF6A]/30 rounded-full text-sm text-[#F5EFE6] placeholder:text-[#C8BDA9]/60 focus:outline-none focus:border-[#D4AF6A]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Ordenar produtos"
            className="h-10 w-full sm:w-auto px-4 bg-[#14100C] border border-[#D4AF6A]/30 rounded-full text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
          >
            <option value="newest">Mais recentes</option>
            <option value="price_asc">Menor preço</option>
            <option value="price_desc">Maior preço</option>
            <option value="popular">Mais procurados</option>
          </select>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs text-[#C8BDA9] mr-2">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF6A]" />
          Filtros:
        </span>
        <button
          type="button"
          onClick={() => {
            setSelectedCat('');
            setPage(1);
          }}
          className={`px-3.5 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
            selectedCat === ''
              ? 'gold-btn-gradient border-transparent font-semibold'
              : 'border-[#D4AF6A]/25 text-[#F5EFE6]/85 hover:border-[#D4AF6A]'
          }`}
        >
          Todas
        </button>
        {categories.filter((c) => c.active).map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setSelectedCat(cat.id === selectedCat ? '' : cat.id);
              setPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
              selectedCat === cat.id
                ? 'gold-btn-gradient border-transparent font-semibold'
                : 'border-[#D4AF6A]/25 text-[#F5EFE6]/85 hover:border-[#D4AF6A]'
            }`}
          >
            {cat.name}
          </button>
        ))}

        <button
          type="button"
          onClick={() => {
            setOnlyPromos((v) => !v);
            setPage(1);
          }}
          className={`px-3.5 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
            onlyPromos
              ? 'bg-[#9E2A5C] border-[#B83B72] text-white font-semibold'
              : 'border-[#9E2A5C]/45 text-[#F09BBF] hover:bg-[#9E2A5C]/15'
          }`}
        >
          Promoções
        </button>
        <button
          type="button"
          onClick={() => {
            setOnlyNew((v) => !v);
            setPage(1);
          }}
          className={`px-3.5 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
            onlyNew
              ? 'bg-[#D4AF6A] border-[#D4AF6A] text-[#140F08] font-semibold'
              : 'border-[#D4AF6A]/35 text-[#E7CB8F] hover:bg-[#D4AF6A]/15'
          }`}
        >
          Novidades
        </button>
        <button
          type="button"
          onClick={() => {
            setOnlyInStock((v) => !v);
            setPage(1);
          }}
          className={`px-3.5 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
            onlyInStock
              ? 'bg-emerald-700/80 border-emerald-500 text-white font-semibold'
              : 'border-white/20 text-[#C8BDA9] hover:border-white/40'
          }`}
        >
          Em stock
        </button>

        {(search || selectedCat || onlyPromos || onlyNew || onlyInStock) && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[#C8BDA9] hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Limpar
          </button>
        )}
      </div>

      {/* Product Grid */}
      {loadingCatalog ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="aspect-[3/4] rounded-xl bg-[#14100C] border border-white/10 animate-pulse" />
          ))}
        </div>
      ) : paginated.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {paginated.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#D4AF6A]/20 bg-[#120F0C] p-12 text-center space-y-3">
          <h2 className="font-display text-2xl text-[#E7CB8F]">
            Nenhuma peça encontrada
          </h2>
          <p className="text-sm text-[#C8BDA9]">
            Tente ajustar a pesquisa ou remover alguns filtros ativos.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="gold-btn-gradient px-6 py-2 rounded-full text-sm font-semibold cursor-pointer mt-2"
          >
            Limpar filtros
          </button>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="w-9 h-9 rounded-full border border-[#D4AF6A]/30 flex items-center justify-center text-[#E7CB8F] disabled:opacity-35 cursor-pointer"
            aria-label="Página anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm text-[#C8BDA9] tabular-nums">
            Página {safePage} de {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="w-9 h-9 rounded-full border border-[#D4AF6A]/30 flex items-center justify-center text-[#E7CB8F] disabled:opacity-35 cursor-pointer"
            aria-label="Página seguinte"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
