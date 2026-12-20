import React, { useState } from 'react';
import { Clock, Mail, MapPin, Send } from 'lucide-react';
import {
  FacebookIcon,
  InstagramIcon,
  TikTokIcon,
  WhatsAppIcon,
} from '../components/SocialIcons';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppHref, sanitizeExternalUrl } from '../lib/format';
import { isValidEmail } from '../lib/validation';
import { sendContactMessageApi } from '../services/apiClient';

export const ContactsPage: React.FC = () => {
  const { settings, notify } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const waHref = buildWhatsAppHref(
    settings.whatsapp,
    'Olá Boutique Bruna Fashion! Preciso de ajuda com uma encomenda ou informação sobre peças.',
  );

  const socialLinks = [
    { label: 'Instagram', url: sanitizeExternalUrl(settings.instagramUrl), icon: InstagramIcon },
    { label: 'Facebook', url: sanitizeExternalUrl(settings.facebookUrl), icon: FacebookIcon },
    { label: 'TikTok', url: sanitizeExternalUrl(settings.tiktokUrl), icon: TikTokIcon },
  ].filter((s): s is { label: string; url: string; icon: React.FC<{ className?: string }> } => Boolean(s.url));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      notify('Indique o seu nome.', 'error');
      return;
    }
    if (!isValidEmail(email)) {
      notify('Indique um email válido.', 'error');
      return;
    }
    if (message.trim().length < 5) {
      notify('Escreva uma mensagem mais detalhada.', 'error');
      return;
    }
    setBusy(true);
    try {
      await sendContactMessageApi({ name, email, phone, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      notify('Mensagem enviada! A nossa equipa responderá em breve.', 'success');
    } catch {
      notify('Erro ao enviar a mensagem. Tente novamente.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10">
      <div className="border-b border-white/10 pb-6">
        <h1 className="font-display text-4xl md:text-5xl text-[#F5EFE6]">Contactos</h1>
        <p className="text-sm text-[#C8BDA9] mt-1">
          Fale connosco para esclarecer dúvidas sobre tamanhos, encomendas ou entregas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/25 p-6 space-y-5">
            <h2 className="font-display text-2xl text-[#E7CB8F]">Canais Oficiais</h2>

            <div className="space-y-4 text-sm text-[#C8BDA9]">
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#D4AF6A] mt-0.5 shrink-0" />
                <div>
                  <span className="text-xs text-[#C8BDA9]/70 block">Email</span>
                  {settings.email ? (
                    <a href={`mailto:${settings.email}`} className="text-[#F5EFE6] hover:text-[#E7CB8F] break-all">
                      {settings.email}
                    </a>
                  ) : (
                    <span className="text-[#F5EFE6]">Por configurar no painel administrativo</span>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#D4AF6A] mt-0.5 shrink-0" />
                <div>
                  <span className="text-xs text-[#C8BDA9]/70 block">Localização</span>
                  <span className="text-[#F5EFE6]">
                    {settings.address || settings.city || 'Talatona Logística'}
                  </span>
                </div>
              </div>

              {settings.openingHours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#D4AF6A] mt-0.5 shrink-0" />
                  <div>
                    <span className="text-xs text-[#C8BDA9]/70 block">Horário</span>
                    <span className="text-[#F5EFE6]">{settings.openingHours}</span>
                  </div>
                </div>
              )}
            </div>

            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 rounded-full bg-[#1C8B4C] hover:bg-[#22A35A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4" />
                Conversar pelo WhatsApp
              </a>
            )}

            {socialLinks.length > 0 && (
              <div className="pt-4 border-t border-white/10 space-y-2.5">
                <span className="text-xs text-[#C8BDA9] block">Redes Sociais</span>
                <div className="flex flex-wrap gap-2.5">
                  {socialLinks.map((s) => {
                    const Icon = s.icon;
                    return (
                      <a
                        key={s.label}
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-full border border-[#D4AF6A]/35 text-xs text-[#E7CB8F] hover:bg-[#D4AF6A] hover:text-[#120E08] inline-flex items-center gap-2 transition-colors"
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {s.label}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-[#120F0C] border border-[#D4AF6A]/25 p-5 sm:p-6 md:p-8 space-y-4"
          >
            <h2 className="font-display text-2xl text-[#E7CB8F]">Envie-nos uma Mensagem</h2>

            {sent && (
              <div className="p-3.5 rounded-lg bg-[#D4AF6A]/15 border border-[#D4AF6A]/45 text-xs text-[#F2DCA8]">
                A sua mensagem foi registada. Obrigada pelo contacto!
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Telefone / WhatsApp</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8BDA9] mb-1">Assunto</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#C8BDA9] mb-1">Mensagem *</label>
              <textarea
                required
                rows={5}
                maxLength={1500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-3.5 rounded-lg bg-[#080706] border border-[#D4AF6A]/25 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#D4AF6A]"
                placeholder="Como podemos ajudar?"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="gold-btn-gradient px-8 py-3 rounded-full text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {busy ? 'A enviar...' : 'Enviar Mensagem'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
