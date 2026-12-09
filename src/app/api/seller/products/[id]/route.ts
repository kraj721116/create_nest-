import { NextResponse } from 'next/server';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { clean, isPrice } from '@/lib/validation';

// PATCH /api/seller/products/[id] — seller-only stock / price / title edit for the
// caller's OWN product. Status changes are NOT allowed here — listing approval
// stays admin-only. Sending `status` returns 400.
export async function PATCH(req: Request, { params }: { params: { id: string } }){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const profile = await getCurrentProfile();
    if(!profile) return NextResponse.json({error:'Profile not found'},{status:400});
    if(profile.is_suspended) return NextResponse.json({error:'Account suspended'},{status:403});
    const body = await req.json();
    if(body.status !== undefined) return NextResponse.json({error:'Only the admin can change a listing status.'},{status:400});
    const patch: Record<string,any> = {};
    if(body.stock !== undefined){
      const stock = Number(body.stock);
      if(!Number.isInteger(stock) || stock < 0) return NextResponse.json({error:'Stock must be a whole number of 0 or more.'},{status:400});
      patch.stock = stock;
    }
    if(body.price !== undefined){
      const price = Number(body.price);
      if(!Number.isFinite(price) || price <= 0 || !isPrice(price)) return NextResponse.json({error:'Price must be greater than 0.'},{status:400});
      patch.price = price;
    }
    if(body.title !== undefined){
      const title = clean(String(body.title||''));
      if(title.length < 3) return NextResponse.json({error:'Title must be at least 3 characters.'},{status:400});
      patch.title = title;
    }
    if(!Object.keys(patch).length) return NextResponse.json({error:'Nothing to update — give a stock, price or title.'},{status:400});
    const admin = createAdminClient();
    const { data: shop } = await admin.from('shops').select('id').eq('owner_id',user.id).single();
    if(!shop) return NextResponse.json({error:'No shop yet'},{status:400});
    const { data: product, error } = await admin.from('products').update(patch).eq('id',params.id).eq('shop_id',shop.id).select().single();
    if(error || !product) return NextResponse.json({error:'Product not found or not yours.'},{status:404});
    return NextResponse.json({ product });
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not update product'},{status:500}); }
}
