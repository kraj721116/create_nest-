import './globals.css'; import BottomNav from '@/components/BottomNav'; import Header from '@/components/Header';
import type { Metadata } from 'next';
export const metadata: Metadata = { title:'CreateNest — Handmade & Digital Marketplace', description:'Shop handmade crafts and instant digital downloads from independent makers.', viewport:'width=device-width, initial-scale=1, viewport-fit=cover' };
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><body className="pb-24 lg:pb-0">
    <Header />
    {/* Mobile: 430px shell. Desktop (>=1024px): wide centered container. */}
    <div className="mx-auto w-full max-w-[430px] lg:max-w-7xl lg:px-8">{children}</div>
    <BottomNav />
    <p className="mx-auto w-full max-w-[430px] lg:max-w-7xl text-center text-[11px] text-gray-400 py-4 px-6">CreateNest is an original marketplace. Demo data is shown until Supabase is connected — see README.md.</p>
  </body></html>;
}
