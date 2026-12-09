-- CreateNest — 007_seller_kyc.sql — run in Supabase SQL Editor (or `supabase db push`)
-- Seller bank account + KYC details, verified by the admin before a seller is "properly" verified.
-- NOTE: full Aadhaar / account numbers are sensitive. This stores what the seller submits so the
-- admin can verify it; the table is never readable by the public (RLS below) and the API only
-- ever returns masked values. Consider storing only the last 4 digits + a verification flag
-- once a document-upload flow exists.
create table if not exists public.seller_kyc (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  shop_id uuid references public.shops(id) on delete set null,
  bank_account_holder text not null,
  bank_name text not null,
  account_number text not null,
  ifsc text not null,
  branch text,
  pan_number text not null,
  aadhaar_number text not null,
  gstin text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);
create index if not exists idx_seller_kyc_user on public.seller_kyc(user_id);
create index if not exists idx_seller_kyc_shop on public.seller_kyc(shop_id);
create index if not exists idx_seller_kyc_status on public.seller_kyc(status);
alter table public.seller_kyc enable row level security;
-- sellers: read/insert/update only their own row; admins: full access
create policy "seller_kyc owner read" on public.seller_kyc for select using (user_id=auth.uid() or public.is_admin());
create policy "seller_kyc owner insert" on public.seller_kyc for insert with check (user_id=auth.uid());
create policy "seller_kyc owner update" on public.seller_kyc for update using (user_id=auth.uid() or public.is_admin());
create policy "seller_kyc admin all" on public.seller_kyc for all using (public.is_admin());
-- Status can never be chosen by the seller: inserts always start 'pending', and only an
-- admin (service_role / direct DB access) may change status or admin_note. Mirrors the
-- 006 approach for profile roles — the API also forces 'pending', this is the DB backstop.
create or replace function public.enforce_seller_kyc_status() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'pending';
    return new;
  end if;
  if (old.status is distinct from new.status or old.admin_note is distinct from new.admin_note)
     and auth.role() <> 'service_role' and auth.uid() is not null then
    raise exception 'Only an admin can change KYC status';
  end if;
  return new;
end $$;
drop trigger if exists trg_seller_kyc_status on public.seller_kyc;
create trigger trg_seller_kyc_status before insert or update on public.seller_kyc for each row execute function public.enforce_seller_kyc_status();
drop trigger if exists trg_seller_kyc_updated on public.seller_kyc;
create trigger trg_seller_kyc_updated before update on public.seller_kyc for each row execute function public.set_updated_at();
