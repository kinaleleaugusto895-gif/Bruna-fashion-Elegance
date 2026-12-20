import React from 'react';
import { Diamond, Headphones, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BRAND_IMAGES } from '../lib/constants';

export const AboutPage: React.FC = () => {
  const { settings, navigate } = useStore();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 sm:space-y-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <span className="text-xs tracking-[0.22em] text-[#D4AF6A]">
            {settings.tagline || 'Elegância · Exclusividade · Estilo'}
          </span>
          <h1 className="font-display text-4xl md:text-5xl text-[#F5EFE6] leading-tight">
            {settings.aboutTitle || 'A Arte da Elegância Feminina'}
          </h1>
          <p className="text-sm md:text-base text-[#C8BDA9] leading-relaxed whitespace-pre-line">
            {settings.aboutText}
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('catalog')}
              className="gold-btn-gradient px-7 py-2.5 rounded-full text-sm font-semibold cursor-pointer"
            >
              Explorar Coleções
            </button>
            <button
              type="button"
              onClick={() => navigate('contacts')}
              className="px-6 py-2.5 rounded-full border border-[#D4AF6A]/40 text-sm text-[#E7CB8F] hover:bg-white/5 cursor-pointer"
            >
              Contactar a Boutique
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-3.5">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#D4AF6A]/30 bg-[#120F0C]">
            <img
              src={BRAND_IMAGES.boutiqueSign}
              alt="Letreiro dourado Boutique Bruna Fashion Elegance"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-[#D4AF6A]/30 bg-[#120F0C] mt-6">
            <img
              src={BRAND_IMAGES.boutiqueLounge}
              alt="Interior da Boutique Bruna Fashion"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          {
            icon: Diamond,
            title: 'Curadoria Exclusiva',
            text: 'Peças selecionadas com foco em tecidos, caimento e acabamentos refinados.',
          },
          {
            icon: Truck,
            title: 'Entregas em Angola',
            text: settings.deliveryNote || 'Cobertura organizada com confirmação direta com cada cliente.',
          },
          {
            icon: ShieldCheck,
            title: 'Transparência Total',
            text: 'Sem cobrança online oculta nesta fase. Acompanhe o estado da encomenda a qualquer hora.',
          },
          {
            icon: Headphones,
            title: 'Atendimento Próximo',
            text: 'A nossa equipa acompanha cada pedido do registo até à entrega.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="p-6 rounded-xl bg-[#120F0C] border border-[#D4AF6A]/20 space-y-3"
            >
              <Icon className="w-6 h-6 text-[#D4AF6A]" strokeWidth={1.5} />
              <h2 className="font-display text-2xl text-[#E7CB8F]">{item.title}</h2>
              <p className="text-xs text-[#C8BDA9] leading-relaxed">{item.text}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
};
