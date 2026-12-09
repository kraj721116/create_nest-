'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react'; import { useRouter } from 'next/navigation'; import { useStore } from '@/store/useStore'; import { enrich } from '@/data/seed'; import { money } from '@/lib/format'; import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { fetchLiveProducts, resolveProduct } from '@/lib/live-products';
import { GSTIN_RE } from '@/lib/kyc';
import type { Product } from '@/lib/types';

// Razorpay Checkout is loaded dynamically only when the public key is set.
declare global { interface Window { Razorpay?: any } }
const RAZORPAY_KEY_ID = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '';
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export default function Checkout(){
  const cart=useStore(s=>s.cart); const clear=useStore(s=>s.clearCart); const addOrder=useStore(s=>s.addOrder); const user=useStore(s=>s.user);
  const [name,setName]=useState(user?.name||''); const [phone,setPhone]=useState(''); const [addr,setAddr]=useState(''); const [city,setCity]=useState(''); const [method,setMethod]=useState<'manual'|'upi'|'card'>('manual'); const [done,setDone]=useState<any>(null); const [paid,setPaid]=useState(false); const [rzpNote,setRzpNote]=useState(''); const [paying,setPaying]=useState(false);
  const [couponCode,setCouponCode]=useState(''); const [coupon,setCoupon]=useState<{code:string;discount:number}|null>(null); const [couponMsg,setCouponMsg]=useState(''); const [applyingCoupon,setApplyingCoupon]=useState(false);
  const [gstin,setGstin]=useState(''); const [gstinMsg,setGstinMsg]=useState('');
  const r=useRouter();
  // Resolve cart lines against the seed catalogue AND live Supabase products,
  // so a real DB product (UUID id) prices and checks out instead of crashing.
  const [live,setLive]=useState<Product[]>([]);
  useEffect(()=>{ fetchLiveProducts().then(setLive).catch(()=>{}); },[]);
  const lines=useMemo(()=>cart.map(l=>({line:l,p:resolveProduct(l.productId,live)})).filter((x):x is {line:{productId:string;qty:number};p:Product}=>Boolean(x.p)).map(({line,p})=>({line,p:enrich(p)})),[cart,live]);
  const total=lines.reduce((a,{p,line})=>a+p.price*line.qty+(p.product_type==='physical'?p.shipping_fee*line.qty:0),0);
  const discountedTotal=Math.max(0, total-(coupon?.discount||0));
  const razorpayAvailable = Boolean(RAZORPAY_KEY_ID);

  async function applyCoupon(){
    const code=couponCode.trim().toUpperCase();
    if(!code) return;
    setApplyingCoupon(true); setCouponMsg('');
    try{
      const res=await fetch('/api/coupons/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code, subtotal: total})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error||'Invalid coupon');
      setCoupon({code:data.code, discount:Number(data.discount)||0}); setCouponMsg('');
    }catch(e:any){ setCoupon(null); setCouponMsg(e.message||'Invalid coupon'); }
    finally{ setApplyingCoupon(false); }
  }

  async function payWithRazorpay(serverOrderId:string, serverTotal:number){
    // Returns true only if the server verified the payment and marked the order paid.
    setPaying(true); setRzpNote('');
    try{
      const coRes = await fetch('/api/payments/razorpay/create-order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:serverOrderId})});
      const co = await coRes.json();
      if(!coRes.ok) throw new Error(co.error||'Could not start Razorpay payment');
      const loaded = await loadRazorpayScript();
      if(!loaded) throw new Error('Could not load Razorpay Checkout — check your connection and try again');
      return await new Promise<boolean>((resolve)=>{
        const rzp = new window.Razorpay({
          key: co.keyId, amount: co.amount, currency: co.currency || 'INR', name: 'CreateNest',
          description: `Order ${serverOrderId}`, order_id: co.orderId,
          prefill: { name, email: user?.email || '', contact: phone },
          theme: { color: '#d94f2e' },
          handler: async (resp:any)=>{
            try{
              const vRes = await fetch('/api/payments/razorpay/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:serverOrderId,razorpay_order_id:resp.razorpay_order_id,razorpay_payment_id:resp.razorpay_payment_id,razorpay_signature:resp.razorpay_signature})});
              const v = await vRes.json();
              if(!vRes.ok) throw new Error(v.error||'Payment verification failed');
              resolve(true);
            }catch(e:any){ setRzpNote(e.message||'Payment verification failed — order stays pending. Do not pay again; contact support with the Razorpay payment id.'); resolve(false); }
          },
          modal: { ondismiss: ()=>{ setRzpNote('Razorpay payment was closed before completing. Your order is still pending — you can pay manually or try again.'); resolve(false); } },
        });
        rzp.on('payment.failed', (resp:any)=>{ setRzpNote(`Razorpay payment failed: ${resp?.error?.description||'unknown error'}. Your order is still pending — you can pay manually.`); });
        rzp.open();
      });
    }catch(e:any){ setRzpNote(e.message||'Razorpay payment could not start — your order is still pending and you can pay manually.'); return false; }
    finally{ setPaying(false); }
  }

  async function placeOrder(e:any){
    e.preventDefault();
    if(!name||!phone||!addr||!city){alert('Please fill name, phone, address and city.');return;}
    const gstinClean = gstin.trim().toUpperCase();
    if(gstinClean && !GSTIN_RE.test(gstinClean)){ setGstinMsg('GSTIN must be a valid 15-character GSTIN (e.g. 27ABCDE1234F1Z5). Leave it empty if you do not need a business invoice.'); return; }
    setGstinMsg('');
    const useRazorpay = razorpayAvailable && method!=='manual';
    const localOrder={id:'CN-'+Math.floor(100000+Math.random()*900000),total:discountedTotal,status:'pending_payment',payment_status:'pending',created_at:new Date().toISOString(),items:lines.map(({p,line})=>({product_id:p.id,product_title:p.title,price:p.price,qty:line.qty,product_type:p.product_type})),address:{name,phone,addr,city},method: useRazorpay?'razorpay':method,coupon_code:coupon?.code||null,discount_amount:coupon?.discount||0};
    // Try to create the real order in Supabase first (needed for Razorpay:
    // the server re-reads the amount from the DB and only marks paid after
    // signature verification). Seed/demo products are not in the DB, so this
    // fails in demo mode — then we keep the existing local-order flow.
    let serverOrderId: string|null=null; let serverTotal:number=total;
    if(isSupabaseConfigured){
      try{
        const sb=createClient(); const { data:{user: sbUser} } = await sb.auth.getUser();
        if(sbUser){
          const res=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:lines.map(({p,line})=>({product_id:p.id,qty:line.qty})),method: useRazorpay?'razorpay':method,coupon_code:coupon?.code||undefined,buyer_gstin:gstinClean||undefined,address:{name,phone,addr,city}})});
          const data=await res.json();
          if(!res.ok){
            const msg=data.error||'Order failed';
            // A minimum-order rejection is a real server rule (not a demo
            // fallback): show it and stop — never create a local order for it.
            if(msg.includes('Minimum order')){ setCoupon(null); setCouponMsg(msg); setRzpNote(msg); return; }
            if(coupon){ setCoupon(null); setCouponMsg(msg); setRzpNote(msg); return; }
          }
          if(res.ok && data?.order?.id){ serverOrderId=data.order.id; serverTotal=Number(data.order.total)||discountedTotal; }
        }
      }catch{ /* fall through to local order */ }
    }
    // The server is authoritative for the total (min order, free delivery,
    // coupon): when a server order exists, its total is the price paid.
    if(serverOrderId) localOrder.total=serverTotal;
    addOrder({...localOrder, server_order_id: serverOrderId}); clear();
    if(serverOrderId && useRazorpay){
      const okPaid = await payWithRazorpay(serverOrderId, serverTotal);
      if(okPaid){ setPaid(true); setDone({...localOrder, server_order_id: serverOrderId, status:'paid', payment_status:'paid'}); return; }
      // Payment failed / dismissed / unverified: order stays pending_payment.
      setDone({...localOrder, server_order_id: serverOrderId});
      return;
    }
    if(useRazorpay && !serverOrderId){
      setRzpNote('Online payment needs a signed-in account and real store products — this order was saved as pending. Sign in and use a listed product, or pay manually and an admin will verify it.');
    }
    setDone(localOrder);
  }

  if(done) return <main className="p-6 text-center"><p className="text-4xl">{paid?'✅':'⏳'}</p><h1 className="font-bold text-xl mt-2">{paid?'Payment successful — order paid':'Order placed — payment pending'}</h1><p className="text-sm text-gray-600 mt-2">Order <b>{done.id}</b> · {money(done.total)}{done.coupon_code && <span><br/>Coupon {done.coupon_code} — you saved {money(done.discount_amount||0)}</span>}<br/>Status: <b>{paid?'Paid':'Pending verification'}</b>. {paid?'Your digital downloads are now unlocked.':'Your order will be marked Paid only after payment is verified. Digital downloads unlock then.'}</p>{rzpNote && <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3 mt-3">{rzpNote}</p>}{!paid && <p className="text-sm text-gray-600 mt-3">Paid manually (UPI / bank transfer)? Share your payment proof and an admin will verify it — or try Razorpay again from My orders.</p>}<Link href="/orders" className="inline-block bg-nest-600 text-white px-5 py-3 rounded-full font-semibold mt-4">View my orders</Link></main>;
  if(!lines.length) return <main className="p-6 text-center">Your cart is empty. <a href="/marketplace" className="text-nest-600">Shop →</a></main>;
  return <main className="px-4 pt-4 lg:pt-8 lg:max-w-2xl lg:mx-auto"><h1 className="font-bold text-xl lg:text-2xl">Checkout</h1>
    <form className="space-y-3 mt-4" onSubmit={placeOrder}>
      <label className="block text-sm font-medium">Full name<input required value={name} onChange={e=>setName(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
      <label className="block text-sm font-medium">Phone<input required value={phone} onChange={e=>setPhone(e.target.value)} inputMode="tel" className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
      <label className="block text-sm font-medium">Delivery address<textarea required value={addr} onChange={e=>setAddr(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white" rows={2}/></label>
      <label className="block text-sm font-medium">City<input required value={city} onChange={e=>setCity(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
      <label className="block text-sm font-medium">GSTIN — for a business invoice <span className="text-gray-400 font-normal">(optional)</span><input value={gstin} onChange={e=>setGstin(e.target.value.toUpperCase())} placeholder="15-character GSTIN, e.g. 27ABCDE1234F1Z5" maxLength={15} inputMode="text" autoCapitalize="characters" className="w-full border rounded-xl px-3 py-3 mt-1 bg-white uppercase"/>{gstinMsg && <span className="text-red-600 text-xs font-normal">{gstinMsg}</span>}<span className="text-xs text-gray-400 font-normal">Leave empty if you do not need a GST invoice. Your GSTIN is shown only on your own invoice.</span></label>
      <fieldset><legend className="text-sm font-medium">Payment method</legend><div className="space-y-2 mt-2">{([['manual','Manual payment — pay & upload proof (verified by admin)'],['upi','UPI'+(razorpayAvailable?' (via Razorpay)':'')],['card','Card'+(razorpayAvailable?' (via Razorpay)':'')]] as const).map(([v,l])=><label key={v} className="flex gap-2 bg-white border rounded-xl p-3 text-sm"><input type="radio" name="m" checked={method===v} onChange={()=>setMethod(v)}/>{l}</label>)}</div></fieldset>
      {razorpayAvailable && method!=='manual' && <p className="text-xs text-gray-500">You will pay securely with Razorpay (UPI / card / netbanking). The order is marked Paid only after Razorpay confirms the payment on our server.</p>}
      {!razorpayAvailable && <p className="text-xs text-gray-500">Online payment is not configured yet — manual payment will be used.</p>}
      {rzpNote && <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">{rzpNote}</p>}
      <div className="bg-white border rounded-xl p-3 text-sm">
        <p className="font-medium">Coupon code</p>
        <div className="flex gap-2 mt-2">
          <input value={couponCode} onChange={e=>setCouponCode(e.target.value.toUpperCase())} placeholder="e.g. WELCOME10" aria-label="Coupon code" className="flex-1 border rounded-full px-3 py-2 text-sm min-w-0 uppercase" />
          <button type="button" disabled={applyingCoupon||!couponCode.trim()} onClick={applyCoupon} className="bg-nest-900 text-white text-xs px-4 py-2 rounded-full shrink-0 disabled:opacity-60">{applyingCoupon?'Checking…':'Apply'}</button>
        </div>
        {coupon && <p className="text-green-700 mt-2">✓ {coupon.code} applied — you save {money(coupon.discount)} <button type="button" onClick={()=>{setCoupon(null);setCouponCode('');}} className="underline ml-1">Remove</button></p>}
        {couponMsg && !coupon && <p className="text-red-600 mt-2">{couponMsg}</p>}
        <p className="text-[11px] text-gray-400 mt-1">The discount is calculated on our server — the price you see is the price you pay.</p>
      </div>
      <div className="bg-white border rounded-xl p-3 text-sm space-y-1">
        <div className="flex justify-between"><span>Subtotal</span><span>{money(total)}</span></div>
        {coupon && <div className="flex justify-between text-green-700"><span>Coupon {coupon.code}</span><span>− {money(coupon.discount)}</span></div>}
        <div className="flex justify-between font-bold"><span>Total to pay</span><span>{money(discountedTotal)}</span></div>
      </div>
      {cart.length>lines.length && <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">Some cart items could not be loaded — they may be live listings still loading. Wait a moment or reload before placing your order.</p>}
      <button disabled={paying} className="btn-glossy w-full text-white font-semibold py-4 rounded-full disabled:opacity-60">{paying?'Opening Razorpay…':`Place order · ${money(discountedTotal)}`}</button>
      <p className="text-[11px] text-gray-400 text-center">With Supabase connected, POST /api/orders creates the order + payment row in Postgres. Razorpay orders are created server-side from the DB amount and verified by signature — never marked paid from the client.</p>
    </form></main>;
}
