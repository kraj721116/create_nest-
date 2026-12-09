import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createNotification, shortOrderId } from '@/lib/notify';

// POST /api/orders/refund {order_id, reason?} — buyer requests a refund for their own order.
// Only paid orders can be refunded, and only one open request per order.
// The request is created with status 'requested' — the admin decides it. No money moves here.
export async function POST(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const { order_id, reason } = await req.json();
    if(!order_id) return NextResponse.json({error:'order_id required'},{status:400});
    const admin = createAdminClient();
    const { data: order, error: oErr } = await admin.from('orders').select('id,buyer_id,total,payment_status,status').eq('id',order_id).single();
    if(oErr || !order) return NextResponse.json({error:'Order not found'},{status:404});
    if(order.buyer_id !== user.id) return NextResponse.json({error:'This order is not yours'},{status:403});
    if(order.payment_status !== 'paid') return NextResponse.json({error:'Only paid orders can be refunded'},{status:400});
    if(order.status === 'refunded') return NextResponse.json({error:'This order was already refunded'},{status:400});
    const { data: existing } = await admin.from('refunds').select('id,status').eq('order_id',order_id).in('status',['requested','approved']).maybeSingle();
    if(existing) return NextResponse.json({error:'A refund request for this order is already open'},{status:400});
    const { data, error } = await admin.from('refunds').insert({
      order_id: order.id, buyer_id: user.id, amount: order.total,
      reason: String(reason||'').trim() || 'Refund requested by buyer', status: 'requested',
    }).select().single();
    if(error) throw error;
    // Notification (after success only): the admin is told a refund was
    // requested. The admin is resolved by the owner email; if the lookup
    // finds nothing, the notification is skipped silently.
    try{
      const { data: owner } = await admin.from('profiles').select('id').eq('email','kraj721116@gmail.com').single();
      if(owner?.id) await createNotification(admin, { userId: owner.id, type: 'refund_requested', orderId: order.id, title: 'Refund requested', body: `A buyer requested a refund of ₹${order.total} for order #${shortOrderId(order.id)}.` });
    }catch{ /* notifications never break the request */ }
    return NextResponse.json({ refund: data }, { status: 201 });
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not request refund'},{status:500}); }
}
