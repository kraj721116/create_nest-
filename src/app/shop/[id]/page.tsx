
'use client';
import { useParams } from 'next/navigation'; import { shopById, PRODUCTS, enrich } from '@/data/seed'; import ProductCard from '@/components/ProductCard'; import Link from 'next/link';
export default function ShopPage(){ const {id}=useParams(); const s=shopById(String(id)); if(!s) return <main className="p-6">Shop not found. <Link href="/" className="text-nest-600">Home →</Link></main>;
 const items=PRODUCTS.filter(p=>p.shop_id===s.id).map(enrich);
 return <main><img src={s.banner_url} alt="" className="w-full h-36 object-cover"/><div className="px-4 -mt-8"><img src={s.logo_url} alt={s.name} className="w-16 h-16 rounded-full border-4 border-white object-cover"/><h1 className="font-bold text-xl mt-2">{s.name}</h1><p className="text-sm text-gray-500">★ {s.rating} · {s.sales.toLocaleString()} sales · {s.is_approved?'✓ Approved seller':'Pending approval'}</p><p className="text-sm mt-2">{s.description}</p><h2 className="font-bold mt-5">Shop items ({items.length})</h2><div className="grid grid-cols-2 gap-3 mt-3">{items.map(p=><ProductCard key={p.id} p={p}/>)}</div></div></main>; }
