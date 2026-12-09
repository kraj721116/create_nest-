-- CreateNest — 009_refunds.sql — run in Supabase SQL Editor (or `supabase db push`)
-- Buyer refund requests, decided by the admin. Money is NOT moved here: the admin
-- refunds the payment in the Razorpay dashboard (or rejects the manual payment) and
-- then marks the request "refunded" here, which also flips the order to refunded.
-- A buyer can only ever create a request ('requested'); only an admin can move it
-- to approved / rejected / refunded.
create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(10,2) not null check (amount>=0),
  reason text not null default '',
  status text not null default 'requested' check (status in ('requested','approved','rejected','refunded')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(order_id)
);
create index if not exists idx_refunds_order on public.refunds(order_id);
create index if not exists idx_refunds_buyer on public.refunds(buyer_id);
create index if not exists idx_refunds_status on public.refunds(status);
alter table public.refunds enable row level security;
-- buyers read only their own requests; buyers create only their own requests, always 'requested'
create policy "refunds buyer read" on public.refunds for select using (buyer_id=auth.uid() or public.is_admin());
create policy "refunds buyer insert" on public.refunds for insert with check (buyer_id=auth.uid() and status='requested');
create policy "refunds admin all" on public.refunds for all using (public.is_admin());
-- Buyers can never change a refund's status themselves: only an admin (service_role /
-- direct DB access) may change status or admin_note. Mirrors the 006/007 backstop.
create or replace function public.enforce_refund_status() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'requested';
    return new;
  end if;
  if (old.status is distinct from new.status or old.admin_note is distinct from new.admin_note)
     and auth.role() <> 'service_role' and auth.uid() is not null then
    raise exception 'Only an admin can change refund status';
  end if;
  return new;
end $$;
drop trigger if exists trg_refunds_status on public.refunds;
create trigger trg_refunds_status before insert or update on public.refunds for each row execute function public.enforce_refund_status();
drop trigger if exists trg_refunds_updated on public.refunds;
create trigger trg_refunds_updated before update on public.refunds for each row execute function public.set_updated_at();
-- Grants (004 predates this table, same as seller_kyc in 008)
grant select on public.refunds to anon, authenticated;
grant select, insert on public.refunds to authenticated;
grant all on public.refunds to service_role;
