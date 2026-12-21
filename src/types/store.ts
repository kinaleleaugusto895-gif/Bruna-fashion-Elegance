import { Timestamp } from 'firebase/firestore';

export type OrderStatus =
  | 'Recebida'
  | 'Em preparação'
  | 'Pronta para envio'
  | 'Em trânsito'
  | 'Entregue'
  | 'Cancelada';

export const ORDER_STATUSES: OrderStatus[] = [
  'Recebida',
  'Em preparação',
  'Pronta para envio',
  'Em trânsito',
  'Entregue',
  'Cancelada',
];

export type RouteView =
  | 'home'
  | 'catalog'
  | 'product'
  | 'cart'
  | 'checkout'
  | 'order-success'
  | 'track-order'
  | 'account'
  | 'favorites'
  | 'about'
  | 'contacts'
  | 'admin';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  reference: string;
  description: string;
  categoryId: string;
  categoryName: string;
  price: number;
  promoPrice?: number | null;
  images: string[];
  sizes: string[];
  colors: ProductColor[];
  variantStocks: Record<string, number>;
  stock: number;
  lowStockThreshold: number;
  published: boolean;
  featured: boolean;
  isNew: boolean;
  soldCount: number;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  iconKey: string;
  description?: string;
  sortOrder: number;
  active: boolean;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface CartItem {
  itemId: string;
  productId: string;
  productName: string;
  reference: string;
  imageUrl: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderItem {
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

export interface OrderStatusEvent {
  status: OrderStatus;
  at: string;
  note?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  clientRequestId: string;
  userId?: string | null;
  isGuest: boolean;
  customerName: string;
  phone: string;
  whatsapp?: string;
  province: string;
  municipality: string;
  neighborhood: string;
  address: string;
  notes?: string;
  internalNotes?: string;
  paymentMethod?: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  status: OrderStatus;
  stockDeducted: boolean;
  statusHistory: OrderStatusEvent[];
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface OrderLookup {
  orderNumber: string;
  status: OrderStatus;
  itemCount: number;
  total: number;
  province: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  photoURL?: string;
  province?: string;
  municipality?: string;
  neighborhood?: string;
  address?: string;
  role: 'customer';
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  city?: string;
  openingHours?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  youtubeUrl?: string;
  aboutTitle?: string;
  aboutText?: string;
  deliveryNote?: string;
  updatedAt?: Timestamp | string | null;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  read: boolean;
  createdAt?: Timestamp | string | null;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt?: Timestamp | string | null;
}
