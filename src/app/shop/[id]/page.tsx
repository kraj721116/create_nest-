'use client';
import { useParams } from 'next/navigation'; import { shopById, PRODUCTS, enrich } from '@/data/seed'; import ProductCard from '@/components/ProductCard'; import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Product, Shop } from '@/lib/types';
// Seed shops resolve instantly; a real shop (DB UUID id, e.g. "Raj's Shop")
// is resolved from GET /api/products?shop_id=… — the shop comes back with its
// approved products. Without this the page said "Shop not found" for every
// real seller shop linked from a live product's detail page.
export default function ShopPage(){ const {id}=useParams(); const sid=String(id); const s=shopById(sid);
 const [liveShop,setLiveShop]=useState<Shop|null>(null); const [liveItems,setLiveItems]=useState<Product[]>([]); const [loading,setLoading]=useState(false);
 useEffect(()=>{ if(s) return; let on=true; setLoading(true);
   fetch(`/api/products?shop_id=${encodeURIComponent(sid)}&limit=50`).then(r=>r.json()).then(d=>{ if(!on) return; if(Array.isArray(d?.products)&&d.products.length){ setLiveItems(d.products as Product[]); setLiveShop((d.products[0] as Product).shop || null); } }).catch(()=>{}).finally(()=>{ if(on) setLoading(false); });
   return ()=>{ on=false; }; },[sid]);
 const shop = s || liveShop;
 if(!shop && loading) return <main className="p-6 text-center"><p className="text-3xl">⏳</p><p className="font-bold mt-2">Loading shop…</p></main>;
 if(!shop) return <main className="p-6">Shop not found. <Link href="/" className="text-nest-600">Home →</Link></main>;
 const items = s ? PRODUCTS.filter(p=>p.shop_id===s.id).map(enrich) : liveItems.map(enrich);
 return <main><img src={shop.banner_url} alt="" className="w-full h-36 object-cover"/><div className="px-4 -mt-8"><img src={shop.logo_url} alt={shop.name} className="w-16 h-16 rounded-full border-4 border-white object-cover"/><h1 className="font-bold text-xl mt-2">{shop.name}</h1><p className="text-sm text-gray-500">★ {shop.rating} · {shop.sales.toLocaleString()} sales · {shop.is_approved?'✓ Approved seller':'Pending approval'}</p><p className="text-sm mt-2">{shop.description}</p><h2 className="font-bold mt-5">Shop items ({items.length})</h2><div className="grid grid-cols-2 gap-3 mt-3">{items.map(p=><ProductCard key={p.id} p={p}/>)}</div></div></main>; }
