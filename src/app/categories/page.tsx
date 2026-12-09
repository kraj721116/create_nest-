
import Link from 'next/link'; import { CATEGORIES } from '@/data/seed';
export default function Categories(){ return <main className="px-4 pt-4"><h1 className="font-bold text-xl">All categories</h1><div className="mt-4 space-y-2">{CATEGORIES.map(c=><Link key={c.id} href={`/marketplace?category=${c.id}`} className="flex items-center gap-3 bg-white rounded-2xl border p-4"><span className="text-2xl">{c.icon}</span><span className="font-semibold flex-1">{c.name}</span><span>→</span></Link>)}</div></main>; }
