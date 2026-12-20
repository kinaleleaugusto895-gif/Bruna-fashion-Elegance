export function formatKz(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return `Kz ${safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function variantKey(size: string, color: string): string {
  return `${size.trim()}__${color.trim()}`;
}

export function makeCartItemId(productId: string, size: string, color: string): string {
  const raw = `${productId}_${slugify(size || 'unico')}_${slugify(color || 'padrao')}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  for (let i = 0; i < arr.length; i++) {
    suffix += alphabet[arr[i] % alphabet.length];
  }
  return `BF-${year}-${suffix}`;
}

export function generateRequestId(): string {
  const arr = new Uint8Array(12);
  crypto.getRandomValues(arr);
  return `ord_${Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function sanitizeExternalUrl(url?: string): string | null {
  if (!url || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export type DateLike = { toDate?: () => Date; toMillis?: () => number } | string | null | undefined;

export function toDateObj(ts?: DateLike): Date | null {
  if (!ts) return null;
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof ts.toDate === 'function') {
    const d = ts.toDate();
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof ts.toMillis === 'function') {
    const d = new Date(ts.toMillis());
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function toMs(ts?: DateLike): number {
  const d = toDateObj(ts);
  return d ? d.getTime() : 0;
}

export function formatDatePt(ts?: DateLike): string {
  const date = toDateObj(ts);
  if (!date) return '—';
  return new Intl.DateTimeFormat('pt-AO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function buildWhatsAppHref(whatsapp?: string, message?: string): string | null {
  if (!whatsapp) return null;
  const digits = whatsapp.replace(/\D/g, '');
  if (digits.length < 8) return null;
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function statusColorClasses(status: string): string {
  switch (status) {
    case 'Recebida':
      return 'text-[#E7CB8F] bg-[#D4AF6A]/10 border-[#D4AF6A]/35';
    case 'Em preparação':
      return 'text-amber-300 bg-amber-500/10 border-amber-500/35';
    case 'Pronta para envio':
      return 'text-sky-300 bg-sky-500/10 border-sky-500/35';
    case 'Em trânsito':
      return 'text-indigo-300 bg-indigo-500/10 border-indigo-500/35';
    case 'Entregue':
      return 'text-emerald-300 bg-emerald-500/10 border-emerald-500/35';
    case 'Cancelada':
      return 'text-[#F09BBF] bg-[#9E2A5C]/15 border-[#9E2A5C]/45';
    default:
      return 'text-[#C8BDA9] bg-white/5 border-white/15';
  }
}
