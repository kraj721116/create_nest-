-- CreateNest — 012_kyc_documents.sql — run in Supabase SQL Editor
-- KYC identity documents (PAN card + Aadhaar card photos) for seller verification.
-- The `kyc-documents` bucket is PRIVATE: there is deliberately NO public select
-- policy on storage.objects for it, so the photos can never be opened by URL.
-- Only the service-role client (server API) reads them, and only through
-- short-lived signed URLs minted after an admin check (see
-- src/app/api/admin/kyc/document/route.ts). Document storage paths are also
-- never sent to any browser — the APIs only ever expose "document uploaded: yes/no".
-- 003_storage.sql has no bucket usable for KYC (digital-files / payment-proofs are
-- for paid downloads and manual payment proofs), so this creates a new one.
insert into storage.buckets (id,name,public) values ('kyc-documents','kyc-documents',false)
on conflict (id) do nothing;
-- Authenticated users may upload into this bucket (uploads actually go through the
-- service-role admin client in /api/seller/kyc/upload, which bypasses RLS; this
-- policy is a backstop so no direct client upload path is ever needed).
-- NOTE: no select policy is created for kyc-documents on purpose.
create policy "kyc documents upload" on storage.objects for insert with check (bucket_id='kyc-documents' and auth.role()='authenticated');
-- Storage paths of the uploaded documents, on the existing seller_kyc row.
alter table public.seller_kyc add column if not exists pan_document_path text;
alter table public.seller_kyc add column if not exists aadhaar_document_path text;
