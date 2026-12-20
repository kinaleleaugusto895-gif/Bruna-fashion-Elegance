import { BRAND_IMAGES } from './constants';
import { variantKey } from './format';

export interface SeedCategoryDef {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  description: string;
  sortOrder: number;
  active: boolean;
}

export interface SeedProductDef {
  id: string;
  name: string;
  slug: string;
  reference: string;
  description: string;
  categoryId: string;
  categoryName: string;
  price: number;
  promoPrice: number | null;
  images: string[];
  sizes: string[];
  colors: { name: string; hex: string }[];
  variantStocks: Record<string, number>;
  stock: number;
  lowStockThreshold: number;
  published: boolean;
  featured: boolean;
  isNew: boolean;
  soldCount: number;
}

export const INITIAL_CATEGORIES: SeedCategoryDef[] = [
  { id: 'cat_vestidos', name: 'Vestidos', slug: 'vestidos', iconKey: 'dress', description: 'Vestidos de noite, cocktail e ocasiões especiais.', sortOrder: 1, active: true },
  { id: 'cat_conjuntos', name: 'Conjuntos', slug: 'conjuntos', iconKey: 'suit', description: 'Alfaiataria feminina e conjuntos coordenados.', sortOrder: 2, active: true },
  { id: 'cat_blusas', name: 'Blusas', slug: 'blusas', iconKey: 'blouse', description: 'Camisas e blusas em cetim e tecidos nobres.', sortOrder: 3, active: true },
  { id: 'cat_calcas', name: 'Calças', slug: 'calcas', iconKey: 'pants', description: 'Calças de corte impecável e cintura subida.', sortOrder: 4, active: true },
  { id: 'cat_saias', name: 'Saias', slug: 'saias', iconKey: 'skirt', description: 'Saias midi, lápis e fluídas de elegância clássica.', sortOrder: 5, active: true },
  { id: 'cat_calcado', name: 'Calçado', slug: 'calcado', iconKey: 'shoes', description: 'Saltos, sandálias e mocassins selecionados.', sortOrder: 6, active: true },
  { id: 'cat_bolsas', name: 'Bolsas', slug: 'bolsas', iconKey: 'bag', description: 'Malas estruturadas e clutches para completar o visual.', sortOrder: 7, active: true },
  { id: 'cat_acessorios', name: 'Acessórios', slug: 'acessorios', iconKey: 'accessory', description: 'Cintos, brincos dourados e detalhes marcantes.', sortOrder: 8, active: true },
];

function buildVariants(entries: Array<[string, string, number]>): {
  variantStocks: Record<string, number>;
  stock: number;
} {
  const variantStocks: Record<string, number> = {};
  let stock = 0;
  for (const [size, color, qty] of entries) {
    variantStocks[variantKey(size, color)] = qty;
    stock += qty;
  }
  return { variantStocks, stock };
}

