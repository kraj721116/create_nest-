'use client';
import { useEffect } from 'react';
// Registers the CreateNest service worker. Harmless in dev (the worker only
// caches a small app shell and never serves stale API data); registration
// failures are swallowed so the site works exactly as before.
export default function ServiceWorkerRegister(){
  useEffect(()=>{
    if(typeof window==='undefined') return;
    if(!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(()=>{});
  },[]);
  return null;
}
