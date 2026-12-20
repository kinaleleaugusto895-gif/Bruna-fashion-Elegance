import React from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKz } from '../lib/format';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useStore();

  if (!cartDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/75"
        onClick={() => setCartDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Carrinho de compras"
        className="relative z-10 w-full max-w-md bg-[#0E0B08] border-l border-[#D4AF6A]/25 h-[100dvh] flex flex-col shadow-2xl"
      >
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#D4AF6A]" />
            <h2 className="font-display text-2xl text-[#F5EFE6]">
              O Seu Carrinho <span className="text-base font-sans text-[#C8BDA9] tabular-nums">({cartCount})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="p-2 text-[#C8BDA9] hover:text-white cursor-pointer"
            aria-label="Fechar carrinho"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-12 h-12 text-[#D4AF6A]/35 mb-4" />
              <p className="font-display text-2xl text-[#E7CB8F] mb-2">
                O seu carrinho está vazio
              </p>
              <p className="text-sm text-[#C8BDA9] mb-6 max-w-xs">
                Explore as nossas coleções exclusivas e adicione as suas peças preferidas.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('catalog');
                }}
                className="gold-btn-gradient px-6 py-2.5 text-sm font-semibold rounded-full cursor-pointer"
              >
                Explorar Coleção
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.itemId}
                className="flex gap-3.5 pb-4 border-b border-white/[0.08]"
              >
                <div className="w-20 h-24 shrink-0 bg-[#1A1510] rounded-lg overflow-hidden border border-[#D4AF6A]/20">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#C8BDA9]">
                      Sem foto
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F5EFE6] truncate">
                        {item.productName}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.itemId)}
                        className="text-[#C8BDA9]/60 hover:text-[#F09BBF] cursor-pointer"
                        aria-label={`Remover ${item.productName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#C8BDA9] mt-0.5">
                      Tamanho: <span className="text-[#F5EFE6]">{item.size}</span> · Cor:{' '}
                      <span className="text-[#F5EFE6]">{item.color}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#D4AF6A]/30 rounded-full bg-[#16120E]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.itemId, item.quantity - 1)}
                        className="w-7 h-7 flex items-center justify-center text-[#E7CB8F] hover:bg-white/5 rounded-l-full cursor-pointer"
                        aria-label="Diminuir quantidade"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums text-[#F5EFE6]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.itemId, item.quantity + 1)}
                        className="w-7 h-7 flex items-center justify-center text-[#E7CB8F] hover:bg-white/5 rounded-r-full cursor-pointer"
                        aria-label="Aumentar quantidade"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#E7CB8F] tabular-nums">
                      {formatKz(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="px-5 sm:px-6 py-4 sm:py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#0B0907] space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#C8BDA9]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatKz(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#F5EFE6] font-semibold text-base pt-1.5 border-t border-white/10">
                <span>Total estimado</span>
                <span className="text-[#E7CB8F] tabular-nums">{formatKz(cartSubtotal)}</span>
              </div>
              <p className="text-[11px] text-[#C8BDA9]/70 pt-1">
                Sem cobrança online nesta fase. A confirmação da entrega é feita pela nossa equipa.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('checkout');
                }}
                className="w-full gold-btn-gradient py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                Finalizar Encomenda
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  navigate('cart');
                }}
                className="w-full py-2.5 rounded-full text-xs font-medium text-[#E7CB8F] border border-[#D4AF6A]/35 hover:bg-white/5 cursor-pointer"
              >
                Ver carrinho completo
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