export const INITIAL_PRODUCTS: SeedProductDef[] = [
  (() => {
    const { variantStocks, stock } = buildVariants([
      ['S', 'Preto', 3],
      ['M', 'Preto', 5],
      ['L', 'Preto', 3],
      ['XL', 'Preto', 1],
      ['S', 'Champanhe', 0],
      ['M', 'Champanhe', 2],
      ['L', 'Champanhe', 2],
      ['XL', 'Champanhe', 0],
    ]);
    return {
      id: 'prod_vestido_elegante',
      name: 'Vestido Elegante',
      slug: 'vestido-elegante',
      reference: 'BF-VE-001',
      description:
        'Vestido longo sem mangas em cetim acetinado preto com decote em V profundo e fenda lateral discreta. Modelagem pensada para valorizar a silhueta em eventos de gala, jantares e celebrações.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 65000,
      promoPrice: null,
      images: [BRAND_IMAGES.vestidoElegante],
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [
        { name: 'Preto', hex: '#141210' },
        { name: 'Champanhe', hex: '#D4AF6A' },
      ],
      variantStocks,
      stock,
      lowStockThreshold: 4,
      published: true,
      featured: true,
      isNew: true,
      soldCount: 0,
    };
  })(),
  (() => {
    const { variantStocks, stock } = buildVariants([
      ['S', 'Ameixa', 2],
      ['M', 'Ameixa', 4],
      ['L', 'Ameixa', 3],
      ['XL', 'Ameixa', 1],
      ['S', 'Preto', 1],
      ['M', 'Preto', 2],
      ['L', 'Preto', 2],
      ['XL', 'Preto', 0],
    ]);
    return {
      id: 'prod_conjunto_fashion',
      name: 'Conjunto Fashion',
      slug: 'conjunto-fashion',
      reference: 'BF-CJ-002',
      description:
        'Conjunto de alfaiataria composto por blazer estruturado de ombros definidos e calça de corte direito em tom ameixa profundo. Acompanha cinto com fivela dourada para um acabamento sofisticado.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 95000,
      promoPrice: 75000,
      images: [BRAND_IMAGES.conjuntoFashion],
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [
        { name: 'Ameixa', hex: '#7C2047' },
        { name: 'Preto', hex: '#141210' },
      ],
      variantStocks,
      stock,
      lowStockThreshold: 4,
      published: true,
      featured: true,
      isNew: false,
      soldCount: 0,
    };
  })(),
  (() => {
    const { variantStocks, stock } = buildVariants([
      ['S', 'Creme', 4],
      ['M', 'Creme', 6],
      ['L', 'Creme', 3],
      ['XL', 'Creme', 2],
      ['S', 'Dourado Suave', 1],
      ['M', 'Dourado Suave', 2],
      ['L', 'Dourado Suave', 0],
      ['XL', 'Dourado Suave', 0],
    ]);
    return {
      id: 'prod_blusa_premium',
      name: 'Blusa Premium',
      slug: 'blusa-premium',
      reference: 'BF-BL-003',
      description:
        'Camisa feminina em tecido leve de toque sedoso na tonalidade creme champanhe. Botões ocultos e punhos elegantes que transitam facilmente do ambiente executivo para um final de tarde sofisticado.',
      categoryId: 'cat_blusas',
      categoryName: 'Blusas',
      price: 35000,
      promoPrice: null,
      images: [BRAND_IMAGES.blusaPremium],
      sizes: ['S', 'M', 'L', 'XL'],
      colors: [
        { name: 'Creme', hex: '#EFE5D4' },
        { name: 'Dourado Suave', hex: '#C9A86B' },
      ],
      variantStocks,
      stock,
      lowStockThreshold: 5,
      published: true,
      featured: true,
      isNew: true,
      soldCount: 0,
    };
  })(),
  (() => {
    const { variantStocks, stock } = buildVariants([
      ['36', 'Marfim', 2],
      ['38', 'Marfim', 4],
      ['40', 'Marfim', 3],
      ['42', 'Marfim', 1],
      ['36', 'Preto', 1],
      ['38', 'Preto', 2],
      ['40', 'Preto', 2],
      ['42', 'Preto', 0],
    ]);
    return {
      id: 'prod_calca_elegante',
      name: 'Calça Elegante',
      slug: 'calca-elegante',
      reference: 'BF-CA-004',
      description:
        'Calça de alfaiataria de cintura subida com pregas frontais e caimento reto impecável em tom marfim. Confeccionada em tecido encorpado que não marca e assegura conforto durante todo o dia.',
      categoryId: 'cat_calcas',
      categoryName: 'Calças',
      price: 55000,
      promoPrice: 40000,
      images: [BRAND_IMAGES.calcaElegante],
      sizes: ['36', '38', '40', '42'],
      colors: [
        { name: 'Marfim', hex: '#F3ECE1' },
        { name: 'Preto', hex: '#141210' },
      ],
      variantStocks,
      stock,
      lowStockThreshold: 4,
      published: true,
      featured: true,
      isNew: false,
      soldCount: 0,
    };
  })(),
];
