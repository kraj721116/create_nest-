-- CreateNest — 003_storage.sql — run after creating buckets in Dashboard → Storage
-- Buckets (create in Dashboard if not exists; names are fixed):
--   product-images (public) — listing photos
--   shop-assets (public) — logos & banners
--   digital-files (PRIVATE) — purchased files; download ONLY via signed URL after paid check
--   payment-proofs (private) — manual payment screenshots
insert into storage.buckets (id,name,public) values ('product-images','product-images',true),('shop-assets','shop-assets',true),('digital-files','digital-files',false),('payment-proofs','payment-proofs',false)
on conflict (id) do nothing;
-- Public buckets: anyone reads, sellers upload to their own folder (folder = shop_id or user id)
create policy "public images read" on storage.objects for select using (bucket_id in ('product-images','shop-assets'));
create policy "product images upload" on storage.objects for insert with check (bucket_id='product-images' and auth.role()='authenticated');
create policy "shop assets upload" on storage.objects for insert with check (bucket_id='shop-assets' and auth.role()='authenticated');
-- Private buckets: NO public select policy. Signed URLs are minted server-side only after verifying a paid order (see src/app/api/downloads/route.ts).
create policy "digital files upload seller" on storage.objects for insert with check (bucket_id='digital-files' and auth.role()='authenticated');
create policy "payment proofs upload buyer" on storage.objects for insert with check (bucket_id='payment-proofs' and auth.role()='authenticated');
-- Seed categories
insert into public.categories (name,slug,icon) values ('Jewellery','jewellery','💍'),('Home Decor','home-decor','🏠'),('Digital Art','digital-art','🎨'),('Templates','templates','📄'),('Clothing','clothing','👗'),('E-books','ebooks','📚'),('Gifts','gifts','🎁'),('Fonts','fonts','🔤') on conflict (slug) do nothing;
