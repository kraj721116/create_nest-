import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Product } from '@/lib/types';

// GET /api/products — public read of REAL approved products from Supabase.
// No auth needed: RLS policy "products read approved" (002_rls.sql) allows anyone
// to read status='approved' rows, and "product_images read" / "shops read approved"
// allow the joined rows. Pending/rejected products are never returned.
// Query params: ?id=<db uuid> (one product), ?shop_id=<uuid> (that shop's products),
// ?limit=<n> (default 50). When Supabase is not configured the route degrades to
// an empty list so listing pages fall back to the seed catalogue.
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=800&q=80';

function mapProduct(row: any): Product {
  const images = Array.isArray(row.product_images)
    ? [...row.product_images].sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))
    : [];
  const shop = row.shops || null;
  const category = row.categories || null;
  return {
    id: String(row.id),
    shop_id: String(row.shop_id),
    category_id: row.category_id ? String(row.category_id) : '',
    title: row.title,
    description: row.description || '',
    price: Number(row.price),
    compare_at_price: row.compare_at_price == null ? null : Number(row.compare_at_price),
    product_type: row.product_type,
    status: row.status,
    stock: Number(row.stock ?? 0),
    shipping_fee: Number(row.shipping_fee ?? 0),
    // NOTE: digital_file_path is deliberately NOT returned here. It is the
    // private-bucket object path of the digital file and only the server-side
    // /api/downloads route needs it (it re-reads it from the DB after
    // checking the caller owns a paid order). The bucket is private, so the
    // path alone cannot download anything, but internal storage layout has
    // no business in a public API response.
    rating: Number(row.rating ?? 0),
    review_count: Number(row.review_count ?? 0),
    sales: Number(row.sales ?? 0),
    created_at: row.created_at,
    images: images.length
      ? images.map((im: any, i: number) => ({ id: String(im.id || `im-${row.id}-${i}`), url: im.url, alt: im.alt || '' }))
      : [{ id: `im-${row.id}`, url: FALLBACK_IMAGE, alt: '' }],
    shop: shop
      ? { id: String(shop.id), owner_id: String(shop.owner_id || ''), name: shop.name, slug: shop.slug || '', description: shop.description || '', logo_url: shop.logo_url || undefined, banner_url: shop.banner_url || undefined, rating: Number(shop.rating ?? 0), sales: Number(shop.sales ?? 0), is_approved: Boolean(shop.is_approved), created_at: shop.created_at || '' }
      : undefined,
    category: category
      ? { id: String(category.id), name: category.name, slug: category.slug || '', icon: category.icon || '🛍️', image: category.image_url || undefined }
      : undefined,
    is_live: true,
  };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    const shopId = url.searchParams.get('shop_id');
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50) || 50, 1), 50);
    const sb = createServerSupabase();
    let q = sb
      .from('products')
      .select('*, shops(id,owner_id,name,slug,description,logo_url,banner_url,rating,sales,is_approved,created_at), categories(id,name,slug,icon,image_url), product_images(id,url,alt,sort_order)')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (id) q = q.eq('id', id);
    if (shopId) q = q.eq('shop_id', shopId);
    const { data, error } = await q;
    if (error) throw error;
    const products = (data || []).map(mapProduct);
    if (id) {
      if (!products.length) return NextResponse.json({ product: null }, { status: 404 });
      return NextResponse.json({ product: products[0] });
    }
    const shop = products.length && products[0].shop ? products[0].shop : null;
    return NextResponse.json({ products, shop });
  } catch (e: any) {
    // Supabase not configured / unreachable: degrade to an empty live list so
    // listing pages still render the seed catalogue.
    return NextResponse.json({ products: [], shop: null, error: e?.message || 'Live products unavailable' });
  }
}
