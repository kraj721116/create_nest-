-- 021 — Tighten product_images read policy (privacy audit, 2026-12-10).
--
-- Migration 002 gave product_images a blanket `using (true)` public read.
-- The image URLs are unguessable UUID paths, so nothing was practically
-- downloadable, but the policy also covered images of pending / rejected
-- products that are not public yet: anyone who guessed (or was given) an
-- image id could read a not-yet-public listing's photos. Restrict reads to:
--   * images of approved (public) products — anyone, including anon, and
--     the public /api/products route (anon client) which joins them;
--   * images of the caller's own shop's products (any status) — the seller
--     needs to see their own pending listing's photos;
--   * admins.
-- No other policy is touched. is_seller_of / is_admin are the existing
-- SECURITY DEFINER helpers from 017, so there is no recursion back into
-- product_images (they read shops / profiles only).
-- Run in the Supabase SQL Editor like the other migrations.

drop policy if exists "product_images read" on public.product_images;
create policy "product_images read" on public.product_images for select using (
  exists (
    select 1 from public.products p
    where p.id = product_images.product_id
      and (p.status = 'approved' or public.is_seller_of(p.shop_id) or public.is_admin())
  )
);

-- Grants unchanged (anon + authenticated already have SELECT from 004); keep
-- them explicit so the policy works for the public storefront.
grant select on public.product_images to anon, authenticated;
