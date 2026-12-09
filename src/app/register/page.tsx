
'use client';
import { useState } from 'react'; import Link from 'next/link'; import { useRouter } from 'next/navigation'; import { useStore } from '@/store/useStore'; import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
export default function Register(){ const [name,setName]=useState(''); const [email,setEmail]=useState(''); const [pw,setPw]=useState(''); const [role,setRole]=useState('buyer'); const [msg,setMsg]=useState(''); const r=useRouter(); const setUser=useStore(s=>s.setUser);
 return <main className="px-4 pt-8"><h1 className="font-display text-3xl font-bold">Join CreateNest 🪹</h1><p className="text-sm text-gray-500 mt-1">Buy handmade goods — or sell your own.</p>
 <form className="space-y-3 mt-6" onSubmit={async e=>{e.preventDefault();
   if(isSupabaseConfigured){ const sb=createClient(); const {data,error}=await sb.auth.signUp({email,password:pw,options:{data:{full_name:name}}}); if(error){setMsg(error.message);return;} if(data.user) setUser({id:data.user.id,name,email,role}); setMsg('Account created — check your email to confirm, then log in.'); }
   else { setUser({id:'demo-'+email,name:name||email.split('@')[0],email,role}); setMsg('Demo account created ✓'); setTimeout(()=>r.push(role==='seller'?'/seller':'/'),600); }}}>
  <label className="block text-sm">Full name<input required value={name} onChange={e=>setName(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
  <label className="block text-sm">Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
  <label className="block text-sm">Password (6+ characters)<input required type="password" minLength={6} value={pw} onChange={e=>setPw(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
  <label className="block text-sm">I want to<input type="hidden" value={role}/><span className="flex gap-2 mt-1">{(['buyer','seller'] as const).map(x=><button type="button" key={x} onClick={()=>setRole(x)} className={`flex-1 py-3 rounded-full border capitalize ${role===x?'bg-nest-600 text-white':'bg-white'}`}>{x==='buyer'?'🛍️ Buy':'🏪 Sell'}</button>)}</span></label>
  {msg&&<p className="text-sm text-green-700">{msg}</p>}
  <button className="w-full bg-nest-600 text-white font-semibold py-4 rounded-full">Create account</button></form>
 <p className="text-sm text-center mt-4">Already have an account? <Link href="/login" className="text-nest-600">Log in</Link></p><p className="text-[11px] text-gray-400 mt-3">New accounts are always created as buyer in the database; sellers apply in the Seller Dashboard and an admin approves their shop. No user can change their own role.</p></main>; }
