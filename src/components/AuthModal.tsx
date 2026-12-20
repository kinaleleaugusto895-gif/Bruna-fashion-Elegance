import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Mail, Phone, RotateCcw, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './BrandLogo';

const RECAPTCHA_CONTAINER_ID = 'bf-recaptcha-container';

function friendlyAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || '';
  const msg = `${code} ${raw}`;

  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Email ou palavra-passe incorretos.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Este email já está registado. Inicie sessão.';
  }
  if (msg.includes('auth/invalid-email')) {
    return 'O endereço de email indicado não é válido.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'A palavra-passe deve ter pelo menos 6 caracteres.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'Não encontramos nenhuma conta com este email.';
  }
  if (msg.includes('auth/user-disabled')) {
    return 'Esta conta foi desativada. Contacte o apoio da Boutique Bruna Fashion.';
  }
  if (msg.includes('auth/invalid-phone-number')) {
    return 'Número de telemóvel inválido. Utilize 9 dígitos (ex.: 923 456 789) ou indicativo internacional (+244...).';
  }
  if (msg.includes('auth/invalid-verification-code')) {
    return 'O código SMS introduzido está incorreto. Verifique os 6 dígitos e tente novamente.';
  }
  if (msg.includes('auth/code-expired')) {
    return 'O código SMS expirou. Solicite um novo código.';
  }
  if (msg.includes('auth/captcha-check-failed')) {
    return 'Não foi possível validar a verificação de segurança (reCAPTCHA). Recarregue a página e tente novamente.';
  }
  if (msg.includes('auth/billing-not-enabled') || msg.includes('auth/quota-exceeded')) {
    return 'O envio de SMS está temporariamente limitado neste projeto Firebase. Utilize "Continuar com Google" ou Email.';
  }
  if (msg.includes('auth/unauthorized-domain')) {
    return 'Este domínio ainda não está autorizado no Firebase Authentication. Adicione-o em Authentication → Settings → Authorized domains.';
  }
  if (msg.includes('auth/account-exists-with-different-credential')) {
    return 'Já existe uma conta registada com este email através de outro método de início de sessão.';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'Sem ligação à internet ou falha de rede. Verifique a sua ligação e tente novamente.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Demasiadas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'O navegador bloqueou a janela do Google. Permita janelas pop-up e tente novamente.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'A janela de autenticação foi fechada antes de concluir.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Este método de autenticação precisa de ser ativado na Consola Firebase (Authentication → Sign-in method).';
  }
  return 'Não foi possível concluir a autenticação. Tente novamente.';
}

