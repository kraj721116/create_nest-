'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link'; import ProductCard from '@/components/ProductCard'; import CategoryRow from '@/components/CategoryRow';
import { APPROVED, SHOPS } from '@/data/seed';
import { fetchLiveProducts, mergeProducts } from '@/lib/live-products';
import type { Product } from '@/lib/types';
export default function Home(){
  const [live,setLive]=useState<Product[]>([]);
  useEffect(()=>{ fetchLiveProducts().then(setLive).catch(()=>{}); },[]);
  // Real (live) products first so a seller's approved listing is visible
  // immediately; the seed catalogue follows underneath.
  const all=mergeProducts(live);
  const trending=[...all].sort((a,b)=>(b.is_live?1:0)-(a.is_live?1:0)||b.sales-a.sales).slice(0,6);
  const recommended=[...all].sort((a,b)=>(b.is_live?1:0)-(a.is_live?1:0)||b.rating-a.rating).slice(0,4);
  const digital=all.filter(p=>p.product_type==='digital').slice(0,4);
  return <main>
    <section className="px-4 pt-4"><div className="bg-nest-900 text-white rounded-3xl p-5">
      <p className="text-xs tracking-widest uppercase opacity-70">Handmade · Digital · Small-batch</p>
      <h1 className="font-display text-[28px] leading-tight mt-2">Made by hand,<br/>loved for years.</h1>
      <p className="text-sm opacity-80 mt-2">Shop 1,000s of independent makers — crafts you can hold, files you can download instantly.</p>
      <div className="flex gap-2 mt-4"><Link href="/marketplace" className="bg-white text-nest-900 font-semibold px-4 py-3 rounded-full text-sm">Shop now</Link><Link href="/marketplace?type=digital" className="border border-white/40 px-4 py-3 rounded-full text-sm">Digital picks ↓</Link></div>
    </div></section>
    {live.length>0 && <section className="px-4 mt-6"><div className="flex justify-between items-baseline"><h2 className="font-bold text-lg">Live from sellers ✨</h2><Link href="/marketplace" className="text-sm text-nest-600">See all →</Link></div>
      <p className="text-xs text-emerald-700 mt-1">● Live — real listings from approved sellers, ready to buy.</p>
      <div className="grid grid-cols-2 gap-3 mt-3">{live.slice(0,4).map(p=><ProductCard key={p.id} p={p}/>)}</div></section>}
    <h2 className="px-4 pt-5 font-bold">Shop by category</h2><CategoryRow />
    <section className="px-4"><div className="flex justify-between items-baseline"><h2 className="font-bold text-lg">Trending now 🔥</h2><Link href="/marketplace?sort=popular" className="text-sm text-nest-600">See all →</Link></div>
      <div className="grid grid-cols-2 gap-3 mt-3">{trending.map(p=><ProductCard key={p.id} p={p}/>)}</div></section>
    <section className="px-4 mt-6"><h2 className="font-bold text-lg">Featured shops ✨</h2><div className="flex gap-3 overflow-x-auto no-scrollbar mt-3">
      {SHOPS.map(s=><Link key={s.id} href={`/shop/${s.id}`} className="shrink-0 w-[220px] bg-white rounded-2xl border border-orange-100 overflow-hidden"><img src={s.banner_url} alt={s.name} className="h-20 w-full object-cover"/><div className="p-3"><p className="font-semibold text-sm">{s.name}</p><p className="text-xs text-gray-500">★ {s.rating} · {s.sales.toLocaleString()} sales</p><p className="text-xs text-gray-500 line-clamp-2 mt-1">{s.description}</p></div></Link>)}
    </div></section>
    <section className="px-4 mt-6"><h2 className="font-bold text-lg">Instant downloads ⚡</h2><div className="grid grid-cols-2 gap-3 mt-3">{digital.map(p=><ProductCard key={p.id} p={p}/>)}</div></section>
    <section className="px-4 mt-6"><h2 className="font-bold text-lg">Recommended for you</h2><div className="grid grid-cols-2 gap-3 mt-3">{recommended.map(p=><ProductCard key={p.id} p={p}/>)}</div></section>
  </main>;
}
