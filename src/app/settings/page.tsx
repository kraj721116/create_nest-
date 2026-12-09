
'use client';
import { useState } from 'react';
export default function Settings(){ const [name,setName]=useState(''); const [saved,setSaved]=useState(false);
 return <main className="px-4 pt-4"><h1 className="font-bold text-xl">Settings</h1><form className="bg-white rounded-2xl border p-4 mt-3 space-y-3" onSubmit={e=>{e.preventDefault(); setSaved(true);}}><label className="block text-sm">Display name<input value={name} onChange={e=>setName(e.target.value)} className="w-full border rounded-xl px-3 py-3 mt-1"/></label><label className="block text-sm">Shipping address<textarea className="w-full border rounded-xl px-3 py-3 mt-1" rows={3} placeholder="Flat, street, city, PIN"/></label><button className="bg-nest-600 text-white px-5 py-3 rounded-full font-semibold">Save settings</button>{saved&&<p className="text-sm text-green-700">Saved ✓ (demo — with Supabase this updates profiles + shipping_addresses.)</p>}</form></main>; }
