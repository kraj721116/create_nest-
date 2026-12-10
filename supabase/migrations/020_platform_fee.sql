-- CreateNest — 020_platform_fee.sql — run in Supabase SQL Editor (or `supabase db push`)
-- 5% seller commission (platform fee), seller-borne: on a ₹500 sale the owner
-- keeps ₹25 and the seller is paid ₹475. The BUYER's total never changes —
-- the fee is recorded on the order at checkout and deducted from the seller's
-- payout only (see src/lib/payouts.ts). Razorpay always charges the buyer
-- total, never the fee.
--
-- (a) orders gains platform_fee_amount (whole rupees, >= 0) and
-- platform_fee_percent (the percent in force when the order was placed, so
-- past orders keep their own rate if the setting ever changes). Old orders
-- keep fee ₹0 — the fee applies only to orders created after this migration
-- runs and the site redeploys.
-- (b) platform_settings.platform_fee_percent is set to 5 (upsert: updates the
-- row seeded by 015, never inserts a duplicate).
-- No new table, so no new RLS is needed: the existing orders policies and
-- grants from 001/002/004 already cover the new columns.
alter table public.orders add column if not exists platform_fee_amount numeric(10,2) not null default 0 check (platform_fee_amount >= 0);
alter table public.orders add column if not exists platform_fee_percent numeric(5,2) not null default 0;
insert into public.platform_settings (key, value) values ('platform_fee_percent', to_jsonb(5))
on conflict (key) do update set value = excluded.value;
