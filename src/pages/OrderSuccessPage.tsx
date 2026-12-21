import React from 'react';
import { CheckCircle2, Copy, Search, ShoppingBag } from 'lucide-react';
import { PaymentDetailsCard } from '../components/PaymentDetailsCard';
import { WhatsAppIcon } from '../components/SocialIcons';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppHref } from '../lib/format';

export const OrderSuccessPage: React.FC = () => {
  const { lastOrderNumber, navigate, settings, notify, user } = useStore();
  const orderNum = lastOrderNumber || '—';

  const lastPaymentMethod = (() => {
    try {
      return sessionStorage.getItem('bf_last_payment_method') || undefined;
    } catch {
      return undefined;
    }
  })();

  const handleCopy = () => {
    if (!lastOrderNumber) return;
    navigator.clipboard?.writeText(lastOrderNumber);
    notify('Número de encomenda copiado.', 'success');
  };

  const waHref = buildWhatsAppHref(
    settings.whatsapp,
    `Olá Boutique Bruna Fashion! Acabei de registar a encomenda ${orderNum}${
      lastPaymentMethod ? ` (${lastPaymentMethod})` : ''
    } e gostaria de enviar o comprovativo / acompanhar os próximos passos.`,
  );

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 md:py-20">
      <div className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/40 p-6 sm:p-8 md:p-10 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-[#E7CB8F]" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl text-[#F5EFE6]">Encomenda Recebida</h1>
          <p className="text-sm text-[#C8BDA9] max-w-md mx-auto leading-relaxed">
            Obrigada por escolher a Boutique Bruna Fashion. A sua encomenda foi registada com sucesso.
          </p>
        </div>

        <div className="inline-flex items-center gap-3 px-6 py-4 rounded-xl bg-[#080706] border border-[#D4AF6A]/35">
          <div className="text-left">
            <span className="text-[11px] uppercase tracking-widest text-[#C8BDA9] block">
              Número da Encomenda
            </span>
            <span className="text-xl md:text-2xl font-semibold text-[#E7CB8F] tabular-nums tracking-wider">
              {orderNum}
            </span>
          </div>
          {lastOrderNumber && (
            <button
              type="button"
              onClick={handleCopy}
              className="p-2 text-[#D4AF6A] hover:text-white cursor-pointer"
              aria-label="Copiar número da encomenda"
            >
              <Copy className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="pt-2 border-t border-white/10">
          <PaymentDetailsCard selectedMethod={lastPaymentMethod} />
        </div>

        <p className="text-xs text-[#C8BDA9]/80 max-w-md mx-auto leading-relaxed">
          Guarde o número da encomenda para consultar o estado a qualquer momento. Após o pagamento, envie o comprovativo pelo WhatsApp para agilizarmos a entrega.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-2.5 rounded-full bg-[#1C8B4C] hover:bg-[#22A35A] text-sm text-white font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <WhatsAppIcon className="w-4 h-4" />
              Enviar Comprovativo
            </a>
          )}

          <button
            type="button"
            onClick={() => navigate('track-order', { orderNumber: lastOrderNumber || undefined })}
            className="gold-btn-gradient px-6 py-2.5 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            Consultar Estado
          </button>

          {user && (
            <button
              type="button"
              onClick={() => navigate('account')}
              className="px-6 py-2.5 rounded-full border border-[#D4AF6A]/40 text-sm text-[#E7CB8F] hover:bg-white/5 cursor-pointer"
            >
              Ver Minhas Encomendas
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('catalog')}
            className="px-5 py-2.5 rounded-full text-sm text-[#C8BDA9] hover:text-[#F5EFE6] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            Continuar a comprar
          </button>
        </div>
      </div>
    </div>
  );
};
