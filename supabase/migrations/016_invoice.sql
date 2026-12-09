-- CreateNest — 016_invoice.sql — GST invoice support (no tax computation).
-- Adds invoice_number + buyer_gstin to orders and a sequence-backed invoice
-- number generator. No tax rate, tax split, tax amount or product code is stored
-- or computed anywhere: prices on an invoice are exactly the stored order
-- values, and the document is a "Tax Invoice" only when the seller has a GSTIN.
alter table public.orders add column if not exists invoice_number text;
alter table public.orders add column if not exists buyer_gstin text;
create unique index if not exists idx_orders_invoice_number on public.orders(invoice_number) where invoice_number is not null;
do $$ begin
  alter table public.orders add constraint orders_buyer_gstin_format
    check (buyer_gstin is null or buyer_gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');
exception when duplicate_object then null; end $$;
-- Sequential, unique invoice numbers: CN-INV-<year>-<zero-padded sequence>.
-- Never random, never reused; generated only for paid orders (server-side).
create sequence if not exists public.invoice_seq;
create or replace function public.next_invoice_number() returns text language plpgsql security definer as $$
declare n bigint;
begin
  n := nextval('public.invoice_seq');
  return 'CN-INV-' || to_char(now(), 'YYYY') || '-' || lpad(n::text, 4, '0');
end $$;
grant usage, select on sequence public.invoice_seq to service_role;
