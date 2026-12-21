import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');
const PUBLIC_SNAPSHOT_FILE = path.resolve(__dirname, 'public', 'catalog-snapshot.json');

const FIREBASE_PROJECT_ID = (() => {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    return raw.projectId || '';
  } catch {
    return '';
  }
})();

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  (process.env.ADMIN_PHONE && process.env.ADMIN_PASSWORD
    ? crypto
        .createHash('sha256')
        .update(`bf-admin-session:${process.env.ADMIN_PHONE}:${process.env.ADMIN_PASSWORD}`)
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const revokedTokenIds = new Set<string>();

// Basic brute-force protection for admin login
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

const ORDER_STATUSES = [
  'Recebida',
  'Em preparação',
  'Pronta para envio',
  'Em trânsito',
  'Entregue',
  'Cancelada',
] as const;

type OrderStatus = (typeof ORDER_STATUSES)[number];

interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  description: string;
  sortOrder: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ProductColorRecord {
  name: string;
  hex: string;
}

interface ProductRecord {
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
  colors: ProductColorRecord[];
  variantStocks: Record<string, number>;
  stock: number;
  lowStockThreshold: number;
  published: boolean;
  featured: boolean;
  isNew: boolean;
  soldCount: number;
  createdAt: string;
  updatedAt: string;
}

interface OrderItemRecord {
  productId: string;
  productName: string;
  reference: string;
  imageUrl: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface OrderRecord {
  id: string;
  orderNumber: string;
  clientRequestId: string;
  userId: string | null;
  isGuest: boolean;
  customerName: string;
  phone: string;
  whatsapp: string;
  province: string;
  municipality: string;
  neighborhood: string;
  address: string;
  notes: string;
  internalNotes: string;
  paymentMethod?: string;
  items: OrderItemRecord[];
  subtotal: number;
  total: number;
  status: OrderStatus;
  stockDeducted: boolean;
  statusHistory: Array<{ status: OrderStatus; at: string; note?: string }>;
  createdAt: string;
  updatedAt: string;
}

interface CustomerRecord {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  whatsapp: string;
  photoURL?: string;
  province: string;
  municipality: string;
  neighborhood: string;
  address: string;
  createdAt: string;
  updatedAt: string;
}

interface MessageRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  read: boolean;
  createdAt: string;
}

interface SubscriberRecord {
  id: string;
  email: string;
  createdAt: string;
}

interface StoreSettingsRecord {
  storeName: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  openingHours: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  aboutTitle: string;
  aboutText: string;
  deliveryNote: string;
  updatedAt: string;
}

interface StoreData {
  categories: CategoryRecord[];
  products: ProductRecord[];
  orders: OrderRecord[];
  customers: CustomerRecord[];
  messages: MessageRecord[];
  subscribers: SubscriberRecord[];
  settings: StoreSettingsRecord;
}

interface ClaimedAdminAuth {
  phoneNorm: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(-9);
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function clamp(val: unknown, max: number): string {
  return String(val ?? '').trim().slice(0, max);
}

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_DATA_IMAGE_URL_LEN = 1_200_000;

function safeImageUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith('/src/assets/') || s.startsWith('/assets/') || s.startsWith('/uploads/')) {
    return s.slice(0, 500);
  }
  if (s.length <= MAX_DATA_IMAGE_URL_LEN && SAFE_DATA_IMAGE_REGEX.test(s)) {
    return s;
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return null;
  } catch {
    return null;
  }
}

function variantKey(size: string, color: string): string {
  return `${size.trim()}__${color.trim()}`;
}

function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `BF-${year}-${suffix}`;
}

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function buildStarterCategories(): CategoryRecord[] {
  const now = new Date().toISOString();
  const defs = [
    { id: 'cat_vestidos', name: 'Vestidos', slug: 'vestidos', iconKey: 'dress', description: 'Vestidos de noite, cocktail e ocasiões especiais.', sortOrder: 1 },
    { id: 'cat_conjuntos', name: 'Conjuntos', slug: 'conjuntos', iconKey: 'suit', description: 'Alfaiataria feminina e conjuntos coordenados.', sortOrder: 2 },
    { id: 'cat_blusas', name: 'Blusas', slug: 'blusas', iconKey: 'blouse', description: 'Camisas e blusas em cetim e tecidos nobres.', sortOrder: 3 },
    { id: 'cat_calcas', name: 'Calças', slug: 'calcas', iconKey: 'pants', description: 'Calças de corte impecável e cintura subida.', sortOrder: 4 },
    { id: 'cat_saias', name: 'Saias', slug: 'saias', iconKey: 'skirt', description: 'Saias midi, lápis e fluídas de elegância clássica.', sortOrder: 5 },
    { id: 'cat_calcado', name: 'Calçado', slug: 'calcado', iconKey: 'shoes', description: 'Saltos, sandálias e mocassins selecionados.', sortOrder: 6 },
    { id: 'cat_bolsas', name: 'Bolsas', slug: 'bolsas', iconKey: 'bag', description: 'Malas estruturadas e clutches para completar o visual.', sortOrder: 7 },
    { id: 'cat_acessorios', name: 'Acessórios', slug: 'acessorios', iconKey: 'accessory', description: 'Cintos, brincos dourados e detalhes marcantes.', sortOrder: 8 },
  ];
  return defs.map((d) => ({ ...d, active: true, createdAt: now, updatedAt: now }));
}

