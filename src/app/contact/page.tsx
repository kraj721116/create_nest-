'use client';
import Link from "next/link";
import { useEffect, useState } from 'react';
import { fetchPublicSettings } from '@/lib/site-settings';

// Contact page: the support email comes from the platform settings
// (public /api/settings). Until migration 015 is run, it falls back to the
// address that was hardcoded here before.
export default function Page(){
  const [email,setEmail]=useState('hello@createnest.example');
  useEffect(()=>{ fetchPublicSettings().then(d=>{ if(d.support_email) setEmail(d.support_email); }).catch(()=>{}); },[]);
  return (<main className="px-4 pt-4"><h1 className="font-bold text-xl">Contact us</h1><p className="text-sm leading-relaxed mt-3">Email: {email}. Support hours: Mon to Sat, 10am to 6pm IST. For order help, include your order number (for example CN-482910). For seller support, include your shop name.</p><Link href="/" className="text-nest-600 text-sm">Back home</Link></main>);
}
