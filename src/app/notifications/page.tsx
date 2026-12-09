'use client';
import Link from 'next/link'; import { useCallback, useEffect, useState } from 'react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';

type N = { id:string; type:string; order_id:string|null; title:string; body:string; is_read:boolean; created_at:string };

const ICONS: Record<string,string> = {
  order_placed:'📦', order_paid:'💰', order_shipped:'🚚', order_delivered:'✅', order_cancelled:'❌',
  refund_requested:'💸', refund_approved:'💸', refund_rejected:'💸', refund_refunded:'💸',
  new_order:'🛍️', new_message:'💬',
};

export default function NotificationsPage(){
  const [signedIn,setSignedIn]=useState<boolean|null>(null);
  const [items,setItems]=useState<N[]>([]);
  const [unread,setUnread]=useState(0);
  const [loading,setLoading]=useState(true);
  const [err,setErr]=useState('');

  const load = useCallback(async ()=>{
    try{
      const r=await fetch('/api/notifications'); const d=await r.json();
      if(!r.ok){ setErr(d.error||'Could not load notifications'); return; }
      setItems(d.notifications||[]); setUnread(d.unread_count||0); setErr('');
    }catch{ setErr('Could not load notifications'); }
  },[]);

  useEffect(()=>{ (async()=>{
    if(!isSupabaseConfigured){ setSignedIn(false); setLoading(false); return; }
    const sb=createClient(); const { data:{user} } = await sb.auth.getUser();
    setSignedIn(Boolean(user)); setLoading(false);
    if(!user) return;
    await load();
  })(); },[load]);

  const markAll = async ()=>{
    await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({all:true})});
    await load();
  };
  const markOne = async (id:string)=>{
    await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});
    setItems(prev=>prev.map(n=>n.id===id?{...n,is_read:true}:n));
    setUnread(u=>Math.max(0,u-1));
  };

  if(loading) return <main className="px-4 py-10 text-center text-gray-500">Loading…</main>;
  if(!signedIn) return <main className="px-4 py-10 text-center">
    <p className="text-4xl mb-3">🔔</p>
    <h1 className="font-display text-2xl font-bold mb-2">Notifications</h1>
    <p className="text-gray-600 mb-4">Sign in to see your order updates.</p>
    <Link href="/login" className="btn-glossy inline-block text-white font-semibold px-6 py-3 rounded-full">Sign in</Link>
  </main>;

  return <main className="px-4 py-4 lg:py-6">
    <div className="flex items-center justify-between gap-3 mb-1">
      <h1 className="font-display text-2xl lg:text-3xl font-bold">Notifications</h1>
      {unread>0 && <button onClick={markAll} className="text-sm font-semibold text-nest-600 hover:underline shrink-0">Mark all read</button>}
    </div>
    <p className="text-sm text-gray-500 mb-4">{unread>0 ? `${unread} unread update${unread===1?'':'s'}` : 'You are all caught up.'} Order updates arrive here — email updates are sent too once email is set up.</p>
    {err && <p className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm mb-4">{err}</p>}
    {!items.length ? (
      <div className="bg-white rounded-2xl border border-orange-100 p-8 text-center text-gray-500">
        <p className="text-4xl mb-2">🔔</p>
        <p className="font-semibold text-gray-700">No notifications yet</p>
        <p className="text-sm mt-1">When you place an order — or a seller ships one — it will show up here.</p>
      </div>
    ) : (
      <ul className="space-y-2">
        {items.map(n=>(
          <li key={n.id} className={`bg-white rounded-2xl border p-4 flex gap-3 ${n.is_read ? 'border-orange-100' : 'border-nest-600/60 bg-orange-50/60'}`}>
            <span className="text-2xl shrink-0" aria-hidden="true">{ICONS[n.type] || '🔔'}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-semibold text-[15px]">{n.title}</p>
                {!n.is_read && <span className="w-2 h-2 rounded-full bg-nest-600 shrink-0" aria-label="Unread" />}
              </div>
              {n.body && <p className="text-sm text-gray-600 mt-0.5">{n.body}</p>}
              <p className="text-xs text-gray-400 mt-1">{new Date(n.created_at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</p>
              <div className="flex gap-3 mt-2">
                {n.order_id && <Link href="/orders" className="text-sm font-semibold text-nest-600 hover:underline">View order</Link>}
                {!n.is_read && <button onClick={()=>markOne(n.id)} className="text-sm font-semibold text-gray-500 hover:underline">Mark read</button>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    )}
  </main>;
}
