
'use client';
import { useSearchParams } from 'next/navigation'; import { Suspense, useEffect, useMemo, useState } from 'react';
import ProductCard from '@/components/ProductCard'; import { APPROVED, CATEGORIES } from '@/data/seed';
import { fetchLiveProducts, mergeProducts } from '@/lib/live-products';
import type { Product } from '@/lib/types';
function Inner(){
  const sp=useSearchParams(); const q=(sp.get('q')||'').toLowerCase(); const cat=sp.get('category')||''; const type=sp.get('type')||'';
  const [sort,setSort]=useState(sp.get('sort')||'popular'); const [max,setMax]=useState(5000);
  const [live,setLive]=useState<Product[]>([]);
  useEffect(()=>{ fetchLiveProducts().then(setLive).catch(()=>{}); },[]);
  const list=useMemo(()=>{ const all=mergeProducts(live);
    // Search matches real titles/descriptions AND shop names, so a buyer
    // searching "Digital products" or "Raj" finds the real listing.
    // Category filter matches by seed id OR by category slug, because real
    // products carry DB category UUIDs, not seed ids (c1..c8).
    const seedCat=CATEGORIES.find(c=>c.id===cat);
    let l=all.filter(p=>(!q||(p.title+' '+p.description+' '+(p.shop?.name||'')).toLowerCase().includes(q))&&(!cat||p.category_id===cat||(seedCat&&p.category?.slug===seedCat.slug))&&(!type||p.product_type===type)&&p.price<=max);
    if(sort==='price-low') l=[...l].sort((a,b)=>a.price-b.price); if(sort==='price-high') l=[...l].sort((a,b)=>b.price-a.price);
    if(sort==='rating') l=[...l].sort((a,b)=>b.rating-a.rating); if(sort==='popular') l=[...l].sort((a,b)=>(b.is_live?1:0)-(a.is_live?1:0)||b.sales-a.sales); return l; },[q,cat,type,sort,max,live]);
  return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Marketplace {q&&<>— “{q}”</>}</h1>
    <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
      <select value={sort} onChange={e=>setSort(e.target.value)} className="bg-white border rounded-full px-3 py-2 text-sm" aria-label="Sort"><option value="popular">Most popular</option><option value="rating">Top rated</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select>
      <select value={type} onChange={e=>{const u=new URLSearchParams(sp.toString()); e.target.value?u.set('type',e.target.value):u.delete('type'); location.href='/marketplace?'+u.toString()}} className="bg-white border rounded-full px-3 py-2 text-sm" aria-label="Type"><option value="">All types</option><option value="digital">Digital</option><option value="physical">Physical</option></select>
      <label className="bg-white border rounded-full px-3 py-2 text-sm flex items-center gap-2">Max ₹<input type="number" value={max} onChange={e=>setMax(+e.target.value||5000)} className="w-16 outline-none" /></label>
    </div>
    <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">{CATEGORIES.map(c=><a key={c.id} href={`/marketplace?category=${c.id}`} className={`shrink-0 px-3 py-1.5 rounded-full text-xs border ${cat===c.id?'bg-nest-600 text-white':'bg-white'}`}>{c.icon} {c.name}</a>)}</div>
    <p className="text-sm text-gray-500 mt-3">{list.length} result{list.length!==1?'s':''}{live.length>0 && <> · <span className="text-emerald-700 font-semibold">{live.length} live</span></>}</p>
    {list.length===0?<div className="bg-white rounded-2xl p-6 text-center mt-3"><p className="text-3xl">🔍</p><p className="font-semibold mt-2">Nothing found</p><p className="text-sm text-gray-500">Try a different search or clear the filters.</p></div>:
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5 mt-3">{list.map(p=><ProductCard key={p.id} p={p}/>)}</div>}
  </main>;
}
export default function Marketplace(){ return <Suspense><Inner/></Suspense>; }
