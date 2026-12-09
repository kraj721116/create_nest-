
import Link from 'next/link'; import { CATEGORIES } from '@/data/seed';
export default function CategoryRow(){ return <div className="flex gap-3 overflow-x-auto no-scrollbar px-4 py-3 lg:flex-wrap lg:overflow-visible lg:justify-center">
  {CATEGORIES.map(c=><Link key={c.id} href={`/marketplace?category=${c.id}`} className="shrink-0 w-[72px] text-center">
    <span className="w-16 h-16 rounded-full bg-white border border-orange-100 shadow-sm grid place-items-center text-2xl overflow-hidden">{c.icon}</span>
    <span className="block text-[11px] mt-1 leading-tight">{c.name}</span></Link>)}
</div>; }
