-- CreateNest — 004_grants.sql — run after 001-003
-- RLS policies alone are not enough: PostgREST also needs table-level GRANTs for anon/authenticated roles.
grant usage on schema public to anon, authenticated, service_role;
grant select on public.categories, public.products, public.product_images, public.shops, public.reviews to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.shipping_addresses, public.orders, public.order_items, public.payments, public.wishlists, public.reviews, public.shipments, public.downloads, public.shops, public.products, public.product_images to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;
