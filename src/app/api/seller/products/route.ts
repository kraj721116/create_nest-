import { NextResponse } from 'next/server';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { clean, isPrice } from '@/lib/validation';

// GET /api/seller/products — the signed-in seller's shop + their real products.
export async function GET(){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const { data: shop } = await admin.from('shops').select('*').eq('owner_id',user.id).single();
    if(!shop) return NextResponse.json({shop:null, products:[]});
    const { data: products, error } = await admin.from('products').select('*, shops(name)').eq('shop_id',shop.id).order('created_at',{ascending:false});
    if(error) throw error;
    return NextResponse.json({shop, products: products||[]});
  }catch(e:any){ return NextResponse.json({error:e.message||'Failed to load listings'},{status:500}); }
}

function slugify(s:string){
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'') || 'shop';
}

// POST /api/seller/products — creates a real product in Supabase with status 'pending'.
// The caller must be signed in. A buyer who lists for the first time is promoted to
// 'seller' server-side and a shop is created for them (shops.owner_id is unique, so
// one shop per seller). Nothing is hardcoded: no demo shop id, no demo shop name.
// Writes go through the service-role client only after these server-side checks,
// mirroring the existing admin + Razorpay routes.
export async function POST(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const profile = await getCurrentProfile();
    if(!profile) return NextResponse.json({error:'Profile not found — finish signing up first'},{status:400});
    if(profile.is_suspended) return NextResponse.json({error:'Account suspended'},{status:403});

    const body = await req.json();
    const title = clean(String(body.title||''));
    const price = Number(body.price);
    const product_type = body.product_type;
    const description = clean(String(body.description||''));
    const category_id = body.category_id ? String(body.category_id) : null;
    const stock = body.stock===undefined || body.stock==='' ? undefined : Number(body.stock);
    const shipping_fee = body.shipping_fee===undefined || body.shipping_fee==='' ? undefined : Number(body.shipping_fee);
    const image_url = typeof body.image_url==='string' && body.image_url.trim().startsWith('http') ? body.image_url.trim() : null;
    // Uploaded photos: up to 4 URLs returned by POST /api/seller/products/upload.
    // They must be this project's own public storage URLs — a pasted external URL
    // is rejected, so listings can only show photos the seller actually uploaded.
    const storagePrefix = process.env.NEXT_PUBLIC_SUPABASE_URL ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/` : '';
    const rawUrls = Array.isArray(body.image_urls) ? body.image_urls : [];
    if(rawUrls.length>4) return NextResponse.json({error:'At most 4 photos per product'},{status:400});
    for(const u of rawUrls){
      if(typeof u!=='string' || !storagePrefix || !u.startsWith(storagePrefix)) return NextResponse.json({error:'Photos must be uploaded through the photo uploader'},{status:400});
    }

    if(title.length<3) return NextResponse.json({error:'Title must be at least 3 characters'},{status:400});
    if(!Number.isFinite(price) || price<=0 || !isPrice(price)) return NextResponse.json({error:'Price must be greater than 0'},{status:400});
    if(!['digital','physical'].includes(product_type)) return NextResponse.json({error:'Product type must be digital or physical'},{status:400});
    if(stock!==undefined && (!Number.isInteger(stock) || stock<0)) return NextResponse.json({error:'Stock must be a whole number of 0 or more'},{status:400});
    if(shipping_fee!==undefined && (!Number.isFinite(shipping_fee) || shipping_fee<0)) return NextResponse.json({error:'Shipping fee must be 0 or more'},{status:400});

    const admin = createAdminClient();
    if(category_id){
      const { data: cat, error: catErr } = await admin.from('categories').select('id').eq('id',category_id).single();
      if(catErr || !cat) return NextResponse.json({error:'Category not found'},{status:400});
    }

    // Resolve the caller's shop; create it (and promote buyer -> seller) on first listing.
    let { data: shop } = await admin.from('shops').select('*').eq('owner_id',user.id).single();
    let is_new_shop = false;
    if(!shop){
      const base = (profile.full_name||'').trim() || user.email!.split('@')[0];
      const name = `${base}'s Shop`;
      const slug = `${slugify(base)}-${user.id.slice(0,8)}`;
      const { data: created, error: shopErr } = await admin.from('shops').insert({owner_id:user.id, name, slug, description:'', is_approved:false}).select().single();
      if(shopErr) throw shopErr;
      shop = created; is_new_shop = true;
      if(profile.role==='buyer'){
        const { error: roleErr } = await admin.from('profiles').update({role:'seller'}).eq('id',user.id);
        if(roleErr) throw roleErr;
      }
    }

    const { data: product, error: prodErr } = await admin.from('products').insert({
      shop_id: shop.id, category_id, title, description, price,
      product_type, status:'pending',
      stock: stock!==undefined ? stock : (product_type==='digital' ? 9999 : 10),
      shipping_fee: shipping_fee!==undefined ? shipping_fee : (product_type==='physical' ? 99 : 0),
    }).select().single();
    if(prodErr) throw prodErr;
    // Uploaded photos first (first = main photo, sort_order 0); a legacy single
    // image_url is kept for backward compatibility only.
    const urlsToSave = rawUrls.length ? rawUrls : (image_url ? [image_url] : []);
    for(let i=0;i<urlsToSave.length;i++){
      await admin.from('product_images').insert({product_id:product.id, url:urlsToSave[i], sort_order:i});
    }
    return NextResponse.json({product, shop, is_new_shop},{status:201});
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not create listing'},{status:500}); }
}
