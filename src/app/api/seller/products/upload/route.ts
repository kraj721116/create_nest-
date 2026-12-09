import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// POST /api/seller/products/upload — real photo upload for seller products.
// The seller picks a photo in the seller dashboard; this route stores it in the
// public `product-images` bucket (created by supabase/migrations/003_storage.sql)
// and returns its public URL. The seller form then sends that URL when creating
// the listing — no photo URLs are ever typed in by hand.
// Server-side rules: signed-in only, suspended accounts blocked, JPEG/PNG/WebP
// only, max 5 MB. The storage path is server-generated
// (<user_id>/<uuid>.<ext>) — a client-supplied path is never trusted.
// Optional `product_id` (form field): the URL is also attached to that product's
// product_images, but only if the product belongs to the caller's own shop.
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const BUCKET = 'product-images';

export async function POST(req: Request) {
  try {
    const sb = createServerSupabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const profile = await getCurrentProfile();
    if (!profile) return NextResponse.json({ error: 'Profile not found — finish signing up first' }, { status: 400 });
    if (profile.is_suspended) return NextResponse.json({ error: 'Account suspended' }, { status: 403 });

    const form = await req.formData();
    const file = form.get('file');
    if (!file || typeof file !== 'object' || !('arrayBuffer' in file)) {
      return NextResponse.json({ error: 'No photo file received' }, { status: 400 });
    }
    const f = file as File;
    const ext = ALLOWED_TYPES[f.type];
    if (!ext) return NextResponse.json({ error: 'Photo must be a JPEG, PNG or WebP image' }, { status: 400 });
    if (f.size === 0) return NextResponse.json({ error: 'Photo file is empty' }, { status: 400 });
    if (f.size > MAX_SIZE) return NextResponse.json({ error: 'Photo must be 5 MB or smaller' }, { status: 400 });

    const admin = createAdminClient();

    // Optional attach-to-product: only the caller's own product, in their own shop.
    const productId = typeof form.get('product_id') === 'string' ? (form.get('product_id') as string) : null;
    let product: any = null;
    if (productId) {
      const { data: shop } = await admin.from('shops').select('id').eq('owner_id', user.id).single();
      if (!shop) return NextResponse.json({ error: 'No shop found for this product' }, { status: 400 });
      const { data: p, error: pErr } = await admin.from('products').select('id').eq('id', productId).eq('shop_id', shop.id).single();
      if (pErr || !p) return NextResponse.json({ error: 'Product not found or not yours' }, { status: 400 });
      product = p;
    }

    const path = `${user.id}/${randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage.from(BUCKET).upload(path, f, { contentType: f.type, upsert: false });
    if (upErr) {
      const msg = /bucket not found/i.test(upErr.message)
        ? 'Photo storage is not set up yet — run supabase/migrations/003_storage.sql in Supabase SQL Editor.'
        : upErr.message;
      return NextResponse.json({ error: msg }, { status: 500 });
    }
    const { data: pub } = admin.storage.from(BUCKET).getPublicUrl(path);
    const url = pub.publicUrl;
    if (product) {
      const { data: existing } = await admin.from('product_images').select('id').eq('product_id', product.id);
      await admin.from('product_images').insert({ product_id: product.id, url, sort_order: (existing || []).length });
    }
    return NextResponse.json({ url, ...(product ? { product_id: product.id } : {}) });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Photo upload failed' }, { status: 500 });
  }
}
