
'use client';
import { useState } from 'react'; import Link from 'next/link'; import { useRouter } from 'next/navigation'; import { useStore } from '@/store/useStore'; import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
export default function Login(){ const [email,setEmail]=useState(''); const [pw,setPw]=useState(''); const [err,setErr]=useState(''); const r=useRouter(); const setUser=useStore(s=>s.setUser);
 return <main className="px-4 pt-8"><h1 className="font-display text-3xl font-bold">Welcome back 👋</h1><p className="text-sm text-gray-500 mt-1">Log in to CreateNest</p>
 <form className="space-y-3 mt-6" onSubmit={async e=>{e.preventDefault(); setErr('');
   if(isSupabaseConfigured){ const sb=createClient(); const {data,error}=await sb.auth.signInWithPassword({email,password:pw}); if(error){setErr(error.message);return;} let role='buyer'; try{ const {data:prof}=await sb.from('profiles').select('role').eq('id',data.user!.id).single(); if(prof&&typeof prof.role==='string'&&prof.role) role=prof.role; }catch{} setUser({id:data.user!.id,name:data.user!.user_metadata?.full_name||email.split('@')[0],email,role}); }
   else { if(!email.includes('@')||pw.length<6){setErr('Enter a valid email and a password of 6+ characters (demo mode).');return;} setUser({id:'demo-'+email,name:email.split('@')[0],email,role:'buyer'}); }
   r.push('/');}}>
  <label className="block text-sm">Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
  <label className="block text-sm">Password<input required type="password" value={pw} onChange={e=>setPw(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1 bg-white"/></label>
  {err&&<p className="text-sm text-red-600">{err}</p>}
  <button className="w-full bg-nest-600 text-white font-semibold py-4 rounded-full">Log in</button></form>
 <p className="text-sm text-center mt-4"><Link href="/forgot-password" className="text-nest-600">Forgot password?</Link> · <Link href="/register" className="text-nest-600">Create account</Link></p>
 {!isSupabaseConfigured&&<p className="text-[11px] text-gray-400 text-center mt-4">Demo mode — Supabase not configured. Any valid email + 6-char password signs you in locally. Connect Supabase (.env.local) for real auth.</p>}</main>; }
