
'use client';
import { useState } from 'react'; import { PRODUCTS } from '@/data/seed'; import { money } from '@/lib/format'; import { useStore } from '@/store/useStore';
export default function Seller(){
 const [title,setTitle]=useState(''); const [price,setPrice]=useState(''); const [type,setType]=useState<'digital'|'physical'>('physical'); const [msg,setMsg]=useState('');
 const [list,setList]=useState(PRODUCTS); const user=useStore(s=>s.user);
 const mine=list.filter(p=>p.shop_id==='s1'); const sales=mine.reduce((a,p)=>a+p.sales*p.price,0);
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Seller dashboard 🏪</h1><p className="text-sm text-gray-500">Meera Handmade · {user?`signed in as ${user.name}`:'demo shop'}</p>
 <div className="grid grid-cols-3 gap-2 mt-3">{[[money(sales),'Earnings'],[mine.reduce((a,p)=>a+p.sales,0),'Sales'],[mine.length,'Listings']].map(([v,l])=><div key={l as string} className="bg-white rounded-2xl border p-3 text-center"><p className="font-bold text-sm">{v}</p><p className="text-[11px] text-gray-500">{l}</p></div>)}</div>
 <h2 className="font-bold mt-5">Add a product</h2>
 <form className="bg-white rounded-2xl border p-4 mt-2 space-y-3" onSubmit={e=>{e.preventDefault(); if(!title||!price){setMsg('Title and price are required.');return;} setList([{id:'p-'+Date.now(),shop_id:'s1',category_id:'c7',title,description:'New listing — pending admin approval.',price:+price,product_type:type,status:'pending',stock:10,shipping_fee:type==='physical'?99:0,rating:0,review_count:0,sales:0,created_at:new Date().toISOString(),images:[{id:'x',url:'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=800'}]},...list]); setMsg('✓ Listed as Pending — an admin must approve it before buyers see it.'); setTitle(''); setPrice('');}}>
  <label className="block text-sm">Title<input value={title} onChange={e=>setTitle(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <label className="block text-sm">Price (₹)<input value={price} onChange={e=>setPrice(e.target.value)} inputMode="decimal" className="w-full border rounded-xl px-3 py-3 mt-1"/></label>
  <div className="flex gap-2">{(['physical','digital'] as const).map(t=><button type="button" key={t} onClick={()=>setType(t)} className={`flex-1 py-3 rounded-full border capitalize ${type===t?'bg-nest-600 text-white':'bg-white'}`}>{t}</button>)}</div>
  <label className="block text-sm">Photo / digital file<input type="file" className="w-full border rounded-xl px-3 py-3 mt-1 bg-white" accept="image/*,.pdf,.zip"/></label>
  {msg&&<p className="text-sm text-green-700">{msg}</p>}<button className="w-full bg-nest-600 text-white font-semibold py-3 rounded-full">Publish listing (pending approval)</button></form>
 <h2 className="font-bold mt-5">My listings</h2><div className="space-y-2 mt-2">{mine.map(p=><div key={p.id} className="bg-white rounded-2xl border p-3 flex justify-between items-center"><div><p className="text-sm font-medium">{p.title}</p><p className="text-xs text-gray-500">{money(p.price)} · {p.sales} sold · Stock {p.stock}</p></div><span className={`text-xs px-2 py-1 rounded-full ${p.status==='approved'?'bg-green-100 text-green-800':'bg-amber-100 text-amber-800'}`}>{p.status}</span></div>)}</div>
 <h2 className="font-bold mt-5">Orders to fulfil</h2><p className="text-sm text-gray-500 mt-1">When an order is Paid, add the tracking number here. (Demo: no paid orders yet — place an order, then ask an admin to verify it.)</p></main>; }
