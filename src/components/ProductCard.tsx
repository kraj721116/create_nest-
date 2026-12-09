
'use client';
import Link from 'next/link'; import Image from 'next/image'; import { money } from '@/lib/format'; import { useStore } from '@/store/useStore'; import type { Product } from '@/lib/types';
export default function ProductCard({p}:{p:Product}){
  const toggleWish=useStore(s=>s.toggleWish); const wished=useStore(s=>s.wishlist.includes(p.id));
  const add=useStore(s=>s.addToCart);
  return <article className="card-3d group bg-white rounded-2xl overflow-hidden shadow-sm border border-orange-100">
    <div className="img-zoom relative aspect-square overflow-hidden">
      <Link href={`/product/${p.id}`}><Image src={p.images[0]?.url||''} alt={p.title} fill className="object-cover transition-transform duration-500 group-hover:scale-105" sizes="(min-width:1024px) 25vw, 50vw" /></Link>
      {p.product_type==='digital' && <span className="absolute top-2 left-2 bg-black/75 text-white text-[10px] px-2 py-1 rounded-full">⬇ Instant download</span>}
      {p.compare_at_price && <span className="absolute top-2 right-10 bg-red-600 text-white text-[10px] px-2 py-1 rounded-full">-{Math.round((1-p.price/p.compare_at_price)*100)}%</span>}
      {p.is_live && <span className="absolute bottom-2 left-2 bg-emerald-600 text-white text-[10px] font-semibold px-2 py-1 rounded-full">● Live</span>}
      <button aria-label="Save to favourites" onClick={()=>toggleWish(p.id)} className="absolute top-2 right-2 w-9 h-9 bg-white rounded-full shadow grid place-items-center text-lg">{wished?'❤️':'🤍'}</button>
    </div>
    <div className="p-3">
      <Link href={`/product/${p.id}`}><h3 className="text-[13px] font-medium leading-snug line-clamp-2 min-h-[36px]">{p.title}</h3></Link>
      <p className="text-[11px] text-gray-500 truncate mt-1">{p.is_live && <span className="text-emerald-700 font-semibold">● Live · </span>}{p.shop?.name} · {p.review_count>0?`★ ${p.rating} (${p.review_count})`:'New'}</p>
      <div className="flex items-center justify-between mt-2">
        <span className="font-bold text-[15px]">{money(p.price)}</span>
        <button onClick={()=>add(p.id)} className="btn-glossy text-white text-xs font-semibold px-3 py-2 rounded-full min-h-0">Add</button>
      </div>
      {p.product_type==='physical' && <p className="text-[11px] text-gray-400 mt-1">+ {money(p.shipping_fee)} shipping</p>}
    </div>
  </article>;
}
