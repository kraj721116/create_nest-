'use client';
import Link from 'next/link'; import { usePathname } from 'next/navigation';
// Tab-style navigation across the real account pages only:
// Account (/profile), Settings (/settings), Privacy (/privacy), Terms (/terms).
const TABS: [string, string][] = [['/profile', 'Account'], ['/settings', 'Settings'], ['/privacy', 'Privacy'], ['/terms', 'Terms']];
export default function AccountTabs(){
  const path=usePathname();
  return <nav className="flex gap-2 mt-3 overflow-x-auto no-scrollbar" aria-label="Account sections">
    {TABS.map(([href,label])=>{ const active=path===href;
      return <Link key={href} href={href} aria-current={active?'page':undefined} className={`shrink-0 px-4 py-2.5 rounded-full text-sm font-semibold border ${active?'bg-nest-600 text-white border-nest-600':'bg-white border-orange-200 text-gray-600 hover:text-nest-600'}`}>{label}</Link>; })}
  </nav>;
}
