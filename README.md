# 🪹 CreateNest — Mobile-first Handmade & Digital Marketplace

Original Etsy-inspired marketplace. **Mobile-only (360–430px)**, Next.js 14 + React 18 + TypeScript + Tailwind, Supabase Auth / Postgres / Storage with RLS. No fake transactions: an order becomes **Paid only after verified payment**.

## Quick start (demo, no keys needed)
```bash
npm install && npm run dev   # http://localhost:3000
npm test                     # smoke tests (pages, SQL, RLS, maths)
npm run build                # production build
```
Demo mode uses the built-in seed catalogue (9 products, 3 shops) stored in `src/data/seed.ts` and local state (Zustand + persist). Auth, cart, checkout, reviews, seller listings and admin approvals all work locally so you can click through every flow.

## Connect Supabase (real backend)
1. Create a project at supabase.com → copy URL + anon key into `.env.local` (see `.env.example`).
2. SQL Editor → run in order: `supabase/migrations/001_init.sql`, `002_rls.sql`, `003_storage.sql`.
3. Storage → confirm buckets `product-images` (public), `shop-assets` (public), `digital-files` (**private**), `payment-proofs` (private).
4. Make yourself admin: sign up in the app, then in SQL Editor: `update public.profiles set role='admin' where email='YOU@example.com';`
5. Restart `npm run dev`. Real auth, RLS-protected data and signed downloads are now live.

## Key flows
| Flow | How it works |
|---|---|
| Buyer | Register/login → browse/search/filter → wishlist → cart → checkout (address + method) → order `pending_payment` |
| Payment | Manual/UPI/card creates a `payments` row `pending`. Admin verifies in Admin → Payments or `POST /api/admin/payments/verify` — payment **and** order flip to `paid` together. Never client-side. |
| Digital download | `GET /api/downloads?product=&order=` checks caller owns a **paid** order, then mints a 60s signed URL from the private `digital-files` bucket. |
| Physical shipping | Seller adds tracking in Seller Dashboard → `shipments` row → buyer tracks in `/tracking`. Statuses: processing → shipped → delivered / cancelled / returned. |
| Seller | Register as seller → create shop (admin approves) → add product (status `pending`) → admin approves → buyers see it. Edit/delete own listings only. |
| Admin | `/admin` is guarded by `src/middleware.ts` (server role check) + RLS. Approve/reject sellers & products, verify payments, manage refunds, suspend users, view stats. |

