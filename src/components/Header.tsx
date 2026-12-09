'use client';
import Link from 'next/link'; import { useRouter } from 'next/navigation'; import { useState } from 'react'; import { useStore } from '@/store/useStore';
const DESK_LINKS=[{href:'/explore',label:'Explore'},{href:'/marketplace',label:'Marketplace'},{href:'/wishlist',label:'Favourites'},{href:'/seller',label:'Sell'},{href:'/profile',label:'Profile'}];
export default function Header(){
  const [q,setQ]=useState(''); const r=useRouter(); const cart=useStore(s=>s.cart);
  const count=cart.reduce((a,c)=>a+c.qty,0);
  const searchForm=(cls:string)=>(<form className={cls} onSubmit={e=>{e.preventDefault(); r.push(`/marketplace?q=${encodeURIComponent(q)}`)}}>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search handmade, digital art, gifts…" aria-label="Search products" className="flex-1 bg-white border border-orange-200 rounded-full px-4 py-3 outline-none focus:border-nest-500 min-w-0" />
      <button className="btn-glossy text-white px-4 rounded-full font-semibold">Search</button>
    </form>);
  return <header className="sticky top-0 z-40 bg-cream/95 backdrop-blur border-b border-orange-100">
    <div className="mx-auto w-full max-w-[430px] lg:max-w-7xl px-4 lg:px-8">
      <div className="flex items-center justify-between gap-4 pt-3 pb-2 lg:py-4">
        <Link href="/" className="flex items-center gap-2 shrink-0"><span className="w-9 h-9 lg:w-10 lg:h-10 bg-nest-600 rounded-xl grid place-items-center text-white text-xl shadow-[0_8px_16px_-6px_rgba(217,79,46,.6)]">🪹</span><span className="font-display text-[22px] lg:text-2xl font-bold tracking-tight">Create<span className="text-nest-600">Nest</span></span></Link>
        {/* Desktop: search sits in the top bar */}
        {searchForm('hidden lg:flex flex-1 max-w-xl gap-2')}
        {/* Desktop: top navigation */}
        <nav className="hidden lg:flex items-center gap-1 text-sm font-semibold" aria-label="Main navigation">
          {DESK_LINKS.map(l=><Link key={l.href} href={l.href} className="px-3 py-2 rounded-full hover:bg-orange-100 hover:text-nest-600 transition-colors">{l.label}</Link>)}
          <Link href="/cart" className="relative ml-1 px-3 py-2 rounded-full hover:bg-orange-100 hover:text-nest-600 transition-colors" aria-label={`Cart, ${count} items`}>🛒 Cart{count>0 && <span className="absolute -top-0.5 -right-0.5 bg-nest-600 text-white text-[10px] min-w-[18px] h-[18px] rounded-full grid place-items-center px-1">{count}</span>}</Link>
        </nav>
        {/* Mobile: cart icon only */}
        <Link href="/cart" className="relative text-2xl lg:hidden" aria-label={`Cart, ${count} items`}>🛒{count>0 && <span className="absolute -top-1 -right-2 bg-nest-600 text-white text-[10px] min-w-[18px] h-[18px] rounded-full grid place-items-center px-1">{count}</span>}</Link>
      </div>
      {/* Mobile: search below the logo row */}
      {searchForm('mt-1 mb-2 flex gap-2 lg:hidden')}
    </div>
  </header>;
}
