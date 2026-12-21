import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, ShieldCheck, ShoppingBag, Smartphone } from 'lucide-react';
import { PaymentDetailsCard } from '../components/PaymentDetailsCard';
import { useStore } from '../context/StoreContext';
import { ANGOLA_PROVINCES, PAYMENT_METHOD_OPTIONS } from '../lib/constants';
import { formatKz, generateRequestId, variantKey } from '../lib/format';
import { CheckoutFormInput, validateCheckoutForm } from '../lib/validation';
import { placeOrderApi } from '../services/apiClient';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    products,
    user,
    userProfile,
    clearCart,
    navigate,
    notify,
    refreshCatalog,
    openAuthModal,
  } = useStore();

  const [form, setForm] = useState<CheckoutFormInput>({
    customerName: '',
    phone: '',
    whatsapp: '',
    province: 'Luanda',
    municipality: '',
    neighborhood: '',
    address: '',
    notes: '',
    paymentMethod: PAYMENT_METHOD_OPTIONS[0].id,
  });
  const [step, setStep] = useState<'form' | 'review'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  // Stable idempotency key per checkout session to block duplicate orders
  const [requestId] = useState(() => generateRequestId());

  useEffect(() => {
    if (userProfile) {
      setForm((prev) => ({
        customerName: prev.customerName || userProfile.fullName || '',
        phone: prev.phone || userProfile.phone || '',
        whatsapp: prev.whatsapp || userProfile.whatsapp || userProfile.phone || '',
        province: prev.province || userProfile.province || 'Luanda',
        municipality: prev.municipality || userProfile.municipality || '',
        neighborhood: prev.neighborhood || userProfile.neighborhood || '',
        address: prev.address || userProfile.address || '',
        notes: prev.notes,
        paymentMethod: prev.paymentMethod || PAYMENT_METHOD_OPTIONS[0].id,
      }));
    }
  }, [userProfile]);

  // Stock sanity check against current catalog
  const stockIssues = useMemo(() => {
    const issues: string[] = [];
    for (const item of cart) {
      const prod = products.find((p) => p.id === item.productId);
      if (!prod) continue;
      if (!prod.published || prod.stock <= 0) {
        issues.push(`"${item.productName}" encontra-se esgotado.`);
      } else {
        const key = variantKey(item.size, item.color);
        const avail = prod.variantStocks && key in prod.variantStocks ? prod.variantStocks[key] : prod.stock;
        if (avail < item.quantity) {
          issues.push(
            `"${item.productName}" (${item.size} / ${item.color}) tem apenas ${avail} unidade(s) em stock.`,
          );
        }
      }
    }
    return issues;
  }, [cart, products]);

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-[#D4AF6A]/40 mx-auto" />
        <h1 className="font-display text-3xl text-[#E7CB8F]">Sem artigos para encomendar</h1>
        <button
          type="button"
          onClick={() => navigate('catalog')}
          className="gold-btn-gradient px-7 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
        >
          Explorar Coleção
        </button>
      </div>
    );
  }

  const handleGoReview = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (stockIssues.length > 0) {
      setError(stockIssues[0]);
      return;
    }
    const validationErr = validateCheckoutForm(form);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setStep('review');
    window.scrollTo(0, 0);
  };

  const handleConfirmOrder = async () => {
    if (submitting) return;
    setError('');
    if (stockIssues.length > 0) {
      setError(stockIssues[0]);
      return;
    }
    setSubmitting(true);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const res = await placeOrderApi(
        {
          clientRequestId: requestId,
          customerName: form.customerName,
          phone: form.phone,
          whatsapp: form.whatsapp || form.phone,
          province: form.province,
          municipality: form.municipality,
          neighborhood: form.neighborhood,
          address: form.address,
          notes: form.notes,
          paymentMethod: form.paymentMethod || PAYMENT_METHOD_OPTIONS[0].id,
          items: cart,
        },
        idToken,
        user?.uid || null,
      );
      await clearCart();
      await refreshCatalog();
      if (form.paymentMethod) {
        try {
          sessionStorage.setItem('bf_last_payment_method', form.paymentMethod);
        } catch {
          // Ignore storage restrictions
        }
      }
      notify(`Encomenda ${res.orderNumber} confirmada!`, 'success');
      navigate('order-success', { orderNumber: res.orderNumber });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a encomenda. Verifique o stock e tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6 sm:space-y-8">
      <button
        type="button"
        onClick={() => (step === 'review' ? setStep('form') : navigate('cart'))}
        className="inline-flex items-center gap-2 text-sm text-[#C8BDA9] hover:text-[#E7CB8F] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {step === 'review' ? 'Voltar aos dados de entrega' : 'Voltar ao carrinho'}
      </button>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-4xl text-[#F5EFE6]">Finalizar Encomenda</h1>
          <p className="text-sm text-[#C8BDA9] mt-1">
            {step === 'form'
              ? 'Preencha os dados para entrega e escolha o método de pagamento.'
              : 'Confirme atentamente o resumo e os dados de pagamento antes de registar a encomenda.'}
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="text-xs text-[#E7CB8F] underline cursor-pointer shrink-0"
          >
            Já tem conta? Iniciar sessão para guardar histórico
          </button>
        )}
      </div>

      {stockIssues.length > 0 && (
        <div className="p-4 rounded-xl bg-[#9E2A5C]/20 border border-[#9E2A5C]/50 text-sm text-[#F5C6DB] space-y-1">
          {stockIssues.map((msg) => (
            <p key={msg}>{msg}</p>
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-[#9E2A5C]/20 border border-[#9E2A5C]/50 text-sm text-[#F5C6DB]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          {step === 'form' ? (
            <form
              onSubmit={handleGoReview}
              className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/25 p-5 sm:p-6 md:p-8 space-y-5"
            >
              <h2 className="font-display text-2xl text-[#E7CB8F]">Dados para Entrega</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Nome completo *</label>
                  <input
                    type="text"
                    required
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="Ex: Maria Fernandes"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Número de telefone *</label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="+244 ..."
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">WhatsApp</label>
                  <input
                    type="tel"
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="Igual ao telefone se vazio"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Província *</label>
                  <select
                    required
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  >
                    {ANGOLA_PROVINCES.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Município *</label>
                  <input
                    type="text"
                    required
                    value={form.municipality}
                    onChange={(e) => setForm({ ...form, municipality: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="Ex: Belas, Luanda, Talatona..."
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Bairro *</label>
                  <input
                    type="text"
                    required
                    value={form.neighborhood}
                    onChange={(e) => setForm({ ...form, neighborhood: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="Nome do bairro"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Endereço detalhado *</label>
                  <input
                    type="text"
                    required
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="Rua, prédio, ponto de referência..."
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Observações (opcional)</label>
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full p-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="Instruções de horário ou referências adicionais..."
                  />
                </div>
              </div>

              {/* Payment method selection */}
              <div className="pt-4 border-t border-white/10 space-y-3.5">
                <h3 className="font-display text-xl text-[#E7CB8F]">Método de Pagamento</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PAYMENT_METHOD_OPTIONS.map((opt) => {
                    const selected = form.paymentMethod === opt.id;
                    const Icon = opt.id === 'Multicaixa Express' ? Smartphone : Building2;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setForm({ ...form, paymentMethod: opt.id })}
                        className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 ${
                          selected
                            ? 'border-[#D4AF6A] bg-[#D4AF6A]/12'
                            : 'border-white/10 bg-[#080706] hover:border-[#D4AF6A]/45'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            selected ? 'text-[#E7CB8F]' : 'text-[#C8BDA9]/70'
                          }`}
                        />
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-[#F5EFE6] block">
                            {opt.label}
                          </span>
                          <span className="text-[11px] text-[#C8BDA9]/75 leading-snug block mt-0.5">
                            {opt.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <PaymentDetailsCard selectedMethod={form.paymentMethod} showTitle={false} />
              </div>

              <button
                type="submit"
                disabled={stockIssues.length > 0}
                className="w-full gold-btn-gradient py-3 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-45"
              >
                Rever Resumo da Encomenda
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/35 p-6 md:p-8 space-y-6">
              <div className="flex items-center gap-2.5 text-[#E7CB8F]">
                <CheckCircle2 className="w-5 h-5" />
                <h2 className="font-display text-2xl">Confirmação da Encomenda</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-[#080706] p-4 rounded-xl border border-white/10">
                <div>
                  <span className="text-xs text-[#C8BDA9] block">Cliente</span>
                  <span className="text-[#F5EFE6] font-medium">{form.customerName}</span>
                </div>
                <div>
                  <span className="text-xs text-[#C8BDA9] block">Telefone / WhatsApp</span>
                  <span className="text-[#F5EFE6] font-medium tabular-nums">
                    {form.phone}
                    {form.whatsapp && form.whatsapp !== form.phone ? ` · ${form.whatsapp}` : ''}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-xs text-[#C8BDA9] block">Endereço de Entrega</span>
                  <span className="text-[#F5EFE6]">
                    {form.address}, {form.neighborhood} — {form.municipality}, {form.province}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-[#C8BDA9] block">Método de Pagamento</span>
                  <span className="text-[#E7CB8F] font-semibold">
                    {form.paymentMethod || PAYMENT_METHOD_OPTIONS[0].id}
                  </span>
                </div>
                {form.notes && (
                  <div className="sm:col-span-2">
                    <span className="text-xs text-[#C8BDA9] block">Observações</span>
                    <span className="text-[#F5EFE6]">{form.notes}</span>
                  </div>
                )}
              </div>

              <PaymentDetailsCard selectedMethod={form.paymentMethod} />

              <div className="p-4 rounded-xl bg-[#D4AF6A]/10 border border-[#D4AF6A]/30 text-xs text-[#F2DCA8] leading-relaxed">
                <strong>Como pagar:</strong> Após confirmar, receberá um número único de encomenda. Efetue a transferência por Multicaixa Express ou IBAN e envie o comprovativo pelo WhatsApp para confirmação imediata.
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="px-6 py-3 rounded-full border border-[#D4AF6A]/35 text-sm text-[#E7CB8F] hover:bg-white/5 cursor-pointer"
                >
                  Editar Dados
                </button>
                <button
                  type="button"
                  disabled={submitting || stockIssues.length > 0}
                  onClick={handleConfirmOrder}
                  className="flex-1 min-w-[200px] gold-btn-gradient py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {submitting ? 'A registar encomenda...' : 'Confirmar Encomenda'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Order Summary sidebar */}
        <aside className="lg:col-span-5 rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/25 p-6 space-y-5 lg:sticky lg:top-32">
          <h2 className="font-display text-2xl text-[#F5EFE6]">Resumo dos Artigos</h2>
          <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.itemId} className="flex gap-3 pb-3 border-b border-white/[0.06]">
                <div className="w-14 h-18 rounded-md overflow-hidden bg-[#1A1510] shrink-0">
                  {item.imageUrl && (
                    <img src={item.imageUrl} alt={item.productName} className="w-full h-full object-cover object-center" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#F5EFE6] truncate">{item.productName}</p>
                  <p className="text-xs text-[#C8BDA9]">
                    {item.size} · {item.color} · {item.quantity}x
                  </p>
                  <p className="text-xs font-semibold text-[#E7CB8F] mt-1 tabular-nums">
                    {formatKz(item.unitPrice * item.quantity)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm pt-2">
            <div className="flex justify-between text-[#C8BDA9]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatKz(cartSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[#F5EFE6] font-semibold text-lg pt-2 border-t border-white/10">
              <span>Total</span>
              <span className="text-[#E7CB8F] tabular-nums">{formatKz(cartSubtotal)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
