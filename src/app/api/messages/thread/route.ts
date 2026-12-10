import { NextResponse } from 'next/server';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/messages/thread?shop_id=…&with=…&order_id=…&product_id=…
// One conversation: (shop, other party, order). Returns the messages oldest-first
// plus the shop / other-party / product / order context, and marks the caller's
// received messages in this thread as read. Only a participant (or an admin) can
// read a thread. `with` may be omitted: a buyer opening a fresh product chat gets
// the shop owner as the other party; a seller opening an order chat gets the buyer.
export async function GET(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const profile = await getCurrentProfile();
    const isAdmin = profile?.role==='admin';
    const url = new URL(req.url);
    let shopId = url.searchParams.get('shop_id')||'';
    const withId = url.searchParams.get('with')||'';
    const orderId = url.searchParams.get('order_id')||'';
    const productId = url.searchParams.get('product_id')||'';
    const admin = createAdminClient();
    // Order chats can be opened with just order_id (the Orders page links that
    // way) — the shop is resolved from the order's items.
    if(!shopId && orderId){
      const { data: firstItem } = await admin.from('order_items').select('shop_id').eq('order_id',orderId).limit(1);
      if(firstItem?.length) shopId = firstItem[0].shop_id;
    }
    if(!shopId) return NextResponse.json({error:'shop_id is required'},{status:400});
    const { data: shop } = await admin.from('shops').select('id,name,owner_id').eq('id',shopId).single();
    if(!shop) return NextResponse.json({error:'Shop not found'},{status:404});
    let order: any = null;
    if(orderId){
      const { data: ord } = await admin.from('orders').select('id,buyer_id,total,status').eq('id',orderId).single();
      if(!ord) return NextResponse.json({error:'Order not found'},{status:404});
      order = ord;
      const { data: items } = await admin.from('order_items').select('shop_id').eq('order_id',orderId).limit(1);
      if(!items?.length || items[0].shop_id!==shopId) return NextResponse.json({error:'This order is not from this shop'},{status:400});
    }
    let otherId = withId;
    if(!otherId){
      if(shop.owner_id===user.id){
        if(!order) return NextResponse.json({error:'Specify which buyer to message (with=… or order_id=…)'},{status:400});
        otherId = order.buyer_id;
      } else {
        otherId = shop.owner_id;
      }
    }
    const isParticipant = user.id===shop.owner_id || user.id===otherId || (order && order.buyer_id===user.id) || (!order && otherId===shop.owner_id);
// The last clause is a buyer opening a fresh product chat with the shop
// owner (no order yet): by construction the conversation is (caller, shop
// owner), so the caller IS a participant. The messages query below only
// returns rows where the caller is sender or receiver, so this cannot
// expose anyone else's conversation. Without it the "Message seller" button
// on a product page 403'd for every buyer.
    if(!isParticipant && !isAdmin) return NextResponse.json({error:'You are not part of this conversation'},{status:403});
    if(otherId===user.id && !isAdmin) return NextResponse.json({error:'You cannot message yourself'},{status:400});
    let q = admin.from('messages').select('id,order_id,shop_id,product_id,sender_id,receiver_id,body,is_read,created_at').eq('shop_id',shopId);
    q = orderId ? q.eq('order_id',orderId) : q.is('order_id',null);
    const { data: all, error } = await q.order('created_at',{ascending:true}).limit(500);
    if(error) throw error;
    const messages = (all||[]).filter((m:any)=> (m.sender_id===user.id && m.receiver_id===otherId) || (m.sender_id===otherId && m.receiver_id===user.id));
    // Mark the caller's received messages in this thread as read.
    const unreadIds = messages.filter((m:any)=>m.receiver_id===user.id && !m.is_read).map((m:any)=>m.id);
    if(unreadIds.length) await admin.from('messages').update({is_read:true}).in('id',unreadIds).eq('receiver_id',user.id);
    const [otherProf, product] = await Promise.all([
      admin.from('profiles').select('id,full_name,email').eq('id',otherId).single().then(r=>r.data),
      productId ? admin.from('products').select('id,title').eq('id',productId).single().then(r=>r.data) : Promise.resolve(null),
    ]);
    return NextResponse.json({
      shop: { id: shop.id, name: shop.name, owner_id: shop.owner_id },
      other: { id: otherId, name: otherProf?.full_name || otherProf?.email || 'Seller' },
      product: product ? { id: product.id, title: product.title } : null,
      order: order ? { id: order.id, total: order.total, status: order.status } : null,
      messages: messages.map((m:any)=>({ ...m, mine: m.sender_id===user.id })),
    });
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not load conversation'},{status:500}); }
}
