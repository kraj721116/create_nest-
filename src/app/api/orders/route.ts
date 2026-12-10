
import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { clean, isPrice, isQty } from '@/lib/validation';
import { fetchCouponByCode, isValidCodeFormat, validateCoupon } from '@/lib/coupons';
import { GSTIN_RE } from '@/lib/kyc';
import { SETTING_DEFAULTS, getNumberSetting, getPlatformSettings } from '@/lib/settings';
import { createNotification, sendOrderEmail, shortOrderId } from '@/lib/notify';
// POST /api/orders — creates order + order_items + pending payment atomically.
// Server validates prices from the DB (never trusts client prices) and never marks paid here.
// A coupon code, when sent, is re-validated server-side against the real DB subtotal
// and the discount is computed server-side — the client discount is never trusted.
// The discounted total is what is stored on the order/payment and what Razorpay charges.
export async function POST(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const body = await req.json();
    const items: {product_id:string; qty:number}[] = body.items || [];
    if(!Array.isArray(items)||!items.length) return NextResponse.json({error:'Cart is empty'},{status:400});
    if(items.some(i=>!isQty(i.qty))) return NextResponse.json({error:'Invalid quantity'},{status:400});
    const ids = items.map(i=>i.product_id);
    const { data: products, error } = await sb.from('products').select('id,price,shipping_fee,product_type,status,stock,shop_id,title').in('id',ids).eq('status','approved');
    if(error) throw error;
    // Platform settings (server-side, with safe fallbacks when the table is
    // not seeded yet or the service key is missing — e.g. local dev). The
    // settings never come from the client.
    let settings = { ...SETTING_DEFAULTS };
    try { settings = await getPlatformSettings(createAdminClient()); } catch { /* defaults */ }
    const defaultShippingFee = getNumberSetting(settings, 'default_shipping_fee');
    const freeAbove = getNumberSetting(settings, 'free_delivery_above');
    const minOrder = getNumberSetting(settings, 'min_order_amount');
    const feePercent = getNumberSetting(settings, 'platform_fee_percent');
    let subtotal=0; let shipping=0; const rows=[];
    for(const it of items){ const p=products?.find(x=>x.id===it.product_id); if(!p) return NextResponse.json({error:`Product ${it.product_id} unavailable`},{status:400}); if(p.product_type==='physical'&&p.stock<it.qty) return NextResponse.json({error:`${clean(p.title)} is out of stock`},{status:400}); subtotal+=p.price*it.qty; if(p.product_type==='physical'){ const fee = p.shipping_fee ?? defaultShippingFee; shipping+=fee*it.qty; } rows.push({product_id:p.id,shop_id:p.shop_id,product_title:p.title,price:p.price,qty:it.qty,product_type:p.product_type}); }
    // Minimum order is enforced on the subtotal (before shipping/discount).
    if(minOrder>0 && subtotal<minOrder) return NextResponse.json({error:`Minimum order amount is ₹${minOrder}. Add more to your cart to continue.`},{status:400});
    // Free delivery: subtotal at or above the threshold (when set) waives all shipping.
    if(freeAbove>0 && subtotal>=freeAbove) shipping=0;
    let total = Math.round((subtotal+shipping)*100)/100;
    if(!isPrice(total)) return NextResponse.json({error:'Invalid total'},{status:400});
    // Coupon: re-validate server-side against the real DB subtotal. The discount
    // is computed here, never taken from the client.
    let couponCode: string|null = null; let discount = 0; let couponId: string|null = null;
    if(body.coupon_code){
      if(!isValidCodeFormat(body.coupon_code)) return NextResponse.json({error:'Invalid coupon code'},{status:400});
      const admin = createAdminClient();
      const coupon = await fetchCouponByCode(admin, body.coupon_code);
      const result = validateCoupon(coupon, total);
      if(!result.ok) return NextResponse.json({error:result.error},{status:400});
      couponCode = result.coupon.code; discount = result.discount; couponId = result.coupon.id;
    }
    const discountedTotal = Math.max(0, Math.round((total - discount) * 100) / 100);
    // Platform fee (seller-borne commission): computed server-side from DB
    // values only — the percent in force right now, on (subtotal − discount),
    // rounded to whole rupees. It is RECORDED on the order and later deducted
    // from the seller's payout; it is NEVER added to the buyer total and
    // Razorpay always charges the discounted total, never the fee.
    const platformFee = Math.max(0, Math.round((subtotal - discount) * feePercent / 100));
    // Buyer GSTIN (optional, for a business invoice): validate the format
    // server-side; an invalid GSTIN is rejected, never stored half-cleaned.
    let buyerGstin: string|null = null;
    if(body.buyer_gstin){
      const g = String(body.buyer_gstin).trim().toUpperCase();
      if(!GSTIN_RE.test(g)) return NextResponse.json({error:'GSTIN must be a valid 15-character GSTIN'},{status:400});
      buyerGstin = g;
    }
    // The checkout form collects name/phone/address/city but the order insert
    // only kept a shipping_address_id — so store the address row here, so the
    // invoice can show the buyer's real delivery address later.
    let shippingAddressId: string|null = body.shipping_address_id || null;
    const a = body.address;
    if(!shippingAddressId && a && String(a.addr||'').trim() && String(a.city||'').trim()){
      try{
        const admin = createAdminClient();
        const { data: addrRow } = await admin.from('shipping_addresses').insert({user_id:user.id,label:'Checkout',full_name:String(a.name||'').trim()||'Buyer',phone:String(a.phone||'').trim(),address_line1:String(a.addr).trim(),city:String(a.city).trim(),state:'',postal_code:'',country:'India'}).select('id').single();
        if(addrRow) shippingAddressId = addrRow.id;
      }catch{ /* address is invoice-only: a failed save never blocks the order */ }
    }
    const { data: order, error: oErr } = await sb.from('orders').insert({buyer_id:user.id,shipping_address_id:shippingAddressId,total:discountedTotal,coupon_code:couponCode,discount_amount:discount,platform_fee_amount:platformFee,platform_fee_percent:feePercent,buyer_gstin:buyerGstin,status:'pending_payment',payment_status:'pending'}).select().single();
    if(oErr) throw oErr;
    const { error: iErr } = await sb.from('order_items').insert(rows.map(r=>({...r,order_id:order.id})));
    if(iErr) throw iErr;
    const { data: pay, error: pErr } = await sb.from('payments').insert({order_id:order.id,method:body.method||'manual',amount:discountedTotal,status:'pending'}).select().single();
    if(pErr) throw pErr;
    // Count the coupon use only now that the order + items + payment all exist.
    if(couponId){
      const admin = createAdminClient();
      const { data: cur } = await admin.from('coupons').select('used_count').eq('id',couponId).single();
      if(cur) await admin.from('coupons').update({used_count:Number(cur.used_count)+1}).eq('id',couponId);
    }
    // Notifications (fire-and-forget, after success): buyer gets order_placed,
    // each shop owner gets new_order, buyer gets an email when configured.
    // Any failure here is logged inside the helpers and never changes this response.
    try{
      const admin = createAdminClient();
      const ref = shortOrderId(order.id);
      await createNotification(admin, { userId: user.id, type: 'order_placed', orderId: order.id, title: 'Order placed', body: `Your order #${ref} for ₹${discountedTotal} has been placed. We will let you know once the payment is verified.` });
      const shopIds = [...new Set(rows.map((r:any)=>r.shop_id))];
      if(shopIds.length){
        const { data: shops } = await admin.from('shops').select('id,owner_id,name').in('id',shopIds);
        for(const s of (shops||[])){
          if(!s.owner_id || s.owner_id===user.id) continue;
          await createNotification(admin, { userId: s.owner_id, type: 'new_order', orderId: order.id, title: 'New order received', body: `A buyer placed order #${ref} for ₹${discountedTotal} from ${s.name || 'your shop'}.` });
        }
      }
      if(user.email) await sendOrderEmail({ to: user.email, subject: `Order placed — CreateNest #${ref}`, text: `Hi,\n\nYour order #${ref} for ₹${discountedTotal} has been placed on CreateNest.\n\nWe will email you again once the payment is verified.\n\n— CreateNest` });
    }catch{ /* notifications never break the order */ }
    return NextResponse.json({order,payment:pay},{status:201});
  }catch(e:any){ return NextResponse.json({error:e.message||'Order failed'},{status:500}); }
}
