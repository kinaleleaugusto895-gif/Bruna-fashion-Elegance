import React from 'react';
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatKz } from '../lib/format';

export const CartPage: React.FC = () => {
  const { cart, cartSubtotal, updateCartQuantity, removeFromCart, navigate } = useStore();

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-5">
        <ShoppingBag className="w-14 h-14 text-[#D4AF6A]/40 mx-auto" />
        <h1 className="font-display text-4xl text-[#E7CB8F]">O seu carrinho está vazio</h1>
        <p className="text-sm text-[#C8BDA9] max-w-md mx-auto">
          Ainda não adicionou nenhuma peça. Descubra as coleções da Boutique Bruna Fashion.
        </p>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="gold-btn-gradient px-8 py-3 rounded-full text-sm font-semibold cursor-pointer"
        >
          Explorar Coleção
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-4xl text-[#F5EFE6]">Carrinho de Compras</h1>
          <p className="text-sm text-[#C8BDA9] mt-1">
            Revise os tamanhos, cores e quantidades antes de confirmar a sua encomenda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="inline-flex items-center gap-2 text-sm text-[#E7CB8F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Continuar a comprar
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          {cart.map((item) => (
            <div
              key={item.itemId}
              className="flex flex-row gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20"
            >
              <button
                type="button"
                onClick={() => navigate('product', { productId: item.productId })}
                className="w-20 h-28 sm:w-24 sm:h-32 shrink-0 rounded-lg overflow-hidden bg-[#1A1510] cursor-pointer"
              >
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
              </button>

              <div className="flex-1 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#F5EFE6]">{item.productName}</h2>
                    <p className="text-xs text-[#C8BDA9] mt-1">
                      Ref. {item.reference} · Tamanho: <span className="text-[#F5EFE6]">{item.size}</span> · Cor:{' '}
                      <span className="text-[#F5EFE6]">{item.color}</span>
                    </p>
                    <p className="text-sm text-[#E7CB8F] mt-1 tabular-nums">
                      {formatKz(item.unitPrice)} / unidade
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.itemId)}
                    className="p-2 text-[#C8BDA9]/65 hover:text-[#F09BBF] cursor-pointer"
                    aria-label={`Remover ${item.productName}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                  <div className="inline-flex items-center border border-[#D4AF6A]/35 rounded-full bg-[#080706]">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.itemId, item.quantity - 1)}
                      className="w-9 h-9 flex items-center justify-center text-[#E7CB8F] cursor-pointer"
                      aria-label="Diminuir quantidade"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.itemId, item.quantity + 1)}
                      className="w-9 h-9 flex items-center justify-center text-[#E7CB8F] cursor-pointer"
                      aria-label="Aumentar quantidade"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="text-base font-semibold text-[#E7CB8F] tabular-nums">
                    {formatKz(item.unitPrice * item.quantity)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4 rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/30 p-6 space-y-5 lg:sticky lg:top-32">
          <h2 className="font-display text-2xl text-[#F5EFE6]">Resumo</h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-[#C8BDA9]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatKz(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[#F5EFE6] font-semibold text-lg pt-3 border-t border-white/10">
              <span>Total</span>
              <span className="text-[#E7CB8F] tabular-nums">{formatKz(cartSubtotal)}</span>
            </div>
          </div>

          <p className="text-xs text-[#C8BDA9]/80 leading-relaxed">
            Aceitamos pagamento por Multicaixa Express ou Transferência Bancária (IBAN). Ao finalizar, receberá o número único da encomenda e os dados de pagamento.
          </p>

          <button
            type="button"
            onClick={() => navigate('checkout')}
            className="w-full gold-btn-gradient py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            Finalizar Encomenda
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </div>
  );
};
