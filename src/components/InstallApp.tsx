'use client';
import { useEffect, useState } from 'react';
// "Install app" card for the Profile page.
// - Android Chrome: listens for beforeinstallprompt and shows a real Install
//   button only when the browser offers it, and only when the app is not
//   already installed (standalone display-mode or iOS navigator.standalone).
// - iPhone/iPad (no beforeinstallprompt): shows the honest manual hint
//   "Share → Add to Home Screen" instead of a dead button.
// - Never a popup, never on the home hero — a quiet card on the Profile page.
// - Honest copy: this installs from the browser, no store listing is involved,
//   and offline only covers pages already opened. No push notifications.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
export default function InstallApp(){
  const [deferred,setDeferred]=useState<BeforeInstallPromptEvent|null>(null);
  const [installed,setInstalled]=useState(false);
  const [isIOS,setIsIOS]=useState(false);
  useEffect(()=>{
    const standalone=window.matchMedia('(display-mode: standalone)').matches || (window.navigator as unknown as {standalone?:boolean}).standalone===true;
    if(standalone){ setInstalled(true); return; }
    if(/iphone|ipad|ipod/i.test(window.navigator.userAgent)) setIsIOS(true);
    const onBefore=(e:Event)=>{ e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent); };
    const onInstalled=()=>{ setInstalled(true); setDeferred(null); };
    window.addEventListener('beforeinstallprompt',onBefore);
    window.addEventListener('appinstalled',onInstalled);
    return ()=>{ window.removeEventListener('beforeinstallprompt',onBefore); window.removeEventListener('appinstalled',onInstalled); };
  },[]);
  const install=async()=>{
    if(!deferred) return;
    await deferred.prompt();
    const choice=await deferred.userChoice;
    if(choice.outcome==='accepted') setInstalled(true);
    setDeferred(null);
  };
  if(installed) return <div className="bg-white rounded-2xl border p-4 mt-3"><p className="font-semibold text-sm">📱 CreateNest app installed</p><p className="text-sm text-gray-500 mt-1">You are using the installed app from your home screen.</p></div>;
  if(deferred) return <div className="bg-white rounded-2xl border p-4 mt-3"><p className="font-semibold text-sm">📱 Install CreateNest app</p><p className="text-sm text-gray-500 mt-1">Installs from your browser — no Play Store needed. Works offline for pages you already opened.</p><button onClick={install} className="bg-nest-600 text-white px-4 py-2 rounded-full text-sm mt-3">Install app</button></div>;
  if(isIOS) return <div className="bg-white rounded-2xl border p-4 mt-3"><p className="font-semibold text-sm">📱 Install CreateNest app</p><p className="text-sm text-gray-500 mt-1">iPhone: tap Share, then “Add to Home Screen”. Installs from your browser — no Play Store needed. Works offline for pages you already opened.</p></div>;
  return null;
}
