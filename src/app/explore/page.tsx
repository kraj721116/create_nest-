'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link'; import { CATEGORIES, APPROVED } from '@/data/seed'; import ProductCard from '@/components/ProductCard';
import { fetchLiveProducts, mergeProducts } from '@/lib/live-products';
import type { Product } from '@/lib/types';
export default function Explore(){
  const [live,setLive]=useState<Product[]>([]);
  useEffect(()=>{ fetchLiveProducts().then(setLive).catch(()=>{}); },[]);
  const fresh=mergeProducts(live).slice(0,4);
  return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Explore</h1><p className="text-sm text-gray-500">Browse categories and collections.</p>
<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5 mt-4">{CATEGORIES.map(c=><Link key={c.id} href={`/marketplace?category=${c.id}`} className="relative rounded-2xl overflow-hidden h-28 lg:h-36 card-3d"><img src={c.image} alt={c.name} className="absolute inset-0 w-full h-full object-cover"/><span className="absolute inset-0 bg-black/35"/><span className="relative text-white font-bold p-3 block">{c.icon} {c.name}</span></Link>)}</div>
<h2 className="font-bold mt-6 lg:text-2xl">New this week</h2>{live.length>0 && <p className="text-xs text-emerald-700 mt-1">● Live — real listings from approved sellers first.</p>}<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 lg:gap-5 mt-3">{fresh.map(p=><ProductCard key={p.id} p={p}/>)}</div></main>; }
