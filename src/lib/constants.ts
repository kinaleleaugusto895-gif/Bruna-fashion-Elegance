import type { StoreSettings } from '../types/store';

// Generated luxury fashion assets + real boutique photographs
export const BRAND_IMAGES = {
  hero: '/src/assets/images/hero_bruna_fashion_1797773666563.jpg',
  boutiqueSign: '/assets/aistudio/bru_518d3e39.jpeg',
  boutiqueLounge: '/assets/aistudio/bn_ff44b7f9.jpeg',
  founderWhite: '/assets/aistudio/f_ea0a770f.jpeg',
  founderBurgundy: '/assets/aistudio/d_7112265c.jpeg',
  founderWhiteFull: '/assets/aistudio/g_949bc258.jpeg',
  vestidoElegante: '/src/assets/images/prod_vestido_elegante_1797773666537.jpg',
  conjuntoFashion: '/src/assets/images/prod_conjunto_fashion_1797773666726.jpg',
  blusaPremium: '/src/assets/images/prod_blusa_premium_1797773666543.jpg',
  calcaElegante: '/src/assets/images/prod_calca_elegante_1797773665532.jpg',
  promoGift: '/src/assets/images/promo_gift_gold_1797773668635.jpg',
};

export const ANGOLA_PROVINCES = [
  'Luanda',
  'Benguela',
  'Huambo',
  'Huíla',
  'Cabinda',
  'Cuanza Norte',
  'Cuanza Sul',
  'Cunene',
  'Lunda Norte',
  'Lunda Sul',
  'Malanje',
  'Moxico',
  'Namibe',
  'Uíge',
  'Zaire',
  'Bié',
  'Cuando Cubango',
  'Bengo',
];

export const PAYMENT_INFO = {
  ibanHolder: 'BOUTIQUE BRUNA FASHION ELEGANCE',
  iban: 'AO06.0040.0000.1212.3853.1014.3',
  expressNumber: '937784236',
} as const;

export const PAYMENT_METHOD_OPTIONS = [
  {
    id: 'Multicaixa Express',
    label: 'Multicaixa Express',
    subtitle: 'Transferência imediata pelo número Express',
  },
  {
    id: 'Transferência Bancária (IBAN)',
    label: 'Transferência Bancária (IBAN)',
    subtitle: 'Transferência interbancária para a conta da boutique',
  },
] as const;

export type PaymentMethodLabel = (typeof PAYMENT_METHOD_OPTIONS)[number]['id'];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Boutique Bruna Fashion',
  tagline: 'Elegância · Exclusividade · Estilo',
  phone: '',
  whatsapp: '+244937784236',
  email: 'Judithcarmemb@gmail.com',
  address: 'Talatona Logística',
  city: 'Talatona, Luanda',
  openingHours: '',
  instagramUrl: 'https://www.instagram.com/boutiquebrunafashion?jplx=MTN2ZTAwMWhpdTRodw==',
  facebookUrl: 'https://www.facebook.com/share/1M4c2yoVoY/?mibextid=wwXIfr',
  tiktokUrl: 'https://www.tiktok.com/@boutiquebrunafashion?_r=1&_t=ZS-9CO1wSrs9zA',
  youtubeUrl: '',
  aboutTitle: 'A Arte da Elegância Feminina',
  aboutText:
    'A Boutique Bruna Fashion — Fashion Elegance nasceu com o propósito de celebrar a sofisticação, a confiança e a autenticidade da mulher angolana. Cada peça é cuidadosamente selecionada para unir corte impecável, tecidos nobres e detalhes atemporais — do quotidiano executivo às ocasiões mais memoráveis.',
  deliveryNote:
    'Entregas em Angola. Pagamento por Multicaixa Express ou Transferência Bancária (IBAN), com confirmação e envio do comprovativo pelo WhatsApp após registar a encomenda.',
};

export const CATEGORY_ICON_KEYS = [
  { key: 'dress', label: 'Vestidos' },
  { key: 'suit', label: 'Conjuntos' },
  { key: 'blouse', label: 'Blusas' },
  { key: 'pants', label: 'Calças' },
  { key: 'skirt', label: 'Saias' },
  { key: 'shoes', label: 'Calçado' },
  { key: 'bag', label: 'Bolsas' },
  { key: 'accessory', label: 'Acessórios' },
  { key: 'new', label: 'Novidades' },
];
