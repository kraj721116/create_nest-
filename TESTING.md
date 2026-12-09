# CreateNest — Testing Report

Run: `npm test` (smoke) + `npm run build` (production build) + manual mobile checklist below.

## Automated (`npm test` — scripts/test.mjs)
- [x] All 25 required pages exist (home, explore, marketplace, categories, product/[id], shop/[id], about, contact, faq, login, register, forgot-password, buyer, seller, admin, cart, checkout, orders, wishlist, downloads, tracking, profile, settings, privacy, terms, refund)
- [x] SQL files exist (001/002/003) and RLS is enabled; profiles role-change blocked; payments admin-only update
- [x] `digital-files` bucket is private in 003_storage.sql
- [x] Cart maths: 899×2 + 79×2 shipping = 1956

## Manual checklist (do in the running app)
- Auth: register (buyer + seller) → login → forgot password (needs Supabase) → logout. Wrong password shows an error, never logs in.
- Buyer: search “ceramic”, filter Digital only, sort price low→high, add to wishlist (heart fills, persists on reload), add to cart, change qty, checkout → order appears in Orders as `pending_payment`.
- Seller: add a product → appears as `pending` in My listings, NOT on the homepage until approved. Admin → Products → Approve → it appears.
- Admin: open `/admin` signed out → redirected to login. Sign in as non-admin → redirected home.
- Payments: order stays `pending_payment`; Downloads shows “Nothing to download yet” until paid. Admin verifies → order `paid`, digital item appears in Downloads.
- Downloads: `GET /api/downloads` for an unpaid order returns 403.
- Shipping: physical order → Tracking page shows steps; seller flow documented in Seller Dashboard.
- Reviews: submit a 5★ review on a product → it appears under Reviews.
- Mobile: resize to 360/375/390/412/430px — no horizontal scroll, bottom nav fixed, buttons ≥44px, two-column grid holds.

## Known limits (by design)
- Demo mode (no Supabase env) keeps orders/wishlist in the browser only; connect Supabase for cross-device persistence.
- Payment gateway is configurable/manual by default; add Stripe/Razorpay keys to `.env.local` and a provider adapter in `src/app/api/orders/route.ts` — the verify-then-mark-paid rule stays.
- Images use Unsplash demo URLs; production should upload to the `product-images` bucket.

## Build verification — 2026-12-09
- `node scripts/test.mjs` → **40 passed, 0 failed**
- `npx tsc --noEmit` → clean (fixed: static-page apostrophe, missing Link import in checkout)
- `npm run build` (Next.js 14.2.13) → **Compiled successfully**, 25 routes generated, First Load JS 87.2 kB shared. Middleware 87.8 kB.
