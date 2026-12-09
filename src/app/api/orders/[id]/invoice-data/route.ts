import { NextResponse } from 'next/server';
import { createServerSupabase, requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/orders/[id]/invoice-data — invoice payload for one order.
// Only the order's buyer, a seller of a shop on that order, or an admin may
// read it, and only once the order is PAID. The invoice number is generated
// server-side (CN-INV-<year>-<sequence>) the first time it is requested for
// a paid order and then persisted — never for an unpaid order, never random.
// All money comes from the stored order rows (items + order total); prices
// are never re-read from product listings. No tax amount is computed here.
export async function GET(_req: Request, { params }: { params: { id: string } }){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const { data: order, error } = await admin.from('orders').select('*').eq('id',params.id).single();
    if(error || !order) return NextResponse.json({error:'Order not found'},{status:404});
    const { data: items } = await admin.from('order_items').select('*').eq('order_id',order.id).order('created_at');
    const rows = items || [];
    const shopIds = [...new Set(rows.map((r:any)=>r.shop_id).filter(Boolean))];
    let isSeller = false;
    if(shopIds.length){
      const { data: shops } = await admin.from('shops').select('id,owner_id,name').in('id',shopIds);
      isSeller = (shops||[]).some((s:any)=>s.owner_id===user.id);
    }
    let isAdmin = false;
    try{ const p = await requireRole('admin'); isAdmin = !!p; }catch{ isAdmin = false; }
    if(order.buyer_id!==user.id && !isSeller && !isAdmin) return NextResponse.json({error:'Not allowed'},{status:403});
    if(order.payment_status!=='paid') return NextResponse.json({error:'Invoice is available after payment is verified'},{status:400});
    // Generate + persist the invoice number exactly once (paid orders only).
    let invoiceNumber = order.invoice_number as string|null;
    if(!invoiceNumber){
      const { data: num, error: numErr } = await admin.rpc('next_invoice_number');
      if(numErr) throw numErr;
      const { data: updated } = await admin.from('orders').update({invoice_number:num}).eq('id',order.id).is('invoice_number',null).select('invoice_number').single();
      invoiceNumber = updated?.invoice_number || null;
      if(!invoiceNumber){
        const { data: again } = await admin.from('orders').select('invoice_number').eq('id',order.id).single();
        invoiceNumber = again?.invoice_number || num;
      }
    }
    const { data: buyer } = await admin.from('profiles').select('id,email,full_name').eq('id',order.buyer_id).single();
    let shippingAddress = null;
    if(order.shipping_address_id){
      const { data: sa } = await admin.from('shipping_addresses').select('*').eq('id',order.shipping_address_id).single();
      shippingAddress = sa || null;
    }
    // Seller = the shop of the first item (the primary seller for this order).
    const primaryShopId = rows[0]?.shop_id || null;
    let shop = null; let sellerGstin: string|null = null;
    if(primaryShopId){
      const { data: s } = await admin.from('shops').select('id,owner_id,name').eq('id',primaryShopId).single();
      shop = s || null;
      if(shop){
        const { data: kyc } = await admin.from('seller_kyc').select('gstin').eq('user_id',shop.owner_id).single();
        sellerGstin = kyc?.gstin || null;
      }
    }
    const { data: pay } = await admin.from('payments').select('method,provider').eq('order_id',order.id).order('created_at').limit(1).single();
    const subtotal = Math.round(rows.reduce((a:number,r:any)=>a + Number(r.price)*Number(r.qty),0)*100)/100;
    const discount = Number(order.discount_amount)||0;
    // Shipping is derived from stored values only: total = subtotal + shipping - discount.
    const shipping = Math.max(0, Math.round((Number(order.total) - subtotal + discount)*100)/100);
    return NextResponse.json({ invoice: {
      invoice_number: invoiceNumber, order_id: order.id, order_date: order.created_at,
      buyer: { name: buyer?.full_name || '', email: buyer?.email || '', gstin: order.buyer_gstin || null },
      shipping_address: shippingAddress ? { full_name: shippingAddress.full_name, phone: shippingAddress.phone, address_line1: shippingAddress.address_line1, city: shippingAddress.city, state: shippingAddress.state, postal_code: shippingAddress.postal_code, country: shippingAddress.country } : null,
      seller: shop ? { name: shop.name, gstin: sellerGstin } : null,
      multi_shop: shopIds.length > 1,
      items: rows.map((r:any)=>({ product_title: r.product_title, qty: Number(r.qty), price: Number(r.price), line_total: Math.round(Number(r.price)*Number(r.qty)*100)/100, product_type: r.product_type })),
      subtotal, discount, coupon_code: order.coupon_code || null, shipping, total: Number(order.total),
      payment_method: pay?.method || 'manual', payment_provider: pay?.provider || null,
    }});
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not load invoice'},{status:500}); }
}
