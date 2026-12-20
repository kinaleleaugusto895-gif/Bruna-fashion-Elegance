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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/80"
        onClick={closeAuthModal}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Autenticação da cliente"
        className="relative z-10 w-full max-w-md bg-[#120F0C] border border-[#D4AF6A]/35 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 pt-6 pb-4 flex items-center justify-between border-b border-white/10">
          <BrandLogo compact onClick={closeAuthModal} />
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 text-[#C8BDA9] hover:text-white cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Tabs */}
          {tab !== 'reset' && (
            <div className="grid grid-cols-2 p-1 bg-[#080706] rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  openAuthModal('login');
                }}
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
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
                className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  tab === 'register' ? 'gold-btn-gradient' : 'text-[#C8BDA9] hover:text-[#F5EFE6]'
                }`}
              >
                Criar Conta
              </button>
            </div>
          )}

          {tab === 'reset' && (
            <div>
              <h2 className="font-display text-2xl text-[#E7CB8F]">Recuperar Palavra-passe</h2>
              <p className="text-xs text-[#C8BDA9] mt-1">
                Introduza o seu email para receber o link de redefinição.
              </p>
            </div>
          )}

          {/* Google Login (recommended out-of-the-box) */}
          {tab !== 'reset' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full py-2.5 px-4 rounded-lg border border-[#D4AF6A]/35 bg-[#1A1510] hover:bg-[#241C14] text-sm font-medium text-[#F5EFE6] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-[#D4AF6A]" />
                Continuar com Google
              </button>
              <div className="flex items-center gap-3 text-[11px] text-[#C8BDA9]/60">
                <div className="flex-1 h-px bg-white/10" />
                <span>ou com email</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>
            </>
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#9E2A5C]/20 border border-[#9E2A5C]/50 text-xs text-[#F5C6DB]">
              {error}
            </div>
          )}
          {info && (
            <div className="px-3.5 py-2.5 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-xs text-[#F2DCA8]">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {tab === 'register' && (
              <>
                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1">Nome completo</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-10 px-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-lg text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="O seu nome"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8BDA9] mb-1">Telefone / WhatsApp (opcional)</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-10 px-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-lg text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="+244 ..."
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#C8BDA9]/60 absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 pl-9 pr-3.5 bg-[#080706] border border-[#D4AF6A]/25 rounded-lg text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                  placeholder="exemplo@email.com"
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Palavra-passe</label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-10 pl-3.5 pr-10 bg-[#080706] border border-[#D4AF6A]/25 rounded-lg text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                    placeholder="••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-2.5 text-[#C8BDA9]/70 hover:text-white cursor-pointer"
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
              className="w-full gold-btn-gradient py-2.5 rounded-full text-sm font-semibold cursor-pointer disabled:opacity-50 mt-2"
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

          <div className="text-center text-xs text-[#C8BDA9]">
            {tab === 'login' ? (
              <button
                type="button"
                onClick={() => setTab('reset')}
                className="hover:text-[#E7CB8F] underline cursor-pointer"
              >
                Esqueceu a palavra-passe?
              </button>
            ) : tab === 'reset' ? (
              <button
                type="button"
                onClick={() => setTab('login')}
                className="hover:text-[#E7CB8F] underline cursor-pointer"
              >
                Voltar ao início de sessão
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
