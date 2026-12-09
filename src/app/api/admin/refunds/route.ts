import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createNotification, shortOrderId } from '@/lib/notify';

// GET /api/admin/refunds — admin-only. All refund requests, newest first, with
// order total/status and buyer email.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const { data: rows, error } = await admin.from('refunds').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    const list = rows||[];
    const orderIds = [...new Set(list.map((r:any)=>r.order_id))];
    const buyerIds = [...new Set(list.map((r:any)=>r.buyer_id))];
    let orderById: Record<string,any> = {};
    let emailById: Record<string,string> = {};
    if(orderIds.length){
      const { data: orders } = await admin.from('orders').select('id,total,status,payment_status').in('id',orderIds);
      for(const o of (orders||[])) orderById[o.id]=o;
    }
    if(buyerIds.length){
      const { data: profiles } = await admin.from('profiles').select('id,email').in('id',buyerIds);
      for(const p of (profiles||[])) emailById[p.id]=p.email;
    }
    return NextResponse.json({ refunds: list.map((r:any)=>({ ...r, order: orderById[r.order_id] ?? null, buyer_email: emailById[r.buyer_id] ?? null })) });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// POST {refund_id, action:'approved'|'rejected'|'refunded', admin_note?}
// - approved: request accepted, order untouched (money not moved yet).
// - rejected: needs a note (shown to the buyer).
// - refunded: only for a paid order. The admin must first refund the money in the
//   Razorpay dashboard; this records it here and flips the order to refunded.
// No money is ever moved by this route.
export async function POST(req: Request){
  try{
    await requireRole('admin');
    const { refund_id, action, admin_note } = await req.json();
    if(!refund_id) return NextResponse.json({error:'refund_id required'},{status:400});
    if(!['approved','rejected','refunded'].includes(action)) return NextResponse.json({error:"action must be 'approved', 'rejected' or 'refunded'"},{status:400});
    if(action==='rejected' && !String(admin_note||'').trim()) return NextResponse.json({error:'A short reason is required to reject a refund'},{status:400});
    const admin = createAdminClient();
    const { data: refund, error: rErr } = await admin.from('refunds').select('*').eq('id',refund_id).single();
    if(rErr || !refund) return NextResponse.json({error:'Refund request not found'},{status:404});
    if(refund.status === 'refunded') return NextResponse.json({error:'This refund is already completed'},{status:400});
    if(action==='refunded'){
      const { data: order } = await admin.from('orders').select('id,status,payment_status').eq('id',refund.order_id).single();
      if(!order || order.payment_status !== 'paid') return NextResponse.json({error:'Cannot mark refunded: the order was not paid. Refund the payment in the Razorpay dashboard first, and only mark refunded once the money has actually been returned.'},{status:400});
      const { error: oErr } = await admin.from('orders').update({ status:'refunded', payment_status:'refunded' }).eq('id',refund.order_id);
      if(oErr) throw oErr;
      const { error: pErr } = await admin.from('payments').update({ status:'refunded' }).eq('order_id',refund.order_id).eq('status','paid');
      if(pErr) throw pErr;
    }
    const { error } = await admin.from('refunds').update({ status: action, admin_note: String(admin_note||'').trim() || null }).eq('id',refund_id);
    if(error) throw error;
    // Notification (after success only): the buyer is told the outcome.
    // In-app only here; the money itself is never moved by this route.
    try{
      const ref = shortOrderId(refund.order_id);
      const type = action === 'approved' ? 'refund_approved' : action === 'rejected' ? 'refund_rejected' : 'refund_refunded';
      const title = action === 'approved' ? 'Refund approved' : action === 'rejected' ? 'Refund rejected' : 'Refund completed';
      const note = String(admin_note||'').trim();
      const body = action === 'approved'
        ? `Your refund of ₹${refund.amount} for order #${ref} was approved. The money will be returned to your original payment method.`
        : action === 'rejected'
          ? `Your refund request for order #${ref} was rejected.${note ? ` Reason: ${note}` : ''}`
          : `Your refund of ₹${refund.amount} for order #${ref} is complete — the money has been returned.`;
      await createNotification(admin, { userId: refund.buyer_id, type, orderId: refund.order_id, title, body });
    }catch{ /* notifications never break the decision */ }
    return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
