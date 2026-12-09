'use client';
import Link from 'next/link'; import { useRouter } from 'next/navigation'; import { useEffect, useState } from 'react'; import { useStore } from '@/store/useStore'; import { MENU_SECTIONS } from '@/lib/menu'; import { fetchPublicSettings } from '@/lib/site-settings';
export default function Header(){
  const [q,setQ]=useState(''); const [menuOpen,setMenuOpen]=useState(false); const r=useRouter(); const cart=useStore(s=>s.cart);
  const [siteName,setSiteName]=useState('CreateNest');
  const [unread,setUnread]=useState(0);
  useEffect(()=>{ fetchPublicSettings().then(d=>setSiteName(d.site_name)).catch(()=>{}); },[]);
  // Unread notification count for the bell badge (signed-in only; a 401 just
  // means signed out — the bell still links to /notifications). No realtime.
  useEffect(()=>{ fetch('/api/notifications').then(r=>r.ok?r.json():null).then(d=>{ if(d && typeof d.unread_count==='number') setUnread(d.unread_count); }).catch(()=>{}); },[]);
  const count=cart.reduce((a,c)=>a+c.qty,0);
  const searchForm=(cls:string)=>(
    <form className={cls} role="search" onSubmit={e=>{e.preventDefault(); r.push(`/marketplace?q=${encodeURIComponent(q)}`)}}>
      <div className="flex items-center gap-1 flex-1 bg-white border-2 border-nest-900/70 rounded-full pl-4 pr-1 py-1 focus-within:border-nest-600">
        <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search handmade, digital art, gifts…" aria-label="Search products" className="flex-1 bg-transparent outline-none min-w-0 text-[15px] py-2" />
        <button type="submit" aria-label="Search" className="btn-glossy w-11 h-11 min-h-0 shrink-0 rounded-full grid place-items-center text-white">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="21" y2="21"/></svg>
        </button>
      </div>
    </form>);
  return <header className="sticky top-0 z-40 bg-cream/95 backdrop-blur border-b border-orange-100">
    <div className="mx-auto w-full max-w-[430px] lg:max-w-7xl px-4 lg:px-8">
      <div className="flex items-center gap-2 lg:gap-4 pt-3 pb-2 lg:py-4">
        <button type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={()=>setMenuOpen(o=>!o)} className="w-11 h-11 shrink-0 grid place-items-center rounded-full hover:bg-orange-100 text-xl">{menuOpen ? '✕' : '☰'}</button>
        <Link href="/" className="flex items-center gap-2 shrink-0" onClick={()=>setMenuOpen(false)}><span className="w-9 h-9 lg:w-10 lg:h-10 bg-nest-600 rounded-xl grid place-items-center text-white text-xl shadow-[0_8px_16px_-6px_rgba(217,79,46,.6)]">🪹</span>{siteName==='CreateNest' ? <span className="font-display text-[22px] lg:text-2xl font-bold tracking-tight">Create<span className="text-nest-600">Nest</span></span> : <span className="font-display text-[22px] lg:text-2xl font-bold tracking-tight">{siteName}</span>}</Link>
        {/* Desktop: large pill search sits in the top bar */}
        <div className="hidden lg:block flex-1 max-w-2xl">{searchForm('flex')}</div>
        {/* India region indicator */}
        <span className="hidden md:flex items-center gap-1.5 text-sm font-semibold shrink-0 ml-auto lg:ml-0" title="Region: India">🇮🇳 <span className="hidden lg:inline">India</span></span>
        <Link href="/messages" aria-label="Your messages" className="w-11 h-11 shrink-0 grid place-items-center rounded-full hover:bg-orange-100 text-[22px]">💬</Link>
        <Link href="/notifications" className="relative w-11 h-11 shrink-0 grid place-items-center rounded-full hover:bg-orange-100 text-[22px]" aria-label={`Notifications${unread>0 ? `, ${unread} unread` : ''}`}>🔔{unread>0 && <span className="absolute top-0 right-0 bg-nest-600 text-white text-[10px] min-w-[18px] h-[18px] rounded-full grid place-items-center px-1">{unread>99?'99+':unread}</span>}</Link>
        <Link href="/profile" aria-label="Your profile" className="w-11 h-11 shrink-0 grid place-items-center rounded-full hover:bg-orange-100 text-[22px]">👤</Link>
        <Link href="/cart" className="relative w-11 h-11 shrink-0 grid place-items-center rounded-full hover:bg-orange-100 text-[22px]" aria-label={`Cart, ${count} items`}>🛒{count>0 && <span className="absolute top-0 right-0 bg-nest-600 text-white text-[10px] min-w-[18px] h-[18px] rounded-full grid place-items-center px-1">{count}</span>}</Link>
      </div>
      {/* Mobile: search pill below the logo row */}
      <div className="pb-2 lg:hidden">{searchForm('flex')}</div>
    </div>
    {/* Slide-down menu: Shop / Sell / About / Help */}
    {menuOpen && <div className="border-t border-orange-100 bg-cream">
      <div className="mx-auto w-full max-w-[430px] lg:max-w-7xl px-4 lg:px-8 py-2">
        {MENU_SECTIONS.map(s=>(
          <details key={s.title} className="border-b border-orange-100 last:border-0">
            <summary className="flex justify-between items-center py-3 font-bold text-[17px] cursor-pointer list-none">{s.title}<span aria-hidden="true">⌄</span></summary>
            <div className="pb-3 flex flex-col">{s.links.map(([href,label])=><Link key={href} href={href} onClick={()=>setMenuOpen(false)} className="py-2.5 px-1 text-[15px] text-gray-700 hover:text-nest-600">{label}</Link>)}</div>
          </details>
        ))}
        <Link href="/sell" onClick={()=>setMenuOpen(false)} className="btn-glossy block text-center text-white font-semibold px-4 py-3 rounded-full my-3">Open your shop — sell on {siteName}</Link>
      </div>
    </div>}
  </header>;
}
