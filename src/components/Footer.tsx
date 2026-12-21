import React, { useState } from 'react';
import {
  ArrowRight,
  Lock,
  Mail,
  MapPin,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppHref, sanitizeExternalUrl } from '../lib/format';
import { isValidEmail } from '../lib/validation';
import { subscribeNewsletterApi } from '../services/apiClient';
import { BrandLogo } from './BrandLogo';
import {
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  WhatsAppIcon,
} from './SocialIcons';

export const Footer: React.FC = () => {
  const { navigate, settings, notify } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      notify('Introduza um endereço de email válido.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await subscribeNewsletterApi(email);
      setEmail('');
      notify('Obrigada! Subscrição registada para receber novidades.', 'success');
    } catch {
      notify('Não foi possível registar o email neste momento.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappHref = buildWhatsAppHref(
    settings.whatsapp,
    'Olá Boutique Bruna Fashion! Gostaria de obter informações sobre as coleções.',
  );
  const instagramHref = sanitizeExternalUrl(settings.instagramUrl);
  const facebookHref = sanitizeExternalUrl(settings.facebookUrl);
  const tiktokHref = sanitizeExternalUrl(settings.tiktokUrl);
  const youtubeHref = sanitizeExternalUrl(settings.youtubeUrl);

  const hasSocials = Boolean(whatsappHref || instagramHref || facebookHref || tiktokHref || youtubeHref);

  return (
    <footer className="relative bg-[#070605] border-t border-[#D4AF6A]/20 overflow-hidden mt-20">
      {/* Subtle plum-gold bottom luxury glow using lightweight radial gradients (zero blur repaint cost) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-[radial-gradient(circle,rgba(158,42,92,0.22)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[radial-gradient(circle,rgba(212,175,106,0.12)_0%,transparent_70%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10">
        {/* Brand column */}
        <div className="lg:col-span-3 space-y-4">
          <BrandLogo onClick={() => navigate('home')} />
          <p className="text-xs tracking-[0.12em] text-[#C8BDA9]">
            {settings.tagline || 'Elegância · Exclusividade · Estilo'}
          </p>
          <p className="text-xs text-[#C8BDA9]/70 leading-relaxed">
            Pagamentos por Multicaixa Express ou Transferência Bancária (IBAN), com acompanhamento transparente.
          </p>
        </div>

        {/* Links */}
        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-sm font-semibold text-[#F5EFE6]">Links Úteis</h3>
          <ul className="space-y-2 text-sm text-[#C8BDA9]">
            <li>
              <button type="button" onClick={() => navigate('home')} className="hover:text-[#E7CB8F] cursor-pointer">
                Início
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('catalog')} className="hover:text-[#E7CB8F] cursor-pointer">
                Coleções
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigate('track-order')}
                className="hover:text-[#E7CB8F] cursor-pointer"
              >
                Consultar Encomenda
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('about')} className="hover:text-[#E7CB8F] cursor-pointer">
                Sobre Nós
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate('contacts')} className="hover:text-[#E7CB8F] cursor-pointer">
                Contactos
              </button>
            </li>
          </ul>
        </div>

        {/* Contacts (number intentionally hidden; direct WhatsApp icon opens chat) */}
        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-sm font-semibold text-[#F5EFE6]">Contactos</h3>
          <div className="space-y-2.5 text-sm text-[#C8BDA9]">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 hover:text-[#E7CB8F]"
              >
                <WhatsAppIcon className="w-4 h-4 text-[#D4AF6A] shrink-0" />
                <span>WhatsApp Oficial</span>
              </a>
            )}

            {settings.email ? (
              <a href={`mailto:${settings.email}`} className="flex items-center gap-2.5 hover:text-[#E7CB8F] break-all">
                <Mail className="w-4 h-4 text-[#D4AF6A] shrink-0" aria-hidden="true" />
                <span>{settings.email}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => navigate('contacts')}
                className="flex items-center gap-2.5 text-[#C8BDA9]/65 hover:text-[#E7CB8F] cursor-pointer text-left"
              >
                <Mail className="w-4 h-4 text-[#D4AF6A]/60 shrink-0" aria-hidden="true" />
                <span>Enviar mensagem</span>
              </button>
            )}

            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#D4AF6A] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{settings.address || settings.city || 'Talatona Logística'}</span>
            </div>
          </div>
        </div>

        {/* Social + Newsletter */}
        <div className="lg:col-span-4 space-y-5">
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F5EFE6]">Siga-nos</h3>
            {hasSocials ? (
              <div className="flex items-center gap-2.5 flex-wrap">
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="WhatsApp"
                    title="WhatsApp"
                    className="w-10 h-10 rounded-full border border-[#D4AF6A]/35 flex items-center justify-center text-[#E7CB8F] hover:bg-[#D4AF6A] hover:text-[#120E08] transition-colors"
                  >
                    <WhatsAppIcon className="w-4 h-4" />
                  </a>
                )}
                {instagramHref && (
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    title="Instagram"
                    className="w-10 h-10 rounded-full border border-[#D4AF6A]/35 flex items-center justify-center text-[#E7CB8F] hover:bg-[#D4AF6A] hover:text-[#120E08] transition-colors"
                  >
                    <InstagramIcon className="w-4 h-4" />
                  </a>
                )}
                {facebookHref && (
                  <a
                    href={facebookHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    title="Facebook"
                    className="w-10 h-10 rounded-full border border-[#D4AF6A]/35 flex items-center justify-center text-[#E7CB8F] hover:bg-[#D4AF6A] hover:text-[#120E08] transition-colors"
                  >
                    <FacebookIcon className="w-4 h-4" />
                  </a>
                )}
                {tiktokHref && (
                  <a
                    href={tiktokHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="TikTok"
                    title="TikTok"
                    className="w-10 h-10 rounded-full border border-[#D4AF6A]/35 flex items-center justify-center text-[#E7CB8F] hover:bg-[#D4AF6A] hover:text-[#120E08] transition-colors"
                  >
                    <TikTokIcon className="w-4 h-4" />
                  </a>
                )}
                {youtubeHref && (
                  <a
                    href={youtubeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 h-10 rounded-full border border-[#D4AF6A]/35 inline-flex items-center text-xs text-[#E7CB8F] hover:bg-[#D4AF6A] hover:text-[#120E08] transition-colors"
                  >
                    YouTube
                  </a>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#C8BDA9]/65">
                Redes sociais configuráveis na área de administração.
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#F5EFE6]">Receba Novidades</h3>
            <form onSubmit={handleSubscribe} className="flex items-center relative max-w-sm">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="O seu email..."
                aria-label="O seu email para newsletter"
                className="w-full h-11 pl-4 pr-12 bg-[#14100C] border border-[#D4AF6A]/30 rounded-full text-sm text-[#F5EFE6] placeholder:text-[#C8BDA9]/60 focus:outline-none focus:border-[#D4AF6A]"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Subscrever novidades"
                className="absolute right-1.5 w-8 h-8 rounded-full gold-btn-gradient flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
            <p className="text-xs text-[#C8BDA9]/65">Fique por dentro das nossas coleções e ofertas.</p>
          </div>
        </div>
      </div>

      {/* Bottom copyright bar with discreet intro & admin links */}
      <div className="relative border-t border-white/[0.08] bg-[#050403]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#C8BDA9]/70 text-center sm:text-left">
          <span>
            © {new Date().getFullYear()} {settings.storeName}. Todos os direitos reservados.
          </span>
          <div className="flex items-center flex-wrap justify-center gap-4">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('bf:show-intro'))}
              className="text-[11px] text-[#C8BDA9]/55 hover:text-[#E7CB8F] transition-colors cursor-pointer"
            >
              Ver apresentação
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="inline-flex items-center gap-1 text-[11px] text-[#C8BDA9]/30 hover:text-[#D4AF6A]/80 transition-colors cursor-pointer"
              title="Acesso reservado"
              aria-label="Área Administrativa"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Gestão</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
