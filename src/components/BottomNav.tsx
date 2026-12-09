
'use client';
import Link from 'next/link'; import { usePathname } from 'next/navigation'; import { useStore } from '@/store/useStore';
const TABS=[{href:'/',label:'Home',icon:'🏠'},{href:'/explore',label:'Explore',icon:'🔍'},{href:'/wishlist',label:'Favourites',icon:'❤️'},{href:'/cart',label:'Cart',icon:'🛒'},{href:'/profile',label:'Profile',icon:'👤'}];
export default function BottomNav(){
  const path=usePathname(); const cart=useStore(s=>s.cart);
  const count=cart.reduce((a,c)=>a+c.qty,0);
  return <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-mobile bg-white border-t shadow-[0_-4px_20px_rgba(0,0,0,0.06)] z-50 lg:hidden" aria-label="Main navigation">
    <div className="grid grid-cols-5">
      {TABS.map(t=>{ const active=path===t.href || (t.href!=='/' && path.startsWith(t.href));
        return <Link key={t.href} href={t.href} className={`relative flex flex-col items-center py-2 text-[11px] ${active?'text-nest-600 font-semibold':'text-gray-500'}`}>
          <span className="text-[22px] leading-none">{t.icon}</span><span className="mt-1">{t.label}</span>
          {t.href==='/cart' && count>0 && <span className="absolute top-1 right-4 bg-nest-600 text-white text-[10px] min-w-[18px] h-[18px] rounded-full grid place-items-center px-1">{count}</span>}
        </Link>})}
    </div><div className="h-[env(safe-area-inset-bottom)]" />
  </nav>;
}
