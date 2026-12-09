'use client';
import Link from 'next/link'; import { Suspense, useCallback, useEffect, useRef, useState } from 'react'; import { useSearchParams } from 'next/navigation';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { money } from '@/lib/format';

type Conv = { key:string; shop_id:string; order_id:string|null; other_id:string; product_id:string|null; last_body:string; last_at:string; unread:number; shop_name:string; other_name:string; product_title:string|null };
type ThreadMsg = { id:string; body:string; mine:boolean; is_read:boolean; created_at:string };
type Thread = { shop:{id:string;name:string;owner_id:string}; other:{id:string;name:string}; product:{id:string;title:string}|null; order:{id:string;total:number;status:string}|null; messages:ThreadMsg[] };

function Inner(){
  const sp = useSearchParams();
  const [signedIn,setSignedIn]=useState<boolean|null>(null);
  const [convs,setConvs]=useState<Conv[]>([]);
  const [active,setActive]=useState<{shop_id:string; other_id:string; order_id:string|null; product_id:string|null}|null>(null);
  const [thread,setThread]=useState<Thread|null>(null);
  const [draft,setDraft]=useState(''); const [sending,setSending]=useState(false);
  const [err,setErr]=useState(''); const [loading,setLoading]=useState(true);
  const activeRef=useRef(active); activeRef.current=active;
  const bottomRef=useRef<HTMLDivElement|null>(null);

  const loadConvs = useCallback(async ()=>{
    try{ const r=await fetch('/api/messages'); const d=await r.json(); if(r.ok) setConvs(d.conversations||[]); }catch{}
  },[]);
  const loadThread = useCallback(async (a:{shop_id:string; other_id:string; order_id:string|null; product_id:string|null})=>{
    try{
      const q=new URLSearchParams(); if(a.shop_id) q.set('shop_id',a.shop_id); if(a.other_id) q.set('with',a.other_id); if(a.order_id) q.set('order_id',a.order_id); if(a.product_id) q.set('product_id',a.product_id);
      const r=await fetch(`/api/messages/thread?${q}`); const d=await r.json();
      if(!r.ok){ setErr(d.error||'Could not open conversation'); return; }
      setThread(d); setErr('');
    }catch{ setErr('Could not open conversation'); }
  },[]);

  useEffect(()=>{ (async()=>{
    if(!isSupabaseConfigured){ setSignedIn(false); setLoading(false); return; }
    const sb=createClient(); const { data:{user} } = await sb.auth.getUser();
    setSignedIn(Boolean(user)); setLoading(false);
    if(!user) return;
    await loadConvs();
    // Deep link: from a product (?shop_id=…&product_id=…) or an order (?order_id=…).
    const shopId=sp.get('shop_id')||''; const productId=sp.get('product_id')||''; const orderId=sp.get('order_id')||'';
    if(shopId || orderId){
      const a={shop_id:shopId, other_id:'', order_id:orderId||null, product_id:productId||null};
      setActive(a); await loadThread(a);
    }
  })(); },[]);

  // Refresh the open thread every 15 seconds so replies appear without a reload.
  useEffect(()=>{
    if(!active) return;
    const t=setInterval(()=>{ const a=activeRef.current; if(a) loadThread(a); },15000);
    return ()=>clearInterval(t);
  },[active, loadThread]);

  useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:'smooth'}); },[thread?.messages.length]);

  const openConv = async (c:Conv)=>{
    const a={shop_id:c.shop_id, other_id:c.other_id, order_id:c.order_id, product_id:c.product_id};
    setActive(a); setThread(null); await loadThread(a); await loadConvs();
  };
  const send = async (e:React.FormEvent)=>{
    e.preventDefault();
    const a=activeRef.current; const text=draft.trim();
    if(!a || !text || sending) return;
    setSending(true); setErr('');
    try{
      const res=await fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({shop_id:a.shop_id, product_id:a.product_id, order_id:a.order_id, body:text})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error||'Could not send message');
      setDraft(''); await loadThread(a); await loadConvs();
    }catch(e:any){ setErr(e.message||'Could not send message'); }
    setSending(false);
  };

  if(loading) return <main className="p-6 text-center"><p className="text-3xl">⏳</p><p className="font-bold mt-2">Loading messages…</p></main>;
  if(!signedIn) return <main className="p-6 text-center"><p className="text-4xl">💬</p><h1 className="font-bold text-xl mt-2">Sign in to message sellers</h1><p className="text-sm text-gray-500 mt-1">Ask about size, colour or delivery before you buy.</p><Link href="/login" className="inline-block bg-nest-600 text-white px-5 py-3 rounded-full mt-4">Sign in</Link></main>;

  const list = <div className="space-y-2">
    {convs.length===0 && <p className="text-sm text-gray-500 p-2">No conversations yet. Open a product and tap “Message seller” to start one.</p>}
    {convs.map(c=><button key={c.key} onClick={()=>openConv(c)} className={`w-full text-left bg-white rounded-2xl border p-3 ${active && active.shop_id===c.shop_id && active.other_id===c.other_id && (active.order_id||null)===(c.order_id||null)?'border-nest-600 ring-1 ring-nest-600':''}`}>
      <span className="flex justify-between gap-2"><b className="text-sm">{c.other_name}</b>{c.unread>0 && <span className="bg-nest-600 text-white text-[11px] min-w-[20px] h-5 rounded-full grid place-items-center px-1.5 shrink-0">{c.unread}</span>}</span>
      <span className="block text-xs text-gray-500 mt-0.5">{c.shop_name}{c.order_id?` · Order ${c.order_id.slice(0,8)}…`:''}{c.product_title?` · ${c.product_title}`:''}</span>
      <span className="block text-sm text-gray-700 mt-1 line-clamp-1">{c.last_body}</span>
      <span className="block text-[11px] text-gray-400 mt-0.5">{new Date(c.last_at).toLocaleString()}</span>
    </button>)}
  </div>;

  const threadView = active ? <div className="bg-white rounded-2xl border flex flex-col min-h-[420px] lg:min-h-[560px]">
    <div className="border-b px-4 py-3 flex items-center gap-2">
      <button onClick={()=>{setActive(null); setThread(null); loadConvs();}} className="lg:hidden text-xl px-1" aria-label="Back to conversations">←</button>
      <div className="min-w-0"><p className="font-bold text-sm truncate">{thread?.other.name || 'Conversation'}</p><p className="text-xs text-gray-500 truncate">{thread?.shop.name || ''}{thread?.product?` · ${thread.product.title}`:''}{thread?.order?` · Order ${money(thread.order.total)} · ${thread.order.status.replace('_',' ')}`:''}</p></div>
    </div>
    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 max-h-[52vh] lg:max-h-[60vh]">
      {thread===null && <p className="text-sm text-gray-500 text-center mt-6">Loading conversation…</p>}
      {thread && thread.messages.length===0 && <p className="text-sm text-gray-500 text-center mt-6">No messages yet — say hello below. Text only, no photos.</p>}
      {thread?.messages.map(m=><div key={m.id} className={`flex ${m.mine?'justify-end':'justify-start'}`}><div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm whitespace-pre-line ${m.mine?'bg-nest-600 text-white rounded-br-sm':'bg-gray-100 rounded-bl-sm'}`}><p>{m.body}</p><p className={`text-[10px] mt-1 text-right ${m.mine?'text-white/70':'text-gray-400'}`}>{new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}{m.mine && (m.is_read?' ✓✓':' ✓')}</p></div></div>)}
      <div ref={bottomRef} />
    </div>
    {err && <p className="text-sm text-red-600 px-4">{err}</p>}
    <form onSubmit={send} className="border-t p-3 flex gap-2">
      <input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Write a message…" maxLength={2000} aria-label="Message" className="flex-1 border rounded-full px-4 py-2.5 text-sm outline-none min-w-0" />
      <button disabled={sending || !draft.trim()} className="bg-nest-600 text-white font-semibold px-5 py-2.5 rounded-full text-sm disabled:opacity-50">Send</button>
    </form>
    <p className="text-[11px] text-gray-400 px-4 pb-2">Text only · messages refresh every 15 seconds</p>
  </div> : <div className="hidden lg:grid place-items-center bg-white rounded-2xl border min-h-[560px]"><p className="text-gray-400 text-sm">Pick a conversation to start chatting 💬</p></div>;

  return <main className="px-4 pt-4 lg:pt-8">
    <h1 className="font-bold text-xl">Messages</h1>
    <div className="mt-3 lg:grid lg:grid-cols-[340px_1fr] lg:gap-4 items-start">
      <div className={active?'hidden lg:block':'block'}>{list}</div>
      <div className={active?'block':'hidden lg:block'}>{threadView}</div>
    </div>
  </main>;
}

export default function MessagesPage(){ return <Suspense><Inner/></Suspense>; }
