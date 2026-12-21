export const FIELD_LIMITS = {
  fullName: { min: 2, max: 120 },
  email: { min: 5, max: 160 },
  phone: { min: 6, max: 32 },
  whatsapp: { max: 32 },
  province: { min: 2, max: 80 },
  municipality: { min: 2, max: 80 },
  neighborhood: { min: 2, max: 120 },
  address: { min: 4, max: 260 },
  notes: { max: 600 },
  productName: { min: 2, max: 160 },
  reference: { min: 2, max: 64 },
  description: { max: 2000 },
  categoryName: { min: 2, max: 60 },
  message: { min: 5, max: 1500 },
};

export const ORDER_NUMBER_REGEX = /^BF-[0-9]{4}-[A-Z0-9]{4,8}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function isValidEmail(email: string): boolean {
  const cleaned = email.trim();
  return cleaned.length >= FIELD_LIMITS.email.min && cleaned.length <= FIELD_LIMITS.email.max && EMAIL_REGEX.test(cleaned);
}

export function isValidOrderNumber(num: string): boolean {
  return ORDER_NUMBER_REGEX.test(num.trim().toUpperCase());
}

export interface CheckoutFormInput {
  customerName: string;
  phone: string;
  whatsapp: string;
  province: string;
  municipality: string;
  neighborhood: string;
  address: string;
  notes: string;
  paymentMethod?: string;
}

export function validateCheckoutForm(input: CheckoutFormInput): string | null {
  if (input.customerName.trim().length < FIELD_LIMITS.fullName.min) {
    return 'Indique o seu nome completo.';
  }
  if (input.phone.trim().length < FIELD_LIMITS.phone.min) {
    return 'Indique um número de telefone válido.';
  }
  if (input.province.trim().length < FIELD_LIMITS.province.min) {
    return 'Selecione a província de entrega.';
  }
  if (input.municipality.trim().length < FIELD_LIMITS.municipality.min) {
    return 'Indique o município de entrega.';
  }
  if (input.neighborhood.trim().length < FIELD_LIMITS.neighborhood.min) {
    return 'Indique o bairro de entrega.';
  }
  if (input.address.trim().length < FIELD_LIMITS.address.min) {
    return 'Indique o endereço completo para a entrega.';
  }
  return null;
}