function buildStarterProducts(): ProductRecord[] {
  const now = new Date().toISOString();
  const make = (
    p: Omit<ProductRecord, 'stock' | 'soldCount' | 'createdAt' | 'updatedAt' | 'lowStockThreshold' | 'published'>,
  ): ProductRecord => {
    const stock = Object.values(p.variantStocks).reduce((a, b) => a + b, 0);
    return {
      ...p,
      stock,
      lowStockThreshold: 4,
      published: true,
      soldCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  };

  const buildStocks = (colors: ProductColorRecord[], sizes = ['S', 'M', 'L', 'XL']): Record<string, number> => {
    const out: Record<string, number> = {};
    colors.forEach((c, ci) => {
      sizes.forEach((s, si) => {
        out[`${s}__${c.name}`] = ci === 0 ? (si === 1 ? 3 : 2) : si === 3 ? 1 : 2;
      });
    });
    return out;
  };

  const items: Array<{
    id: string;
    name: string;
    reference: string;
    description: string;
    categoryId: 'cat_vestidos' | 'cat_conjuntos';
    categoryName: 'Vestidos' | 'Conjuntos';
    price: number;
    promoPrice?: number | null;
    images: string[];
    colors: ProductColorRecord[];
    featured?: boolean;
    isNew?: boolean;
  }> = [
    {
      id: 'prod_vestido_borboleta_organza',
      name: 'Vestido Borboleta em Organza',
      reference: 'BF-001',
      description: 'Vestido midi em organza translúcida com corpete estruturado, tachas no decote, borboletas 3D aplicadas e alças de atar. Ideal para celebrações e ocasiões marcantes.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 68000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.55__3__47e2714a.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.55__2__5d71339a.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56_8afd6bbe.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__8__a82bd6ee.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__7__35a8a90c.jpeg',
      ],
      colors: [{ name: 'Vermelho Coral', hex: '#B32A2E' }],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_conjunto_velvet_lantejoulas',
      name: 'Conjunto Velvet & Lantejoulas',
      reference: 'BF-002',
      description: 'Corpete em veludo vinho com detalhe de renda delicada no decote e laços nos ombros, combinado com saia midi preta de maxi lantejoulas.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 75000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__1__bd0086b8.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__2__e64ecf1d.jpeg',
      ],
      colors: [{ name: 'Vinho & Preto', hex: '#6B0F1E' }],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_vestido_drapeado_gota',
      name: 'Vestido Drapeado Gota',
      reference: 'BF-003',
      description: 'Vestido midi sem mangas com decote em gota e drapeado escultórico lateral na anca. Disponível em tom vinho intenso e amarelo vibrante.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 48000,
      promoPrice: 42000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__3__83ebfd94.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__4__4649bc55.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__2__e2d8af2a.jpeg',
      ],
      colors: [
        { name: 'Vinho', hex: '#6E182B' },
        { name: 'Amarelo', hex: '#E0C038' },
      ],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_conjunto_cetim_peplum_renda',
      name: 'Conjunto Cetim Peplum Renda',
      reference: 'BF-004',
      description: 'Conjunto em cetim acetinado de manga comprida com transpassado acinturado, barra assimétrica com renda delicada e saia midi fluida.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 58000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__2__ec95972c.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__6__058a787d.jpeg',
      ],
      colors: [
        { name: 'Ameixa', hex: '#6B2A48' },
        { name: 'Verde Pistácio', hex: '#889E68' },
      ],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_vestido_midi_renda_floral',
      name: 'Vestido Midi Renda Floral',
      reference: 'BF-005',
      description: 'Vestido midi branco em tecido rendado floral vazado, corpete estruturado, alças com laços e cinto do mesmo tecido.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 52000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__3__83e89b0a.jpeg'],
      colors: [{ name: 'Branco', hex: '#F4F1EC' }],
      isNew: true,
    },
    {
      id: 'prod_conjunto_camadas_babados',
      name: 'Conjunto Camadas Babados',
      reference: 'BF-006',
      description: 'Conjunto de duas peças com top curto de alças com flores 3D e saia longa volumosa em camadas de babados fluidos.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 62000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__4__c231c348.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__4__bba96209.jpeg',
      ],
      colors: [
        { name: 'Branco', hex: '#F4F1EC' },
        { name: 'Verde Oliva', hex: '#5E6B38' },
      ],
      isNew: true,
    },
    {
      id: 'prod_vestido_maxi_camadas_lacos',
      name: 'Vestido Maxi Camadas com Laços',
      reference: 'BF-007',
      description: 'Vestido longo fluido em amarelo vibrante com corpete franzido, cintura marcada, alças com laços duplos e saia em camadas.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 55000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__5__2fbb9cbd.jpeg'],
      colors: [{ name: 'Amarelo Limão', hex: '#E5CF3A' }],
      isNew: true,
    },
    {
      id: 'prod_vestido_slip_cetim_manteiga',
      name: 'Vestido Slip Cetim Minimalista',
      reference: 'BF-008',
      description: 'Vestido midi em cetim leve tom creme manteiga com alças finas e decote em V suave para uma elegância atemporal.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 38000,
      promoPrice: 32000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57_0d8f7b24.jpeg'],
      colors: [{ name: 'Creme Manteiga', hex: '#F1E8C9' }],
    },
    {
      id: 'prod_conjunto_tweed_saia_plissada',
      name: 'Conjunto Tweed & Saia Plissada',
      reference: 'BF-009',
      description: 'Casaco preto em tweed com brilho subtil, decote quadrado e botões joia, acompanhado de saia midi plissada preta.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 72000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__1__819609a3.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58_1b730e87.jpeg',
      ],
      colors: [{ name: 'Preto', hex: '#141210' }],
      featured: true,
    },
    {
      id: 'prod_conjunto_listrado_organza',
      name: 'Conjunto Listrado Organza',
      reference: 'BF-010',
      description: 'Conjunto estampado às riscas verdes e amarelas com corpete, mangas bufantes translúcidas, babado peplum e saia midi evasé.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 56000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__3__b63d3f66.jpeg'],
      colors: [{ name: 'Verde & Amarelo', hex: '#4B8B46' }],
    },
    {
      id: 'prod_vestido_camisa_cetim_esmeralda',
      name: 'Vestido Camisa Cetim',
      reference: 'BF-011',
      description: 'Vestido chemisier midi em cetim verde esmeralda com gola clássica, botões forrados ao longo da frente e cinto fino.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 45000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__5__7d1522f6.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__6__6533935e.jpeg',
      ],
      colors: [{ name: 'Verde Esmeralda', hex: '#126646' }],
      isNew: true,
    },
    {
      id: 'prod_conjunto_halter_maxi_saia',
      name: 'Conjunto Halter Maxi Saia',
      reference: 'BF-012',
      description: 'Conjunto de duas peças em tafetá magenta vibrante com top frente-única e saia longa de cintura subida e volume elegante.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 68000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__7__f163ff31.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__8__56bd3333.jpeg',
      ],
      colors: [{ name: 'Fúcsia Magenta', hex: '#B81B66' }],
      isNew: true,
    },
    {
      id: 'prod_vestido_midi_botoes_joia',
      name: 'Vestido Midi Botões Joia',
      reference: 'BF-013',
      description: 'Vestido midi acetinado rosa pastel com alças em strass, botões brilhantes frontais e cinto fino a marcar a cintura.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 46000,
      promoPrice: 39000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.58__9__a889bbcd.jpeg'],
      colors: [{ name: 'Rosa Blush', hex: '#E6B7BE' }],
    },
    {
      id: 'prod_conjunto_blusa_echarpe_saia_branca',
      name: 'Conjunto Blusa Écharpe & Saia Branca',
      reference: 'BF-014',
      description: 'Camisa verde escuro acetinada com gola écharpe longa e punhos estruturados, combinada com saia lápis branca.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 54000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__1__349766ac.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59_b3b52d19.jpeg',
      ],
      colors: [{ name: 'Verde Escuro & Branco', hex: '#1B4B3A' }],
    },
    {
      id: 'prod_vestido_plissado_cintura_joia',
      name: 'Vestido Plissado Cintura Joia',
      reference: 'BF-015',
      description: 'Vestido longo plissado em tecido acetinado com brilho verde floresta, manga comprida e dupla faixa com pedraria na cintura.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 69000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__2__d5626e9f.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__3__cbd16505.jpeg',
      ],
      colors: [{ name: 'Verde Floresta', hex: '#1A4D38' }],
      isNew: true,
    },
    {
      id: 'prod_fato_alfaiataria_linho_azul',
      name: 'Fato Alfaiataria Linho Azul Celeste',
      reference: 'BF-016',
      description: 'Fato feminino em linho azul celeste composto por blazer transpassado de abotoamento duplo e calça pantalona fluida.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 65000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__4__aa38baf7.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__6__421e053a.jpeg',
      ],
      colors: [{ name: 'Azul Celeste', hex: '#7FA9C9' }],
    },
    {
      id: 'prod_fato_alfaiataria_linho_bege',
      name: 'Fato Alfaiataria Linho com Cinto',
      reference: 'BF-017',
      description: 'Conjunto de linho bege neutro com blazer de lapela ampla, quatro bolsos aplicados, cinto fino contrastante e calça de perna larga.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 65000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__5__504b9519.jpeg'],
      colors: [{ name: 'Bege Areia', hex: '#D8C7AF' }],
    },
    {
      id: 'prod_vestido_linho_cintura_marcada',
      name: 'Vestido Linho Cintura Marcada',
      reference: 'BF-018',
      description: 'Vestido midi em linho branco puro com decote em V, mangas amplas e cintura estruturada em pregas verticais.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 44000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__7__917c11ea.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__8__7105ecf8.jpeg',
      ],
      colors: [{ name: 'Branco', hex: '#F6F4EF' }],
    },
    {
      id: 'prod_vestido_gala_organza_volumosa',
      name: 'Vestido Gala Organza Volumosa',
      reference: 'BF-019',
      description: 'Vestido de gala em organza translúcida estruturada com gola drapeada ampla, mangas balão e saia volumosa balonê.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 75000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.59__9__4ed6bfeb.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00_65e46c91.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__1__c38c611a.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__2__6f8f7146.jpeg',
      ],
      colors: [
        { name: 'Mostarda Oliva', hex: '#8F802B' },
        { name: 'Verde Petróleo', hex: '#1E5B5E' },
      ],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_conjunto_blusa_echarpe_lantejoulas',
      name: 'Conjunto Écharpe & Saia Lantejoulas',
      reference: 'BF-020',
      description: 'Blusa vermelha de manga comprida com gola écharpe fluida acompanhada de saia midi dourada em maxi lantejoulas.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 72000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__3__903dcb12.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__4__e623792f.jpeg',
      ],
      colors: [{ name: 'Vermelho & Dourado', hex: '#B42228' }],
    },
    {
      id: 'prod_vestido_curto_listrado_corpete',
      name: 'Vestido Curto Listrado Corpete',
      reference: 'BF-021',
      description: 'Vestido curto evasé às riscas com corpete estruturado em ponta, decote coração e mangas curtas bufantes.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 36000,
      promoPrice: 29500,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__5__da42114d.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__6__46fc64ee.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__7__86c7b561.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.51.00__8__488cca38.jpeg',
      ],
      colors: [
        { name: 'Verde Lima', hex: '#7FB343' },
        { name: 'Vermelho', hex: '#C42B30' },
        { name: 'Azul', hex: '#2F65A6' },
      ],
      isNew: true,
    },
    {
      id: 'prod_vestido_drapeado_assimetrico',
      name: 'Vestido Drapeado Assimétrico',
      reference: 'BF-022',
      description: 'Vestido midi verde oliva de caimento fluido com decote em V, abertura frontal e drapeado cascata sobre os ombros e anca.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 49000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__5__5c93b7b1.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__6__6cd13027.jpeg',
      ],
      colors: [{ name: 'Verde Oliva', hex: '#5D6E3D' }],
    },
    {
      id: 'prod_conjunto_franjas_estruturado',
      name: 'Conjunto Franjas Estruturado',
      reference: 'BF-023',
      description: 'Conjunto estruturado vermelho com top cropped de alças esculturais e saia curta rodada com acabamento em franjas longas.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 54000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__7__627a9e4c.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__8__3f9c7457.jpeg',
      ],
      colors: [{ name: 'Vermelho', hex: '#B92026' }],
      isNew: true,
    },
    {
      id: 'prod_conjunto_plissado_assimetrico',
      name: 'Conjunto Plissado Assimétrico',
      reference: 'BF-024',
      description: 'Conjunto branco com textura plissada composto por top de alças largas e saia midi assimétrica em babados fluidos.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 48000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.56__9__4d0d90f1.jpeg'],
      colors: [{ name: 'Branco', hex: '#F5F3EE' }],
    },
    {
      id: 'prod_conjunto_blazer_organza_salvia',
      name: 'Conjunto Blazer Organza',
      reference: 'BF-025',
      description: 'Sobreposição sofisticada em verde sálvia com casaco peplum acinturado de mangas em organza translúcida e laço frontal sobre saia fluida.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 64000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_13.50.57__1__ca9378a8.jpeg'],
      colors: [{ name: 'Verde Sálvia', hex: '#889B87' }],
    },
    {
      id: 'prod_vestido_azul_renda_floral',
      name: 'Vestido Azul Renda Floral',
      reference: 'BF-026',
      description: 'Vestido midi azul celeste em renda floral texturizada com bustier estruturado, alças de laço nos ombros, cinto de atar na cintura e flores 3D aplicadas.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 69000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.16_0ce1a9e4.jpeg'],
      colors: [{ name: 'Azul Celeste', hex: '#6CA6E8' }],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_vestido_vermelho_drapeado_botoes',
      name: 'Vestido Vermelho Drapeado Botões',
      reference: 'BF-027',
      description: 'Vestido longo vermelho rubi com decote em V emoldurado por botões forrados, cintura drapeada escultural e saia rodada de volume elegante.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 72000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.17__1__fdac4f89.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.17__2__8a593aaa.jpeg',
      ],
      colors: [{ name: 'Vermelho Rubi', hex: '#B81D2B' }],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_conjunto_alfaiataria_preto_pedraria',
      name: 'Conjunto Alfaiataria Preto Pedraria',
      reference: 'BF-028',
      description: 'Conjunto de luxo em preto composto por camisa estruturada com gola bordada em cristais, gravata combinando repleta de pedraria e calça pantalona de cintura subida.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 78000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.17__4__7013f13d.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.17__5__26c22991.jpeg',
      ],
      colors: [{ name: 'Preto Ônix', hex: '#141416' }],
      featured: true,
      isNew: true,
    },
    {
      id: 'prod_conjunto_mostarda_manga_bufante',
      name: 'Conjunto Mostarda Manga Bufante',
      reference: 'BF-029',
      description: 'Conjunto de duas peças em amarelo mostarda com top cropped franzido de mangas bufantes e saia longa rodada de cós alto estruturado.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 62000,
      images: [
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.17__6__60799da2.jpeg',
        '/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.17__7__12bebf66.jpeg',
      ],
      colors: [{ name: 'Amarelo Mostarda', hex: '#D99B26' }],
      isNew: true,
    },
    {
      id: 'prod_vestido_azul_plissado_floral',
      name: 'Vestido Azul Plissado Floral',
      reference: 'BF-030',
      description: 'Vestido midi azul sereno sem alças de corpete ajustado, cintura baixa e saia plissada fluida decorada com flores 3D na barra.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 66000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.17_4ecfb34e.jpeg'],
      colors: [{ name: 'Azul Sereno', hex: '#7AA7F0' }],
      isNew: true,
    },
    {
      id: 'prod_conjunto_rose_laco_saia_floral',
      name: 'Conjunto Rosé Laço & Saia Floral',
      reference: 'BF-031',
      description: 'Conjunto romântico com blusa peplum rosé de brilho sutil, gola de laço e mangas balão, combinada com saia longa branca de estampa floral delicada.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 64000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.18__1__18adf7b6.jpeg'],
      colors: [{ name: 'Rosé & Branco', hex: '#B88488' }],
      isNew: true,
    },
    {
      id: 'prod_conjunto_branco_folhas_folhos',
      name: 'Conjunto Branco Folhas & Folhos',
      reference: 'BF-032',
      description: 'Conjunto leve em branco com estampa de folhas azul marinho, composto por camisa fluida de mangas compridas e minissaia rodada em camadas de folhos.',
      categoryId: 'cat_conjuntos',
      categoryName: 'Conjuntos',
      price: 48000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.18__2__2364d2cf.jpeg'],
      colors: [{ name: 'Branco & Azul Marinho', hex: '#F2F4F8' }],
      isNew: true,
    },
    {
      id: 'prod_vestido_amarelo_solar_texturizado',
      name: 'Vestido Amarelo Solar Texturizado',
      reference: 'BF-033',
      description: 'Vestido midi em amarelo solar com tecido texturizado leve, decote coração, mangas bufantes esculturais e saia ampla de movimento elegante.',
      categoryId: 'cat_vestidos',
      categoryName: 'Vestidos',
      price: 59000,
      images: ['/assets/aistudio/WhatsApp_Image_2026-12-20_at_15.54.18_8deddb87.jpeg'],
      colors: [{ name: 'Amarelo Solar', hex: '#EAB308' }],
      isNew: true,
    },
  ];

  return items.map((item) =>
    make({
      id: item.id,
      name: item.name,
      slug: slugify(item.name),
      reference: item.reference,
      description: item.description,
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      price: item.price,
      promoPrice: item.promoPrice ?? null,
      images: item.images,
      sizes: ['S', 'M', 'L', 'XL'],
      colors: item.colors,
      variantStocks: buildStocks(item.colors),
      featured: Boolean(item.featured),
      isNew: Boolean(item.isNew),
    }),
  );
}

