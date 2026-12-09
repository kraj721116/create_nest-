-- CreateNest — 008_grants_kyc.sql — run after 007
-- 004 granted privileges on the tables that existed then; seller_kyc was created
-- later by 007, so it still has no grants. PostgREST/service_role need these
-- before the KYC API can read or write it.
grant select on public.seller_kyc to anon, authenticated;
grant select, insert, update, delete on public.seller_kyc to authenticated;
grant all on public.seller_kyc to service_role;
