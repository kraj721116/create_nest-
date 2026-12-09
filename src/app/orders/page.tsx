
'use client';
import Link from 'next/link'; import { useState } from 'react'; import { useStore } from '@/store/useStore'; import { money } from '@/lib/format';
const BADGE:Record<string,string>={'pending_payment':'bg-amber-100 text-amber-800','paid':'bg-green-100 text-green-800','processing':'bg-blue-100 text-blue-800','shipped':'bg-indigo-100 text-indigo-800','delivered':'bg-emerald-100 text-emerald-800','cancelled':'bg-red-100 text-red-800','refunded':'bg-gray-200 text-gray-700'};
export default function Orders(){ const orders=useStore(s=>s.orders);
  const [busy,setBusy]=useState(''); const [msg,setMsg]=useState('');
  const requestRefund = async (o:any)=>{
    const reason = prompt('Why do you want a refund? (shown to the admin)');
    if(reason===null) return;
    setBusy(o.id); setMsg('');
    const res = await fetch('/api/orders/refund',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:o.server_order_id, reason:reason.trim()})});
    const data = await res.json();
    setBusy('');
    if(!res.ok){ setMsg(data.error||'Could not request refund'); return; }
    setMsg(`Refund requested for order ${o.id} — the admin will review it.`);
  };
  if(!orders.length) return <main className="p-6 text-center"><p className="text-4xl">📦</p><h1 className="font-bold text-xl mt-2">No orders yet</h1><Link href="/marketplace" className="inline-block bg-nest-600 text-white px-5 py-3 rounded-full mt-4">Shop now</Link></main>;
  return <main className="px-4 pt-4"><h1 className="font-bold text-xl">My orders</h1>{msg && <p className="text-sm text-green-700 mt-2">{msg}</p>}<div className="space-y-3 mt-3">{orders.map((o:any)=><article key={o.id} className="bg-white rounded-2xl border p-4"><div className="flex justify-between"><b>{o.id}</b><span className={`text-xs px-2 py-1 rounded-full ${BADGE[o.status]||'bg-gray-100'}`}>{o.status.replace('_',' ')}</span></div><p className="text-xs text-gray-500 mt-1">{new Date(o.created_at).toLocaleString()} · Payment: {o.payment_status}</p>{o.items.map((it:any,i:number)=><p key={i} className="text-sm mt-1">• {it.qty} × {it.product_title} — {money(it.price*it.qty)} {it.product_type==='digital'&&'⬇'}</p>)}<p className="font-bold mt-2">Total {money(o.total)}</p><div className="flex gap-2 mt-3 flex-wrap"><Link href="/tracking" className="text-xs bg-nest-50 border border-nest-100 px-3 py-2 rounded-full">Track shipment →</Link>{o.server_order_id && <Link href={`/messages?order_id=${o.server_order_id}`} className="text-xs border border-nest-600 text-nest-600 px-3 py-2 rounded-full">💬 Message seller</Link>}{o.items.some((i:any)=>i.product_type==='digital')&&<Link href="/downloads" className="text-xs bg-black text-white px-3 py-2 rounded-full">Downloads →</Link>}{o.payment_status==='paid' && o.status!=='refunded' && o.server_order_id && <button disabled={busy===o.id} onClick={()=>requestRefund(o)} className="text-xs border border-red-200 text-red-600 px-3 py-2 rounded-full disabled:opacity-50">{busy===o.id?'Requesting…':'Request refund'}</button>}{o.payment_status==='paid' && o.server_order_id && <Link href={`/orders/${o.server_order_id}/invoice`} className="text-xs bg-nest-600 text-white px-3 py-2 rounded-full">🧾 Download invoice</Link>}</div></article>)}</div></main>;
}
