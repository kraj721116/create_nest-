'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link'; import ProductCard from '@/components/ProductCard';
import { APPROVED, SHOPS } from '@/data/seed';
import { fetchLiveProducts, mergeProducts } from '@/lib/live-products';
import { money } from '@/lib/format';
import type { Product } from '@/lib/types';
export default function Home(){
  const [live,setLive]=useState<Product[]>([]);
  useEffect(()=>{ fetchLiveProducts().then(setLive).catch(()=>{}); },[]);
  // Real (live) products first so a seller's approved listing is visible
  // immediately; the seed catalogue follows underneath.
  const all=mergeProducts(live);
  const trending=[...all].sort((a,b)=>(b.is_live?1:0)-(a.is_live?1:0)||b.sales-a.sales).slice(0,8);
  const recommended=[...all].sort((a,b)=>(b.is_live?1:0)-(a.is_live?1:0)||b.rating-a.rating).slice(0,4);
  const mosaic=all.slice(0,6);
  const giftPick=all[0];
  const handmadePick=all.find(p=>p.product_type==='physical');
  const digitalPick=all.find(p=>p.product_type==='digital');
  return <main>
    {/* 1 — Hero: bold colour-block mosaic + big serif headline (original CreateNest copy) */}
    <section className="px-4 pt-4 lg:pt-8" aria-label="Featured handmade gifts">
      <div className="grid grid-cols-3 gap-1.5 rounded-3xl overflow-hidden bg-gradient-to-br from-[#b3271e] via-[#d94f2e] to-[#e87a3d] p-1.5 shadow-[0_30px_60px_-20px_rgba(43,33,29,.45)]">
        {mosaic.map(p=>(
          <Link key={p.id} href={`/product/${p.id}`} className="mosaic-tile relative aspect-square overflow-hidden rounded-2xl bg-white/20" aria-label={p.title}>
            <img src={p.images[0]?.url||''} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
          </Link>
        ))}
      </div>
      <div className="mt-5 lg:mt-8 lg:flex lg:items-end lg:justify-between lg:gap-8">
        <div>
          <h1 className="font-display text-[34px] leading-[1.1] lg:text-6xl font-bold">Handmade gifts<br/>they&rsquo;ll love</h1>
          <p className="text-sm lg:text-base text-gray-600 mt-2 max-w-xl">One-of-a-kind crafts and instant downloads from independent makers across India — made slowly, priced honestly.</p>
        </div>
        <Link href="/marketplace" className="inline-block mt-4 lg:mt-0 shrink-0 bg-nest-900 text-white font-semibold px-6 py-3.5 rounded-full text-sm shadow-lg">Shop quick picks</Link>
      </div>
    </section>
    {/* 2 — Gift-finder strip: headline + quick-picks button + one featured product with price pill */}
    {giftPick && <section className="px-4 mt-8 lg:mt-12">
      <div className="bg-[#fdf0e3] rounded-3xl p-4 lg:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <h2 className="font-display text-2xl lg:text-3xl font-bold">Find a gift they&rsquo;ll keep forever</h2>
          <p className="text-sm text-gray-600 mt-1">Handpicked for birthdays, housewarmings and &ldquo;just because&rdquo; days.</p>
          <Link href="/marketplace" className="inline-block mt-3 bg-nest-900 text-white font-semibold px-5 py-3 rounded-full text-sm">Shop quick picks</Link>
        </div>
        <Link href={`/product/${giftPick.id}`} className="card-3d relative shrink-0 w-full sm:w-[220px] bg-white rounded-2xl border border-orange-100 overflow-hidden">
          <img src={giftPick.images[0]?.url||''} alt={giftPick.title} className="h-36 sm:h-28 w-full object-cover" loading="lazy" />
          <span className="absolute top-2 right-2 bg-white shadow font-bold text-sm px-3 py-1 rounded-full">{money(giftPick.price)}</span>
          <div className="p-3"><p className="font-semibold text-sm line-clamp-1">{giftPick.title}</p><p className="text-xs text-gray-500 truncate">{giftPick.shop?.name}</p></div>
        </Link>
      </div>
    </section>}
    {/* 3 — Featured interests: two large tiles to filtered marketplace views */}
    <section className="px-4 mt-8 lg:mt-12">
      <h2 className="font-bold text-lg lg:text-2xl">Jump into featured interests</h2>
      <div className="grid grid-cols-2 gap-3 lg:gap-5 mt-3">
        {handmadePick && <Link href="/marketplace?type=physical" className="card-3d relative rounded-3xl overflow-hidden h-40 lg:h-64 block">
          <img src={handmadePick.images[0]?.url||''} alt="Handmade goods" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
          <span className="absolute bottom-3 left-3 text-white font-display font-bold text-lg lg:text-2xl">Handmade</span>
        </Link>}
        {digitalPick && <Link href="/marketplace?type=digital" className="card-3d relative rounded-3xl overflow-hidden h-40 lg:h-64 block">
          <img src={digitalPick.images[0]?.url||''} alt="Digital downloads" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
          <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
          <span className="absolute bottom-3 left-3 text-white font-display font-bold text-lg lg:text-2xl">Digital</span>
        </Link>}
      </div>
    </section>
    {/* 4 — Live from sellers (real Supabase listings first) */}
    {live.length>0 && <section className="px-4 mt-8 lg:mt-12"><div className="live-glow rounded-3xl p-4 lg:p-6"><div className="flex justify-between items-baseline"><h2 className="font-bold text-lg lg:text-2xl">Live from sellers ✨</h2><Link href="/marketplace" className="text-sm text-nest-600">See all →</Link></div>
      <p className="text-xs text-emerald-700 mt-1">● Live — real listings from approved sellers, ready to buy.</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5 mt-3">{live.slice(0,4).map(p=><ProductCard key={p.id} p={p}/>)}</div></div></section>}
    {/* 5 — Trending */}
    <section className="px-4 mt-8"><div className="flex justify-between items-baseline"><h2 className="font-bold text-lg lg:text-2xl">Trending now 🔥</h2><Link href="/marketplace?sort=popular" className="text-sm text-nest-600">See all →</Link></div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5 mt-3">{trending.map(p=><ProductCard key={p.id} p={p}/>)}</div></section>
    {/* 6 — Featured shops */}
    <section className="px-4 mt-8"><h2 className="font-bold text-lg lg:text-2xl">Featured shops ✨</h2><div className="flex gap-3 overflow-x-auto no-scrollbar mt-3 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible">
      {SHOPS.map(s=><Link key={s.id} href={`/shop/${s.id}`} className="card-3d shrink-0 w-[220px] lg:w-auto bg-white rounded-2xl border border-orange-100 overflow-hidden"><img src={s.banner_url} alt={s.name} className="h-20 w-full object-cover" loading="lazy" /><div className="p-3"><p className="font-semibold text-sm">{s.name}</p><p className="text-xs text-gray-500">★ {s.rating} · {s.sales.toLocaleString()} sales</p><p className="text-xs text-gray-500 line-clamp-2 mt-1">{s.description}</p></div></Link>)}
    </div></section>
    {/* 7 — Recommended */}
    <section className="px-4 mt-8"><h2 className="font-bold text-lg lg:text-2xl">Recommended for you</h2><div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5 mt-3">{recommended.map(p=><ProductCard key={p.id} p={p}/>)}</div></section>
  </main>;
}
