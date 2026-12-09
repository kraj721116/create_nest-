import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createNotification, shortOrderId } from '@/lib/notify';

const ORDER_STATUSES = ['pending_payment','paid','processing','shipped','delivered','cancelled','refunded'];
const PAYMENT_STATUSES = ['pending','paid','rejected','refunded'];

// GET /api/admin/orders — admin-only. All orders newest-first with buyer email + item count.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const { data: orders, error } = await admin.from('orders').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    const rows = orders||[];
    const buyerIds = [...new Set(rows.map((o:any)=>o.buyer_id))];
    let emailById: Record<string,string> = {};
    if(buyerIds.length){
      const { data: profiles } = await admin.from('profiles').select('id,email').in('id',buyerIds);
      for(const p of (profiles||[])) emailById[p.id]=p.email;
    }
    const { data: items } = await admin.from('order_items').select('order_id');
    const itemCount: Record<string,number> = {};
    for(const i of (items||[])) itemCount[i.order_id]=(itemCount[i.order_id]||0)+1;
    return NextResponse.json({ orders: rows.map((o:any)=>({ ...o, buyer_email: emailById[o.buyer_id] ?? null, item_count: itemCount[o.id]||0 })) });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// PATCH {order_id, status?, payment_status?} — admin-only order status change.
// NEVER mark an order paid without a verified payment: setting payment_status='paid'
// (or status='paid') is rejected unless a payments row for the order is already
// status='paid' (verified via Razorpay or admin payment verification).
export async function PATCH(req: Request){
  try{
    await requireRole('admin');
    const { order_id, status, payment_status } = await req.json();
    if(!order_id) return NextResponse.json({error:'order_id required'},{status:400});
    if(status !== undefined && !ORDER_STATUSES.includes(status)) return NextResponse.json({error:`Invalid status. Allowed: ${ORDER_STATUSES.join(', ')}`},{status:400});
    if(payment_status !== undefined && !PAYMENT_STATUSES.includes(payment_status)) return NextResponse.json({error:`Invalid payment_status. Allowed: ${PAYMENT_STATUSES.join(', ')}`},{status:400});
    const patch: Record<string,string> = {};
    if(status !== undefined) patch.status = status;
    if(payment_status !== undefined) patch.payment_status = payment_status;
    if(!Object.keys(patch).length) return NextResponse.json({error:'Nothing to update'},{status:400});
    const admin = createAdminClient();
    if(patch.payment_status === 'paid' || patch.status === 'paid'){
      const { data: paid } = await admin.from('payments').select('id').eq('order_id',order_id).eq('status','paid').limit(1);
      if(!paid || !paid.length) return NextResponse.json({error:'Cannot mark paid: no verified payment exists for this order. Verify the payment first (Payments tab) or wait for Razorpay verification.'},{status:400});
    }
    const { data, error } = await admin.from('orders').update(patch).eq('id',order_id).select().single();
    if(error) throw error;
    // Notification (after success only): buyer is told when the admin moves the
    // order to shipped / delivered / cancelled. In-app only here.
    if(patch.status === 'shipped' || patch.status === 'delivered' || patch.status === 'cancelled'){
      try{
        const ref = shortOrderId(order_id);
        const type = patch.status === 'shipped' ? 'order_shipped' : patch.status === 'delivered' ? 'order_delivered' : 'order_cancelled';
        const title = patch.status === 'shipped' ? 'Your order has shipped' : patch.status === 'delivered' ? 'Your order was delivered' : 'Your order was cancelled';
        const body = patch.status === 'shipped' ? `Order #${ref} has shipped.` : patch.status === 'delivered' ? `Order #${ref} has been delivered. Enjoy!` : `Order #${ref} was cancelled. If you paid, please contact support about a refund.`;
        await createNotification(admin, { userId: data.buyer_id, type, orderId: order_id, title, body });
      }catch{ /* notifications never break the update */ }
    }
    return NextResponse.json({ order: data });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
