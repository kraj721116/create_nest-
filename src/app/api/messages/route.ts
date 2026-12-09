import { NextResponse } from 'next/server';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/messages — the caller's conversations, newest first. A conversation is
// one row per (shop, other party, order); there is no conversations table.
// Each row carries the other party + shop + product/order context, the last
// message and how many messages in it are unread for the caller.
// POST /api/messages — send a text message { shop_id, product_id?, order_id?, body }.
// The receiver is resolved server-side: a buyer messages the shop owner; a seller
// replying answers the buyer from this conversation (or the order's buyer).
// Server rules: signed-in only, suspended senders blocked, no messaging yourself,
// body 1–2000 chars, and when order_id is given the caller must be that order's
// buyer or the shop owner.
export async function GET(){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const { data: rows, error } = await admin.from('messages').select('id,order_id,shop_id,product_id,sender_id,receiver_id,body,is_read,created_at').or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`).order('created_at',{ascending:false}).limit(200);
    if(error) throw error;
    type Conv = { key:string; shop_id:string; order_id:string|null; other_id:string; product_id:string|null; last_body:string; last_at:string; unread:number };
    const map = new Map<string,Conv>();
    for(const m of rows||[]){
      const other = m.sender_id===user.id ? m.receiver_id : m.sender_id;
      const key = `${m.shop_id}|${m.order_id||''}|${other}`;
      const c = map.get(key);
      if(c){ if(!m.is_read && m.receiver_id===user.id) c.unread++; if(!c.product_id && m.product_id) c.product_id = m.product_id; }
      else map.set(key,{ key, shop_id:m.shop_id, order_id:m.order_id||null, other_id:other, product_id:m.product_id||null, last_body:m.body, last_at:m.created_at, unread: (!m.is_read && m.receiver_id===user.id) ? 1 : 0 });
    }
    const convs = [...map.values()];
    const shopIds=[...new Set(convs.map(c=>c.shop_id))];
    const otherIds=[...new Set(convs.map(c=>c.other_id))];
    const productIds=[...new Set(convs.map(c=>c.product_id).filter(Boolean))] as string[];
    const [shops, profiles, products] = await Promise.all([
      shopIds.length ? admin.from('shops').select('id,name,owner_id').in('id',shopIds) : Promise.resolve({data:[]}),
      otherIds.length ? admin.from('profiles').select('id,full_name,email').in('id',otherIds) : Promise.resolve({data:[]}),
      productIds.length ? admin.from('products').select('id,title').in('id',productIds) : Promise.resolve({data:[]}),
    ]);
    const shopById = new Map((shops.data||[]).map((s:any)=>[s.id,s]));
    const profById = new Map((profiles.data||[]).map((p:any)=>[p.id,p]));
    const prodById = new Map((products.data||[]).map((p:any)=>[p.id,p]));
    const out = convs.map(c=>({ ...c,
      shop_name: shopById.get(c.shop_id)?.name || 'Shop',
      other_name: profById.get(c.other_id)?.full_name || profById.get(c.other_id)?.email || 'Seller',
      product_title: c.product_id ? (prodById.get(c.product_id)?.title || null) : null,
    }));
    return NextResponse.json({ conversations: out, unread_total: out.reduce((a,c)=>a+c.unread,0) });
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not load messages'},{status:500}); }
}

export async function POST(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const profile = await getCurrentProfile();
    if(!profile) return NextResponse.json({error:'Profile not found — finish signing up first'},{status:400});
    if(profile.is_suspended) return NextResponse.json({error:'Account suspended'},{status:403});
    const body = await req.json();
    const shopId = typeof body.shop_id==='string' ? body.shop_id.trim() : '';
    const productId = typeof body.product_id==='string' && body.product_id.trim() ? body.product_id.trim() : null;
    const orderId = typeof body.order_id==='string' && body.order_id.trim() ? body.order_id.trim() : null;
    const text = typeof body.body==='string' ? body.body.trim() : '';
    if(!shopId) return NextResponse.json({error:'shop_id is required'},{status:400});
    if(!text) return NextResponse.json({error:'Message cannot be empty'},{status:400});
    if(text.length>2000) return NextResponse.json({error:'Message must be 2000 characters or fewer'},{status:400});
    const admin = createAdminClient();
    const { data: shop, error: sErr } = await admin.from('shops').select('id,owner_id,name').eq('id',shopId).single();
    if(sErr || !shop) return NextResponse.json({error:'Shop not found'},{status:404});
    // Receiver: a buyer always messages the shop owner. A seller replying from
    // /messages answers the buyer who wrote in this conversation (found from the
    // earlier messages, or from the order's buyer when the chat is about an order).
    let receiverId: string;
    if(shop.owner_id!==user.id){
      receiverId = shop.owner_id;
    } else {
      receiverId = '';
      if(orderId){
        const { data: ord } = await admin.from('orders').select('buyer_id').eq('id',orderId).single();
        if(ord) receiverId = ord.buyer_id;
      }
      if(!receiverId){
        const { data: prior } = await admin.from('messages').select('sender_id').eq('shop_id',shopId).eq('receiver_id',user.id).order('created_at',{ascending:false}).limit(1);
        if(prior?.length) receiverId = prior[0].sender_id;
      }
      if(!receiverId || receiverId===user.id) return NextResponse.json({error:'No buyer to reply to in this conversation yet'},{status:400});
    }
    if(productId){
      const { data: prod } = await admin.from('products').select('id,shop_id').eq('id',productId).single();
      if(!prod || prod.shop_id!==shopId) return NextResponse.json({error:'Product does not belong to this shop'},{status:400});
    }
    if(orderId){
      const { data: order } = await admin.from('orders').select('id,buyer_id').eq('id',orderId).single();
      if(!order) return NextResponse.json({error:'Order not found'},{status:404});
      if(order.buyer_id!==user.id && shop.owner_id!==user.id) return NextResponse.json({error:'This order is not yours'},{status:403});
      const { data: items } = await admin.from('order_items').select('shop_id').eq('order_id',orderId).limit(1);
      if(!items?.length || items[0].shop_id!==shopId) return NextResponse.json({error:'This order is not from this shop'},{status:400});
    }
    const { data: msg, error: mErr } = await admin.from('messages').insert({ order_id:orderId, shop_id:shopId, product_id:productId, sender_id:user.id, receiver_id:receiverId, body:text, is_read:false }).select().single();
    if(mErr) throw mErr;
    return NextResponse.json({ message: msg }, { status: 201 });
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not send message'},{status:500}); }
}