function defaultSettings(): StoreSettingsRecord {
  return {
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
    updatedAt: new Date().toISOString(),
  };
}

function readStore(): StoreData {
  ensureDirs();
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StoreData = {
      categories: buildStarterCategories(),
      products: buildStarterProducts(),
      orders: [],
      customers: [],
      messages: [],
      subscribers: [],
      settings: defaultSettings(),
    };
    writeStore(initial);
    return initial;
  }
  const raw = JSON.parse(fs.readFileSync(STORE_FILE, 'utf-8')) as Partial<StoreData>;
  return {
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    products: Array.isArray(raw.products) ? raw.products : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    customers: Array.isArray(raw.customers) ? raw.customers : [],
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    subscribers: Array.isArray(raw.subscribers) ? raw.subscribers : [],
    settings: { ...defaultSettings(), ...(raw.settings || {}) },
  };
}

function writePublicSnapshot(data: StoreData): void {
  try {
    const publicDir = path.dirname(PUBLIC_SNAPSHOT_FILE);
    if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });
    const snapshot = {
      categories: data.categories
        .filter((c) => c.active)
        .sort((a, b) => a.sortOrder - b.sortOrder),
      products: data.products
        .filter((p) => p.published)
        .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)),
      settings: data.settings,
    };
    const tmpPath = `${PUBLIC_SNAPSHOT_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf-8');
    fs.renameSync(tmpPath, PUBLIC_SNAPSHOT_FILE);
  } catch (err) {
    console.warn('Não foi possível atualizar catalog-snapshot.json:', err);
  }
}

function writeStore(data: StoreData): void {
  ensureDirs();
  const tmpPath = `${STORE_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_FILE);
  writePublicSnapshot(data);
}

