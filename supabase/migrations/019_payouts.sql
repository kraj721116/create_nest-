-- CreateNest — 019_payouts.sql — run in Supabase SQL Editor (or `supabase db push`)
-- Seller payout record-keeping. Money is NEVER moved by the app: the admin pays
-- a seller by bank/UPI outside the app, then records the payout here (with the
-- transaction reference) so both sides can see what is owed and what was paid.
-- Net payable = gross paid revenue − refunded amount − platform fee − already
-- paid out, floored at 0. The platform fee was 0% when this migration was
-- written; migration 020 sets it to 5% and src/lib/payouts.ts now deducts the
-- stored per-order fee (see 020_platform_fee.sql).
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  period_start date,
  period_end date,
  status text not null default 'paid' check (status in ('pending','paid')),
  reference text,
  admin_note text,
  paid_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_payouts_shop on public.payouts(shop_id, created_at desc);
create index if not exists idx_payouts_status on public.payouts(status);
alter table public.payouts enable row level security;
-- Admins see and manage everything (writes go through the service-role API).
create policy "payouts admin all" on public.payouts for all using (public.is_admin());
-- A shop owner reads only their own shop's payouts.
create policy "payouts shop owner read" on public.payouts for select using (exists(select 1 from public.shops s where s.id = shop_id and s.owner_id = auth.uid()));
drop trigger if exists trg_payouts_updated on public.payouts;
create trigger trg_payouts_updated before update on public.payouts for each row execute function public.set_updated_at();
-- Grants (004 predates this table, same as seller_kyc in 008 / refunds in 009 / coupons in 011 / messages in 013 / notifications in 018)
grant select on public.payouts to anon, authenticated;
grant all on public.payouts to service_role;
