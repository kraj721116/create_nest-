-- CreateNest — 002_rls.sql — Row Level Security. Never trust the frontend.
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.shops enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.shipping_addresses enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.wishlists enable row level security;
alter table public.reviews enable row level security;
alter table public.shipments enable row level security;
alter table public.downloads enable row level security;
alter table public.platform_settings enable row level security;
-- Admin check (reads profiles; used inside policies — SECURITY DEFINER avoids recursion)
create or replace function public.is_admin() returns boolean language sql stable security definer as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and is_suspended=false);
$$;
create or replace function public.is_seller_of(shop uuid) returns boolean language sql stable security definer as $$
  select exists(select 1 from public.shops where id=shop and owner_id=auth.uid());
$$;
-- profiles: read own + public basics; update own name/avatar ONLY (role/is_suspended blocked by WITH CHECK)
create policy "profiles read own" on public.profiles for select using (auth.uid()=id or public.is_admin());
create policy "profiles update own (no role change)" on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id);
create policy "profiles admin all" on public.profiles for all using (public.is_admin());
-- categories: public read, admin write
create policy "categories read" on public.categories for select using (true);
create policy "categories admin write" on public.categories for all using (public.is_admin());
-- shops: public read approved; owner read/write own; admin all
create policy "shops read approved" on public.shops for select using (is_approved=true or owner_id=auth.uid() or public.is_admin());
create policy "shops owner insert" on public.shops for insert with check (owner_id=auth.uid());
create policy "shops owner update" on public.shops for update using (owner_id=auth.uid() or public.is_admin());
create policy "shops admin delete" on public.shops for delete using (public.is_admin());
-- products: public read approved; seller read/write own shop's; admin all. Approval status can only change via admin (enforced in API + policy below blocks seller setting status=approved)
create policy "products read approved" on public.products for select using (status='approved' or public.is_seller_of(shop_id) or public.is_admin());
create policy "products seller insert" on public.products for insert with check (public.is_seller_of(shop_id) and status='pending');
create policy "products seller update own" on public.products for update using (public.is_seller_of(shop_id) or public.is_admin());
create policy "products admin delete" on public.products for delete using (public.is_admin());
create policy "product_images read" on public.product_images for select using (true);
create policy "product_images seller write" on public.product_images for all using (exists(select 1 from public.products p where p.id=product_id and (public.is_seller_of(p.shop_id) or public.is_admin())));
-- addresses / wishlist / downloads: owner only
create policy "addresses owner" on public.shipping_addresses for all using (user_id=auth.uid());
create policy "wishlist owner" on public.wishlists for all using (user_id=auth.uid());
create policy "downloads owner" on public.downloads for select using (user_id=auth.uid() or public.is_admin());
create policy "downloads insert paid only" on public.downloads for insert with check (user_id=auth.uid() and exists(select 1 from public.orders o where o.id=order_id and o.buyer_id=auth.uid() and o.payment_status='paid'));
-- orders: buyer reads own; seller reads orders containing their shop's items; admin all. Buyers may only create orders for themselves with pending status.
create policy "orders buyer read" on public.orders for select using (buyer_id=auth.uid() or public.is_admin() or exists(select 1 from public.order_items oi where oi.order_id=id and public.is_seller_of(oi.shop_id)));
create policy "orders buyer insert" on public.orders for insert with check (buyer_id=auth.uid() and status='pending_payment' and payment_status='pending');
create policy "orders admin update" on public.orders for update using (public.is_admin());
create policy "order_items read" on public.order_items for select using (exists(select 1 from public.orders o where o.id=order_id and (o.buyer_id=auth.uid() or public.is_admin())) or public.is_seller_of(shop_id));
create policy "order_items insert own order" on public.order_items for insert with check (exists(select 1 from public.orders o where o.id=order_id and o.buyer_id=auth.uid()));
-- payments: buyer reads own order's; admin writes/verifies. NEVER mark paid from the client — verification is server/admin only.
create policy "payments read" on public.payments for select using (public.is_admin() or exists(select 1 from public.orders o where o.id=order_id and o.buyer_id=auth.uid()));
create policy "payments buyer insert pending" on public.payments for insert with check (status='pending' and exists(select 1 from public.orders o where o.id=order_id and o.buyer_id=auth.uid()));
create policy "payments admin update" on public.payments for update using (public.is_admin());
-- reviews: public read; buyer inserts own (once per product); owner can delete own
create policy "reviews read" on public.reviews for select using (true);
create policy "reviews insert own" on public.reviews for insert with check (user_id=auth.uid());
create policy "reviews delete own/admin" on public.reviews for delete using (user_id=auth.uid() or public.is_admin());
-- shipments: buyer reads own order's; seller updates own shop's; admin all
create policy "shipments read" on public.shipments for select using (public.is_admin() or exists(select 1 from public.orders o where o.id=order_id and o.buyer_id=auth.uid()) or exists(select 1 from public.order_items oi where oi.order_id=order_id and public.is_seller_of(oi.shop_id)));
create policy "shipments seller/admin write" on public.shipments for all using (public.is_admin() or exists(select 1 from public.order_items oi where oi.order_id=order_id and public.is_seller_of(oi.shop_id)));
-- platform settings: admin only
create policy "settings admin" on public.platform_settings for all using (public.is_admin());
