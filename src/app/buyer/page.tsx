
'use client';
import Link from 'next/link'; import { useStore } from '@/store/useStore'; import { money } from '@/lib/format';
export default function Buyer(){ const orders=useStore(s=>s.orders); const wish=useStore(s=>s.wishlist); const spent=orders.reduce((a:number,o:any)=>a+o.total,0);
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Buyer dashboard 🧾</h1><div className="grid grid-cols-3 gap-2 mt-3">{[[orders.length,'Orders'],[wish.length,'Saved'],[money(spent),'Spent']].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-3 text-center"><p className="font-bold">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>)}</div>
 <div className="mt-4 space-y-2">{[['/orders','📦 Orders & tracking'],['/downloads','⬇ Downloads'],['/wishlist','❤️ Wishlist'],['/settings','⚙️ Addresses & settings']].map(([h,l])=><Link key={h} href={h} className="flex justify-between bg-white rounded-2xl border p-4 text-sm font-medium">{l}<span>→</span></Link>)}</div></main>; }