// ---------- Admin Auth Helpers (NO hardcoded passwords) ----------
function getEnvAdminCredentials(): { phoneNorm: string; password: string } | null {
  const envPhone = (process.env.ADMIN_PHONE || '').trim();
  const envPass = process.env.ADMIN_PASSWORD || '';
  if (envPhone && envPass) {
    return { phoneNorm: normalizePhone(envPhone), password: envPass };
  }
  return null;
}

function readClaimedAdmin(): ClaimedAdminAuth | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf-8')) as ClaimedAdminAuth;
    if (parsed.phoneNorm && parsed.salt && parsed.passwordHash) return parsed;
    return null;
  } catch {
    return null;
  }
}

function hashPassword(password: string, saltHex: string): string {
  return crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = crypto.createHash('sha256').update(a).digest();
  const bufB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(bufA, bufB);
}

function createAdminToken(phoneNorm: string): string {
  const payload = {
    role: 'admin',
    phoneNorm,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyAdminToken(token: string | undefined): { phoneNorm: string; jti: string } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as {
      role?: string;
      phoneNorm?: string;
      jti?: string;
      exp?: number;
    };
    if (parsed.role !== 'admin' || !parsed.phoneNorm || !parsed.jti || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    return { phoneNorm: parsed.phoneNorm, jti: parsed.jti };
  } catch {
    return null;
  }
}

function extractBearer(req: Request): string | undefined {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) return undefined;
  return h.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = verifyAdminToken(extractBearer(req));
  if (!session) {
    res.status(401).json({ error: 'Sessão administrativa inválida ou expirada.' });
    return;
  }
  next();
}

