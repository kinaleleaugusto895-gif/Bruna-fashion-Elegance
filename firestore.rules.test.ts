/**
 * Firestore Security Rules test specification — Boutique Bruna Fashion
 * Verifies the "Dirty Dozen" attack payloads from security_spec.md.
 * Run against Firebase Emulator Suite when installed locally.
 */

export const DIRTY_DOZEN_TESTS = [
  { id: 1, name: 'Self-assigned admin role on signup', path: '/users/u1', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Email spoofing without verification', path: '/orders', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-user PII read', path: '/users/u1', expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field injection on product', path: '/products/p1', expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Price tampering during stock deduction', path: '/products/p1', expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Negative stock attack', path: '/products/p1', expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Order status shortcutting', path: '/orders/req1', expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Duplicate/fake owner order', path: '/orders/req2', expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Blanket order list scraping', path: '/orders', expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'PII leak on contact messages', path: '/messages', expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'ID poisoning', path: '/categories/../admin', expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Client timestamp forgery', path: '/orders/req3', expect: 'PERMISSION_DENIED' },
] as const;
