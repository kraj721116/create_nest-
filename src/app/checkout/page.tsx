
'use client';
import Link from 'next/link';
import { useState } from 'react'; import { useRouter } from 'next/navigation'; import { useStore } from '@/store/useStore'; import { PRODUCTS, enrich } from '@/data/seed'; import { money } from '@/lib/format';
export default function Checkout(){
  const cart=useStore(s=>s.cart); const clear=useStore(s=>s.clearCart); const addOrder=useStore(s=>s.addOrder); const user=useStore(s=>s.user);
  const [name,setName]=useState(user?.name||''); const [phone,setPhone]=useState(''); const [addr,setAddr]=useState(''); const [city,setCity]=useState(''); const [method,setMethod]=useState<'manual'|'upi'|'card'>('manual'); const [done,setDone]=useState<any>(null);
  const r=useRouter(); const lines=cart.map(l=>({line:l,p:enrich(PRODUCTS.find(x=>x.id===l.productId)!)})); const total=lines.reduce((a,{p,line})=>a+p.price*line.qty+(p.product_type==='physical'?p.shipping_fee*line.qty:0),0);
  if(done) return <main className="p-6 text-center"><p className="text-4xl">✅</p><h1 className="font-bold text-xl mt-2">Order placed — payment pending</h1><p className="text-sm text-gray-600 mt-2">Order <b>{done.id}</b> · {money(done.total)}<br/>Status: <b>Pending verification</b>. Your order will be marked <b>Paid</b> only after an admin verifies your payment. Digital downloads unlock then.</p><Link href="/orders" className="inline-block bg-nest-600 text-white px-5 py-3 rounded-full font-semibold mt-4">View my orders</Link></main>;
  if(!lines.length) return <main className="p-6 text-center">Your cart is empty. <a href="/marketplace" className="text-nest-600">Shop →</a></main>;
  return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Checkout</h1>
    <form className="space-y-3 mt-4" onSubmit={e=>{e.preventDefault(); if(!name||!phone||!addr||!city){alert('Please fill name, phone, address and city.');return;} const o={id:'CN-'+Math.floor(100000+Math.random()*900000),total,status:'pending_payment',payment_status:'pending',created_at:new Date().toISOString(),items:lines.map(({p,line})=>({product_id:p.id,product_title:p.title,price:p.price,qty:line.qty,product_type:p.product_type})),address:{name,phone,addr,city},method}; addOrder(o); clear(); setDone(o);}}>
      <label className="block text-sm font-medium">Full name<input required value={name} onChange={e=>setName(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
      <label className="block text-sm font-medium">Phone<input required value={phone} onChange={e=>setPhone(e.target.value)} inputMode="tel" className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
      <label className="block text-sm font-medium">Delivery address<textarea required value={addr} onChange={e=>setAddr(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white" rows={2}/></label>
      <label className="block text-sm font-medium">City<input required value={city} onChange={e=>setCity(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
      <fieldset><legend className="text-sm font-medium">Payment method</legend><div className="space-y-2 mt-2">{([['manual','Manual payment — pay & upload proof (verified by admin)'],['upi','UPI'],['card','Card (via configured gateway)']] as const).map(([v,l])=><label key={v} className="flex gap-2 bg-white border rounded-xl p-3 text-sm"><input type="radio" name="m" checked={method===v} onChange={()=>setMethod(v)}/>{l}</label>)}</div></fieldset>
      <div className="bg-white border rounded-xl p-3 text-sm flex justify-between"><span>Total to pay</span><b>{money(total)}</b></div>
      <button className="w-full bg-nest-600 text-white font-semibold py-4 rounded-full">Place order · {money(total)}</button>
      <p className="text-[11px] text-gray-400 text-center">Demo mode: this creates a real local order with status pending_payment. With Supabase connected, POST /api/orders creates the order + payment row in Postgres.</p>
    </form></main>;
}