// Verify Firebase RS256 ID token via Google public certs (no IAM needed!)
let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;
async function verifyFirebaseIdToken(token: string | undefined): Promise<{ uid: string; email?: string } | null> {
  if (!token || !FIREBASE_PROJECT_ID) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf-8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    if (!certCache || Date.now() > certCache.expiresAt) {
      const resp = await fetch(
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      );
      if (!resp.ok) return null;
      const certs = (await resp.json()) as Record<string, string>;
      certCache = { certs, expiresAt: Date.now() + 60 * 60 * 1000 };
    }

    const pem = certCache.certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const ok = verifier.verify(pem, Buffer.from(parts[2], 'base64url'));
    if (!ok) return null;

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      email?: string;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      !payload.exp ||
      payload.exp < nowSec
    ) {
      return null;
    }
    return { uid: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

// ---------- Express App ----------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

// Serve uploaded product images safely
ensureDirs();
app.use('/uploads', express.static(UPLOADS_DIR, { fallthrough: true, maxAge: '365d', immutable: true }));

// ===== PUBLIC STOREFRONT ROUTES =====
app.get('/api/store/settings', (_req, res) => {
  const store = readStore();
  res.json(store.settings);
});

app.get('/api/store/catalog', (_req, res) => {
  const store = readStore();
  const categories = store.categories
    .filter((c) => c.active)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const products = store.products
    .filter((p) => p.published)
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
  res.json({ categories, products });
});

app.get('/api/store/products/:id', (req, res) => {
  const store = readStore();
  const prod = store.products.find((p) => p.id === req.params.id && p.published);
  if (!prod) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }
  res.json(prod);
});

app.post('/api/store/orders', async (req, res) => {
  const body = req.body as {
    clientRequestId?: string;
    customerName?: string;
    phone?: string;
    whatsapp?: string;
    province?: string;
    municipality?: string;
    neighborhood?: string;
    address?: string;
    notes?: string;
    paymentMethod?: string;
    items?: Array<{
      productId?: string;
      size?: string;
      color?: string;
      quantity?: number;
    }>;
  };

  const clientRequestId = clamp(body.clientRequestId, 128).replace(/[^a-zA-Z0-9_-]/g, '');
  const customerName = clamp(body.customerName, 120);
  const phone = clamp(body.phone, 32);
  const whatsapp = clamp(body.whatsapp || body.phone, 32);
  const province = clamp(body.province, 80);
  const municipality = clamp(body.municipality, 80);
  const neighborhood = clamp(body.neighborhood, 120);
  const address = clamp(body.address, 260);
  const notes = clamp(body.notes, 600);
  const paymentMethod = clamp(body.paymentMethod, 60);
  const itemsIn = Array.isArray(body.items) ? body.items.slice(0, 30) : [];

  if (
    customerName.length < 2 ||
    phone.length < 6 ||
    province.length < 2 ||
    municipality.length < 2 ||
    neighborhood.length < 2 ||
    address.length < 4 ||
    itemsIn.length === 0
  ) {
    res.status(400).json({ error: 'Preencha todos os campos obrigatórios e adicione artigos ao carrinho.' });
    return;
  }

  const verifiedUser = await verifyFirebaseIdToken(extractBearer(req));
  const store = readStore();

  // Idempotency check
  if (clientRequestId) {
    const existing = store.orders.find((o) => o.clientRequestId === clientRequestId);
    if (existing) {
      res.json({
        orderId: existing.id,
        orderNumber: existing.orderNumber,
        total: existing.total,
        stockDeducted: existing.stockDeducted,
      });
      return;
    }
  }

  // Authoritative server-side price & stock validation
  const verifiedItems: OrderItemRecord[] = [];
  let subtotal = 0;

  // Aggregate requested deltas per product & variant first
  const deltas = new Map<string, { qty: number; variants: Map<string, number> }>();
  for (const rawItem of itemsIn) {
    const prodId = clamp(rawItem.productId, 128);
    const size = clamp(rawItem.size, 32) || 'Único';
    const color = clamp(rawItem.color, 48) || 'Padrão';
    const qty = Math.max(1, Math.min(50, Math.round(Number(rawItem.quantity) || 1)));

    const prod = store.products.find((p) => p.id === prodId);
    if (!prod || !prod.published) {
      res.status(400).json({ error: 'Um dos produtos no carrinho já não se encontra disponível.' });
      return;
    }

    const vKey = variantKey(size, color);
    const currentDelta = deltas.get(prodId) || { qty: 0, variants: new Map<string, number>() };
    currentDelta.qty += qty;
    currentDelta.variants.set(vKey, (currentDelta.variants.get(vKey) || 0) + qty);
    deltas.set(prodId, currentDelta);

    const hasVariantMap = Object.keys(prod.variantStocks || {}).length > 0;
    const availForVariant =
      hasVariantMap && vKey in prod.variantStocks ? prod.variantStocks[vKey] : prod.stock;
    if ((currentDelta.variants.get(vKey) || 0) > availForVariant) {
      res.status(409).json({
        error: `Stock insuficiente para "${prod.name}" (${size} / ${color}). Disponível: ${availForVariant}.`,
      });
      return;
    }
    if (currentDelta.qty > prod.stock) {
      res.status(409).json({
        error: `Stock insuficiente para "${prod.name}". Disponível: ${prod.stock}.`,
      });
      return;
    }

    const unitPrice =
      typeof prod.promoPrice === 'number' && prod.promoPrice > 0 && prod.promoPrice < prod.price
        ? prod.promoPrice
        : prod.price;
    const lineTotal = unitPrice * qty;
    subtotal += lineTotal;
    verifiedItems.push({
      productId: prod.id,
      productName: prod.name,
      reference: prod.reference,
      imageUrl: prod.images[0] || '',
      size,
      color,
      quantity: qty,
      unitPrice,
      lineTotal,
    });
  }

  // Atomically decrement stock & increment soldCount
  const now = new Date().toISOString();
  for (const [prodId, d] of deltas.entries()) {
    const prod = store.products.find((p) => p.id === prodId)!;
    for (const [vKey, qty] of d.variants.entries()) {
      if (vKey in prod.variantStocks) {
        prod.variantStocks[vKey] = Math.max(0, prod.variantStocks[vKey] - qty);
      }
    }
    prod.stock = Math.max(0, prod.stock - d.qty);
    prod.soldCount = (prod.soldCount || 0) + d.qty;
    prod.updatedAt = now;
  }

  const orderId = clientRequestId || `ord_${crypto.randomBytes(10).toString('hex')}`;
  let orderNumber = generateOrderNumber();
  while (store.orders.some((o) => o.orderNumber === orderNumber)) {
    orderNumber = generateOrderNumber();
  }

  const order: OrderRecord = {
    id: orderId,
    orderNumber,
    clientRequestId: orderId,
    userId: verifiedUser?.uid || null,
    isGuest: !verifiedUser,
    customerName,
    phone,
    whatsapp,
    province,
    municipality,
    neighborhood,
    address,
    notes,
    internalNotes: '',
    paymentMethod,
    items: verifiedItems,
    subtotal,
    total: subtotal,
    status: 'Recebida',
    stockDeducted: true,
    statusHistory: [{ status: 'Recebida', at: now, note: 'Encomenda registada com sucesso.' }],
    createdAt: now,
    updatedAt: now,
  };

  store.orders.unshift(order);
  writeStore(store);

  res.status(201).json({
    orderId: order.id,
    orderNumber: order.orderNumber,
    total: order.total,
    stockDeducted: true,
  });
});

