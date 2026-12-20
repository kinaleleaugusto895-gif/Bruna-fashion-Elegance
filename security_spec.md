# Security Specification — Boutique Bruna Fashion

## 1. Data Invariants
1. Customers can only read and modify their own profile (`users/{userId}`), favorites (`users/{userId}/favorites/{productId}`), and cart (`users/{userId}/cart/{itemId}`).
2. No user can assign themselves `role: "admin"` or write to `/admins/{adminId}`.
3. Admin status is granted exclusively via verified email match (`email_verified == true && email == 'kinaleleaugusto895@gmail.com'`) or membership in `/admins/{uid}`.
4. Unpublished products (`published == false`) are invisible to public users and customers; only Admins can read or modify them.
5. Orders created by customers or guests MUST start with `status == "Recebida"`, contain `1..30` line items, have non-negative totals, and include a unique `clientRequestId` matching the document ID to block duplicate submissions.
6. Public order tracking (`orderLookups/{orderNumber}`) contains ZERO personally identifiable information (no name, email, phone, WhatsApp, or address).
7. Contact messages (`messages/{messageId}`) and newsletter subscribers (`subscribers/{subscriberId}`) are write-only for visitors and readable exclusively by Admins.
8. Product stock updates by signed-in shoppers are strictly bounded (`stock` decreases, never goes negative, `soldCount` matches exact delta, no price/title/description tampering).
9. Store settings (`settings/store`) are readable by everyone and writable exclusively by Admins.
10. All timestamps (`createdAt`, `updatedAt`) are enforced against `request.time`.

## 2. Dirty Dozen Attack Payloads
1. **Self-assigned admin role on signup**: `POST /users/u1` with `{ uid: "u1", role: "admin", ... }` -> DENIED.
2. **Email spoofing without verification**: Auth token with `email: "kinaleleaugusto895@gmail.com"`, `email_verified: false` reading `/orders` -> DENIED.
3. **Cross-user PII read**: User `u2` reading `/users/u1` -> DENIED.
4. **Shadow field injection on product**: Admin/user creating product with `{ ..., isVerified: true }` -> DENIED.
5. **Price tampering during stock deduction**: Shopper updating `/products/p1` changing `price` from `65000` to `1` -> DENIED.
6. **Negative stock attack**: Shopper updating `/products/p1` setting `stock: -5` -> DENIED.
7. **Order status shortcutting**: Customer creating order with `status: "Entregue"` -> DENIED.
8. **Duplicate/fake owner order**: User `u2` creating order with `userId: "u1"` -> DENIED.
9. **Blanket order list scraping**: Anonymous user calling `list` on `/orders` -> DENIED.
10. **PII leak on contact messages**: Authenticated non-admin calling `list` on `/messages` -> DENIED.
11. **ID poisoning**: Writing `/categories/` with a 1500-char ID or invalid chars (`../admin`) -> DENIED.
12. **Client timestamp forgery**: Creating `/orders/req1` with `createdAt: "2020-01-01T00:00:00Z"` -> DENIED.
