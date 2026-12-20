import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Mail, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './BrandLogo';

function friendlyAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Email ou palavra-passe incorretos.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Este email já está registado. Inicie sessão.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'A palavra-passe deve ter pelo menos 6 caracteres.';
  }
  if (msg.includes('auth/user-not-found')) {
    return 'Não encontramos nenhuma conta com este email.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'O acesso por Email/Palavra-passe precisa de ser ativado na Consola Firebase (Authentication → Sign-in method). Pode entrar já com Google.';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'A janela de autenticação foi fechada antes de concluir.';
  }
  return 'Não foi possível concluir a autenticação. Tente novamente.';
}

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalTab,
    openAuthModal,
    closeAuthModal,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resetPassword,
  } = useStore();

  const [tab, setTab] = useState<'login' | 'register' | 'reset'>(authModalTab);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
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
  }, [authModalTab, authModalOpen]);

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

  const handleGoogle = async () => {
    setError('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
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
          {/* Tabs */}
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
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-[#D4AF6A]/35 bg-[#1A1510] hover:bg-[#241C14] text-sm font-medium text-[#F5EFE6] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-[#D4AF6A] shrink-0" />
                <span>Continuar com Google</span>
              </button>
              <div className="flex items-center gap-3 text-[11px] text-[#C8BDA9]/65">
                <div className="flex-1 h-px bg-white/10" />
                <span>ou com email</span>
                <div className="flex-1 h-px bg-white/10" />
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

          <form onSubmit={handleSubmit} className="space-y-3.5">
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

          <div className="text-center text-xs sm:text-[13px] text-[#C8BDA9] pt-0.5">
            {tab === 'login' ? (
              <button
                type="button"
                onClick={() => setTab('reset')}
                className="min-h-[36px] px-2 hover:text-[#E7CB8F] underline cursor-pointer"
              >
                Esqueceu a palavra-passe?
              </button>
            ) : tab === 'reset' ? (
              <button
                type="button"
                onClick={() => setTab('login')}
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
