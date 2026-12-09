// CreateNest — 011_coupons.sql — run in Supabase SQL Editor (or `supabase db push`)
// Coupon / discount codes, created by the admin only. No coupon is pre-seeded:
// the admin creates codes (e.g. WELCOME10) from the admin dashboard.
// Discounts are ALWAYS computed server-side (see src/lib/coupons.ts) — the client
// only ever sends the code, never a discount amount.
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(10,2) not null check (discount_value>0),
  min_order_amount numeric(10,2) not null default 0 check (min_order_amount>=0),
  max_discount_amount numeric(10,2) check (max_discount_amount is null or max_discount_amount>=0),
  usage_limit int check (usage_limit is null or usage_limit>=1),
  used_count int not null default 0 check (used_count>=0),
  valid_from timestamptz,
  valid_until timestamptz,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100),
  check (valid_from is null or valid_until is null or valid_until > valid_from)
);
create index if not exists idx_coupons_code on public.coupons(code);
create index if not exists idx_coupons_active on public.coupons(is_active);
alter table public.coupons enable row level security;
-- No public read policy: coupon codes are validated only through the server API
-- (/api/coupons/validate), which uses the service-role client. Only admins can
-- read/manage coupons directly.
create policy "coupons admin all" on public.coupons for all using (public.is_admin());
drop trigger if exists trg_coupons_updated on public.coupons;
create trigger trg_coupons_updated before update on public.coupons for each row execute function public.set_updated_at();
-- Orders record which coupon was used and how much was discounted.
alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists discount_amount numeric(10,2) not null default 0;
-- A discount can never be negative and can never exceed the order total.
do $$ begin
  alter table public.orders add constraint orders_discount_le_total check (discount_amount >= 0 and discount_amount <= total);
exception when duplicate_object then null; end $$;
-- Grants (004 predates this table, same as seller_kyc in 008 / refunds in 009)
grant select on public.coupons to anon, authenticated;
grant select, insert, update, delete on public.coupons to authenticated;
grant all on public.coupons to service_role;
