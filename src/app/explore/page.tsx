
import Link from 'next/link'; import { CATEGORIES, APPROVED } from '@/data/seed'; import ProductCard from '@/components/ProductCard';
export default function Explore(){ return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Explore</h1><p className="text-sm text-gray-500">Browse categories and collections.</p>
<div className="grid grid-cols-2 gap-3 mt-4">{CATEGORIES.map(c=><Link key={c.id} href={`/marketplace?category=${c.id}`} className="relative rounded-2xl overflow-hidden h-28"><img src={c.image} alt={c.name} className="absolute inset-0 w-full h-full object-cover"/><span className="absolute inset-0 bg-black/35"/><span className="relative text-white font-bold p-3 block">{c.icon} {c.name}</span></Link>)}</div>
<h2 className="font-bold mt-6">New this week</h2><div className="grid grid-cols-2 gap-3 mt-3">{APPROVED.slice(0,4).map(p=><ProductCard key={p.id} p={p}/>)}</div></main>; }
