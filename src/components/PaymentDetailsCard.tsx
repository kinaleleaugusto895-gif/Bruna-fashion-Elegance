import React, { useState } from 'react';
import { Building2, Check, Copy, Smartphone } from 'lucide-react';
import { PAYMENT_INFO } from '../lib/constants';
import { useStore } from '../context/StoreContext';

interface PaymentDetailsCardProps {
  selectedMethod?: string;
  compact?: boolean;
  showTitle?: boolean;
}

export const PaymentDetailsCard: React.FC<PaymentDetailsCardProps> = ({
  selectedMethod,
  compact = false,
  showTitle = true,
}) => {
  const { notify } = useStore();
  const [copiedKey, setCopiedKey] = useState<'iban' | 'holder' | 'express' | null>(null);

  const handleCopy = async (key: 'iban' | 'holder' | 'express', value: string, label: string) => {
    try {
      await navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      notify(`${label} copiado com sucesso.`, 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      notify(`Copie manualmente: ${value}`, 'info');
    }
  };

  const highlightExpress = selectedMethod === 'Multicaixa Express';
  const highlightIban = selectedMethod === 'Transferência Bancária (IBAN)';

  return (
    <div className={`space-y-3 ${compact ? '' : 'text-left'}`}>
      {showTitle && (
        <p className="text-xs uppercase tracking-[0.16em] text-[#D4AF6A] font-semibold">
          Métodos de Pagamento
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Multicaixa Express */}
        <div
          className={`rounded-xl bg-[#080706] border p-4 space-y-2.5 transition-colors ${
            highlightExpress ? 'border-[#D4AF6A]' : 'border-[#D4AF6A]/25'
          }`}
        >
          <div className="flex items-center gap-2 text-[#E7CB8F]">
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Multicaixa Express
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="block text-[10px] uppercase tracking-wider text-[#C8BDA9]/70">
                Número Express
              </span>
              <span className="text-base font-semibold text-[#F5EFE6] tabular-nums tracking-wider">
                {PAYMENT_INFO.expressNumber}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('express', PAYMENT_INFO.expressNumber, 'Número Express')}
              className="min-w-[36px] min-h-[36px] rounded-lg border border-[#D4AF6A]/35 text-[#E7CB8F] hover:bg-[#D4AF6A]/15 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="Copiar número Multicaixa Express"
              title="Copiar número Express"
            >
              {copiedKey === 'express' ? <Check className="w-4 h-4" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* IBAN */}
        <div
          className={`rounded-xl bg-[#080706] border p-4 space-y-2.5 transition-colors ${
            highlightIban ? 'border-[#D4AF6A]' : 'border-[#D4AF6A]/25'
          }`}
        >
          <div className="flex items-center gap-2 text-[#E7CB8F]">
            <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Transferência (IBAN)
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-wider text-[#C8BDA9]/70">
                  Titular
                </span>
                <span className="text-xs font-semibold text-[#F5EFE6] leading-snug block">
                  {PAYMENT_INFO.ibanHolder}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('holder', PAYMENT_INFO.ibanHolder, 'Titular da conta')}
                className="min-w-[32px] min-h-[32px] rounded-lg border border-white/15 text-[#C8BDA9] hover:text-[#E7CB8F] hover:border-[#D4AF6A]/40 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Copiar titular da conta"
                title="Copiar titular"
              >
                {copiedKey === 'holder' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.08]">
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-wider text-[#C8BDA9]/70">
                  IBAN
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#E7CB8F] tabular-nums tracking-wide break-all block">
                  {PAYMENT_INFO.iban}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('iban', PAYMENT_INFO.iban, 'IBAN')}
                className="min-w-[36px] min-h-[36px] rounded-lg border border-[#D4AF6A]/35 text-[#E7CB8F] hover:bg-[#D4AF6A]/15 flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Copiar IBAN"
                title="Copiar IBAN"
              >
                {copiedKey === 'iban' ? <Check className="w-4 h-4" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {!compact && (
        <p className="text-[11px] text-[#C8BDA9]/80 leading-relaxed">
          Após efetuar o pagamento, envie o comprovativo pelo WhatsApp indicando o número da sua encomenda para validação imediata.
        </p>
      )}
    </div>
  );
};