app.get('/api/store/orders/lookup/:orderNumber', (req, res) => {
  const num = clamp(req.params.orderNumber, 20).toUpperCase();
  if (!/^BF-[0-9]{4}-[A-Z0-9]{4,8}$/.test(num)) {
    res.status(400).json({ error: 'Código de encomenda inválido.' });
    return;
  }
  const store = readStore();
  const order = store.orders.find((o) => o.orderNumber === num);
  if (!order) {
    res.status(404).json({ error: 'Encomenda não encontrada.' });
    return;
  }
  // Strictly PII-free public response
  res.json({
    orderNumber: order.orderNumber,
    status: order.status,
    itemCount: order.items.reduce((acc, it) => acc + it.quantity, 0),
    total: order.total,
    province: order.province,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  });
});

app.get('/api/store/my-orders', async (req, res) => {
  const verified = await verifyFirebaseIdToken(extractBearer(req));
  if (!verified) {
    res.status(401).json({ error: 'Inicie sessão para ver o seu histórico.' });
    return;
  }
  const store = readStore();
  const mine = store.orders.filter((o) => o.userId === verified.uid);
  res.json(mine);
});

app.post('/api/store/customer-sync', async (req, res) => {
  const verified = await verifyFirebaseIdToken(extractBearer(req));
  if (!verified) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return;
  }
  const body = req.body as Partial<CustomerRecord>;
  const store = readStore();
  const now = new Date().toISOString();
  const idx = store.customers.findIndex((c) => c.uid === verified.uid);
  const safePhoto =
    typeof body.photoURL === 'string' && /^https:\/\//i.test(body.photoURL.trim())
      ? body.photoURL.trim().slice(0, 600)
      : idx >= 0
        ? store.customers[idx].photoURL || ''
        : '';
  const record: CustomerRecord = {
    uid: verified.uid,
    fullName: clamp(body.fullName || (idx >= 0 ? store.customers[idx].fullName : ''), 120) || 'Cliente',
    email: clamp(verified.email || body.email || '', 160),
    phone: clamp(body.phone || (idx >= 0 ? store.customers[idx].phone : ''), 32),
    whatsapp: clamp(body.whatsapp || (idx >= 0 ? store.customers[idx].whatsapp : ''), 32),
    photoURL: safePhoto,
    province: clamp(body.province || '', 80),
    municipality: clamp(body.municipality || '', 80),
    neighborhood: clamp(body.neighborhood || '', 120),
    address: clamp(body.address || '', 260),
    createdAt: idx >= 0 ? store.customers[idx].createdAt : now,
    updatedAt: now,
  };
  if (idx >= 0) store.customers[idx] = record;
  else store.customers.push(record);
  writeStore(store);
  res.json({ ok: true });
});

app.post('/api/store/messages', (req, res) => {
  const body = req.body as Partial<MessageRecord>;
  const name = clamp(body.name, 120);
  const email = clamp(body.email, 160);
  const message = clamp(body.message, 1500);
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
    res.status(400).json({ error: 'Verifique os campos obrigatórios da mensagem.' });
    return;
  }
  const store = readStore();
  store.messages.unshift({
    id: `msg_${crypto.randomBytes(6).toString('hex')}`,
    name,
    email,
    phone: clamp(body.phone, 32),
    subject: clamp(body.subject, 120),
    message,
    read: false,
    createdAt: new Date().toISOString(),
  });
  writeStore(store);
  res.status(201).json({ ok: true });
});

app.post('/api/store/subscribers', (req, res) => {
  const email = clamp((req.body as { email?: string }).email, 160).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Email inválido.' });
    return;
  }
  const store = readStore();
  if (!store.subscribers.some((s) => s.email === email)) {
    store.subscribers.unshift({
      id: `sub_${crypto.randomBytes(6).toString('hex')}`,
      email,
      createdAt: new Date().toISOString(),
    });
    writeStore(store);
  }
  res.status(201).json({ ok: true });
});

// ===== ADMIN AUTH ROUTES =====
app.get('/api/admin/status', (req, res) => {
  const envCreds = getEnvAdminCredentials();
  const claimed = readClaimedAdmin();
  const needsSetup = !envCreds && !claimed;
  const session = verifyAdminToken(extractBearer(req));
  res.json({
    needsSetup,
    configuredViaEnv: Boolean(envCreds),
    authenticated: Boolean(session),
  });
});

