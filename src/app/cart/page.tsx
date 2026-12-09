'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link'; import { useStore } from '@/store/useStore'; import { PRODUCTS, enrich } from '@/data/seed'; import { money } from '@/lib/format';
import { fetchLiveProducts, resolveProduct } from '@/lib/live-products';
import type { Product } from '@/lib/types';
export default function Cart(){
  const cart=useStore(s=>s.cart); const setQty=useStore(s=>s.setQty); const remove=useStore(s=>s.removeFromCart);
  const [live,setLive]=useState<Product[]>([]);
  useEffect(()=>{ fetchLiveProducts().then(setLive).catch(()=>{}); },[]);
  // Seed products resolve instantly; real (live) products resolve once fetched.
  const lines=useMemo(()=>cart.map(l=>({line:l,p:resolveProduct(l.productId,live)})).filter((x):x is {line:{productId:string;qty:number};p:Product}=>Boolean(x.p)).map(({line,p})=>({line,p:enrich(p)})),[cart,live]);
  const sub=lines.reduce((a,{p,line})=>a+p.price*line.qty,0); const ship=lines.reduce((a,{p,line})=>a+(p.product_type==='physical'?p.shipping_fee*line.qty:0),0);
  if(!lines.length) return <main className="p-6 text-center"><p className="text-4xl">🛒</p><h1 className="font-bold text-xl mt-2">Your cart is empty</h1><p className="text-sm text-gray-500">Beautiful handmade things are waiting.</p><Link href="/marketplace" className="inline-block bg-nest-600 text-white px-5 py-3 rounded-full font-semibold mt-4">Start shopping</Link></main>;
  return <main className="px-4 pt-4 lg:pt-8"><h1 className="font-bold text-xl lg:text-2xl">Cart ({lines.length})</h1>
    <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-8 lg:items-start">
    <div className="space-y-3 mt-3">{lines.map(({p,line})=><div key={p.id} className="bg-white rounded-2xl border p-3 flex gap-3"><img src={p.images[0]?.url} alt={p.title} className="w-20 h-20 rounded-xl object-cover"/><div className="flex-1"><Link href={`/product/${p.id}`} className="font-medium text-sm line-clamp-2">{p.title}</Link><p className="text-xs text-gray-500">{p.is_live && <span className="text-emerald-700 font-semibold">● Live · </span>}{p.product_type==='digital'?'Digital · instant download':'Physical · + '+money(p.shipping_fee)+' shipping'}</p><div className="flex justify-between items-center mt-2"><div className="flex items-center border rounded-full"><button aria-label="Decrease" className="px-3" onClick={()=>setQty(p.id,line.qty-1)}>−</button><span className="w-6 text-center">{line.qty}</span><button aria-label="Increase" className="px-3" onClick={()=>setQty(p.id,line.qty+1)}>+</button></div><b>{money(p.price*line.qty)}</b></div><button onClick={()=>remove(p.id)} className="text-xs text-red-600 mt-1">Remove</button></div></div>)}</div>
    <div className="lg:sticky lg:top-24">
    <div className="bg-white rounded-2xl border p-4 mt-4 text-sm space-y-1"><div className="flex justify-between"><span>Subtotal</span><span>{money(sub)}</span></div><div className="flex justify-between"><span>Shipping</span><span>{money(ship)}</span></div><div className="flex justify-between font-bold text-base pt-2 border-t"><span>Total</span><span>{money(sub+ship)}</span></div></div>
    <Link href="/checkout" className="btn-glossy block text-center text-white font-semibold py-4 rounded-full mt-4">Proceed to checkout →</Link>
    <p className="text-[11px] text-gray-400 text-center mt-2">Orders are marked paid only after verified payment. No fake transactions.</p>
    </div>
    </div></main>;
}
