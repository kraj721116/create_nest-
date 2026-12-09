'use client';
import { useEffect, useState } from 'react'; import { money } from '@/lib/format';
type AdminProduct = { id:string; title:string; price:number; product_type:string; status:string; shops?:{name:string}|null };
type AdminShop = { id:string; owner_id:string; name:string; rating:number; sales:number; is_approved:boolean };
type KycRecord = { id:string; user_id:string; shop_id:string|null; shop_name:string|null; email:string|null; bank_account_holder:string; bank_name:string; account_number:string; ifsc:string; branch:string|null; pan_number:string; aadhaar_number:string; gstin:string|null; status:string; admin_note:string|null; created_at:string };
type AdminPayment = { id:string; order_id:string; method:string; provider:string|null; amount:number; status:string };
type Stats = { users:number; sellers:number; liveProducts:number; sales:number; pendingProducts:number; pendingShops:number; pendingPayments:number; refundedOrders:number };
export default function Admin(){
 const [tab,setTab]=useState<'overview'|'products'|'sellers'|'payments'|'kyc'>('overview');
 const [products,setProducts]=useState<AdminProduct[]>([]); const [shops,setShops]=useState<AdminShop[]>([]);
 const [payments,setPayments]=useState<AdminPayment[]>([]); const [kycList,setKycList]=useState<KycRecord[]>([]); const [stats,setStats]=useState<Stats|null>(null);
 const [loading,setLoading]=useState(true); const [error,setError]=useState(''); const [notice,setNotice]=useState('');
 const load = async ()=>{
   try{
     const [res, payRes, kycRes] = await Promise.all([fetch('/api/admin/products'), fetch('/api/admin/payments/verify'), fetch('/api/admin/kyc')]);
     const data = await res.json();
     if(!res.ok) throw new Error(data.error||'Could not load admin data');
     setProducts(data.products||[]); setShops(data.shops||[]); setStats(data.stats||null);
     const kycData = await kycRes.json();
     if(kycRes.ok) setKycList(kycData.kyc||[]);
     const payData = await payRes.json();
     if(payRes.ok) setPayments(payData.payments||[]);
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
 const pending = products.filter(p=>p.status==='pending');
 const pendingKyc = kycList.filter(k=>k.status==='pending');
 const isVerifiedSeller = (owner_id:string)=> kycList.some(k=>k.user_id===owner_id && k.status==='approved');
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Admin dashboard 🛡️</h1><p className="text-xs text-red-600 mt-1">Restricted area — admin only (server-guarded by middleware and API role checks).</p>
 {loading && <p className="text-sm text-gray-500 mt-3">Loading live data from Supabase…</p>}
 {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 mt-3">{error}</p>}
 {notice && <p className="text-sm text-green-700 mt-3">{notice}</p>}
 {stats && <div className="grid grid-cols-4 gap-2 mt-3">{[[String(stats.users),'Users'],[String(stats.sellers),'Sellers'],[String(stats.liveProducts),'Live products'],[money(stats.sales),'Sales']].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-2 text-center"><p className="font-bold text-sm">{v}</p><p className="text-[10px] text-gray-500">{l}</p></div>)}</div>}
 <div className="flex gap-2 mt-4 overflow-x-auto no-scrollbar">{(['overview','products','sellers','payments','kyc'] as const).map(t=><button key={t} onClick={()=>setTab(t)} className={`px-4 py-2 rounded-full text-sm capitalize shrink-0 ${tab===t?'bg-nest-900 text-white':'bg-white border'}`}>{t==='kyc'?'KYC':t}</button>)}</div>
 {tab==='overview'&&stats&&<div className="bg-white rounded-2xl border p-4 mt-3 text-sm space-y-2"><p>⏳ <b>{stats.pendingProducts}</b> product(s) awaiting approval</p><p>🏪 <b>{stats.pendingShops}</b> shop(s) awaiting approval</p><p>💳 <b>{stats.pendingPayments}</b> manual payments awaiting verification</p><p>↩️ <b>{stats.refundedOrders}</b> refunded order(s)</p><p>🪪 <b>{pendingKyc.length}</b> KYC record(s) awaiting verification</p></div>}
 {tab==='products'&&<div className="space-y-2 mt-3">{products.length===0 && !loading && <p className="text-sm text-gray-500">No products yet.</p>}{products.map(p=><div key={p.id} className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">{p.title}</p><p className="text-xs text-gray-500">{money(p.price)} · {p.product_type} · {p.shops?.name||'Unknown shop'} · <b>{p.status}</b></p><div className="flex gap-2 mt-2">{p.status!=='approved'&&<button onClick={()=>decide(p.id,'approved')} className="bg-green-600 text-white text-xs px-3 py-2 rounded-full">Approve</button>}{p.status!=='rejected'&&<button onClick={()=>decide(p.id,'rejected')} className="bg-red-600 text-white text-xs px-3 py-2 rounded-full">Reject</button>}<button onClick={()=>removeProduct(p.id)} className="border text-xs px-3 py-2 rounded-full">Delete</button></div></div>)}</div>}
 {tab==='sellers'&&<div className="space-y-2 mt-3">{shops.length===0 && !loading && <p className="text-sm text-gray-500">No shops yet.</p>}{shops.map(s=><div key={s.id} className="bg-white rounded-2xl border p-3 flex justify-between items-center"><div><p className="text-sm font-medium">{s.name} {isVerifiedSeller(s.owner_id) && <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800">✓ Verified</span>}</p><p className="text-xs text-gray-500">★ {s.rating} · {s.sales} sales</p></div><button onClick={()=>toggleShop(s)} className={`text-xs px-3 py-2 rounded-full ${s.is_approved?'bg-gray-200':'bg-green-600 text-white'}`}>{s.is_approved?'Suspend':'Approve'}</button></div>)}</div>}
 {tab==='payments'&&<div className="space-y-2 mt-3">{payments.length===0 && !loading && <p className="text-sm text-gray-500">No payments awaiting verification.</p>}{payments.map(p=><div key={p.id} className="bg-white rounded-2xl border p-3"><p className="text-sm font-medium">Order {p.order_id.slice(0,8)}…</p><p className="text-xs text-gray-500">{money(p.amount)} · {p.method}{p.provider?` (${p.provider})`:''} · Status: pending verification</p><div className="flex gap-2 mt-2"><button className="bg-green-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>verifyPayment(p.id,'paid')}>Verify & mark paid ✓</button><button className="bg-red-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>verifyPayment(p.id,'rejected')}>Reject</button></div></div>)}</div>}
 {tab==='kyc'&&<div className="space-y-2 mt-3">{kycList.length===0 && !loading && <p className="text-sm text-gray-500">No KYC submissions yet.</p>}{kycList.map(k=><div key={k.id} className="bg-white rounded-2xl border p-3"><div className="flex justify-between items-start"><div><p className="text-sm font-medium">{k.shop_name||'No shop yet'}</p><p className="text-xs text-gray-500">{k.email||k.user_id}</p></div><span className={`text-xs px-2 py-1 rounded-full ${k.status==='approved'?'bg-green-100 text-green-800':k.status==='rejected'?'bg-red-100 text-red-800':'bg-amber-100 text-amber-800'}`}>{k.status==='approved'?'✓ Verified':k.status}</span></div><p className="text-xs text-gray-600 mt-2"><b>{k.bank_account_holder}</b> · {k.bank_name}</p><p className="text-xs text-gray-600">Account {k.account_number} · IFSC {k.ifsc}{k.branch?` · ${k.branch}`:''}</p><p className="text-xs text-gray-600">PAN {k.pan_number} · Aadhaar {k.aadhaar_number}{k.gstin?` · GSTIN ${k.gstin}`:''}</p>{k.admin_note && <p className="text-xs text-red-600 mt-1">Note: {k.admin_note}</p>}{k.status!=='approved'&&<div className="flex gap-2 mt-2"><button className="bg-green-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>decideKyc(k,'approved')}>Approve KYC ✓</button><button className="bg-red-600 text-white text-xs px-3 py-2 rounded-full" onClick={()=>decideKyc(k,'rejected')}>Reject</button></div>}</div>)}</div>}
 </main>; }
