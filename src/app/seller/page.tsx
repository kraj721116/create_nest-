'use client';
import { useEffect, useState } from 'react'; import Link from 'next/link'; import { PRODUCTS, SHOPS } from '@/data/seed'; import { money } from '@/lib/format'; import { useStore } from '@/store/useStore'; import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
type RealProduct = { id:string; title:string; price:number; product_type:'digital'|'physical'; status:string; stock:number; sales:number; shops?:{name:string}|null };
type Category = { id:string; name:string };
export default function Seller(){
 const [title,setTitle]=useState(''); const [price,setPrice]=useState(''); const [type,setType]=useState<'digital'|'physical'>('physical');
 const [description,setDescription]=useState(''); const [categoryId,setCategoryId]=useState(''); const [stock,setStock]=useState('10'); const [shippingFee,setShippingFee]=useState('');
 // Real photo upload (no photo URLs): seller picks files, each is uploaded to
 // Supabase Storage via /api/seller/products/upload and the returned public URL
 // is sent with the listing. First photo = main photo. Max 4, JPEG/PNG/WebP, 5 MB each.
 type UploadedPhoto = { id:string; preview:string; url:string|null; name:string; status:'uploading'|'ready'|'error'; error?:string };
 const [photos,setPhotos]=useState<UploadedPhoto[]>([]);
 const [uploadingCount,setUploadingCount]=useState(0);
 const [msg,setMsg]=useState(''); const [err,setErr]=useState('');
 const [list,setList]=useState(PRODUCTS); const user=useStore(s=>s.user);
 // Real (Supabase) mode: signed in via Supabase. Demo mode: local seed data only.
 const [realMode,setRealMode]=useState<boolean|null>(null);
 const [shopName,setShopName]=useState<string|null>(null); const [shopApproved,setShopApproved]=useState(false);
 const [realProducts,setRealProducts]=useState<RealProduct[]>([]); const [categories,setCategories]=useState<Category[]>([]);
 const [loading,setLoading]=useState(true);
 // Bank account & KYC (real Supabase mode only; numbers only — no document uploads yet)
 const [kyc,setKyc]=useState<any>(null);
 const [kycHolder,setKycHolder]=useState(''); const [kycBank,setKycBank]=useState(''); const [kycAcct,setKycAcct]=useState(''); const [kycAcct2,setKycAcct2]=useState(''); const [kycIfsc,setKycIfsc]=useState(''); const [kycBranch,setKycBranch]=useState(''); const [kycPan,setKycPan]=useState(''); const [kycAadhaar,setKycAadhaar]=useState(''); const [kycGstin,setKycGstin]=useState('');
 const [kycMsg,setKycMsg]=useState(''); const [kycErr,setKycErr]=useState(''); const [kycSaving,setKycSaving]=useState(false);
 // KYC document uploads (PAN / Aadhaar card photos) — optional, alongside the
 // numbers. Photos go to the private kyc-documents bucket via /api/seller/kyc/upload;
 // only a "✓ Uploaded" badge is ever shown, never the photo itself (documents are
 // private — only the seller and the admin can view them, via a signed URL).
 type KycDoc = { preview:string; status:'uploading'|'ready'|'error'; error?:string };
 const [kycDocPan,setKycDocPan]=useState<KycDoc|null>(null);
 const [kycDocAadhaar,setKycDocAadhaar]=useState<KycDoc|null>(null);
 // Buyer–seller messages: unread count for the Messages card below.
 const [msgUnread,setMsgUnread]=useState(0);
 // Orders & tracking + sales report (real mode only).
 type SellerOrder = { id:string; buyer_email:string|null; total:number; status:string; payment_status:string; created_at:string; items:{product_title:string;qty:number;price:number;product_type:string}[]; shipment:{tracking_number:string|null;carrier:string|null;status:string;shipped_at:string|null;delivered_at:string|null}|null };
 const [sellerOrders,setSellerOrders]=useState<SellerOrder[]>([]);
 const [orderDrafts,setOrderDrafts]=useState<Record<string,{tracking:string;courier:string}>>({});
 const [orderBusy,setOrderBusy]=useState(''); const [orderMsg,setOrderMsg]=useState(''); const [orderErr,setOrderErr]=useState('');
 type SellerReport = { totals:{revenue:number;orderCount:number;paidOrderCount:number;unitsSold:number}; daily:{date:string;revenue:number;orders:number}[]; monthly:{month:string;revenue:number;orders:number}[]; topProducts:{title:string;revenue:number;qty:number}[] };
 const [sellerReport,setSellerReport]=useState<SellerReport|null>(null);
 // Payouts (real mode only): what the admin owes this shop and what was paid.
 type SellerPayout = { summary:{ shop_id:string; shop_name:string; gross:number; refunded:number; platform_fee:number; platform_fee_percent:number; paid_out:number; pending_payouts:number; net_payable:number; paid_order_count:number; pending_order_count:number }|null; payouts:{ id:string; amount:number; period_start:string|null; period_end:string|null; status:string; reference:string|null; admin_note:string|null; paid_at:string|null; created_at:string }[] };
 const [sellerPayouts,setSellerPayouts]=useState<SellerPayout|null>(null);
 // Per-product stock / price edit (real mode only).
 const [editDrafts,setEditDrafts]=useState<Record<string,{stock:string;price:string}>>({});
 const [editBusy,setEditBusy]=useState(''); const [editMsg,setEditMsg]=useState('');
 useEffect(()=>{ (async()=>{
   if(!isSupabaseConfigured){ setRealMode(false); setLoading(false); return; }
   const sb=createClient(); const { data:{user: sbUser} } = await sb.auth.getUser();
   if(!sbUser){ setRealMode(false); setLoading(false); return; }
   setRealMode(true);
   try{
     const [mine, cats] = await Promise.all([
       fetch('/api/seller/products').then(r=>r.json()),
       sb.from('categories').select('id,name').order('name'),
     ]);
     if(mine.error) throw new Error(mine.error);
     setShopName(mine.shop? mine.shop.name : null); setShopApproved(Boolean(mine.shop?.is_approved));
     setRealProducts(mine.products||[]);
     if(cats.data) setCategories(cats.data as Category[]);
     const kycRes = await fetch('/api/seller/kyc').then(r=>r.json()).catch(()=>({kyc:null}));
     if(kycRes.kyc) setKyc(kycRes.kyc);
     const msgRes = await fetch('/api/messages').then(r=>r.json()).catch(()=>({unread_total:0}));
     if(typeof msgRes.unread_total==='number') setMsgUnread(msgRes.unread_total);
     const ordRes = await fetch('/api/seller/orders').then(r=>r.json()).catch(()=>({orders:[]}));
     if(Array.isArray(ordRes.orders)){
       setSellerOrders(ordRes.orders);
       const drafts: Record<string,{tracking:string;courier:string}> = {};
       for(const o of ordRes.orders) drafts[o.id] = { tracking: o.shipment?.tracking_number||'', courier: o.shipment?.carrier||'' };
       setOrderDrafts(drafts);
     }
     const repRes = await fetch('/api/seller/report').then(r=>r.json()).catch(()=>null);
     if(repRes && repRes.totals) setSellerReport(repRes);
     const payRes = await fetch('/api/seller/payouts').then(r=>r.json()).catch(()=>null);
     if(payRes && !payRes.error) setSellerPayouts(payRes);
   }catch(e:any){ setErr(e.message||'Could not load your listings'); }
   setLoading(false);
 })(); },[]);
 const mine = realMode ? realProducts : list.filter(p=>p.shop_id===SHOPS[0].id);
 const sales = mine.reduce((a,p)=>a+p.sales*p.price,0);
 const submitKyc = async (e:React.FormEvent)=>{
   e.preventDefault(); setKycMsg(''); setKycErr('');
   if(kycAcct!==kycAcct2){ setKycErr('Account numbers do not match — please re-enter them.'); return; }
   setKycSaving(true);
   try{
     const res = await fetch('/api/seller/kyc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bank_account_holder:kycHolder, bank_name:kycBank, account_number:kycAcct, ifsc:kycIfsc, branch:kycBranch, pan_number:kycPan, aadhaar_number:kycAadhaar, gstin:kycGstin})});
     const data = await res.json();
     if(!res.ok) throw new Error(data.error||'Could not save KYC');
     setKyc(data.kyc); setKycMsg('✓ KYC submitted — pending admin verification. Your status will change to Verified once the admin approves it.');
     setKycAcct(''); setKycAcct2(''); setKycPan(''); setKycAadhaar(''); setKycGstin('');
   }catch(e:any){ setKycErr(e.message||'Could not save KYC'); }
   setKycSaving(false);
 };
 const onKycDocFile = async (docType:'pan'|'aadhaar', files: FileList | null)=>{
   const f = files && files[0];
   if(!f) return;
   const setDoc = docType==='pan' ? setKycDocPan : setKycDocAadhaar;
   if(!['image/jpeg','image/png','image/webp'].includes(f.type)){ setKycErr(`"${f.name}" is not a JPEG, PNG or WebP image.`); return; }
   if(f.size > 5*1024*1024){ setKycErr(`"${f.name}" is larger than 5 MB.`); return; }
   if(f.size === 0){ setKycErr(`"${f.name}" is empty.`); return; }
   setKycErr('');
   setDoc({ preview:URL.createObjectURL(f), status:'uploading' });
   try{
     const fd = new FormData(); fd.append('file', f); fd.append('document_type', docType);
     const res = await fetch('/api/seller/kyc/upload',{method:'POST', body:fd});
     const data = await res.json();
     if(!res.ok) throw new Error(data.error||'Upload failed');
     setDoc(prev=> prev ? {...prev, status:'ready'} : prev);
     const kycRes = await fetch('/api/seller/kyc').then(r=>r.json()).catch(()=>({kyc:null}));
     if(kycRes.kyc) setKyc(kycRes.kyc);
     setKycMsg(`✓ ${docType==='pan'?'PAN':'Aadhaar'} card photo uploaded — only you and the admin can see it.`);
   }catch(e:any){
     setDoc(prev=> prev ? {...prev, status:'error', error:e.message||'Upload failed'} : prev);
     setKycErr(e.message||'Document upload failed');
   }
 };
 const onPhotoFiles = async (files: FileList | null)=>{
   if(!files || !files.length) return;
   if(!realMode){ setErr('Sign in to upload your own photos.'); return; }
   setErr('');
   const room = 4 - photos.length;
   if(room<=0){ setErr('You can add up to 4 photos per product.'); return; }
   const picked = Array.from(files).slice(0, room);
   if(files.length>room) setErr(`Only the first ${room} photo(s) were added — max 4 per product.`);
   const valid: File[] = [];
   for(const f of picked){
     if(!['image/jpeg','image/png','image/webp'].includes(f.type)){ setErr(`"${f.name}" is not a JPEG, PNG or WebP image.`); continue; }
     if(f.size > 5*1024*1024){ setErr(`"${f.name}" is larger than 5 MB.`); continue; }
     if(f.size === 0){ setErr(`"${f.name}" is empty.`); continue; }
     valid.push(f);
   }
   if(!valid.length) return;
   const batch = valid.map((f,i)=>({id:`ph-${Date.now()}-${i}`, preview:URL.createObjectURL(f), url:null as string|null, name:f.name, status:'uploading' as const}));
   setPhotos(prev=>[...prev, ...batch]);
   setUploadingCount(c=>c+valid.length);
   await Promise.all(valid.map(async (f,i)=>{
     try{
       const fd = new FormData(); fd.append('file', f);
       const res = await fetch('/api/seller/products/upload',{method:'POST', body:fd});
       const data = await res.json();
       if(!res.ok) throw new Error(data.error||'Upload failed');
       setPhotos(prev=>prev.map(p=> p.id===batch[i].id ? {...p, url:data.url, status:'ready'} : p));
     }catch(e:any){
       const m = e.message||'Upload failed';
       setPhotos(prev=>prev.map(p=> p.id===batch[i].id ? {...p, status:'error', error:m} : p));
       setErr(m);
     }finally{ setUploadingCount(c=>c-1); }
   }));
 };
 const removePhoto = (id:string)=>{
   setPhotos(prev=>{ const p = prev.find(x=>x.id===id); if(p) URL.revokeObjectURL(p.preview); return prev.filter(x=>x.id!==id); });
 };
 const saveTracking = async (orderId:string, markShipped:boolean)=>{
   const d = orderDrafts[orderId]||{tracking:'',courier:''};
   setOrderMsg(''); setOrderErr('');
   if(!d.tracking.trim()){ setOrderErr('Add a tracking number first.'); return; }
   setOrderBusy(orderId);
   try{
     const res = await fetch('/api/seller/orders',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:orderId, tracking_number:d.tracking.trim(), courier_name:d.courier.trim()||undefined, status: markShipped ? 'shipped' : undefined})});
     const data = await res.json();
     if(!res.ok) throw new Error(data.error||'Could not save tracking');
     setSellerOrders(prev=>prev.map(o=> o.id===orderId ? {...data.order, buyer_email:o.buyer_email, items:o.items, shipment:data.shipment} : o));
     setOrderMsg(`✓ Tracking saved for order ${orderId.slice(0,8)}… — the buyer can now see it on the tracking page.`);
   }catch(e:any){ setOrderErr(e.message||'Could not save tracking'); }
   setOrderBusy('');
 };
 const markDelivered = async (orderId:string)=>{
   setOrderMsg(''); setOrderErr(''); setOrderBusy(orderId);
   try{
     const res = await fetch('/api/seller/orders',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:orderId, status:'delivered'})});
     const data = await res.json();
     if(!res.ok) throw new Error(data.error||'Could not update order');
     setSellerOrders(prev=>prev.map(o=> o.id===orderId ? {...data.order, buyer_email:o.buyer_email, items:o.items, shipment:data.shipment} : o));
     setOrderMsg(`✓ Order ${orderId.slice(0,8)}… marked delivered.`);
   }catch(e:any){ setOrderErr(e.message||'Could not update order'); }
   setOrderBusy('');
 };
 const saveProductEdit = async (productId:string)=>{
   const d = editDrafts[productId];
   if(!d) return;
   setEditMsg(''); setOrderErr('');
   setEditBusy(productId);
   try{
     const res = await fetch(`/api/seller/products/${productId}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({stock:Number(d.stock), price:Number(d.price)})});
     const data = await res.json();
     if(!res.ok) throw new Error(data.error||'Could not update listing');
     setRealProducts(prev=>prev.map(p=> p.id===productId ? {...p, stock:data.product.stock, price:data.product.price} : p));
     setEditMsg(`✓ "${data.product.title}" updated — stock ${data.product.stock}, price ${money(data.product.price)}.`);
   }catch(e:any){ setOrderErr(e.message||'Could not update listing'); }
   setEditBusy('');
 };
 const submit = async (e:React.FormEvent)=>{
   e.preventDefault(); setMsg(''); setErr('');
   if(!title.trim()||!price){ setErr('Title and price are required.'); return; }
   if(uploadingCount>0){ setErr('Wait for your photos to finish uploading, then publish.'); return; }
   if(photos.some(p=>p.status==='error')){ setErr('One of your photos failed to upload — remove it or try again.'); return; }
   if(realMode){
     try{
       const res = await fetch('/api/seller/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title, price:Number(price), product_type:type, description, category_id:categoryId||null, stock:Number(stock)||0, shipping_fee: shippingFee==='' ? undefined : Number(shippingFee), image_urls: photos.filter(p=>p.url).map(p=>p.url)})});
       const data = await res.json();
       if(!res.ok) throw new Error(data.error||'Could not create listing');
       setRealProducts([{id:data.product.id,title:data.product.title,price:data.product.price,product_type:data.product.product_type,status:data.product.status,stock:data.product.stock,sales:0},...realProducts]);
       setShopName(data.shop.name); setShopApproved(Boolean(data.shop.is_approved));
       setMsg(`✓ Listed as Pending in Supabase — an admin must approve it before buyers see it.${data.is_new_shop?' Your shop "'+data.shop.name+'" was created.':''}`);
       setTitle(''); setPrice(''); setDescription(''); setCategoryId(''); setStock('10'); setShippingFee('');
       photos.forEach(p=>URL.revokeObjectURL(p.preview)); setPhotos([]);
     }catch(e:any){ setErr(e.message||'Could not create listing'); }
     return;
   }
   // Demo-only fallback: not signed in via Supabase, so this never reaches the database or admin.
   setList([{id:'p-'+Date.now(),shop_id:SHOPS[0].id,category_id:'c7',title,description:'New listing — pending admin approval.',price:+price,product_type:type,status:'pending',stock:10,shipping_fee:type==='physical'?99:0,rating:0,review_count:0,sales:0,created_at:new Date().toISOString(),images:[{id:'x',url:'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=800'}]},...list]);
   setMsg('✓ Listed locally (demo only — sign in to list for real).'); setTitle(''); setPrice('');
 };
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Seller dashboard 🏪</h1>
 <p className="text-sm text-gray-500">{realMode ? (shopName ? `${shopName}${shopApproved?'':' · awaiting shop approval'}` : 'No shop yet — your first listing creates your shop') : (user?`signed in as ${user.name}`:'demo shop')}</p>
 {realMode===false && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">Demo mode — sign in to list products for real. Demo listings never reach the database or admin.</p>}
 {loading && <p className="text-sm text-gray-500 mt-2">Loading your listings…</p>}
 {err && <p className="text-sm text-red-600 mt-2">{err}</p>}
 <div className="grid grid-cols-3 gap-2 mt-3">{[[money(sales),'Earnings'],[mine.reduce((a,p)=>a+p.sales,0),'Sales'],[mine.length,'Listings']].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-3 text-center"><p className="font-bold text-sm">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>)}</div>
 {realMode && <Link href="/messages" className="flex items-center justify-between bg-white rounded-2xl border p-4 mt-2"><span className="font-semibold text-sm">💬 Messages</span><span className="text-sm text-gray-500">{msgUnread>0 ? `${msgUnread} unread message${msgUnread>1?'s':''}` : 'No unread messages'} →</span></Link>}
 <h2 className="font-bold mt-5">Bank account &amp; KYC 🏦</h2>
 {realMode===false && <p className="text-sm text-gray-500 mt-1">Sign in to add your bank account and complete KYC — this is how you become a verified seller.</p>}
 {realMode && <div className="bg-white rounded-2xl border p-4 mt-2 space-y-3">
  <div className="flex items-center justify-between"><p className="text-sm font-medium">Verification status</p>{!kyc && <span className="text-xs px-2 py-1 rounded-full bg-gray-100 text-gray-700">Not submitted</span>}{kyc?.status==='pending' && <span className="text-xs px-2 py-1 rounded-full bg-amber-100 text-amber-800">Pending verification</span>}{kyc?.status==='approved' && <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-800">✓ Verified seller</span>}{kyc?.status==='rejected' && <span className="text-xs px-2 py-1 rounded-full bg-red-100 text-red-800">Rejected — please resubmit</span>}</div>
  {kyc && kyc.bank_account_holder && <div className="text-sm bg-gray-50 rounded-xl p-3 space-y-1"><p><b>{kyc.bank_account_holder}</b> · {kyc.bank_name}</p><p className="text-gray-600">Account {kyc.account_number} · IFSC {kyc.ifsc}{kyc.branch?` · ${kyc.branch}`:''}</p><p className="text-gray-600">PAN {kyc.pan_number} · Aadhaar {kyc.aadhaar_number}{kyc.gstin?` · GSTIN ${kyc.gstin}`:''}</p></div>}
  {kyc?.status==='rejected' && kyc.admin_note && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">Admin note: {kyc.admin_note}</p>}
  {kyc?.status==='approved' && <p className="text-sm text-green-700">✓ Verified — your payouts will go to this bank account. To change bank details, submit the form again (status returns to Pending until the admin re-approves).</p>}
  {kyc?.status==='pending' && <p className="text-sm text-amber-700">Your details are with the admin for verification. Re-submitting replaces your saved details and resets the status to Pending.</p>}
  <p className="text-xs text-gray-500">🔒 Bank details are used only for payouts and are visible only to you and the admin. Full account / Aadhaar numbers are never shown on screen.</p>
  <form className="space-y-3" onSubmit={submitKyc}>
   <label className="block text-sm">Account holder name<input value={kycHolder} onChange={e=>setKycHolder(e.target.value)} placeholder="Name as per bank account" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
   <label className="block text-sm">Bank name<input value={kycBank} onChange={e=>setKycBank(e.target.value)} placeholder="e.g. State Bank of India" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
   <label className="block text-sm">Account number<input value={kycAcct} onChange={e=>setKycAcct(e.target.value)} inputMode="numeric" placeholder="9–18 digits" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
   <label className="block text-sm">Confirm account number<input value={kycAcct2} onChange={e=>setKycAcct2(e.target.value)} inputMode="numeric" placeholder="Re-enter account number" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
   <div className="flex gap-2"><label className="block text-sm flex-1">IFSC<input value={kycIfsc} onChange={e=>setKycIfsc(e.target.value.toUpperCase())} placeholder="SBIN0123456" className="w-full border rounded-xl px-3 py-3 mt-1"/></label><label className="block text-sm flex-1">Branch (optional)<input value={kycBranch} onChange={e=>setKycBranch(e.target.value)} placeholder="Branch name" className="w-full border rounded-xl px-3 py-3 mt-1"/></label></div>
   <label className="block text-sm">PAN number<input value={kycPan} onChange={e=>setKycPan(e.target.value.toUpperCase())} placeholder="ABCDE1234F" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
   <label className="block text-sm">Aadhaar number<input value={kycAadhaar} onChange={e=>setKycAadhaar(e.target.value)} inputMode="numeric" placeholder="12 digits" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
   <label className="block text-sm">GSTIN (optional)<input value={kycGstin} onChange={e=>setKycGstin(e.target.value.toUpperCase())} placeholder="15-character GSTIN, if you have one" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
   {kycMsg&&<p className="text-sm text-green-700">{kycMsg}</p>}{kycErr&&<p className="text-sm text-red-600">{kycErr}</p>}
   <button disabled={kycSaving} className="w-full bg-nest-600 text-white font-semibold py-3 rounded-full disabled:opacity-50">{kycSaving?'Saving…':(kyc?'Update bank details & KYC':'Submit bank details & KYC')}</button>
  </form>
  <div className="border-t pt-3 space-y-3">
   <p className="text-sm font-medium">Identity documents (optional, but speeds up verification)</p>
   <p className="text-xs text-gray-500">🔒 Your documents are private — only you and the admin can see them. They are stored in a private bucket and never shown publicly.</p>
   {([['pan','PAN card photo',kycDocPan],['aadhaar','Aadhaar card photo',kycDocAadhaar]] as const).map(([docType,label,doc])=>(
   <div key={docType}>
    <p className="text-sm">{label} {docType==='pan' ? (kyc?.pan_document && <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full">✓ Uploaded</span>) : (kyc?.aadhaar_document && <span className="text-xs bg-green-100 text-green-800 px-2 py-0.5 rounded-full">✓ Uploaded</span>)}</p>
    <label className="mt-1 flex items-center justify-center gap-2 border-2 border-dashed rounded-xl px-3 py-4 text-sm text-gray-600 cursor-pointer">
      📷 Upload {label.toLowerCase()} (JPEG, PNG or WebP, max 5 MB)
      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e=>{ onKycDocFile(docType, e.target.files); e.target.value=''; }} />
    </label>
    {doc && <div className="relative rounded-xl overflow-hidden border aspect-[3/2] mt-2 max-w-[240px]">
      <img src={doc.preview} alt={label} className="w-full h-full object-cover" />
      {doc.status==='uploading' && <span className="absolute inset-0 bg-white/70 flex items-center justify-center text-xs font-medium">Uploading…</span>}
      {doc.status==='error' && <span className="absolute inset-0 bg-red-50/90 flex items-center justify-center text-xs text-red-600 px-2 text-center">{doc.error||'Upload failed'}</span>}
      {doc.status==='ready' && <span className="absolute top-1 left-1 text-[10px] bg-green-600 text-white px-1.5 py-0.5 rounded-full">✓ Uploaded</span>}
    </div>}
   </div>))}
   <p className="text-xs text-gray-500">You can submit the numbers below without documents — but uploading both card photos helps the admin verify you faster.</p>
  </div>
 </div>}
 <h2 className="font-bold mt-5">Add a product</h2>
 <form className="bg-white rounded-2xl border p-4 mt-2 space-y-3" onSubmit={submit}>
  <label className="block text-sm">Title<input value={title} onChange={e=>setTitle(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Description<textarea value={description} onChange={e=>setDescription(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1" rows={2}/></label>
  <label className="block text-sm">Price (₹)<input value={price} onChange={e=>setPrice(e.target.value)} inputMode="decimal" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Category<select value={categoryId} onChange={e=>setCategoryId(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"><option value="">No category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  <div className="flex gap-2">{(['physical','digital'] as const).map(t=><button type="button" key={t} onClick={()=>setType(t)} className={`flex-1 py-3 rounded-full border capitalize ${type===t?'bg-nest-600 text-white':'bg-white'}`}>{t}</button>)}</div>
  <label className="block text-sm">Stock<input value={stock} onChange={e=>setStock(e.target.value)} inputMode="numeric" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Shipping fee (₹, physical only)<input value={shippingFee} onChange={e=>setShippingFee(e.target.value)} inputMode="decimal" placeholder={type==='physical'?'99':'0'} className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <div>
   <p className="text-sm">Product photos — up to 4 (first photo is the main photo)</p>
   {realMode===false && <p className="text-xs text-gray-500 mt-1">Sign in to upload your own photos.</p>}
   <label className={`mt-1 flex items-center justify-center gap-2 border-2 border-dashed rounded-xl px-3 py-4 text-sm text-gray-600 ${realMode===false?'opacity-50':'cursor-pointer'}`}>
     📷 Upload product photo (JPEG, PNG or WebP, max 5 MB each)
     <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={!realMode} onChange={e=>{ onPhotoFiles(e.target.files); e.target.value=''; }} />
   </label>
   {photos.length>0 && <div className="grid grid-cols-4 gap-2 mt-2">{photos.map(p=>(<div key={p.id} className="relative rounded-xl overflow-hidden border aspect-square">
     <img src={p.preview} alt={p.name} className="w-full h-full object-cover" />
     {p.status==='uploading' && <span className="absolute inset-0 bg-white/70 flex items-center justify-center text-[11px] font-medium px-1 text-center">Uploading…</span>}
     {p.status==='error' && <span className="absolute inset-0 bg-red-50/90 flex items-center justify-center text-[11px] text-red-600 px-1 text-center">{p.error||'Upload failed'}</span>}
     {p.status==='ready' && <span className="absolute top-1 left-1 text-[10px] bg-green-600 text-white px-1.5 py-0.5 rounded-full">✓ Uploaded</span>}
     <button type="button" onClick={()=>removePhoto(p.id)} className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs" aria-label="Remove photo">✕</button>
   </div>))}</div>}
   <p className="text-xs text-gray-500 mt-1">Your own photos — no photo URLs. If an upload fails, the error is shown here and the listing is not published with a demo image.</p>
  </div>
  {msg&&<p className="text-sm text-green-700">{msg}</p>}{err&&<p className="text-sm text-red-600">{err}</p>}<button className="w-full bg-nest-600 text-white font-semibold py-3 rounded-full">Publish listing (pending approval)</button></form>
 <h2 className="font-bold mt-5">My listings</h2><div className="space-y-2 mt-2">{mine.length===0 && <p className="text-sm text-gray-500">No listings yet.</p>}{mine.map(p=><div key={p.id} className="bg-white rounded-2xl border p-3"><div className="flex justify-between items-center"><div><p className="text-sm font-medium">{p.title}</p><p className="text-xs text-gray-500">{money(p.price)} · {p.sales} sold · Stock {p.stock}</p></div><span className={`text-xs px-2 py-1 rounded-full ${p.status==='approved'?'bg-green-100 text-green-800':'bg-amber-100 text-amber-800'}`}>{p.status}</span></div>{realMode && <div className="flex gap-2 mt-2 items-end"><label className="text-xs flex-1">Stock<input value={editDrafts[p.id]?.stock ?? String(p.stock)} onChange={e=>setEditDrafts(prev=>({...prev,[p.id]:{stock:e.target.value, price: editDrafts[p.id]?.price ?? String(p.price)}}))} inputMode="numeric" className="w-full border rounded-lg px-2 py-2 mt-1 text-sm"/></label><label className="text-xs flex-1">Price (₹)<input value={editDrafts[p.id]?.price ?? String(p.price)} onChange={e=>setEditDrafts(prev=>({...prev,[p.id]:{stock: editDrafts[p.id]?.stock ?? String(p.stock), price:e.target.value}}))} inputMode="decimal" className="w-full border rounded-lg px-2 py-2 mt-1 text-sm"/></label><button disabled={editBusy===p.id} onClick={()=>saveProductEdit(p.id)} className="text-xs bg-nest-600 text-white px-3 py-2 rounded-full disabled:opacity-50">{editBusy===p.id?'Saving…':'Save'}</button></div>}</div>)}</div>
 {editMsg&&<p className="text-sm text-green-700 mt-2">{editMsg}</p>}
 <h2 className="font-bold mt-5">Orders &amp; Tracking 📦</h2>
 {realMode===false && <p className="text-sm text-gray-500 mt-1">Sign in to see your real orders and add tracking numbers.</p>}
 {realMode && sellerOrders.length===0 && <p className="text-sm text-gray-500 mt-1">No orders yet — when a buyer pays for your product, it will appear here and you can add its tracking number.</p>}
 {realMode && sellerOrders.map(o=><article key={o.id} className="bg-white rounded-2xl border p-4 mt-2">
   <div className="flex justify-between items-start gap-2"><div><p className="text-sm font-medium">Order {o.id.slice(0,8)}…</p><p className="text-xs text-gray-500">{o.buyer_email||'Buyer'} · {new Date(o.created_at).toLocaleDateString()}</p></div><span className={`text-xs px-2 py-1 rounded-full ${o.status==='delivered'?'bg-emerald-100 text-emerald-800':o.status==='shipped'?'bg-indigo-100 text-indigo-800':o.status==='paid'||o.status==='processing'?'bg-blue-100 text-blue-800':'bg-amber-100 text-amber-800'}`}>{o.status.replace('_',' ')}</span></div>
   {o.items.map((it,i)=><p key={i} className="text-sm mt-1">• {it.qty} × {it.product_title} — {money(it.price*it.qty)}</p>)}
   <p className="text-sm font-bold mt-1">Total {money(o.total)} · Payment: {o.payment_status}</p>
   {o.shipment?.tracking_number && <p className="text-xs text-gray-600 mt-1">Tracking: <b>{o.shipment.tracking_number}</b>{o.shipment.carrier?` · ${o.shipment.carrier}`:''}{o.shipment.shipped_at?` · shipped ${new Date(o.shipment.shipped_at).toLocaleDateString()}`:''}</p>}
   {o.status==='pending_payment' && <p className="text-xs text-amber-700 mt-1">Not paid yet — add tracking only after the payment is verified.</p>}
   <div className="grid grid-cols-2 gap-2 mt-2">
     <label className="text-xs">Tracking number<input value={orderDrafts[o.id]?.tracking||''} onChange={e=>setOrderDrafts(prev=>({...prev,[o.id]:{tracking:e.target.value, courier: orderDrafts[o.id]?.courier||''}}))} placeholder="e.g. 1234567890" className="w-full border rounded-lg px-2 py-2 mt-1 text-sm"/></label>
     <label className="text-xs">Courier<input value={orderDrafts[o.id]?.courier||''} onChange={e=>setOrderDrafts(prev=>({...prev,[o.id]:{tracking: orderDrafts[o.id]?.tracking||'', courier:e.target.value}}))} placeholder="Delhivery, DTDC, India Post…" className="w-full border rounded-lg px-2 py-2 mt-1 text-sm"/></label>
   </div>
   <div className="flex gap-2 mt-2">
     <button disabled={orderBusy===o.id} onClick={()=>saveTracking(o.id, true)} className="text-xs bg-nest-600 text-white px-3 py-2 rounded-full disabled:opacity-50">{orderBusy===o.id?'Saving…':'Save tracking & mark shipped'}</button>
     {o.status==='shipped' && <button disabled={orderBusy===o.id} onClick={()=>markDelivered(o.id)} className="text-xs border border-emerald-600 text-emerald-700 px-3 py-2 rounded-full disabled:opacity-50">Mark delivered</button>}
   </div>
 </article>)}
 {orderMsg&&<p className="text-sm text-green-700 mt-2">{orderMsg}</p>}{orderErr&&<p className="text-sm text-red-600 mt-2">{orderErr}</p>}
 <h2 className="font-bold mt-5">Sales report 📈</h2>
 {realMode===false && <p className="text-sm text-gray-500 mt-1">Sign in to see your real sales report.</p>}
 {realMode && sellerReport && <div>
   <div className="grid grid-cols-3 gap-2 mt-2">{[[money(sellerReport.totals.revenue),'Revenue (paid orders)'],[sellerReport.totals.paidOrderCount,'Paid orders'],[sellerReport.totals.unitsSold,'Units sold']].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-3 text-center"><p className="font-bold text-sm">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>)}</div>
   <h3 className="font-semibold text-sm mt-4">Last 30 days</h3>
   {sellerReport.daily.filter(d=>d.orders>0).length===0 ? <p className="text-sm text-gray-500 mt-1">No paid sales in the last 30 days yet.</p> : <div className="space-y-1 mt-2">{sellerReport.daily.filter(d=>d.orders>0).map(d=><div key={d.date} className="bg-white rounded-xl border px-3 py-2 flex justify-between text-sm"><span>{d.date} · {d.orders} order{d.orders>1?'s':''}</span><b>{money(d.revenue)}</b></div>)}</div>}
   <h3 className="font-semibold text-sm mt-4">Last 6 months</h3>
   {sellerReport.monthly.filter(m=>m.orders>0).length===0 ? <p className="text-sm text-gray-500 mt-1">No paid sales in the last 6 months yet.</p> : <div className="space-y-1 mt-2">{sellerReport.monthly.filter(m=>m.orders>0).map(m=><div key={m.month} className="bg-white rounded-xl border px-3 py-2 flex justify-between text-sm"><span>{m.month} · {m.orders} order{m.orders>1?'s':''}</span><b>{money(m.revenue)}</b></div>)}</div>}
   <h3 className="font-semibold text-sm mt-4">Top products</h3>
   {sellerReport.topProducts.length===0 ? <p className="text-sm text-gray-500 mt-1">No paid sales yet.</p> : <div className="space-y-1 mt-2">{sellerReport.topProducts.map((p,i)=><div key={p.title} className="bg-white rounded-xl border px-3 py-2 flex justify-between text-sm"><span>{i+1}. {p.title} · {p.qty} sold</span><b>{money(p.revenue)}</b></div>)}</div>}
 </div>}
 <h2 className="font-bold mt-5">Payouts 💸</h2>
 {realMode===false && <p className="text-sm text-gray-500 mt-1">Sign in to see your payouts.</p>}
 {realMode && sellerPayouts?.summary && <div>
   <div className="grid grid-cols-2 gap-2 mt-2">{[[money(sellerPayouts.summary.gross),'Gross (paid orders)'],[money(sellerPayouts.summary.refunded),'Refunded'],[money(sellerPayouts.summary.platform_fee),`Platform fee (${sellerPayouts.summary.platform_fee_percent}%)`],[money(sellerPayouts.summary.paid_out),'Already paid'],[money(sellerPayouts.summary.net_payable),'Net payable']].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-3 text-center"><p className="font-bold text-sm">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>)}</div>
   <p className="text-xs text-gray-500 mt-2">Platform fee is {sellerPayouts.summary.platform_fee_percent}% of each paid sale — deducted from your payout (the buyer total never changes). On a ₹500 sale, ₹{Math.round(500*sellerPayouts.summary.platform_fee_percent/100)} is CreateNest&apos;s and ₹{500-Math.round(500*sellerPayouts.summary.platform_fee_percent/100)} is yours. The admin pays you by bank/UPI and records it here; payouts never move money inside the app.{sellerPayouts.summary.pending_payouts>0?` ${money(sellerPayouts.summary.pending_payouts)} is recorded as pending.`:''}</p>
   <h3 className="font-semibold text-sm mt-4">Payout history</h3>
   {sellerPayouts.payouts.length===0 ? <p className="text-sm text-gray-500 mt-1">No payouts recorded yet — when the admin pays you, it will show here.</p> : <div className="space-y-1 mt-2">{sellerPayouts.payouts.map(p=><div key={p.id} className="bg-white rounded-xl border px-3 py-2"><div className="flex justify-between text-sm"><span className="font-medium">{money(p.amount)}</span><span className={`text-xs px-2 py-0.5 rounded-full ${p.status==='paid'?'bg-green-100 text-green-800':'bg-amber-100 text-amber-800'}`}>{p.status}</span></div><p className="text-xs text-gray-500 mt-1">{p.period_start||p.period_end?`${p.period_start||''}${p.period_end?` → ${p.period_end}`:''} · `:''}{p.reference?`Ref: ${p.reference} · `:''}{new Date(p.created_at).toLocaleDateString()}</p>{p.admin_note && <p className="text-xs text-gray-600">{p.admin_note}</p>}</div>)}</div>}
 </div>}</main>; }