app.post('/api/admin/setup', (req, res) => {
  const envCreds = getEnvAdminCredentials();
  const existing = readClaimedAdmin();
  if (envCreds || existing) {
    res.status(403).json({ error: 'As credenciais de administrador já estão configuradas.' });
    return;
  }
  const body = req.body as { phone?: string; password?: string };
  const phoneNorm = normalizePhone(clamp(body.phone, 32));
  const password = String(body.password ?? '');
  if (phoneNorm.length < 9 || password.length < 8) {
    res.status(400).json({ error: 'Indique um número de telefone válido (mín. 9 dígitos) e uma palavra-passe com pelo menos 8 caracteres.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const record: ClaimedAdminAuth = {
    phoneNorm,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  ensureDirs();
  const tmp = `${ADMIN_AUTH_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(record, null, 2), 'utf-8');
  fs.renameSync(tmp, ADMIN_AUTH_FILE);

  const token = createAdminToken(phoneNorm);
  res.status(201).json({ token });
});

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Demasiadas tentativas. Aguarde alguns minutos.' });
    return;
  }
  const body = req.body as { phone?: string; password?: string };
  const phoneNorm = normalizePhone(clamp(body.phone, 32));
  const password = String(body.password ?? '');

  if (!phoneNorm || !password) {
    res.status(400).json({ error: 'Introduza o número e a palavra-passe.' });
    return;
  }

  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    const phoneOk = timingSafeEqualStr(phoneNorm, envCreds.phoneNorm);
    const passOk = timingSafeEqualStr(password, envCreds.password);
    if (!phoneOk || !passOk) {
      res.status(401).json({ error: 'Número ou palavra-passe incorretos.' });
      return;
    }
    res.json({ token: createAdminToken(phoneNorm) });
    return;
  }

  const claimed = readClaimedAdmin();
  if (!claimed) {
    res.status(409).json({ error: 'Credenciais de administrador ainda não configuradas.', needsSetup: true });
    return;
  }

  const phoneOk = timingSafeEqualStr(phoneNorm, claimed.phoneNorm);
  const attemptHash = hashPassword(password, claimed.salt);
  const passOk = crypto.timingSafeEqual(
    Buffer.from(attemptHash, 'hex'),
    Buffer.from(claimed.passwordHash, 'hex'),
  );
  if (!phoneOk || !passOk) {
    res.status(401).json({ error: 'Número ou palavra-passe incorretos.' });
    return;
  }
  res.json({ token: createAdminToken(phoneNorm) });
});

app.post('/api/admin/logout', (req, res) => {
  const session = verifyAdminToken(extractBearer(req));
  if (session) revokedTokenIds.add(session.jti);
  res.json({ ok: true });
});

// ===== PROTECTED ADMIN DATA ROUTES =====
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const store = readStore();
  res.json({
    categories: [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    products: store.products,
    orders: store.orders,
    customers: store.customers,
    messages: store.messages,
    subscribers: store.subscribers,
    settings: store.settings,
  });
});

// Upload image file (base64 JSON) safely into public/uploads
app.post('/api/admin/upload', requireAdmin, (req, res) => {
  const body = req.body as { dataUrl?: string };
  const dataUrl = String(body.dataUrl || '');
  const match = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Formato de imagem inválido. Use JPG, PNG ou WebP.' });
    return;
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
    res.status(400).json({ error: 'A imagem deve ter no máximo 3 MB.' });
    return;
  }
  ensureDirs();
  const filename = `prod_${crypto.randomBytes(8).toString('hex')}.${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, filename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Caminho inválido.' });
    return;
  }
  fs.writeFileSync(targetPath, buffer);
  res.status(201).json({ url: `/uploads/${filename}` });
});

// Products CRUD + explicit Publish toggle
function sanitizeProductPayload(body: Record<string, unknown>, store: StoreData, existing?: ProductRecord): ProductRecord {
  const now = new Date().toISOString();
  const name = clamp(body.name, 160);
  if (name.length < 2) throw new Error('Indique o nome do produto.');
  const reference = clamp(body.reference || existing?.reference || 'BF-001', 64).toUpperCase();
  const categoryId = clamp(body.categoryId || existing?.categoryId, 128);
  const category = store.categories.find((c) => c.id === categoryId);
  if (!category) throw new Error('Selecione uma categoria válida.');

  const price = Math.max(0, Math.round(Number(body.price) || 0));
  const rawPromo = body.promoPrice;
  const promoNum = rawPromo !== null && rawPromo !== undefined && rawPromo !== '' ? Math.round(Number(rawPromo)) : null;
  const promoPrice = promoNum && promoNum > 0 && promoNum < price ? promoNum : null;

  const images = Array.isArray(body.images)
    ? body.images.map((u) => safeImageUrl(String(u))).filter((u): u is string => Boolean(u)).slice(0, 8)
    : existing?.images || [];

  const sizes = Array.isArray(body.sizes)
    ? body.sizes.map((s) => clamp(s, 32)).filter(Boolean).slice(0, 15)
    : existing?.sizes || ['Único'];

  const colors: ProductColorRecord[] = Array.isArray(body.colors)
    ? body.colors
        .map((c) => {
          const obj = c as { name?: string; hex?: string };
          const cName = clamp(obj?.name, 48);
          const hex = /^#[0-9a-fA-F]{6}$/.test(String(obj?.hex || '')) ? String(obj.hex) : '#D4AF6A';
          return cName ? { name: cName, hex } : null;
        })
        .filter((c): c is ProductColorRecord => Boolean(c))
        .slice(0, 15)
    : existing?.colors || [{ name: 'Padrão', hex: '#D4AF6A' }];

  const rawVariants = (body.variantStocks && typeof body.variantStocks === 'object')
    ? (body.variantStocks as Record<string, unknown>)
    : {};
  const variantStocks: Record<string, number> = {};
  let totalStock = 0;
  for (const [k, v] of Object.entries(rawVariants)) {
    const qty = Math.max(0, Math.round(Number(v) || 0));
    variantStocks[clamp(k, 80)] = qty;
    totalStock += qty;
  }
  const stock = Object.keys(variantStocks).length > 0
    ? totalStock
    : Math.max(0, Math.round(Number(body.stock ?? existing?.stock ?? 0)));

  return {
    id: existing?.id || `prod_${slugify(reference || name).replace(/-/g, '_')}_${Date.now().toString(36)}`,
    name,
    slug: slugify(String(body.slug || name)),
    reference,
    description: clamp(body.description, 2000),
    categoryId: category.id,
    categoryName: category.name,
    price,
    promoPrice,
    images,
    sizes: sizes.length > 0 ? sizes : ['Único'],
    colors: colors.length > 0 ? colors : [{ name: 'Padrão', hex: '#D4AF6A' }],
    variantStocks,
    stock,
    lowStockThreshold: Math.max(0, Math.min(1000, Math.round(Number(body.lowStockThreshold ?? existing?.lowStockThreshold ?? 4)))),
    published: body.published !== undefined ? Boolean(body.published) : (existing?.published ?? true),
    featured: body.featured !== undefined ? Boolean(body.featured) : (existing?.featured ?? false),
    isNew: body.isNew !== undefined ? Boolean(body.isNew) : (existing?.isNew ?? false),
    soldCount: existing?.soldCount || 0,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
}

app.post('/api/admin/products', requireAdmin, (req, res) => {
  try {
    const store = readStore();
    const product = sanitizeProductPayload((req.body || {}) as Record<string, unknown>, store);
    store.products.unshift(product);
    writeStore(store);
    res.status(201).json(product);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Dados inválidos.' });
  }
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  try {
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Produto não encontrado.' });
      return;
    }
    const updated = sanitizeProductPayload(
      (req.body || {}) as Record<string, unknown>,
      store,
      store.products[idx],
    );
    store.products[idx] = updated;
    writeStore(store);
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Dados inválidos.' });
  }
});

app.patch('/api/admin/products/:id/publish', requireAdmin, (req, res) => {
  const store = readStore();
  const prod = store.products.find((p) => p.id === req.params.id);
  if (!prod) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }
  prod.published = Boolean((req.body as { published?: boolean }).published);
  prod.updatedAt = new Date().toISOString();
  writeStore(store);
  res.json(prod);
});

app.patch('/api/admin/products/:id/stock', requireAdmin, (req, res) => {
  const store = readStore();
  const prod = store.products.find((p) => p.id === req.params.id);
  if (!prod) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }
  const body = req.body as { variantStocks?: Record<string, number>; stock?: number };
  if (body.variantStocks && typeof body.variantStocks === 'object') {
    const cleaned: Record<string, number> = {};
    let sum = 0;
    for (const [k, v] of Object.entries(body.variantStocks)) {
      const qty = Math.max(0, Math.round(Number(v) || 0));
      cleaned[clamp(k, 80)] = qty;
      sum += qty;
    }
    prod.variantStocks = cleaned;
    prod.stock = sum;
  } else if (typeof body.stock === 'number') {
    prod.stock = Math.max(0, Math.round(body.stock));
  }
  prod.updatedAt = new Date().toISOString();
  writeStore(store);
  res.json(prod);
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const store = readStore();
  store.products = store.products.filter((p) => p.id !== req.params.id);
  writeStore(store);
  res.json({ ok: true });
});

// Categories CRUD
app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const body = req.body as Partial<CategoryRecord>;
  const name = clamp(body.name, 60);
  if (name.length < 2) {
    res.status(400).json({ error: 'Nome da categoria inválido.' });
    return;
  }
  const store = readStore();
  const now = new Date().toISOString();
  const cat: CategoryRecord = {
    id: `cat_${slugify(name).replace(/-/g, '_') || Date.now()}`,
    name,
    slug: slugify(body.slug || name),
    iconKey: clamp(body.iconKey || 'dress', 40),
    description: clamp(body.description || '', 240),
    sortOrder: Math.max(0, Math.min(1000, Math.round(Number(body.sortOrder) || 0))),
    active: body.active !== undefined ? Boolean(body.active) : true,
    createdAt: now,
    updatedAt: now,
  };
  const existingIdx = store.categories.findIndex((c) => c.id === cat.id);
  if (existingIdx >= 0) {
    store.categories[existingIdx] = { ...store.categories[existingIdx], ...cat, createdAt: store.categories[existingIdx].createdAt };
  } else {
    store.categories.push(cat);
  }
  writeStore(store);
  res.status(201).json(cat);
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const idx = store.categories.findIndex((c) => c.id === req.params.id);
  if (idx < 0) {
    res.status(404).json({ error: 'Categoria não encontrada.' });
    return;
  }
  const body = req.body as Partial<CategoryRecord>;
  const name = clamp(body.name || store.categories[idx].name, 60);
  store.categories[idx] = {
    ...store.categories[idx],
    name,
    slug: slugify(body.slug || name),
    iconKey: clamp(body.iconKey || store.categories[idx].iconKey, 40),
    description: clamp(body.description ?? store.categories[idx].description, 240),
    sortOrder: Math.max(0, Math.min(1000, Math.round(Number(body.sortOrder ?? store.categories[idx].sortOrder)))),
    active: body.active !== undefined ? Boolean(body.active) : store.categories[idx].active,
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  res.json(store.categories[idx]);
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const store = readStore();
  store.categories = store.categories.filter((c) => c.id !== req.params.id);
  writeStore(store);
  res.json({ ok: true });
});

