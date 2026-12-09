import { NextResponse } from 'next/server';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createNotification, sendOrderEmail, shortOrderId } from '@/lib/notify';

// Seller order statuses — forward-only. 'paid' is payment-only (never set here),
// 'cancelled'/'refunded' are admin-only.
const FORWARD = ['pending_payment','paid','processing','shipped','delivered'];
const TRACKING_RE = /^[A-Za-z0-9-]{3,50}$/;

async function getShop(admin: any, userId: string){
  const { data: shop } = await admin.from('shops').select('*').eq('owner_id',userId).single();
  return shop;
}

// GET /api/seller/orders — the signed-in seller's shop orders, newest first,
// with buyer email, items, totals and the shipment (tracking) row if any.
export async function GET(){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const shop = await getShop(admin, user.id);
    if(!shop) return NextResponse.json({orders:[]});
    const { data: items } = await admin.from('order_items').select('order_id,product_title,price,qty,product_type').eq('shop_id',shop.id);
    const orderIds = [...new Set((items||[]).map((i:any)=>i.order_id))];
    if(!orderIds.length) return NextResponse.json({orders:[]});
    const { data: orders, error } = await admin.from('orders').select('*').in('id',orderIds).order('created_at',{ascending:false});
    if(error) throw error;
    const buyerIds = [...new Set((orders||[]).map((o:any)=>o.buyer_id))];
    let emailById: Record<string,string> = {};
    if(buyerIds.length){
      const { data: profiles } = await admin.from('profiles').select('id,email').in('id',buyerIds);
      for(const p of (profiles||[])) emailById[p.id]=p.email;
    }
    const { data: shipments } = await admin.from('shipments').select('*').in('order_id',orderIds);
    const shipByOrder: Record<string,any> = {};
    for(const s of (shipments||[])) shipByOrder[s.order_id]=s;
    const itemsByOrder: Record<string,any[]> = {};
    for(const i of (items||[])){ (itemsByOrder[i.order_id]=itemsByOrder[i.order_id]||[]).push(i); }
    return NextResponse.json({ orders: (orders||[]).map((o:any)=>({
      ...o,
      buyer_email: emailById[o.buyer_id] ?? null,
      items: itemsByOrder[o.id]||[],
      shipment: shipByOrder[o.id] || null,
    })) });
  }catch(e:any){ return NextResponse.json({error:e.message||'Failed to load orders'},{status:500}); }
}