const GoogleIcon: React.FC = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    startPhoneSignIn,
    confirmPhoneCode,
    clearPhoneRecaptcha,
    resetPassword,
  } = useStore();

  const [tab, setTab] = useState<'login' | 'register' | 'reset'>(authModalTab);
  const [authMethod, setAuthMethod] = useState<'phone' | 'email'>('email');
  const [phoneStep, setPhoneStep] = useState<'phone' | 'code'>('phone');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    setTab(authModalTab);
    setError('');
    setInfo('');
    if (!authModalOpen) {
      setPhoneStep('phone');
      setSmsCode('');
      clearPhoneRecaptcha();
    }
  }, [authModalTab, authModalOpen, clearPhoneRecaptcha]);

  // Lock background scroll and allow Escape key to close while open
  useEffect(() => {
    if (!authModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const switchMethod = (method: 'phone' | 'email') => {
    setAuthMethod(method);
    setError('');
    setInfo('');
    setPhoneStep('phone');
    setSmsCode('');
    clearPhoneRecaptcha();
  };

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
      } else if (tab === 'register') {
        if (fullName.trim().length < 2) {
          setError('Indique o seu nome completo.');
          setBusy(false);
          return;
        }
        await registerWithEmail(fullName, email, password, phone);
      } else {
        await resetPassword(email);
        setInfo('Enviámos um email com instruções para redefinir a sua palavra-passe.');
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePhoneSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (tab === 'register' && fullName.trim().length < 2) {
      setError('Indique o seu nome completo antes de receber o código SMS.');
      return;
    }
    setBusy(true);
    try {
      await startPhoneSignIn(phone, RECAPTCHA_CONTAINER_ID);
      setPhoneStep('code');
      setInfo('Enviámos um código de 6 dígitos por SMS para o seu telemóvel.');
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePhoneVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await confirmPhoneCode(smsCode, fullName);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 md:p-6"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
      }}
    >
      <div
        className="fixed inset-0 bg-black/80"
        onClick={closeAuthModal}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Autenticação da cliente"
        className={`relative z-10 w-full flex flex-col bg-[#120F0C] border-t sm:border border-[#D4AF6A]/35 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92dvh] sm:max-h-[calc(100dvh-2rem)] ${
          tab === 'register' ? 'sm:max-w-lg' : 'sm:max-w-md'
        }`}
      >
        {/* Subtle drag handle indicator on smartphones */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-[#D4AF6A]/35" />
        </div>

        {/* Sticky modal header so close button stays reachable */}
        <div className="shrink-0 px-4 sm:px-6 pt-2.5 sm:pt-5 pb-3.5 sm:pb-4 flex items-center justify-between border-b border-white/10">
          <BrandLogo compact onClick={closeAuthModal} />
          <button
            type="button"
            onClick={closeAuthModal}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#C8BDA9] hover:text-white hover:bg-white/5 cursor-pointer transition-colors"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body adapted to keyboard, portrait & landscape viewports */}
        <div
          className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 pt-4 sm:pt-5 space-y-4 sm:space-y-5"
          style={{
            paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))',
          }}
        >
          {/* Tabs: Login / Register */}
          {tab !== 'reset' && (
            <div className="grid grid-cols-2 p-1 bg-[#080706] rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  openAuthModal('login');
                }}
                className={`min-h-[40px] text-xs sm:text-[13px] font-semibold rounded-lg transition-colors cursor-pointer ${
                  tab === 'login' ? 'gold-btn-gradient' : 'text-[#C8BDA9] hover:text-[#F5EFE6]'
                }`}
              >
                Iniciar Sessão
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  openAuthModal('register');
                }}
                className={`min-h-[40px] text-xs sm:text-[13px] font-semibold rounded-lg transition-colors cursor-pointer ${
                  tab === 'register' ? 'gold-btn-gradient' : 'text-[#C8BDA9] hover:text-[#F5EFE6]'
                }`}
              >
                Criar Conta
              </button>
            </div>
          )}

          {tab === 'reset' && (
            <div>
              <h2 className="font-display text-xl sm:text-2xl text-[#E7CB8F]">
                Recuperar Palavra-passe
              </h2>
              <p className="text-xs sm:text-sm text-[#C8BDA9] mt-1">
                Introduza o seu email para receber o link de redefinição.
              </p>
            </div>
          )}

          {/* Google Login */}
          {tab !== 'reset' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl border border-[#D4AF6A]/40 bg-[#1A1510] hover:bg-[#241C14] text-sm font-medium text-[#F5EFE6] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <GoogleIcon />
                <span>Continuar com Google</span>
              </button>

              <div className="flex items-center gap-3 text-[11px] text-[#C8BDA9]/65">
                <div className="flex-1 h-px bg-white/10" />
                <span>ou escolha outro método</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              {/* Email vs Phone selector */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => switchMethod('email')}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs sm:text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    authMethod === 'email'
                      ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#F2DCA8]'
                      : 'border-white/10 bg-[#080706] text-[#C8BDA9] hover:text-[#F5EFE6]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>Email</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMethod('phone')}
                  className={`min-h-[40px] px-3 rounded-xl border text-xs sm:text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    authMethod === 'phone'
                      ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#F2DCA8]'
                      : 'border-white/10 bg-[#080706] text-[#C8BDA9] hover:text-[#F5EFE6]'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>Telemóvel (SMS)</span>
                </button>
              </div>
            </>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#9E2A5C]/20 border border-[#9E2A5C]/50 text-xs sm:text-[13px] text-[#F5C6DB] leading-relaxed">
              {error}
            </div>
          )}
          {info && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-xs sm:text-[13px] text-[#F2DCA8] leading-relaxed">
              {info}
            </div>
          )}

          {/* EMAIL FORM */}
          {(tab === 'reset' || authMethod === 'email') && (
            <form onSubmit={handleEmailSubmit} className="space-y-3.5">
              {tab === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs text-[#C8BDA9] mb-1.5">Nome completo</label>
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      enterKeyHint="next"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-xl text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      placeholder="O seu nome"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C8BDA9] mb-1.5">
                      Telefone / WhatsApp <span className="text-[#C8BDA9]/60">(opcional)</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full h-11 px-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-xl text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      placeholder="+244 ..."
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1.5">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#C8BDA9]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    inputMode="email"
                    autoComplete="email"
                    enterKeyHint={tab === 'reset' ? 'done' : 'next'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-xl text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="exemplo@email.com"
                  />
                </div>
              </div>

              {tab !== 'reset' && (
                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Palavra-passe</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                      enterKeyHint="done"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-11 pl-3.5 pr-12 bg-[#080706] border border-[#D4AF6A]/25 rounded-xl text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                      placeholder="Mínimo 6 caracteres"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#C8BDA9]/75 hover:text-white cursor-pointer"
                      aria-label={showPass ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] gold-btn-gradient py-3 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-50 mt-1"
              >
                {busy
                  ? 'A processar...'
                  : tab === 'login'
                    ? 'Entrar na Conta'
                    : tab === 'register'
                      ? 'Criar Conta'
                      : 'Enviar Email de Recuperação'}
              </button>
            </form>
          )}

          {/* PHONE SMS FORM */}
          {tab !== 'reset' && authMethod === 'phone' && phoneStep === 'phone' && (
            <form onSubmit={handlePhoneSendCode} className="space-y-3.5">
              {tab === 'register' && (
                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1.5">Nome completo</label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-11 px-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-xl text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="O seu nome"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1.5">
                  Número de telemóvel
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#C8BDA9]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    inputMode="tel"
                    autoComplete="tel"
                    enterKeyHint="done"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-11 pl-10 pr-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-xl text-base sm:text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="Ex.: 923 456 789 ou +244..."
                  />
                </div>
                <p className="text-[11px] text-[#C8BDA9]/70 mt-1.5">
                  Números de Angola com 9 dígitos recebem automaticamente o indicativo +244.
                </p>
              </div>

              <div className="flex justify-center overflow-x-auto py-1">
                <div id={RECAPTCHA_CONTAINER_ID} />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[46px] gold-btn-gradient py-3 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'A enviar código SMS...' : 'Receber Código por SMS'}
              </button>
            </form>
          )}

          {tab !== 'reset' && authMethod === 'phone' && phoneStep === 'code' && (
            <form onSubmit={handlePhoneVerifyCode} className="space-y-3.5">
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1.5">
                  Código SMS (6 dígitos)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#C8BDA9]/60 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={smsCode}
                    onChange={(e) => setSmsCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full h-12 pl-10 pr-3.5 bg-[#080706] border border-[#D4AF6A]/35 rounded-xl text-lg tracking-[0.35em] text-[#F5EFE6] tabular-nums focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="000000"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || smsCode.length !== 6}
                className="w-full min-h-[46px] gold-btn-gradient py-3 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'A confirmar...' : tab === 'register' ? 'Confirmar e Criar Conta' : 'Confirmar e Entrar'}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  clearPhoneRecaptcha();
                  setPhoneStep('phone');
                  setSmsCode('');
                  setError('');
                  setInfo('');
                }}
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 text-xs text-[#C8BDA9] hover:text-[#E7CB8F] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Alterar número ou reenviar código
              </button>
            </form>
          )}

          <div className="text-center text-xs sm:text-[13px] text-[#C8BDA9] pt-0.5">
            {tab === 'login' ? (
              authMethod === 'email' ? (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfo('');
                    setTab('reset');
                  }}
                  className="min-h-[36px] px-2 hover:text-[#E7CB8F] underline cursor-pointer"
                >
                  Esqueceu a palavra-passe?
                </button>
              ) : (
                <span className="text-[11px] text-[#C8BDA9]/70">
                  Autenticação segura via SMS do Firebase.
                </span>
              )
            ) : tab === 'reset' ? (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setInfo('');
                  setTab('login');
                }}
                className="min-h-[36px] px-2 hover:text-[#E7CB8F] underline cursor-pointer"
              >
                Voltar ao início de sessão
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  openAuthModal('login');
                }}
                className="min-h-[36px] px-2 hover:text-[#E7CB8F] cursor-pointer"
              >
                Já tem conta? <span className="underline text-[#E7CB8F]">Iniciar sessão</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
