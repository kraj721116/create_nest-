'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link'; import { useStore } from '@/store/useStore'; import AccountTabs from '@/components/AccountTabs'; import InstallApp from '@/components/InstallApp';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
// The Admin dashboard link is shown ONLY when the real DB role (read from
// public.profiles, which the "profiles read own" RLS policy allows) is admin.
// The store role is display-only and is never trusted here: login used to
// hardcode role 'buyer', so a stale store role could hide the link from the
// admin. While the role is loading or the fetch fails, the link stays hidden
// (fail closed). Server-side enforcement is unchanged: middleware + API role
// checks still block non-admins from /admin even if they type the URL.
export default function Profile(){ const user=useStore(s=>s.user); const logout=useStore(s=>s.logout);
 const [realRole,setRealRole]=useState<string|null>(null);
 useEffect(()=>{ if(!user||!isSupabaseConfigured) return; let cancelled=false;
  (async()=>{ try{ const sb=createClient(); const {data}=await sb.from('profiles').select('role').eq('id',user.id).single(); if(!cancelled&&data&&typeof data.role==='string'&&data.role) setRealRole(data.role); }catch{} })();
  return ()=>{ cancelled=true; }; },[user?.id]);
 const shownRole=realRole||user?.role;
 const isAdmin=realRole==='admin';
 const links:[string,string][]=[['/orders','📦 My orders'],['/downloads','⬇ My downloads'],['/wishlist','❤️ Favourites'],['/tracking','🚚 Track shipment'],['/buyer','🧾 Buyer dashboard'],['/seller','🏪 Seller dashboard'],['/settings','⚙️ Settings'],['/about','ℹ️ About'],['/faq','❓ FAQ']];
 if(isAdmin) links.splice(6,0,['/admin','🛡️ Admin dashboard']);
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Profile</h1><AccountTabs />
 {user?<div className="bg-white rounded-2xl border p-4 mt-3"><p className="font-bold">{user.name}</p><p className="text-sm text-gray-500">{user.email} · {shownRole}</p><button onClick={logout} className="text-sm text-red-600 mt-3">Sign out</button></div>:<div className="bg-white rounded-2xl border p-4 mt-3"><p className="font-semibold">You are browsing as a guest</p><p className="text-sm text-gray-500">Sign in to sync orders, wishlist & downloads with Supabase.</p><div className="flex gap-2 mt-3"><Link href="/login" className="bg-nest-600 text-white px-4 py-2 rounded-full text-sm">Log in</Link><Link href="/register" className="border px-4 py-2 rounded-full text-sm">Create account</Link></div></div>}
 <div className="mt-4 space-y-2">{links.map(([h,l])=><Link key={h} href={h} className="flex justify-between bg-white rounded-2xl border p-4 text-sm font-medium">{l}<span>→</span></Link>)}</div>
 <InstallApp /></main>; }