// PATCH {order_id, tracking_number?, courier_name?, status?} — seller-only.
// Sets/updates the shipment row (upsert) and moves the order status forward.
// Setting a tracking number on a paid/processing order auto-marks it shipped.
// Status can never move backwards, never to 'paid' (payment-only) and never to
// 'cancelled'/'refunded' (admin-only).
export async function PATCH(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const profile = await getCurrentProfile();
    if(!profile) return NextResponse.json({error:'Profile not found'},{status:400});
    if(profile.is_suspended) return NextResponse.json({error:'Account suspended'},{status:403});
    const body = await req.json();
    const order_id = String(body.order_id||'');
    if(!order_id) return NextResponse.json({error:'order_id required'},{status:400});
    const hasTracking = body.tracking_number !== undefined && body.tracking_number !== null && String(body.tracking_number).trim() !== '';
    const tracking = hasTracking ? String(body.tracking_number).trim() : null;
    if(hasTracking && !TRACKING_RE.test(tracking!)) return NextResponse.json({error:'Tracking number must be 3–50 characters, letters, digits and hyphens only (no spaces).'},{status:400});
    const hasCourier = body.courier_name !== undefined && body.courier_name !== null && String(body.courier_name).trim() !== '';
    const courier = hasCourier ? String(body.courier_name).trim() : null;
    if(courier !== null && courier.length > 60) return NextResponse.json({error:'Courier name must be 60 characters or fewer.'},{status:400});
    const requestedStatus = body.status !== undefined && body.status !== null && String(body.status).trim() !== '' ? String(body.status).trim() : null;
    if(requestedStatus === 'paid') return NextResponse.json({error:"'paid' is set only by a verified payment — sellers cannot mark an order paid."},{status:400});
    if(requestedStatus === 'cancelled' || requestedStatus === 'refunded') return NextResponse.json({error:'Only the admin can cancel or refund an order.'},{status:400});
    if(requestedStatus !== null && !FORWARD.includes(requestedStatus)) return NextResponse.json({error:`Invalid status. Allowed: ${FORWARD.join(', ')}`},{status:400});
    if(!hasTracking && !hasCourier && requestedStatus === null) return NextResponse.json({error:'Nothing to update — give a tracking number, courier or status.'},{status:400});

    const admin = createAdminClient();
    const shop = await getShop(admin, user.id);
    if(!shop) return NextResponse.json({error:'No shop yet'},{status:400});
    // Ownership: the order must contain at least one item from this seller's shop.
    const { data: ownItems } = await admin.from('order_items').select('id').eq('order_id',order_id).eq('shop_id',shop.id).limit(1);
    if(!ownItems || !ownItems.length) return NextResponse.json({error:'This order is not from your shop.'},{status:403});
    const { data: order, error: oErr } = await admin.from('orders').select('*').eq('id',order_id).single();
    if(oErr || !order) return NextResponse.json({error:'Order not found'},{status:404});

    // Resolve the new order status (forward-only).
    let newStatus: string | null = null;
    if(requestedStatus !== null){
      if(FORWARD.indexOf(requestedStatus) <= FORWARD.indexOf(order.status)) return NextResponse.json({error:`Order status cannot move backwards (currently ${order.status}).`},{status:400});
      newStatus = requestedStatus;
    }
    if(hasTracking && ['paid','processing'].includes(order.status)){
      // Tracking added on a paid/processing order = it has shipped.
      if(newStatus === null || newStatus === 'processing') newStatus = 'shipped';
      if(newStatus === 'paid') newStatus = 'shipped';
    }
    if(newStatus === 'pending_payment') return NextResponse.json({error:'Order status cannot move backwards.'},{status:400});
    if(hasTracking && order.status === 'pending_payment') return NextResponse.json({error:'This order is not paid yet — add tracking only after the payment is verified.'},{status:400});
    if(newStatus !== null && FORWARD.indexOf(newStatus) <= FORWARD.indexOf(order.status)) return NextResponse.json({error:`Order status cannot move backwards (currently ${order.status}).`},{status:400});

    // Upsert the shipment row for this order.
    const { data: existingShip } = await admin.from('shipments').select('*').eq('order_id',order_id).single();
    const shipStatus = newStatus === 'delivered' ? 'delivered' : (newStatus === 'shipped' ? 'shipped' : (existingShip?.status || 'processing'));
    const shipPatch: Record<string,any> = {
      tracking_number: tracking !== null ? tracking : (existingShip?.tracking_number ?? null),
      carrier: courier !== null ? courier : (existingShip?.carrier ?? null),
      status: shipStatus,
    };
    if(newStatus === 'shipped' && !existingShip?.shipped_at) shipPatch.shipped_at = new Date().toISOString();
    if(newStatus === 'delivered' && !existingShip?.delivered_at) shipPatch.delivered_at = new Date().toISOString();
    let shipment = existingShip;
    if(existingShip){
      const { data, error } = await admin.from('shipments').update(shipPatch).eq('id',existingShip.id).select().single();
      if(error) throw error;
      shipment = data;
    }else{
      const { data, error } = await admin.from('shipments').insert({ order_id, ...shipPatch }).select().single();
      if(error) throw error;
      shipment = data;
    }

    let updatedOrder = order;
    if(newStatus !== null){
      const { data, error } = await admin.from('orders').update({ status: newStatus }).eq('id',order_id).select().single();
      if(error) throw error;
      updatedOrder = data;
    }
    // Notification (after success only): buyer gets order_shipped / order_delivered
    // + email when configured. Only on a real status move — a tracking-number
    // edit that does not change the status sends nothing new.
    if(newStatus === 'shipped' || newStatus === 'delivered'){
      try{
        const ref = shortOrderId(order_id);
        const isShipped = newStatus === 'shipped';
        await createNotification(admin, { userId: order.buyer_id, type: isShipped ? 'order_shipped' : 'order_delivered', orderId: order_id, title: isShipped ? 'Your order has shipped' : 'Your order was delivered', body: isShipped ? `Order #${ref} is on its way${tracking ? ` — tracking ${tracking}${courier ? ` via ${courier}` : ''}.` : '.'}` : `Order #${ref} has been delivered. Enjoy!` });
        const { data: buyerProfile } = await admin.from('profiles').select('email').eq('id',order.buyer_id).single();
        if(buyerProfile?.email) await sendOrderEmail({ to: buyerProfile.email, subject: isShipped ? `Your order has shipped — CreateNest #${ref}` : `Your order was delivered — CreateNest #${ref}`, text: isShipped ? `Hi,\n\nYour order #${ref} has shipped${tracking ? ` — tracking number ${tracking}${courier ? ` via ${courier}` : ''}.` : '.'}\n\nYou can follow it in the app under Tracking.\n\n— CreateNest` : `Hi,\n\nYour order #${ref} has been delivered. Enjoy!\n\n— CreateNest` });
      }catch{ /* notifications never break the update */ }
    }
    return NextResponse.json({ order: updatedOrder, shipment });
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not update order'},{status:500}); }
}
