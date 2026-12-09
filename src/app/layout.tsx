import './globals.css'; import BottomNav from '@/components/BottomNav'; import Header from '@/components/Header'; import Footer from '@/components/Footer'; import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';
import type { Metadata } from 'next';
// PWA: installable from the browser. Manifest + theme
// colour + Apple touch icon; the service worker is registered by
// ServiceWorkerRegister and only caches a small app shell — API data is
// never served stale.
export const metadata: Metadata = { title:'CreateNest — Handmade & Digital Marketplace', description:'Shop handmade crafts and instant digital downloads from independent makers.', viewport:'width=device-width, initial-scale=1, viewport-fit=cover', manifest:'/manifest.webmanifest', themeColor:'#d94f2e', appleWebApp:{ capable:true, title:'CreateNest', statusBarStyle:'default' }, icons:{ apple:'/icons/apple-touch-icon.png' } };
export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="en"><body className="pb-24 lg:pb-0">
    <ServiceWorkerRegister />
    <Header />
    {/* Mobile: 430px shell. Desktop (>=1024px): wide centered container. */}
    <div className="mx-auto w-full max-w-[430px] lg:max-w-7xl lg:px-8">{children}</div>
    <Footer />
    <BottomNav />
  </body></html>;
}
