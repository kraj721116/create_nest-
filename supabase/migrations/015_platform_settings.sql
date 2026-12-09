-- CreateNest — 015_platform_settings.sql — run in Supabase SQL Editor
-- NOTE: public.platform_settings already exists from 001_init.sql as
-- (id int primary key default 1, key text unique, value jsonb, updated_at),
-- with an admin-only RLS policy ("settings admin") from 002_rls.sql. It was
-- never used by the app, and `id default 1` blocks more than one row, so this
-- migration does NOT create a second table — it fixes the id default and
-- seeds the six honest defaults below (jsonb scalars). No fee is invented:
-- platform_fee_percent is 0 (CreateNest charges sellers no platform fee yet),
-- free_delivery_above is 0 (no free-delivery threshold), min_order_amount 0
-- (no minimum order). platform_fee_percent is stored for future use only —
-- nothing in the app applies it to an order total.
create sequence if not exists public.platform_settings_id_seq;
do $$ begin
  perform setval('public.platform_settings_id_seq', coalesce((select max(id) from public.platform_settings), 0));
end $$;
alter table public.platform_settings alter column id set default nextval('public.platform_settings_id_seq');
drop trigger if exists trg_platform_settings_updated on public.platform_settings;
create trigger trg_platform_settings_updated before update on public.platform_settings for each row execute function public.set_updated_at();
-- RLS admin-only (already in 002) — create only if missing.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='platform_settings' and policyname='settings admin') then
    create policy "settings admin" on public.platform_settings for all using (public.is_admin());
  end if;
end $$;
insert into public.platform_settings (key, value) values
  ('site_name', to_jsonb('CreateNest'::text)),
  ('support_email', to_jsonb('support@createnest.in'::text)),
  ('default_shipping_fee', to_jsonb(0)),
  ('free_delivery_above', to_jsonb(0)),
  ('min_order_amount', to_jsonb(0)),
  ('platform_fee_percent', to_jsonb(0))
on conflict (key) do nothing;
grant select on public.platform_settings to anon, authenticated;
grant all on public.platform_settings to service_role;
