'use client';
import { useEffect, useState } from 'react'; import { money } from '@/lib/format';
type AdminProduct = { id:string; title:string; price:number; product_type:string; status:string; shops?:{name:string}|null };
type AdminShop = { id:string; owner_id:string; name:string; rating:number; sales:number; is_approved:boolean };
type KycRecord = { id:string; user_id:string; shop_id:string|null; shop_name:string|null; email:string|null; bank_account_holder:string; bank_name:string; account_number:string; ifsc:string; branch:string|null; pan_number:string; aadhaar_number:string; gstin:string|null; status:string; admin_note:string|null; created_at:string; pan_document:boolean; aadhaar_document:boolean };
type AdminPayment = { id:string; order_id:string; method:string; provider:string|null; amount:number; status:string };
type Stats = { users:number; sellers:number; liveProducts:number; sales:number; pendingProducts:number; pendingShops:number; pendingPayments:number; refundedOrders:number };
type Category = { id:string; name:string; slug:string; icon:string; product_count:number };
type AdminOrder = { id:string; buyer_id:string; buyer_email:string|null; total:number; status:string; payment_status:string; item_count:number; created_at:string };
type Refund = { id:string; order_id:string; buyer_id:string; buyer_email:string|null; amount:number; reason:string; status:string; admin_note:string|null; created_at:string; order?:{total:number;status:string;payment_status:string}|null };
type Report = { totals:{totalRevenue:number;orderCount:number;paidOrderCount:number;refundedAmount:number;refundedOrderCount:number}; daily:{date:string;revenue:number;orders:number}[]; topProducts:{title:string;revenue:number;qty:number}[]; topShops:{shop_id:string;shop_name:string;revenue:number}[] };
type AdminUser = { id:string; email:string; full_name:string|null; role:string; is_suspended:boolean; created_at:string };
type Coupon = { id:string; code:string; discount_type:string; discount_value:number; min_order_amount:number; max_discount_amount:number|null; usage_limit:number|null; used_count:number; valid_from:string|null; valid_until:string|null; is_active:boolean; created_at:string };
type PayoutShop = { shop_id:string; shop_name:string; owner_id:string; owner_email:string|null; gross:number; refunded:number; platform_fee:number; platform_fee_percent:number; paid_out:number; pending_payouts:number; net_payable:number; paid_order_count:number; pending_order_count:number };
type Payout = { id:string; shop_id:string; shop_name:string|null; amount:number; period_start:string|null; period_end:string|null; status:string; reference:string|null; admin_note:string|null; paid_at:string|null; created_at:string };
const OWNER_EMAIL = 'kraj721116@gmail.com';
const ORDER_STATUSES = ['pending_payment','paid','processing','shipped','delivered','cancelled','refunded'];
export default function Admin(){
 const [tab,setTab]=useState<'overview'|'products'|'sellers'|'payments'|'kyc'|'categories'|'coupons'|'orders'|'refunds'|'reports'|'users'|'settings'|'payouts'>('overview');
 const [products,setProducts]=useState<AdminProduct[]>([]); const [shops,setShops]=useState<AdminShop[]>([]);
 const [payments,setPayments]=useState<AdminPayment[]>([]); const [kycList,setKycList]=useState<KycRecord[]>([]); const [stats,setStats]=useState<Stats|null>(null);
 const [categories,setCategories]=useState<Category[]>([]); const [orders,setOrders]=useState<AdminOrder[]>([]);
 const [refunds,setRefunds]=useState<Refund[]>([]); const [report,setReport]=useState<Report|null>(null);
 const [users,setUsers]=useState<AdminUser[]>([]); const [coupons,setCoupons]=useState<Coupon[]>([]); const [orderFilter,setOrderFilter]=useState('all');
 const [payoutShops,setPayoutShops]=useState<PayoutShop[]>([]); const [payouts,setPayouts]=useState<Payout[]>([]);
 const [payShopId,setPayShopId]=useState(''); const [payAmount,setPayAmount]=useState(''); const [payRef,setPayRef]=useState(''); const [payNote,setPayNote]=useState(''); const [payStatus,setPayStatus]=useState<'paid'|'pending'>('paid'); const [payFrom,setPayFrom]=useState(''); const [payTo,setPayTo]=useState('');
 const [catName,setCatName]=useState(''); const [catIcon,setCatIcon]=useState('🛍️');
 const [cpCode,setCpCode]=useState(''); const [cpType,setCpType]=useState<'percent'|'fixed'>('percent'); const [cpValue,setCpValue]=useState(''); const [cpMin,setCpMin]=useState(''); const [cpMax,setCpMax]=useState(''); const [cpLimit,setCpLimit]=useState(''); const [cpFrom,setCpFrom]=useState(''); const [cpUntil,setCpUntil]=useState('');
 const [stSite,setStSite]=useState('CreateNest'); const [stEmail,setStEmail]=useState('support@createnest.in'); const [stShip,setStShip]=useState('0'); const [stFree,setStFree]=useState('0'); const [stMin,setStMin]=useState('0'); const [stFee,setStFee]=useState('0');
 const [loading,setLoading]=useState(true); const [error,setError]=useState(''); const [notice,setNotice]=useState('');
 const load = async ()=>{
   try{
     const [res, payRes, kycRes, catRes, ordRes, refRes, repRes, usrRes, cpRes, stRes, poRes] = await Promise.all([
       fetch('/api/admin/products'), fetch('/api/admin/payments/verify'), fetch('/api/admin/kyc'),
       fetch('/api/admin/categories'), fetch('/api/admin/orders'), fetch('/api/admin/refunds'),
       fetch('/api/admin/reports'), fetch('/api/admin/users'), fetch('/api/admin/coupons'),
       fetch('/api/admin/settings'), fetch('/api/admin/payouts'),
     ]);
     const data = await res.json();
     if(!res.ok) throw new Error(data.error||'Could not load admin data');
     setProducts(data.products||[]); setShops(data.shops||[]); setStats(data.stats||null);
     const kycData = await kycRes.json();
     if(kycRes.ok) setKycList(kycData.kyc||[]);
     const payData = await payRes.json();
     if(payRes.ok) setPayments(payData.payments||[]);
     const catData = await catRes.json();
     if(catRes.ok) setCategories(catData.categories||[]);
     const ordData = await ordRes.json();
     if(ordRes.ok) setOrders(ordData.orders||[]);
     const refData = await refRes.json();
     if(refRes.ok) setRefunds(refData.refunds||[]);
     const repData = await repRes.json();
     if(repRes.ok) setReport(repData);
     const usrData = await usrRes.json();
     if(usrRes.ok) setUsers(usrData.users||[]);
     const cpData = await cpRes.json();
     if(cpRes.ok) setCoupons(cpData.coupons||[]);
     const stData = await stRes.json();
     if(stRes.ok && stData.settings){ const s=stData.settings; setStSite(s.site_name||'CreateNest'); setStEmail(s.support_email||'support@createnest.in'); setStShip(String(s.default_shipping_fee ?? '0')); setStFree(String(s.free_delivery_above ?? '0')); setStMin(String(s.min_order_amount ?? '0')); setStFee(String(s.platform_fee_percent ?? '0')); }
     const poData = await poRes.json();
     if(poRes.ok){ setPayoutShops(poData.shops||[]); setPayouts(poData.payouts||[]); }
   }catch(e:any){ setError(e.message||'Could not load admin data'); }
   setLoading(false);
 };
 useEffect(()=>{ load(); },[]);
 const decide = async (product_id:string, status:'approved'|'rejected')=>{
   setNotice(''); setError('');
   const res = await fetch('/api/admin/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({product_id, status})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not update product'); return; }
   setProducts(products.map(x=>x.id===product_id?{...x,status}:x));
   setStats(s=>s?{...s, pendingProducts: status==='approved'||status==='rejected' ? Math.max(0,s.pendingProducts-1) : s.pendingProducts, liveProducts: status==='approved' ? s.liveProducts+1 : s.liveProducts}:s);
   setNotice(`Product ${status}.`);
 };
 const removeProduct = async (product_id:string)=>{
   if(!confirm('Delete this product?')) return;
   const res = await fetch('/api/admin/products',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({product_id})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not delete product'); return; }
   setProducts(products.filter(x=>x.id!==product_id)); setNotice('Product deleted.');
 };
 const toggleShop = async (shop:AdminShop)=>{
   const res = await fetch('/api/admin/shops',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shop_id:shop.id, is_approved:!shop.is_approved})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not update shop'); return; }
   setShops(shops.map(x=>x.id===shop.id?{...x,is_approved:!x.is_approved}:x));
   setStats(s=>s?{...s, pendingShops: !shop.is_approved ? Math.max(0,s.pendingShops-1) : s.pendingShops+1}:s);
 };
 const verifyPayment = async (payment_id:string, decision:'paid'|'rejected')=>{
   const res = await fetch('/api/admin/payments/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({payment_id, decision})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not verify payment'); return; }
   setPayments(payments.filter(x=>x.id!==payment_id));
   setStats(s=>s?{...s, pendingPayments: Math.max(0,s.pendingPayments-1), sales: decision==='paid' ? s.sales + (payments.find(p=>p.id===payment_id)?.amount||0) : s.sales}:s);
   setNotice(decision==='paid' ? 'Payment verified — order marked paid.' : 'Payment rejected.');
 };
 const decideKyc = async (record:KycRecord, action:'approved'|'rejected')=>{
   setNotice(''); setError('');
   let admin_note = '';
   if(action==='rejected'){
     const note = prompt('Short reason for rejecting this KYC (shown to the seller):');
     if(note===null) return; // cancelled
     admin_note = note.trim();
     if(!admin_note){ setError('A short reason is required to reject KYC.'); return; }
   }
   const res = await fetch('/api/admin/kyc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kyc_id:record.id, action, admin_note})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not update KYC'); return; }
   setKycList(kycList.map(x=>x.id===record.id?{...x,status:action,admin_note:admin_note||x.admin_note}:x));
   setNotice(action==='approved' ? `KYC approved — ${record.shop_name||record.email||'seller'} is now a Verified seller.` : 'KYC rejected — the seller can resubmit.');
 };
 // Open one KYC identity document in a new tab. The document lives in the private
 // kyc-documents bucket: this fetches a short-lived (10-minute) signed URL from
 // /api/admin/kyc/document — the raw storage path is never exposed to the browser
 // and document images are never rendered inline on this page.
 const viewKycDoc = async (record:KycRecord, documentType:'pan'|'aadhaar')=>{
   setNotice(''); setError('');
   const res = await fetch(`/api/admin/kyc/document?kyc_id=${record.id}&document_type=${documentType}`);
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not open the document'); return; }
   window.open(data.signedUrl, '_blank');
 };
 const addCategory = async ()=>{
   setNotice(''); setError('');
   if(catName.trim().length<2){ setError('Category name must be at least 2 characters.'); return; }
   const res = await fetch('/api/admin/categories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:catName.trim(), icon:catIcon||'🛍️'})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not add category'); return; }
   setCategories([...categories,{...data.category, product_count:0}].sort((a,b)=>a.name.localeCompare(b.name)));
   setCatName(''); setCatIcon('🛍️'); setNotice(`Category "${data.category.name}" added.`);
 };
 const renameCategory = async (c:Category)=>{
   const name = prompt('New category name:', c.name);
   if(name===null) return;
   const res = await fetch('/api/admin/categories',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({category_id:c.id, name:name.trim()})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not rename category'); return; }
   setCategories(categories.map(x=>x.id===c.id?{...x,name:data.category.name}:x)); setNotice('Category renamed.');
 };
 const deleteCategory = async (c:Category)=>{
   if(!confirm(`Delete category "${c.name}"?`)) return;
   const res = await fetch('/api/admin/categories',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({category_id:c.id})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not delete category'); return; }
   setCategories(categories.filter(x=>x.id!==c.id)); setNotice('Category deleted.');
 };
 const changeOrder = async (o:AdminOrder, field:'status'|'payment_status', value:string)=>{
   setNotice(''); setError('');
   const res = await fetch('/api/admin/orders',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:o.id, [field]:value})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not update order'); return; }
   setOrders(orders.map(x=>x.id===o.id?{...x,[field]:value}:x));
   setStats(s=>s?{...s, refundedOrders: field==='status'&&value==='refunded' ? s.refundedOrders+1 : s.refundedOrders}:s);
   setNotice(`Order ${o.id.slice(0,8)}… ${field} updated to ${value}.`);
 };
 const decideRefund = async (r:Refund, action:'approved'|'rejected'|'refunded')=>{
   setNotice(''); setError('');
   let admin_note = '';
   if(action==='rejected'){
     const note = prompt('Short reason for rejecting this refund (shown to the buyer):');
     if(note===null) return;
     admin_note = note.trim();
     if(!admin_note){ setError('A short reason is required to reject a refund.'); return; }
   }
   if(action==='refunded' && !confirm('Only tap OK if you have already returned the money in the Razorpay dashboard. This will mark the order as refunded. Continue?')) return;
   const res = await fetch('/api/admin/refunds',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refund_id:r.id, action, admin_note})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not update refund'); return; }
   setRefunds(refunds.map(x=>x.id===r.id?{...x,status:action,admin_note:admin_note||x.admin_note}:x));
   if(action==='refunded') setOrders(orders.map(x=>x.id===r.order_id?{...x,status:'refunded',payment_status:'refunded'}:x));
   setNotice(action==='approved' ? 'Refund approved — return the money in Razorpay, then tap "Mark refunded".' : action==='refunded' ? 'Refund completed — order marked refunded.' : 'Refund rejected.');
 };
 const toggleSuspend = async (u:AdminUser)=>{
   if(!confirm(`${u.is_suspended?'Unsuspend':'Suspend'} ${u.email}? A suspended user cannot list products, submit KYC or open the admin area.`)) return;
   const res = await fetch('/api/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_id:u.id, is_suspended:!u.is_suspended})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not update user'); return; }
   setUsers(users.map(x=>x.id===u.id?{...x,is_suspended:!x.is_suspended}:x));
   setNotice(u.is_suspended ? `${u.email} unsuspended.` : `${u.email} suspended.`);
 };
 const addCoupon = async ()=>{
   setNotice(''); setError('');
   const res = await fetch('/api/admin/coupons',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:cpCode.trim().toUpperCase(), discount_type:cpType, discount_value:Number(cpValue), min_order_amount:cpMin===''?0:Number(cpMin), max_discount_amount:cpMax===''?null:Number(cpMax), usage_limit:cpLimit===''?null:Number(cpLimit), valid_from:cpFrom||null, valid_until:cpUntil||null})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not create coupon'); return; }
   setCoupons([data.coupon,...coupons]);
   setCpCode(''); setCpValue(''); setCpMin(''); setCpMax(''); setCpLimit(''); setCpFrom(''); setCpUntil('');
   setNotice(`Coupon ${data.coupon.code} created — buyers can use it at checkout now.`);
 };
 const toggleCoupon = async (c:Coupon)=>{
   const res = await fetch('/api/admin/coupons',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({coupon_id:c.id, is_active:!c.is_active})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not update coupon'); return; }
   setCoupons(coupons.map(x=>x.id===c.id?{...x,is_active:!x.is_active}:x));
   setNotice(`Coupon ${c.code} ${!c.is_active?'activated':'deactivated'}.`);
 };
 const deleteCoupon = async (c:Coupon)=>{
   if(!confirm(`Delete coupon ${c.code}?`)) return;
   const res = await fetch('/api/admin/coupons',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({coupon_id:c.id})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not delete coupon'); return; }
   setCoupons(coupons.filter(x=>x.id!==c.id)); setNotice(`Coupon ${c.code} deleted.`);
 };
 const saveSettings = async ()=>{
   setNotice(''); setError('');
   const res = await fetch('/api/admin/settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({settings:{site_name:stSite.trim(), support_email:stEmail.trim(), default_shipping_fee:Number(stShip)||0, free_delivery_above:Number(stFree)||0, min_order_amount:Number(stMin)||0, platform_fee_percent:Number(stFee)||0}})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not save settings'); return; }
   setNotice('Settings saved — checkout and the header/footer use the new values.');
 };
 // Record a payout: money is NOT moved here. The admin pays the seller by
 // bank/UPI first, then records it here with the transaction reference. The
 // server re-checks the amount against the shop's net payable, so a stale
 // form can never over-record.
 const recordPayout = async ()=>{
   setNotice(''); setError('');
   if(!payShopId){ setError('Choose a shop first.'); return; }
   if(!confirm('Only tap OK if you have ALREADY paid this seller by bank/UPI. This records the payout — it does not move any money. Continue?')) return;
   const res = await fetch('/api/admin/payouts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shop_id:payShopId, amount:Number(payAmount), period_start:payFrom||undefined, period_end:payTo||undefined, reference:payRef, admin_note:payNote, status:payStatus})});
   const data = await res.json();
   if(!res.ok){ setError(data.error||'Could not record payout'); return; }
   const r = await fetch('/api/admin/payouts').then(x=>x.json()).catch(()=>null);
   if(r && r.shops){ setPayoutShops(r.shops); setPayouts(r.payouts||[]); }
   setPayShopId(''); setPayAmount(''); setPayRef(''); setPayNote(''); setPayFrom(''); setPayTo('');
   setNotice(`Payout of ${money(data.payout.amount)} recorded for ${data.shop_name||'the shop'}. Net payable is now ${money(data.net_payable)}.`);
 };
 const pending = products.filter(p=>p.status==='pending');
 const pendingKyc = kycList.filter(k=>k.status==='pending');
 const pendingRefunds = refunds.filter(r=>r.status==='requested');
 const shownOrders = orderFilter==='all' ? orders : orders.filter(o=>o.status===orderFilter);
 const isVerifiedSeller = (owner_id:string)=> kycList.some(k=>k.user_id===owner_id && k.status==='approved');
 const tabs = ['overview','products','sellers','payments','kyc','categories','coupons','orders','refunds','reports','users','settings','payouts'] as const;
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Admin dashboard 🛡️</h1><p className="text-xs text-red-600 mt-1">Restricted area — admin only (server-guarded by middleware and API role checks).</p>
 {loading && <p className="text-sm text-gray-500 mt-3">Loading live data from Supabase…</p>}
 {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 mt-3">{error}</p>}
 {notice && <p className="text-sm text-green-700 mt-3">{notice}</p>}
 {stats && <div className="grid grid-cols-4 gap-2 mt-3">{[[String(stats.users),'Users'],[String(stats.sellers),'Sellers'],[String(stats.liveProducts),'Live products'],[money(stats.sales),'Sales']].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-2 text-center"><p className="font-bold text-sm">{v}</p><p className="text-[10px] text-gray-500">{l}</p></div>)}</div>}
 <div className="flex gap-2 mt-4 overflow-x-auto no-scrollbar">{tabs.map(t=><button key={t} onClick={()=>setTab(t)} className={`px-4 py-2 rounded-full text-sm capitalize shrink-0 ${tab===t?'bg-nest-900 text-white':'bg-white border'}`}>{t==='kyc'?'KYC':t}{t==='refunds'&&pendingRefunds.length>0?` (${pendingRefunds.length})`:''}</button>)}</div>
 {tab==='overview'&&stats&&<div className="bg-white rounded-2xl border p-4 mt-3 text-sm space-y-2"><p>⏳ <b>{stats.pendingProducts}</b> product(s) awaiting approval</p><p>🏪 <b>{stats.pendingShops}</b> shop(s) awaiting approval</p><p>💳 <b>{stats.pendingPayments}</b> manual payments awaiting verification</p><p>↩️ <b>{stats.refundedOrders}</b> refunded order(s)</p><p>🪪 <b>{pendingKyc.length}</b> KYC record(s) awaiting verification</p><p>💸 <b>{pendingRefunds.length}</b> refund request(s) awaiting a decision</p></div>}
 {tab==='products'&&<div className="space-y-2 mt-3">{products.length===0 && !loading && <p className="text-sm text-gray-500">No products yet.</p>}{products.map(p=><div key={p.id} className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">{p.title}</p><p className="text-xs text-gray-500">{money(p.price)} · {p.product_type} · {p.shops?.name||'Unknown shop'} · <b>{p.status}</b></p><div className="flex gap-2 mt-2">{p.status!=='approved'&&<button onClick={()=>decide(p.id,'approved')} className="bg-green-600 text-white text-xs px-3 py-2 rounded-full">Approve</button>}{p.status!=='rejected'&&<button onClick={()=>decide(p.id,'rejected')} className="bg-red-600 text-white text-xs px-3 py-2 rounded-full">Reject</button>}<button onClick={()=>removeProduct(p.id)} className="border text-xs px-3 py-2 rounded-full">Delete</button></div></div>)}</div>}
 {tab==='sellers'&&<div className="space-y-2 mt-3">{shops.length===0 && !loading && <p className="text-sm text-gray-500">No shops yet.</p>}{shops.map(s=><div key={s.id} className="bg-white rounded-2xl border p-3 flex justify-between items-center"><div><p className="text-sm font-medium">{s.name} {isVerifiedSeller(s.owner_id) && <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800">✓ Verified</span>}</p><p className="text-xs text-gray-500">★ {s.rating} · {s.sales} sales</p></div><button onClick={()=>toggleShop(s)} className={`text-xs px-3 py-2 rounded-full ${s.is_approved?'bg-gray-200':'bg-green-600 text-white'}`}>{s.is_approved?'Suspend':'Approve'}</button></div>)}</div>}
 {tab==='payments'&&<div className="space-y-2 mt-3">{payments.length===0 && !loading && <p className="text-sm text-gray-500">No payments awaiting verification.</p>}{payments.map(p=><div key={p.id} className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">Order {p.order_id.slice(0,8)}…</p><p className="text-xs text-gray-500">{money(p.amount)} · {p.method}{p.provider?` (${p.provider})`:''} · Status: pending verification</p><div className="flex gap-2 mt-2"><button className="bg-green-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>verifyPayment(p.id,'paid')}>Verify & mark paid ✓</button><button className="bg-red-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>verifyPayment(p.id,'rejected')}>Reject</button></div></div>)}</div>}
 {tab==='kyc'&&<div className="space-y-2 mt-3">{kycList.length===0 && !loading && <p className="text-sm text-gray-500">No KYC submissions yet.</p>}{kycList.map(k=><div key={k.id} className="bg-white rounded-2xl border p-3"><div className="flex justify-between items-start"><div><p className="text-sm font-medium">{k.shop_name||'No shop yet'}</p><p className="text-xs text-gray-500">{k.email||k.user_id}</p></div><span className={`text-xs px-2 py-1 rounded-full ${k.status==='approved'?'bg-green-100 text-green-800':k.status==='rejected'?'bg-red-100 text-red-800':'bg-amber-100 text-amber-800'}`}>{k.status==='approved'?'✓ Verified':k.status}</span></div><p className="text-xs text-gray-600 mt-2"><b>{k.bank_account_holder}</b> · {k.bank_name}</p><p className="text-xs text-gray-600">Account {k.account_number} · IFSC {k.ifsc}{k.branch?` · ${k.branch}`:''}</p><p className="text-xs text-gray-600">PAN {k.pan_number} · Aadhaar {k.aadhaar_number}{k.gstin?` · GSTIN ${k.gstin}`:''}</p><p className="text-xs text-gray-600 mt-1">Documents: {k.pan_document ? <button className="text-nest-600 underline" onClick={()=>viewKycDoc(k,'pan')}>PAN doc: View</button> : <span>PAN doc: No document</span>} · {k.aadhaar_document ? <button className="text-nest-600 underline" onClick={()=>viewKycDoc(k,'aadhaar')}>Aadhaar doc: View</button> : <span>Aadhaar doc: No document</span>}</p>{k.admin_note && <p className="text-xs text-red-600 mt-1">Note: {k.admin_note}</p>}{k.status!=='approved'&&<div className="flex gap-2 mt-2"><button className="bg-green-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>decideKyc(k,'approved')}>Approve KYC ✓</button><button className="bg-red-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>decideKyc(k,'rejected')}>Reject</button></div>}</div>)}</div>}
 {tab==='categories'&&<div className="mt-3 space-y-2">
   <div className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">Add a category</p><div className="flex gap-2 mt-2"><input value={catIcon} onChange={e=>setCatIcon(e.target.value)} placeholder="🛍️" aria-label="Category icon" className="w-12 border rounded-full px-2 py-2 text-center text-sm" /><input value={catName} onChange={e=>setCatName(e.target.value)} placeholder="Category name" className="flex-1 border rounded-full px-3 py-2 text-sm min-w-0" /><button onClick={addCategory} className="bg-nest-600 text-white text-xs px-4 py-2 rounded-full shrink-0">Add</button></div></div>
   {categories.length===0 && !loading && <p className="text-sm text-gray-500">No categories yet.</p>}
   <div className="overflow-x-auto"><div className="bg-white rounded-2xl border min-w-[520px]">{categories.map(c=><div key={c.id} className="flex justify-between items-center px-3 py-2 border-b last:border-b-0"><div><p className="text-sm font-medium">{c.icon} {c.name}</p><p className="text-xs text-gray-500">/{c.slug} · {c.product_count} product(s)</p></div><div className="flex gap-2"><button onClick={()=>renameCategory(c)} className="border text-xs px-3 py-2 rounded-full">Rename</button><button onClick={()=>deleteCategory(c)} className="border text-xs px-3 py-2 rounded-full text-red-600">Delete</button></div></div>)}</div></div>
 </div>}
 {tab==='coupons'&&<div className="mt-3 space-y-2">
   <p className="text-xs text-gray-600 bg-white border rounded-xl px-3 py-2">Coupons apply to the whole order total. The discount is always calculated server-side — a buyer can only send the code, never a discount amount. No coupon exists by default; create one here first (e.g. WELCOME10, 10% off).</p>
   <div className="bg-white rounded-2xl border p-3 space-y-2">
     <p className="text-sm font-medium">Create a coupon</p>
     <input value={cpCode} onChange={e=>setCpCode(e.target.value.toUpperCase())} placeholder="Code, e.g. WELCOME10" className="w-full border rounded-full px-3 py-2 text-sm uppercase" />
     <div className="flex gap-2">
       <select value={cpType} onChange={e=>setCpType(e.target.value as 'percent'|'fixed')} className="border rounded-full px-3 py-2 text-sm bg-white"><option value="percent">% off</option><option value="fixed">₹ off (fixed)</option></select>
       <input value={cpValue} onChange={e=>setCpValue(e.target.value)} placeholder={cpType==='percent'?'Value % (1-100)':'Value ₹'} inputMode="decimal" className="flex-1 border rounded-full px-3 py-2 text-sm min-w-0" />
     </div>
     <div className="flex gap-2">
       <input value={cpMin} onChange={e=>setCpMin(e.target.value)} placeholder="Min order ₹ (optional)" inputMode="decimal" className="flex-1 border rounded-full px-3 py-2 text-sm min-w-0" />
       <input value={cpMax} onChange={e=>setCpMax(e.target.value)} placeholder="Max discount ₹ (optional)" inputMode="decimal" className="flex-1 border rounded-full px-3 py-2 text-sm min-w-0" />
     </div>
     <input value={cpLimit} onChange={e=>setCpLimit(e.target.value)} placeholder="Usage limit (optional, blank = unlimited)" inputMode="numeric" className="w-full border rounded-full px-3 py-2 text-sm" />
     <div className="flex gap-2">
       <label className="flex-1 text-xs text-gray-500">Valid from<input type="datetime-local" value={cpFrom} onChange={e=>setCpFrom(e.target.value)} className="w-full border rounded-full px-3 py-2 text-sm mt-1 bg-white" /></label>
       <label className="flex-1 text-xs text-gray-500">Valid until<input type="datetime-local" value={cpUntil} onChange={e=>setCpUntil(e.target.value)} className="w-full border rounded-full px-3 py-2 text-sm mt-1 bg-white" /></label>
     </div>
     <button onClick={addCoupon} className="bg-nest-600 text-white text-sm px-4 py-2.5 rounded-full w-full">Create coupon</button>
   </div>
   {coupons.length===0 && !loading && <p className="text-sm text-gray-500">No coupons yet — create your first one above.</p>}
   {coupons.map(c=><div key={c.id} className="bg-white rounded-2xl border p-3"><div className="flex justify-between items-start gap-2"><div className="min-w-0"><p className="text-sm font-medium">{c.code} <span className={`text-xs px-2 py-0.5 rounded-full ${c.is_active?'bg-green-100 text-green-800':'bg-gray-200 text-gray-700'}`}>{c.is_active?'Active':'Inactive'}</span></p><p className="text-xs text-gray-500">{c.discount_type==='percent'?`${c.discount_value}% off${c.max_discount_amount!=null?` (max ${money(c.max_discount_amount)})`:''}`:`${money(c.discount_value)} off`}{c.min_order_amount>0?` · min order ${money(c.min_order_amount)}`:''} · Used {c.used_count}{c.usage_limit!=null?` / ${c.usage_limit}`:' (unlimited)'}</p>{(c.valid_from||c.valid_until) && <p className="text-xs text-gray-500">{c.valid_from?`from ${new Date(c.valid_from).toLocaleString()}`:''}{c.valid_until?` until ${new Date(c.valid_until).toLocaleString()}`:''}</p>}</div><div className="flex gap-2 shrink-0"><button onClick={()=>toggleCoupon(c)} className="border text-xs px-3 py-2 rounded-full">{c.is_active?'Deactivate':'Activate'}</button><button onClick={()=>deleteCoupon(c)} className="border text-xs px-3 py-2 rounded-full text-red-600">Delete</button></div></div></div>)}
 </div>}
 {tab==='orders'&&<div className="mt-3 space-y-2">
   <div className="flex gap-2 overflow-x-auto no-scrollbar"><button onClick={()=>setOrderFilter('all')} className={`px-3 py-1.5 rounded-full text-xs shrink-0 ${orderFilter==='all'?'bg-nest-900 text-white':'bg-white border'}`}>All ({orders.length})</button>{ORDER_STATUSES.map(s=><button key={s} onClick={()=>setOrderFilter(s)} className={`px-3 py-1.5 rounded-full text-xs shrink-0 ${orderFilter===s?'bg-nest-900 text-white':'bg-white border'}`}>{s.replace('_',' ')} ({orders.filter(o=>o.status===s).length})</button>)}</div>
   {shownOrders.length===0 && !loading && <p className="text-sm text-gray-500">No orders in this status.</p>}
   {shownOrders.map(o=><div key={o.id} className="bg-white rounded-2xl border p-3"><div className="flex justify-between items-start gap-2"><div className="min-w-0"><p className="text-sm font-medium truncate">Order {o.id.slice(0,8)}…</p><p className="text-xs text-gray-500">{o.buyer_email||o.buyer_id} · {o.item_count} item(s) · {new Date(o.created_at).toLocaleString()}</p></div><p className="font-bold text-sm shrink-0">{money(o.total)}</p></div><div className="flex flex-wrap gap-2 mt-2"><label className="text-xs text-gray-500">Status <select value={o.status} onChange={e=>changeOrder(o,'status',e.target.value)} className="border rounded-full px-2 py-1.5 text-xs bg-white">{ORDER_STATUSES.map(s=><option key={s} value={s}>{s.replace('_',' ')}</option>)}</select></label><label className="text-xs text-gray-500">Payment <select value={o.payment_status} onChange={e=>changeOrder(o,'payment_status',e.target.value)} className="border rounded-full px-2 py-1.5 text-xs bg-white">{['pending','paid','rejected','refunded'].map(s=><option key={s} value={s}>{s}</option>)}</select></label></div><p className="text-[11px] text-gray-400 mt-1">Paid can only be set when a verified payment exists — the server blocks it otherwise.</p></div>)}
 </div>}
 {tab==='refunds'&&<div className="mt-3 space-y-2">
   <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">Money is not moved from here. Refund the payment in the Razorpay dashboard first, then tap “Mark refunded” — that flips the order to refunded.</p>
   {refunds.length===0 && !loading && <p className="text-sm text-gray-500">No refund requests yet.</p>}
   {refunds.map(r=><div key={r.id} className="bg-white rounded-2xl border p-3"><div className="flex justify-between items-start"><div><p className="text-sm font-medium">{money(r.amount)} · Order {r.order_id.slice(0,8)}…</p><p className="text-xs text-gray-500">{r.buyer_email||r.buyer_id} · {new Date(r.created_at).toLocaleString()}</p></div><span className={`text-xs px-2 py-1 rounded-full shrink-0 ${r.status==='refunded'?'bg-gray-200 text-gray-700':r.status==='approved'?'bg-green-100 text-green-800':r.status==='rejected'?'bg-red-100 text-red-800':'bg-amber-100 text-amber-800'}`}>{r.status}</span></div><p className="text-xs text-gray-600 mt-1">Reason: {r.reason}</p>{r.order && <p className="text-xs text-gray-500">Order now: {r.order.status} · payment {r.order.payment_status}</p>}{r.admin_note && <p className="text-xs text-red-600 mt-1">Note: {r.admin_note}</p>}{r.status!=='refunded'&&r.status!=='rejected'&&<div className="flex flex-wrap gap-2 mt-2">{r.status==='requested'&&<button onClick={()=>decideRefund(r,'approved')} className="bg-green-600 text-white text-xs px-3 py-2 rounded-full">Approve</button>}{r.status==='requested'&&<button onClick={()=>decideRefund(r,'rejected')} className="bg-red-600 text-white text-xs px-3 py-2 rounded-full">Reject</button>}{r.status==='approved'&&<button onClick={()=>decideRefund(r,'refunded')} className="bg-black text-white text-xs px-3 py-2 rounded-full">Mark refunded ✓</button>}</div>}</div>)}
 </div>}
 {tab==='reports'&&<div className="mt-3 space-y-3">
   {!report && !loading && <p className="text-sm text-gray-500">No report data yet.</p>}
   {report && <>
     <div className="grid grid-cols-2 gap-2">{[[money(report.totals.totalRevenue),'Revenue (paid)'],[String(report.totals.orderCount),'Orders'],[String(report.totals.paidOrderCount),'Paid orders'],[money(report.totals.refundedAmount),`Refunded (${report.totals.refundedOrderCount})`]].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-3 text-center"><p className="font-bold">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>)}</div>
     <div className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">Daily revenue — last 30 days</p><div className="overflow-x-auto mt-2"><table className="text-xs w-full min-w-[420px]"><thead><tr className="text-left text-gray-500"><th className="py-1 pr-2">Date</th><th className="py-1 pr-2">Orders</th><th className="py-1">Revenue</th></tr></thead><tbody>{report.daily.filter(d=>d.orders>0).map(d=><tr key={d.date} className="border-t"><td className="py-1 pr-2">{d.date}</td><td className="py-1 pr-2">{d.orders}</td><td className="py-1">{money(d.revenue)}</td></tr>)}{report.daily.every(d=>d.orders===0)&&<tr><td colSpan={3} className="py-2 text-gray-500">No paid orders in the last 30 days.</td></tr>}</tbody></table></div></div>
     <div className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">Top products by revenue</p>{report.topProducts.length===0 ? <p className="text-xs text-gray-500 mt-1">No paid sales yet.</p> : report.topProducts.map((p,i)=><p key={i} className="text-xs mt-1 flex justify-between"><span>{i+1}. {p.title} · {p.qty} sold</span><b>{money(p.revenue)}</b></p>)}</div>
     <div className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">Top shops by revenue</p>{report.topShops.length===0 ? <p className="text-xs text-gray-500 mt-1">No paid sales yet.</p> : report.topShops.map((s,i)=><p key={i} className="text-xs mt-1 flex justify-between"><span>{i+1}. {s.shop_name}</span><b>{money(s.revenue)}</b></p>)}</div>
   </>}
 </div>}
 {tab==='users'&&<div className="mt-3 space-y-2">
   {users.length===0 && !loading && <p className="text-sm text-gray-500">No users yet.</p>}
   <div className="overflow-x-auto"><div className="bg-white rounded-2xl border min-w-[560px]">{users.map(u=><div key={u.id} className="flex justify-between items-center px-3 py-2 border-b last:border-b-0 gap-2"><div className="min-w-0"><p className="text-sm font-medium truncate">{u.email} {u.email===OWNER_EMAIL && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Owner</span>}</p><p className="text-xs text-gray-500">{u.full_name||'—'} · {u.role}{u.is_suspended?' · 🚫 Suspended':''} · Joined {new Date(u.created_at).toLocaleDateString()}</p></div>{u.email===OWNER_EMAIL ? <span className="text-[11px] text-gray-400 shrink-0">Cannot suspend</span> : <button onClick={()=>toggleSuspend(u)} className={`text-xs px-3 py-2 rounded-full shrink-0 ${u.is_suspended?'bg-green-600 text-white':'bg-red-600 text-white'}`}>{u.is_suspended?'Unsuspend':'Suspend'}</button>}</div>)}</div></div>
   <p className="text-[11px] text-gray-400">Suspending blocks a user from listing products, submitting KYC and opening the admin area. Roles can never be changed from here — only the owner is admin.</p>
 </div>}
 {tab==='payouts'&&<div className="mt-3 space-y-3">
   <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">Payouts are recorded here only — pay the seller by bank/UPI first, then record it here with the transaction reference. This page never moves money. Platform fee is 5% of each paid sale, deducted from the seller&apos;s payout (the buyer total never changes) — net payable is gross paid revenue minus refunds minus platform fee minus what was already paid out.</p>
   {payoutShops.length===0 && !loading && <p className="text-sm text-gray-500">No shops yet.</p>}
   <div className="overflow-x-auto"><div className="bg-white rounded-2xl border min-w-[560px]">{payoutShops.map(s=><div key={s.shop_id} className="px-3 py-3 border-b last:border-b-0">
     <div className="flex justify-between items-start gap-2"><div className="min-w-0"><p className="text-sm font-medium">{s.shop_name}</p><p className="text-xs text-gray-500">{s.owner_email||'—'} · {s.paid_order_count} paid order{s.paid_order_count!==1?'s':''}{s.pending_order_count>0?` · ${s.pending_order_count} awaiting payment`:''}</p></div><p className="font-bold text-sm shrink-0">{money(s.net_payable)}</p></div>
     <p className="text-xs text-gray-500 mt-1">Gross {money(s.gross)} − Refunded {money(s.refunded)} − Platform fee ({s.platform_fee_percent}%) {money(s.platform_fee)} − Already paid {money(s.paid_out)}{s.pending_payouts>0?` · ${money(s.pending_payouts)} pending`:''} = Net payable {money(s.net_payable)}</p>
     <button disabled={s.net_payable<=0} onClick={()=>{ setPayShopId(s.shop_id); setPayAmount(String(s.net_payable)); }} className="mt-2 text-xs bg-nest-600 text-white px-3 py-2 rounded-full disabled:opacity-50">Record payout</button>
   </div>)}</div></div>
   {payShopId && <div className="bg-white rounded-2xl border p-3 space-y-2">
     <p className="text-sm font-medium">Record a payout — {payoutShops.find(s=>s.shop_id===payShopId)?.shop_name}</p>
     <label className="block text-xs text-gray-500">Amount (₹) — prefilled with the net payable<input value={payAmount} onChange={e=>setPayAmount(e.target.value)} inputMode="decimal" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <div className="flex gap-2">
       <label className="flex-1 text-xs text-gray-500">Period from<input type="date" value={payFrom} onChange={e=>setPayFrom(e.target.value)} className="w-full border rounded-full px-3 py-2 text-sm mt-1 bg-white" /></label>
       <label className="flex-1 text-xs text-gray-500">Period to<input type="date" value={payTo} onChange={e=>setPayTo(e.target.value)} className="w-full border rounded-full px-3 py-2 text-sm mt-1 bg-white" /></label>
     </div>
     <label className="block text-xs text-gray-500">Transaction reference (UPI / bank txn id)<input value={payRef} onChange={e=>setPayRef(e.target.value)} placeholder="e.g. UPI txn id" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <label className="block text-xs text-gray-500">Note (optional)<input value={payNote} onChange={e=>setPayNote(e.target.value)} placeholder="e.g. Paid for October sales" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <label className="block text-xs text-gray-500">Status<select value={payStatus} onChange={e=>setPayStatus(e.target.value as 'paid'|'pending')} className="w-full border rounded-full px-3 py-2 text-sm mt-1 bg-white"><option value="paid">Paid — money already sent</option><option value="pending">Pending — promised, not yet sent</option></select></label>
     <div className="flex gap-2"><button onClick={recordPayout} className="flex-1 bg-nest-600 text-white text-sm px-4 py-2.5 rounded-full">Record payout</button><button onClick={()=>{ setPayShopId(''); setPayAmount(''); }} className="border text-sm px-4 py-2.5 rounded-full">Cancel</button></div>
   </div>}
   <div className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">Payout history</p>{payouts.length===0 ? <p className="text-xs text-gray-500 mt-1">No payouts recorded yet.</p> : <div className="overflow-x-auto mt-2"><table className="text-xs w-full min-w-[520px]"><thead><tr className="text-left text-gray-500"><th className="py-1 pr-2">Shop</th><th className="py-1 pr-2">Amount</th><th className="py-1 pr-2">Status</th><th className="py-1 pr-2">Period</th><th className="py-1 pr-2">Reference</th><th className="py-1">Date</th></tr></thead><tbody>{payouts.map(p=><tr key={p.id} className="border-t"><td className="py-1 pr-2">{p.shop_name||'—'}</td><td className="py-1 pr-2">{money(p.amount)}</td><td className="py-1 pr-2">{p.status}</td><td className="py-1 pr-2">{p.period_start||p.period_end ? `${p.period_start||''}${p.period_end?` → ${p.period_end}`:''}` : '—'}</td><td className="py-1 pr-2">{p.reference||'—'}</td><td className="py-1">{new Date(p.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div>}</div>
 </div>}
 {tab==='settings'&&<div className="mt-3 space-y-2">
   <div className="bg-white rounded-2xl border p-3 space-y-2">
     <p className="text-sm font-medium">Platform settings</p>
     <p className="text-xs text-gray-500">These values are used live by checkout (minimum order, free delivery) and by the header/footer (site name, support email). Nothing here is hardcoded in the code.</p>
     <label className="block text-xs text-gray-500">Site name<input value={stSite} onChange={e=>setStSite(e.target.value)} placeholder="CreateNest" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <label className="block text-xs text-gray-500">Support email<input value={stEmail} onChange={e=>setStEmail(e.target.value)} placeholder="support@createnest.in" inputMode="email" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <label className="block text-xs text-gray-500">Default shipping fee (₹) — only used when a physical product has no shipping fee set<input value={stShip} onChange={e=>setStShip(e.target.value)} inputMode="decimal" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <label className="block text-xs text-gray-500">Free delivery above (₹) — 0 means no free-delivery threshold<input value={stFree} onChange={e=>setStFree(e.target.value)} inputMode="decimal" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <label className="block text-xs text-gray-500">Minimum order (₹) — 0 means no minimum; orders below it are refused at checkout<input value={stMin} onChange={e=>setStMin(e.target.value)} inputMode="decimal" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <label className="block text-xs text-gray-500">Platform fee %<input value={stFee} onChange={e=>setStFee(e.target.value)} inputMode="decimal" className="w-full border rounded-full px-3 py-2 text-sm mt-1 text-gray-900 bg-white" /></label>
     <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">Platform fee IS charged: {stFee}% of each sale (after discount) is recorded on the order and deducted from the seller&apos;s payout — the buyer total never changes. Changing this affects new orders only; past orders keep the rate stored on them.</p>
     <button onClick={saveSettings} className="bg-nest-600 text-white text-sm px-4 py-2.5 rounded-full w-full">Save settings</button>
   </div>
 </div>}
 </main>; }
