'use client';
import { useEffect, useState } from 'react';
import { useStore } from '@/store/useStore'; import { enrich } from '@/data/seed'; import ProductCard from '@/components/ProductCard'; import Link from 'next/link';
import { fetchLiveProducts, resolveProduct } from '@/lib/live-products';
import type { Product } from '@/lib/types';
export default function Wishlist(){ const w=useStore(s=>s.wishlist);
 const [live,setLive]=useState<Product[]>([]);
 useEffect(()=>{ fetchLiveProducts().then(setLive).catch(()=>{}); },[]);
 const items=w.map(id=>resolveProduct(id,live)).filter(Boolean).map(p=>enrich(p!));
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Favourites ❤️</h1>{items.length===0?<p className="text-sm text-gray-500 mt-3">Tap the heart on any product to save it here. <Link href="/marketplace" className="text-nest-600">Browse →</Link></p>:<div className="grid grid-cols-2 gap-3 mt-3">{items.map(p=><ProductCard key={p.id} p={p}/>)}</div>}</main>; }
