import React, { useEffect, useState } from 'react';
import { Package, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatDatePt, formatKz, statusColorClasses } from '../lib/format';
import { isValidOrderNumber } from '../lib/validation';
import { lookupOrderStatusApi } from '../services/apiClient';
import { ORDER_STATUSES, OrderLookup } from '../types/store';

export const TrackOrderPage: React.FC = () => {
  const { lastOrderNumber } = useStore();
  const [code, setCode] = useState(lastOrderNumber || '');
  const [result, setResult] = useState<OrderLookup | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runLookup = async (rawCode: string) => {
    const normalized = rawCode.trim().toUpperCase();
    setError('');
    setResult(null);
    setSearched(false);
    if (!isValidOrderNumber(normalized)) {
      setError('Introduza um código válido (ex: BF-2026-AB12CD).');
      return;
    }
    setLoading(true);
    try {
      const data = await lookupOrderStatusApi(normalized);
      setResult(data);
      setSearched(true);
    } catch {
      setError('Não foi possível consultar o estado neste momento.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (lastOrderNumber) {
      setCode(lastOrderNumber);
      runLookup(lastOrderNumber);
    }
  }, [lastOrderNumber]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runLookup(code);
  };

  const progressSteps: OrderLookup['status'][] = ORDER_STATUSES.filter((s) => s !== 'Cancelada');
  const currentStepIdx = result ? progressSteps.indexOf(result.status) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 md:py-16 space-y-6 sm:space-y-8">
      <div className="text-center space-y-2">
        <h1 className="font-display text-4xl md:text-5xl text-[#F5EFE6]">
          Consultar Encomenda
        </h1>
        <p className="text-sm text-[#C8BDA9]">
          Introduza o número único da sua encomenda para acompanhar o estado atual.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#D4AF6A] absolute left-4 top-3.5" />
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Ex: BF-2026-AB12CD"
            aria-label="Número da encomenda"
            className="w-full h-12 pl-11 pr-4 rounded-full bg-[#120F0C] border border-[#D4AF6A]/35 text-sm text-[#F5EFE6] tracking-wider focus:outline-none focus:border-[#D4AF6A]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="gold-btn-gradient h-12 px-8 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-50 shrink-0"
        >
          {loading ? 'A consultar...' : 'Consultar'}
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-[#9E2A5C]/20 border border-[#9E2A5C]/50 text-sm text-[#F5C6DB] text-center">
          {error}
        </div>
      )}

      {searched && !result && (
        <div className="p-8 rounded-2xl bg-[#120F0C] border border-white/10 text-center space-y-2">
          <Package className="w-10 h-10 text-[#C8BDA9]/40 mx-auto" />
          <p className="font-display text-2xl text-[#E7CB8F]">Encomenda não encontrada</p>
          <p className="text-xs text-[#C8BDA9]">
            Confirme o código recebido no final da sua compra e tente novamente.
          </p>
        </div>
      )}

      {result && (
        <div className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/30 p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <span className="text-xs text-[#C8BDA9] block">Código</span>
              <span className="text-2xl font-semibold text-[#E7CB8F] tabular-nums">
                {result.orderNumber}
              </span>
            </div>
            <span className={`px-4 py-1.5 rounded-full text-xs font-semibold border ${statusColorClasses(result.status)}`}>
              {result.status}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-xs text-[#C8BDA9] block">Artigos</span>
              <span className="text-[#F5EFE6] font-medium tabular-nums">{result.itemCount}</span>
            </div>
            <div>
              <span className="text-xs text-[#C8BDA9] block">Valor Total</span>
              <span className="text-[#E7CB8F] font-semibold tabular-nums">{formatKz(result.total)}</span>
            </div>
            <div>
              <span className="text-xs text-[#C8BDA9] block">Destino</span>
              <span className="text-[#F5EFE6] font-medium">{result.province}</span>
            </div>
            <div>
              <span className="text-xs text-[#C8BDA9] block">Atualização</span>
              <span className="text-[#F5EFE6] text-xs">{formatDatePt(result.updatedAt)}</span>
            </div>
          </div>

          {result.status !== 'Cancelada' && (
            <div className="pt-4 border-t border-white/10 overflow-x-auto">
              <div className="grid grid-cols-5 gap-2 min-w-[340px]">
                {progressSteps.map((step, i) => {
                  const done = i <= currentStepIdx;
                  return (
                    <div key={step} className="text-center space-y-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          done ? 'bg-[#D4AF6A]' : 'bg-white/10'
                        }`}
                      />
                      <span
                        className={`text-[10px] sm:text-xs block leading-tight ${
                          done ? 'text-[#E7CB8F] font-medium' : 'text-[#C8BDA9]/50'
                        }`}
                      >
                        {step}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-[11px] text-[#C8BDA9]/65">
            Por motivos de privacidade, esta consulta pública não apresenta dados pessoais ou endereço completo.
          </p>
        </div>
      )}
    </div>
  );
};
