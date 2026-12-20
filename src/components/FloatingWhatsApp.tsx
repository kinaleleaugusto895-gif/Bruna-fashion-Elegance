import React from 'react';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppHref } from '../lib/format';
import { WhatsAppIcon } from './SocialIcons';

export const FloatingWhatsApp: React.FC = () => {
  const { settings } = useStore();
  const href = buildWhatsAppHref(
    settings.whatsapp,
    'Olá Boutique Bruna Fashion! Gostaria de obter ajuda.',
  );

  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar connosco no WhatsApp"
      title="WhatsApp"
      className="fixed bottom-[max(1.1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 w-12 h-12 rounded-full bg-[#1C8B4C] hover:bg-[#22A35A] text-white border border-[#D4AF6A]/45 shadow-2xl flex items-center justify-center transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
    >
      <WhatsAppIcon className="w-6 h-6" />
    </a>
  );
};
