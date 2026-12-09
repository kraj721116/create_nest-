'use client';
import { useParams } from 'next/navigation'; import Link from 'next/link'; import { useEffect, useState } from 'react'; import { productById, enrich, PRODUCTS } from '@/data/seed'; import { money } from '@/lib/format'; import { useStore } from '@/store/useStore';
import { fetchLiveProduct, fetchLiveProducts } from '@/lib/live-products';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type { Product } from '@/lib/types';
export default function ProductPage(){
  const { id } = useParams(); const pid=String(id);
  // Seed products resolve instantly; real DB products (UUID ids) are fetched
  // from GET /api/products?id=… — without this the page 404'd for every real listing.
  const [live,setLive]=useState<Product|null>(null); const [loading,setLoading]=useState(false);
  const seedRaw = productById(pid);
  useEffect(()=>{ if(seedRaw) return; let on=true; setLoading(true); fetchLiveProduct(pid).then(p=>{ if(on) setLive(p); }).catch(()=>{}).finally(()=>{ if(on) setLoading(false); }); return ()=>{ on=false; }; },[pid]);
  const [liveRelated,setLiveRelated]=useState<Product[]>([]);
  useEffect(()=>{ fetchLiveProducts().then(setLiveRelated).catch(()=>{}); },[]);
  // Signed-in buyer id — the "Message seller" button is hidden for guests and
  // for the shop owner (you cannot message your own shop).
  const [myId,setMyId]=useState<string|null>(null);
  useEffect(()=>{ if(!isSupabaseConfigured) return; createClient().auth.getUser().then(({data})=>setMyId(data.user?.id||null)).catch(()=>{}); },[]);
  const [qty,setQty]=useState(1); const [tab,setTab]=useState<'details'|'reviews'|'shipping'>('details');
  const add=useStore(s=>s.addToCart); const toggleWish=useStore(s=>s.toggleWish); const wished=useStore(s=>s.wishlist.includes(pid)); const reviews=useStore(s=>s.reviews[pid]||[]); const addReview=useStore(s=>s.addReview);
  const [rating,setRating]=useState(5); const [comment,setComment]=useState('');
  if(!seedRaw && loading) return <main className="p-6 text-center"><p className="text-3xl">⏳</p><p className="font-bold mt-2">Loading product…</p></main>;
  const raw = seedRaw || live;
  if(!raw) return <main className="p-6 text-center"><p className="text-3xl">😕</p><p className="font-bold mt-2">Product not found</p><Link href="/marketplace" className="text-nest-600">Back to marketplace →</Link></main>;
  const p=enrich(raw);
  const related=[...liveRelated.filter(x=>x.id!==p.id && x.category_id===p.category_id), ...PRODUCTS.filter(x=>x.id!==p.id && x.category_id===p.category_id)].map(enrich).filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i);
  return <main className="pb-4 lg:pt-8">
    <div className="lg:grid lg:grid-cols-2 lg:gap-10 lg:items-start">
    <div className="lg:sticky lg:top-24"><img src={p.images[0]?.url} alt={p.title} className="w-full aspect-square object-cover lg:rounded-3xl lg:shadow-[0_30px_60px_-20px_rgba(43,33,29,.4)]" /></div>
    <div className="px-4 pt-4 lg:px-0 lg:pt-0">
      <div className="flex justify-between gap-2"><h1 className="font-bold text-xl leading-snug">{p.title}</h1><button onClick={()=>toggleWish(p.id)} aria-label="Save" className="text-2xl h-9">{wished?'❤️':'🤍'}</button></div>
      {p.is_live && <p className="mt-1"><span className="bg-emerald-600 text-white text-[11px] font-semibold px-2 py-1 rounded-full">● Live listing</span></p>}
      <p className="text-sm text-gray-500 mt-1">★ {p.rating||'New'} {p.review_count>0&&`(${p.review_count} reviews)`} · {p.sales} sold · by <Link href={`/shop/${p.shop_id}`} className="text-nest-600 underline">{p.shop?.name}</Link></p>
      <p className="text-2xl font-bold mt-3">{money(p.price)} {p.compare_at_price&&<span className="text-base text-gray-400 line-through font-normal">{money(p.compare_at_price)}</span>}</p>
      <p className="text-xs mt-1">{p.product_type==='digital'?'⚡ Instant download after verified payment':'📦 Ships in 2–3 days · + '+money(p.shipping_fee)+' shipping · Stock: '+p.stock}</p>
      <div className="flex items-center gap-3 mt-4"><label className="text-sm">Qty</label><div className="flex items-center border rounded-full overflow-hidden"><button aria-label="Decrease" className="px-4" onClick={()=>setQty(Math.max(1,qty-1))}>−</button><span className="w-8 text-center font-semibold">{qty}</span><button aria-label="Increase" className="px-4" onClick={()=>setQty(Math.min(p.stock||99,qty+1))}>+</button></div>
      <button onClick={()=>{add(p.id,qty); alert('Added to cart ✓')}} className="btn-glossy flex-1 text-white font-semibold py-3 rounded-full">Add to cart</button></div>
      {p.is_live && myId && p.shop?.owner_id && myId!==p.shop.owner_id && <Link href={`/messages?shop_id=${p.shop_id}&product_id=${p.id}`} className="mt-3 inline-block border border-nest-600 text-nest-600 font-semibold px-4 py-2.5 rounded-full text-sm">💬 Message seller</Link>}
      {p.is_live && !myId && <p className="text-xs text-gray-500 mt-3"><Link href="/login" className="text-nest-600 underline">Sign in</Link> to message the seller about size, colour or delivery.</p>}
      <div className="flex gap-2 mt-5">{(['details','reviews','shipping'] as const).map(t=><button key={t} onClick={()=>setTab(t)} className={`px-4 py-2 rounded-full text-sm capitalize ${tab===t?'bg-nest-900 text-white':'bg-white border'}`}>{t}</button>)}</div>
      {tab==='details'&&<p className="text-sm leading-relaxed mt-3 whitespace-pre-line">{p.description}</p>}
      {tab==='shipping'&&<p className="text-sm mt-3">{p.product_type==='digital'?'No shipping — your file is available in Downloads after your payment is verified. A secure signed link is created just for you.':'Tracked shipping. You will get a tracking number when your order ships, and can follow it in Orders → Tracking.'}</p>}
      {tab==='reviews'&&<div className="mt-3 space-y-3">{reviews.length===0&&<p className="text-sm text-gray-500">No reviews yet — be the first.</p>}{reviews.map((r,i)=><div key={i} className="bg-white rounded-xl border p-3"><p>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)} · <b>{r.name}</b></p><p className="text-sm mt-1">{r.comment}</p></div>)}
        <form className="bg-white rounded-xl border p-3 mt-2" onSubmit={e=>{e.preventDefault(); if(!comment.trim()) return; addReview(p.id,{rating,comment,name:'You'}); setComment(''); alert('Thanks! Review saved.')}}><p className="font-semibold text-sm">Write a review</p><select value={rating} onChange={e=>setRating(+e.target.value)} className="border rounded-lg px-2 py-2 mt-2 w-full"><option value={5}>★★★★★ (5)</option><option value={4}>★★★★ (4)</option><option value={3}>★★★ (3)</option><option value={2}>★★ (2)</option><option value={1}>★ (1)</option></select><textarea value={comment} onChange={e=>setComment(e.target.value)} placeholder="How was it?" className="border rounded-lg p-2 mt-2 w-full" rows={3}/><button className="bg-nest-600 text-white px-4 py-2 rounded-full text-sm mt-2">Submit review</button></form></div>}
      {related.length>0&&<><h2 className="font-bold mt-6">You may also like</h2><div className="flex gap-3 overflow-x-auto no-scrollbar mt-2">{related.map(r=><Link key={r.id} href={`/product/${r.id}`} className="shrink-0 w-36 bg-white rounded-xl border overflow-hidden"><img src={r.images[0]?.url} className="h-28 w-full object-cover" alt={r.title}/><p className="text-xs p-2 line-clamp-2">{r.title}</p><p className="text-xs font-bold px-2 pb-2">{money(r.price)}</p></Link>)}</div></>}
    </div>
    </div>
  </main>;
}