## Order notifications
In-app notifications work out of the box — no setup needed. When an order is placed, paid, shipped, delivered, cancelled, or refunded (and when a refund is requested), the buyer, the seller and the admin get a notification row in the app (🔔 bell in the header → `/notifications`). Rows are written server-side only, after the event succeeds, and a notification failure can never break an order or a payment.
- **Email (optional, off by default):** order emails are sent via [Resend](https://resend.com) (free tier is enough to start). Until it is set up, emails are skipped honestly — the app never claims an email was sent when it was not.
  1. Create a free Resend account → verify a sender domain (or a single sender email for testing).
  2. Resend Dashboard → API Keys → create a key.
  3. Vercel → your project → Settings → Environment Variables → add `RESEND_API_KEY` (the key) and `NOTIFICATIONS_FROM_EMAIL` (e.g. `CreateNest <orders@yourdomain.com>` — must be an address Resend lets you send from).
  4. Redeploy in Vercel. New order events will now email the buyer as well as notify them in-app.

## Seller commission (5% platform fee)
- CreateNest keeps a **5% commission on each paid sale**, deducted from the **seller's** payout — the buyer total never changes. On a ₹500 sale, ₹25 is the owner's and ₹475 is the seller's. There is no listing fee and no monthly fee; Razorpay's standard processing charges still apply on the buyer payment.
- How it works: `POST /api/orders` reads `platform_fee_percent` from platform settings (migration 020 sets it to 5) and records `platform_fee_amount = round((subtotal − discount) × percent / 100)` in whole rupees on the order. Razorpay always charges the discounted buyer total. `src/lib/payouts.ts` then computes net payable = gross − refunds − platform fee − already paid out (floored at 0); a multi-shop order's fee is split by item share and shrinks with refunds (a fully-refunded order contributes ₹0 fee). Old orders keep fee ₹0.
- The fee is recorded only — no money moves in the app. The owner keeps the fee from the Razorpay settlement and pays sellers the net payable (Admin → Payouts), recording each payout with its transaction reference.

## Live courier tracking (Delhivery)
- Sellers add a tracking number + courier per order (`/seller` → Orders & Tracking). Buyers see it on `/tracking`, and when the courier is **Delhivery** the page also fetches the **live status** (current status, location, scan history) from Delhivery's tracking API: `GET https://track.delhivery.com/api/v1/packages/json/?token=<TOKEN>&waybill=<AWB>&verbose=2` (header `Authorization: Token <TOKEN>`).
- **Live tracking is OFF until a Delhivery API token is configured.** Without it, the page honestly shows the stored tracking number + a link to the courier's website — it never invents a status.
- **To enable it (owner only):** 1. Create a Delhivery merchant account at [delhivery.com](https://www.delhivery.com) → 2. In the Delhivery dashboard (Settings → API) generate an API token → 3. Vercel → project `create-nest-ftgf` → Settings → Environment Variables → add `DELHIVERY_API_TOKEN` (the token) → 4. Redeploy. Live status then works for Delhivery shipments booked under that account.
- **Only Delhivery is live in this version.** DTDC, Blue Dart, India Post, Ecom Express and XpressBees stay manual: the buyer gets a link to the courier's official tracking page. No token is stored in the repo — it lives only in Vercel env vars.

## Installable app (PWA — no Play Store listing)
- CreateNest installs from the browser like an app: `public/manifest.webmanifest` (name CreateNest, display standalone, brand theme `#d94f2e`, 192/512 icons in `public/icons/`), Apple touch icon, and a minimal hand-written service worker (`public/sw.js`, versioned cache `createnest-v1`).
- **Android Chrome:** open the site → Profile → "Install app" → Add to Home screen. **iPhone Safari:** Share → Add to Home Screen (iOS has no install prompt, so the Profile card shows that hint instead).
- Offline only covers pages already opened. The worker is network-first for navigations and all `/api/` calls (API data is never served stale) and never caches POST — cache-first only for same-origin static assets. A new deploy replaces the old worker (`skipWaiting` + `clients.claim`).
- This is a browser-installed PWA, **not** a Play Store app — the UI says so ("no Play Store needed"). No push notifications.

## Security notes
- Service-role key is server-only (`src/lib/supabase/admin.ts`, never imported by client code). Never expose it.
- Roles are set only by the `handle_new_user` trigger (always `buyer`) or by an admin in SQL. RLS `WITH CHECK` blocks self role-change.
- Prices are re-read from the DB in `/api/orders` — client prices are never trusted. Inputs are validated (`src/lib/validation.ts`).
- Downloads are never public; storage has **no** public select policy on `digital-files`.

## Mobile
Fixed 430px max-width shell, 2-column grid, 44px+ touch targets, fixed bottom nav (Home / Explore / Favourites / Cart / Profile), no horizontal scrolling, 16px inputs (no iOS zoom). Tested widths: 360 / 375 / 390 / 412 / 430.

## Deploy (Vercel)
Push to GitHub → import in Vercel → add env vars from `.env.example` → Deploy. Set Supabase Auth → URL Configuration → Site URL to your Vercel domain.

## Structure
```
src/app/            pages (all 25 required pages) + api/ (orders, downloads, admin/*)
src/components/     BottomNav, Header, ProductCard, CategoryRow
src/lib/            types, format, validation, supabase/{client,server,admin}
src/data/seed.ts    demo catalogue  •  src/store/useStore.ts  cart/wishlist/orders (persisted)
supabase/migrations/ 001 schema+triggers · 002 RLS · 003 storage+seed categories
scripts/test.mjs    smoke tests
```

## Testing report
See `TESTING.md`.