// Orders update
app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Encomenda não encontrada.' });
    return;
  }
  const body = req.body as { status?: string; internalNotes?: string; deductStockNow?: boolean };
  const nextStatus = body.status as OrderStatus;
  if (!ORDER_STATUSES.includes(nextStatus)) {
    res.status(400).json({ error: 'Estado de encomenda inválido.' });
    return;
  }

  const now = new Date().toISOString();
  if (body.deductStockNow && !order.stockDeducted) {
    for (const it of order.items) {
      const prod = store.products.find((p) => p.id === it.productId);
      if (!prod) continue;
      const vKey = variantKey(it.size, it.color);
      if (vKey in prod.variantStocks) {
        prod.variantStocks[vKey] = Math.max(0, prod.variantStocks[vKey] - it.quantity);
      }
      prod.stock = Math.max(0, prod.stock - it.quantity);
      prod.soldCount = (prod.soldCount || 0) + it.quantity;
      prod.updatedAt = now;
    }
    order.stockDeducted = true;
  }

  if (nextStatus !== order.status) {
    order.statusHistory.push({ status: nextStatus, at: now });
    order.statusHistory = order.statusHistory.slice(-20);
  }
  order.status = nextStatus;
  order.internalNotes = clamp(body.internalNotes ?? order.internalNotes, 600);
  order.updatedAt = now;
  writeStore(store);
  res.json(order);
});

// Messages read toggle
app.patch('/api/admin/messages/:id', requireAdmin, (req, res) => {
  const store = readStore();
  const msg = store.messages.find((m) => m.id === req.params.id);
  if (!msg) {
    res.status(404).json({ error: 'Mensagem não encontrada.' });
    return;
  }
  msg.read = Boolean((req.body as { read?: boolean }).read);
  writeStore(store);
  res.json(msg);
});

// Store settings update
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const store = readStore();
  const body = req.body as Partial<StoreSettingsRecord>;
  store.settings = {
    storeName: clamp(body.storeName || store.settings.storeName, 100),
    tagline: clamp(body.tagline ?? store.settings.tagline, 160),
    phone: clamp(body.phone ?? store.settings.phone, 40),
    whatsapp: clamp(body.whatsapp ?? store.settings.whatsapp, 40),
    email: clamp(body.email ?? store.settings.email, 160),
    address: clamp(body.address ?? store.settings.address, 260),
    city: clamp(body.city ?? store.settings.city, 100),
    openingHours: clamp(body.openingHours ?? store.settings.openingHours, 200),
    instagramUrl: clamp(body.instagramUrl ?? store.settings.instagramUrl, 240),
    facebookUrl: clamp(body.facebookUrl ?? store.settings.facebookUrl, 240),
    tiktokUrl: clamp(body.tiktokUrl ?? store.settings.tiktokUrl, 240),
    youtubeUrl: clamp(body.youtubeUrl ?? store.settings.youtubeUrl, 240),
    aboutTitle: clamp(body.aboutTitle ?? store.settings.aboutTitle, 160),
    aboutText: clamp(body.aboutText ?? store.settings.aboutText, 2000),
    deliveryNote: clamp(body.deliveryNote ?? store.settings.deliveryNote, 400),
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  res.json(store.settings);
});

// Seed starter catalog (idempotent)
app.post('/api/admin/seed', requireAdmin, (_req, res) => {
  const store = readStore();
  const starterCats = buildStarterCategories();
  const starterProds = buildStarterProducts();
  let addedCats = 0;
  let addedProds = 0;
  for (const c of starterCats) {
    if (!store.categories.some((x) => x.id === c.id)) {
      store.categories.push(c);
      addedCats++;
    }
  }
  for (const p of starterProds) {
    if (!store.products.some((x) => x.id === p.id)) {
      store.products.push(p);
      addedProds++;
    }
  }
  writeStore(store);
  res.json({ categories: addedCats, products: addedProds });
});

// ===== VITE MIDDLEWARE (DEV) OR STATIC DIST (PROD) =====
async function start() {
  const PORT = Number(process.env.PORT) || 3000;
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Boutique Bruna Fashion server listening on http://localhost:${PORT}`);
  });
}

start();
