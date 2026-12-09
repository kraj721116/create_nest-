
import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
// GET /api/downloads?product=…&order=… — ONLY after verifying a PAID order belonging to the caller.
// Mints a 60-second signed URL from the PRIVATE digital-files bucket. No public access ever.
export async function GET(req: Request){
  const url = new URL(req.url); const productId=url.searchParams.get('product'); const orderId=url.searchParams.get('order');
  if(!productId||!orderId) return NextResponse.json({error:'Missing product/order'},{status:400});
  const sb = createServerSupabase(); const { data:{user} } = await sb.auth.getUser();
  if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
  const { data: order } = await sb.from('orders').select('id,buyer_id,payment_status').eq('id',orderId).single();
  if(!order || order.buyer_id!==user.id || order.payment_status!=='paid') return NextResponse.json({error:'Download not available — order is not paid'},{status:403});
  const { data: item } = await sb.from('order_items').select('product_id,product_type').eq('order_id',orderId).eq('product_id',productId).single();
  if(!item || item.product_type!=='digital') return NextResponse.json({error:'Not a digital item'},{status:403});
  const { data: product } = await sb.from('products').select('digital_file_path').eq('id',productId).single();
  if(!product?.digital_file_path) return NextResponse.json({error:'No file attached'},{status:404});
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from('digital-files').createSignedUrl(product.digital_file_path, 60);
  if(error||!data) return NextResponse.json({error:'Could not create download link'},{status:500});
  await sb.from('downloads').insert({user_id:user.id,order_id:orderId,product_id:productId});
  return NextResponse.redirect(data.signedUrl);
}
