
'use client';
import Link from 'next/link'; import { useRouter } from 'next/navigation'; import { useState } from 'react';
export default function Header(){
  const [q,setQ]=useState(''); const r=useRouter();
  return <header className="sticky top-0 z-40 bg-cream/95 backdrop-blur border-b border-orange-100 px-4 pt-3 pb-2">
    <div className="flex items-center justify-between">
      <Link href="/" className="flex items-center gap-2"><span className="w-9 h-9 bg-nest-600 rounded-xl grid place-items-center text-white text-xl">🪹</span><span className="font-display text-[22px] font-bold tracking-tight">Create<span className="text-nest-600">Nest</span></span></Link>
      <Link href="/cart" className="text-2xl" aria-label="Cart">🛒</Link>
    </div>
    <form className="mt-3 flex gap-2" onSubmit={e=>{e.preventDefault(); r.push(`/marketplace?q=${encodeURIComponent(q)}`)}}>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search handmade, digital art, gifts…" aria-label="Search products" className="flex-1 bg-white border border-orange-200 rounded-full px-4 py-3 outline-none focus:border-nest-500" />
      <button className="bg-nest-600 text-white px-4 rounded-full font-semibold">Search</button>
    </form>
  </header>;
}
