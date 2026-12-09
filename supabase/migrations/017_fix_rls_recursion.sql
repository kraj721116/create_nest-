-- CreateNest — 017_fix_rls_recursion.sql — fix infinite recursion in orders RLS (42P17).
--
-- BUG (pre-existing in 002_rls.sql, found live 2026-12-09):
--   GET /rest/v1/orders returned HTTP 500 "infinite recursion detected in policy
--   for relation orders".
--   "orders buyer read" did exists(select 1 from public.order_items ...) — which
--   applies the order_items RLS policy — and "order_items read" did
--   exists(select 1 from public.orders ...) — which applies the orders RLS policy
--   again. Mutual recursion. The same cross-table EXISTS pattern also appeared in
--   the order_items-insert, payments, shipments and downloads policies.
--   (is_admin() / is_seller_of() are already SECURITY DEFINER, so profiles was
--   never the cause.)
--
-- FIX: cross-table facts are now checked through SECURITY DEFINER helper functions,
-- which read the underlying tables directly (RLS bypassed inside the function),
-- so no policy evaluation ever re-enters another table's RLS. Access semantics
-- are unchanged: buyers read/insert only their own orders, sellers read orders
-- containing their shop's items and read/write their own shop's shipments, admins
-- keep full access, and nobody can mark an order paid from the client.
-- No application code change is needed: API routes already use the service-role
-- client (RLS bypassed), and the browser client paths (tracking page, downloads
-- route) read only the caller's own rows, which these policies still allow.
-- Safe to run once; uses create or replace + drop policy if exists.

-- SECURITY DEFINER helpers (set search_path so the function cannot be hijacked
-- by a search_path change). auth.uid() still reflects the calling user inside a
-- SECURITY DEFINER function — exactly like the existing is_admin()/is_seller_of().
create or replace function public.is_order_buyer(p_order_id uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists(select 1 from public.orders where id = p_order_id and buyer_id = auth.uid());
$$;

create or replace function public.is_order_buyer_paid(p_order_id uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists(select 1 from public.orders where id = p_order_id and buyer_id = auth.uid() and payment_status = 'paid');
$$;

create or replace function public.is_seller_of_order(p_order_id uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists(
    select 1 from public.order_items oi
    join public.shops s on s.id = oi.shop_id
    where oi.order_id = p_order_id and s.owner_id = auth.uid()
  );
$$;

grant execute on function public.is_order_buyer(uuid) to anon, authenticated, service_role;
grant execute on function public.is_order_buyer_paid(uuid) to anon, authenticated, service_role;
grant execute on function public.is_seller_of_order(uuid) to anon, authenticated, service_role;

-- orders: buyer reads own; seller reads orders containing their shop's items; admin all.
-- (Insert policy "orders buyer insert" and update policy "orders admin update" have no
-- cross-table reference, so they are left exactly as-is.)
drop policy if exists "orders buyer read" on public.orders;
create policy "orders buyer read" on public.orders for select
  using (buyer_id = auth.uid() or public.is_admin() or public.is_seller_of_order(id));

-- order_items: buyer reads items of their own orders; seller reads items of their shop; admin all.
drop policy if exists "order_items read" on public.order_items;
create policy "order_items read" on public.order_items for select
  using (public.is_admin() or public.is_order_buyer(order_id) or public.is_seller_of(shop_id));

-- order_items insert: only into your own order.
drop policy if exists "order_items insert own order" on public.order_items;
create policy "order_items insert own order" on public.order_items for insert
  with check (public.is_order_buyer(order_id));

-- payments: buyer reads own order's payments; admin all.
-- (Update policy "payments admin update" has no cross-table reference, left as-is.)
drop policy if exists "payments read" on public.payments;
create policy "payments read" on public.payments for select
  using (public.is_admin() or public.is_order_buyer(order_id));

-- payments insert: pending only, only for your own order.
drop policy if exists "payments buyer insert pending" on public.payments;
create policy "payments buyer insert pending" on public.payments for insert
  with check (status = 'pending' and public.is_order_buyer(order_id));

-- shipments: buyer reads own order's; seller reads/updates own shop's; admin all.
drop policy if exists "shipments read" on public.shipments;
create policy "shipments read" on public.shipments for select
  using (public.is_admin() or public.is_order_buyer(order_id) or public.is_seller_of_order(order_id));

drop policy if exists "shipments seller/admin write" on public.shipments;
create policy "shipments seller/admin write" on public.shipments for all
  using (public.is_admin() or public.is_seller_of_order(order_id));

-- downloads: insert only a download row for your own PAID order.
drop policy if exists "downloads insert paid only" on public.downloads;
create policy "downloads insert paid only" on public.downloads for insert
  with check (user_id = auth.uid() and public.is_order_buyer_paid(order_id));
