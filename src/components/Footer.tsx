'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MENU_SECTIONS } from '@/lib/menu';
import { fetchPublicSettings } from '@/lib/site-settings';
// Full site footer: accordion sections (tap to expand on mobile, columns on
// desktop), social links to CreateNest's own pages (no fake external profiles),
// region line, and real policy links. No app-store badge — the CreateNest app
// is not on any store yet, so we say so plainly instead of linking nowhere.
const SOCIALS: { label: string; href: string; svg: React.ReactNode }[] = [
  { label: 'CreateNest on Instagram', href: '/about', svg: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>) },
  { label: 'CreateNest on Facebook', href: '/about', svg: (<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8V11H8v3h2.5v7h3Z"/></svg>) },
  { label: 'CreateNest on Pinterest', href: '/about', svg: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><text x="12" y="16.5" textAnchor="middle" fontSize="11" fontWeight="700" fill="currentColor" stroke="none" fontFamily="Georgia, serif">P</text></svg>) },
  { label: 'CreateNest on YouTube', href: '/about', svg: (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10.5 9.5v5l4.5-2.5-4.5-2.5Z" fill="currentColor" stroke="none"/></svg>) },
];
export default function Footer(){
  // Site name + support email come from the platform settings (public
  // /api/settings). Fallbacks keep the footer working before migration 015
  // is run; the email line only shows once a support email is known.
  const [siteName,setSiteName]=useState('CreateNest');
  const [supportEmail,setSupportEmail]=useState<string|null>(null);
  useEffect(()=>{ fetchPublicSettings().then(d=>{ setSiteName(d.site_name); setSupportEmail(d.support_email); }).catch(()=>{}); },[]);
  return <footer className="mt-10 border-t border-orange-100 bg-white">
    <div className="mx-auto w-full max-w-[430px] lg:max-w-7xl px-4 lg:px-8 py-6 lg:py-10">
      <div className="lg:grid lg:grid-cols-4 lg:gap-8">
        {MENU_SECTIONS.map(s=>(
          <details key={s.title} className="footer-acc border-b border-orange-100 lg:border-0">
            <summary className="flex justify-between items-center py-4 lg:py-0 lg:pb-3 font-bold text-[17px] cursor-pointer list-none">{s.title}<span className="acc-chevron" aria-hidden="true">⌄</span></summary>
            <div className="pb-4 lg:pb-0 flex flex-col">{s.links.map(([href,label])=><Link key={href} href={href} className="py-2 text-[15px] text-gray-600 hover:text-nest-600">{label}</Link>)}</div>
          </details>
        ))}
      </div>
      <div className="flex gap-3 mt-6">
        {SOCIALS.map(s=><Link key={s.label} href={s.href} aria-label={s.label} className="w-11 h-11 grid place-items-center rounded-full border border-orange-200 text-gray-700 hover:text-nest-600 hover:border-nest-500">{s.svg}</Link>)}
      </div>
      <p className="text-sm text-gray-500 mt-6">📱 {siteName} app coming soon — for now, shop right here on the web.</p>
      {supportEmail && <p className="text-sm text-gray-500 mt-2">✉️ <a href={`mailto:${supportEmail}`} className="hover:text-nest-600">{supportEmail}</a></p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 pt-4 border-t border-orange-100 text-sm text-gray-500">
        <span>🇮🇳 India</span><span>© 2026 {siteName}</span>
        <Link href="/terms" className="hover:text-nest-600">Terms of Use</Link>
        <Link href="/privacy" className="hover:text-nest-600">Privacy</Link>
        <Link href="/shipping" className="hover:text-nest-600">Shipping policy</Link>
        <Link href="/refund" className="hover:text-nest-600">Refund policy</Link>
      </div>
    </div>
  </footer>;
}
