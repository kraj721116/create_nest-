'use client';
import { useEffect, useState } from 'react'; import { useStore } from '@/store/useStore'; import Link from 'next/link'; import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
const STEPS=['processing','shipped','delivered'];
type ServerOrder = { id:string; status:string; payment_status:string; created_at:string; total:number; items:{product_title:string;qty:number;product_type:string}[]; shipment:{tracking_number:string|null;carrier:string|null;status:string;shipped_at:string|null;delivered_at:string|null}|null };
export default function Tracking(){
 const localOrders=useStore(s=>s.orders);
 const [serverOrders,setServerOrders]=useState<ServerOrder[]>([]);
 const [signedIn,setSignedIn]=useState<boolean|null>(null);
 useEffect(()=>{ (async()=>{
   if(!isSupabaseConfigured){ setSignedIn(false); return; }
   const sb=createClient(); const { data:{user} } = await sb.auth.getUser();
   if(!user){ setSignedIn(false); return; }
   setSignedIn(true);
   const { data: orders } = await sb.from('orders').select('*').eq('buyer_id',user.id).order('created_at',{ascending:false});
   const rows = orders||[];
   if(!rows.length){ setServerOrders([]); return; }
   const ids = rows.map((o:any)=>o.id);
   const [{ data: items }, { data: ships }] = await Promise.all([
     sb.from('order_items').select('order_id,product_title,qty,product_type').in('order_id',ids),
     sb.from('shipments').select('*').in('order_id',ids),
   ]);
   const shipBy: Record<string,any> = {}; for(const s of (ships||[])) shipBy[s.order_id]=s;
   const itemsBy: Record<string,any[]> = {}; for(const i of (items||[])){ (itemsBy[i.order_id]=itemsBy[i.order_id]||[]).push(i); }
   setServerOrders(rows.map((o:any)=>({ ...o, items: itemsBy[o.id]||[], shipment: shipBy[o.id]||null })));
 })(); },[]);
 // Real (server) physical orders first, then local demo orders (clearly labelled demo).
 const physicalServer = serverOrders.filter(o=>o.items.some(i=>i.product_type==='physical'));
 const physicalLocal = localOrders.filter((o:any)=>o.items.some((i:any)=>i.product_type==='physical') && !o.server_order_id);
 const stepIdx = (o:ServerOrder)=> o.status==='delivered' ? 2 : o.status==='shipped' ? 1 : 0;
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Track my orders 📦</h1>
 {signedIn===false && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">Sign in to see tracking for your real orders. Below are demo orders only.</p>}
 {physicalServer.length===0 && physicalLocal.length===0 && <p className="text-sm text-gray-500 mt-3">No physical orders yet. <Link href="/marketplace" className="text-nest-600">Shop physical goods →</Link></p>}
 {physicalServer.map(o=><article key={o.id} className="bg-white rounded-2xl border p-4 mt-3">
   <div className="flex justify-between items-start gap-2"><b className="text-sm">Order {o.id.slice(0,8)}…</b><span className="text-xs px-2 py-1 rounded-full bg-indigo-100 text-indigo-800">{o.status.replace('_',' ')}</span></div>
   <p className="text-xs text-gray-500 mt-1">{new Date(o.created_at).toLocaleDateString()} · Payment: {o.payment_status}</p>
   {o.items.filter(i=>i.product_type==='physical').map((it,i)=><p key={i} className="text-sm mt-1">• {it.qty} × {it.product_title}</p>)}
   {o.shipment?.tracking_number
     ? <p className="text-sm mt-2">Tracking: <b>{o.shipment.tracking_number}</b>{o.shipment.carrier?` · Carrier: ${o.shipment.carrier}`:''}{o.shipment.shipped_at?` · Shipped ${new Date(o.shipment.shipped_at).toLocaleDateString()}`:''}</p>
     : <p className="text-sm text-amber-700 mt-2">Not shipped yet — the seller will add the tracking number here.</p>}
   <div className="flex mt-3">{STEPS.map((s,i)=><div key={s} className="flex-1 text-center"><div className={`w-8 h-8 mx-auto rounded-full grid place-items-center text-white text-sm ${i<=stepIdx(o)?'bg-nest-600':'bg-gray-300'}`}>{i+1}</div><p className="text-[11px] capitalize mt-1">{s}</p></div>)}</div>
   <p className="text-xs text-gray-500 mt-2">Live courier tracking lookup is not built yet — use the tracking number above on the courier&apos;s website to see live status.</p>
 </article>)}
 {physicalLocal.map((o:any)=><article key={o.id} className="bg-white rounded-2xl border p-4 mt-3 opacity-80">
   <div className="flex justify-between items-start gap-2"><b className="text-sm">{o.id}</b><span className="text-xs px-2 py-1 rounded-full bg-gray-200 text-gray-700">Demo order</span></div>
   {o.items.map((it:any,i:number)=><p key={i} className="text-sm mt-1">• {it.qty} × {it.product_title}</p>)}
   <p className="text-xs text-gray-500 mt-2">This is a local demo order — it was never placed on the server, so there is no real tracking for it. Sign in and place a real order to track a shipment.</p>
 </article>)}
 </main>; }
