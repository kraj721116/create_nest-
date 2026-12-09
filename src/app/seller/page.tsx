'use client';
import { useEffect, useState } from 'react'; import { PRODUCTS, SHOPS } from '@/data/seed'; import { money } from '@/lib/format'; import { useStore } from '@/store/useStore'; import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
type RealProduct = { id:string; title:string; price:number; product_type:'digital'|'physical'; status:string; stock:number; sales:number; shops?:{name:string}|null };
type Category = { id:string; name:string };
export default function Seller(){
 const [title,setTitle]=useState(''); const [price,setPrice]=useState(''); const [type,setType]=useState<'digital'|'physical'>('physical');
 const [description,setDescription]=useState(''); const [categoryId,setCategoryId]=useState(''); const [stock,setStock]=useState('10'); const [shippingFee,setShippingFee]=useState(''); const [imageUrl,setImageUrl]=useState('');
 const [msg,setMsg]=useState(''); const [err,setErr]=useState('');
 const [list,setList]=useState(PRODUCTS); const user=useStore(s=>s.user);
 // Real (Supabase) mode: signed in via Supabase. Demo mode: local seed data only.
 const [realMode,setRealMode]=useState<boolean|null>(null);
 const [shopName,setShopName]=useState<string|null>(null); const [shopApproved,setShopApproved]=useState(false);
 const [realProducts,setRealProducts]=useState<RealProduct[]>([]); const [categories,setCategories]=useState<Category[]>([]);
 const [loading,setLoading]=useState(true);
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
   }catch(e:any){ setErr(e.message||'Could not load your listings'); }
   setLoading(false);
 })(); },[]);
 const mine = realMode ? realProducts : list.filter(p=>p.shop_id===SHOPS[0].id);
 const sales = mine.reduce((a,p)=>a+p.sales*p.price,0);
 const submit = async (e:React.FormEvent)=>{
   e.preventDefault(); setMsg(''); setErr('');
   if(!title.trim()||!price){ setErr('Title and price are required.'); return; }
   if(realMode){
     try{
       const res = await fetch('/api/seller/products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title, price:Number(price), product_type:type, description, category_id:categoryId||null, stock:Number(stock)||0, shipping_fee: shippingFee==='' ? undefined : Number(shippingFee), image_url:imageUrl||null})});
       const data = await res.json();
       if(!res.ok) throw new Error(data.error||'Could not create listing');
       setRealProducts([{id:data.product.id,title:data.product.title,price:data.product.price,product_type:data.product.product_type,status:data.product.status,stock:data.product.stock,sales:0},...realProducts]);
       setShopName(data.shop.name); setShopApproved(Boolean(data.shop.is_approved));
       setMsg(`✓ Listed as Pending in Supabase — an admin must approve it before buyers see it.${data.is_new_shop?' Your shop "'+data.shop.name+'" was created.':''}`);
       setTitle(''); setPrice(''); setDescription(''); setCategoryId(''); setStock('10'); setShippingFee(''); setImageUrl('');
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
 <h2 className="font-bold mt-5">Add a product</h2>
 <form className="bg-white rounded-2xl border p-4 mt-2 space-y-3" onSubmit={submit}>
  <label className="block text-sm">Title<input value={title} onChange={e=>setTitle(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Description<textarea value={description} onChange={e=>setDescription(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1" rows={2}/></label>
  <label className="block text-sm">Price (₹)<input value={price} onChange={e=>setPrice(e.target.value)} inputMode="decimal" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Category<select value={categoryId} onChange={e=>setCategoryId(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"><option value="">No category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  <div className="flex gap-2">{(['physical','digital'] as const).map(t=><button type="button" key={t} onClick={()=>setType(t)} className={`flex-1 py-3 rounded-full border capitalize ${type===t?'bg-nest-600 text-white':'bg-white'}`}>{t}</button>)}</div>
  <label className="block text-sm">Stock<input value={stock} onChange={e=>setStock(e.target.value)} inputMode="numeric" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Shipping fee (₹, physical only)<input value={shippingFee} onChange={e=>setShippingFee(e.target.value)} inputMode="decimal" placeholder={type==='physical'?'99':'0'} className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Photo URL (optional)<input value={imageUrl} onChange={e=>setImageUrl(e.target.value)} placeholder="https://…" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  {msg&&<p className="text-sm text-green-700">{msg}</p>}{err&&<p className="text-sm text-red-600">{err}</p>}<button className="w-full bg-nest-600 text-white font-semibold py-3 rounded-full">Publish listing (pending approval)</button></form>
 <h2 className="font-bold mt-5">My listings</h2><div className="space-y-2 mt-2">{mine.length===0 && <p className="text-sm text-gray-500">No listings yet.</p>}{mine.map(p=><div key={p.id} className="bg-white rounded-2xl border p-3 flex justify-between items-center"><div><p className="text-sm font-medium">{p.title}</p><p className="text-xs text-gray-500">{money(p.price)} · {p.sales} sold · Stock {p.stock}</p></div><span className={`text-xs px-2 py-1 rounded-full ${p.status==='approved'?'bg-green-100 text-green-800':'bg-amber-100 text-amber-800'}`}>{p.status}</span></div>)}</div>
 <h2 className="font-bold mt-5">Orders to fulfil</h2><p className="text-sm text-gray-500 mt-1">When an order is Paid, add the tracking number here. (Demo: no paid orders yet — place an order, then ask an admin to verify it.)</p></main>; }
