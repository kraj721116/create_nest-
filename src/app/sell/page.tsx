import Link from 'next/link';
import { SHOPS } from '@/data/seed';
// Seller onboarding — original CreateNest copy in the spirit of a marketplace
// "sell with us" page. No copied text, no invented fees or testimonials:
// the shops below are the real shops already listed on CreateNest (seed
// catalogue), shown with their own descriptions, ratings and sales.
const STEPS = ['Shop preferences', 'Name your shop', 'How you\u2019ll get paid', 'Share your billing info', 'Your shop security'];
const WELCOME = [
  { title: 'Make your shop uniquely yours', text: 'Pick a name, add your story and make your first listing — your shop starts to feel like you.' },
  { title: 'Tell us a bit about yourself', text: 'Share what you make, how you make it, and what buyers should know before they order.' },
  { title: 'Open your shop', text: 'List your first product. An admin reviews it, and once approved it goes live for buyers.' },
  { title: 'Get after your first sale!', text: 'Orders, payouts and buyer messages land in one place — your seller dashboard.' },
];
const FAQS: [string, string][] = [
  ['How do fees work on CreateNest?', 'CreateNest charges no listing fee and no monthly fee. On each sale, CreateNest keeps a 5% commission — on a ₹500 sale, ₹25 is CreateNest\u2019s and ₹475 is yours, deducted from your payout. When a buyer pays by UPI or card through Razorpay, Razorpay\u2019s standard payment-processing charges apply and the rest is yours.'],
  ['How do I get paid?', 'Buyers pay securely through Razorpay (UPI, cards and more). Once a payment is verified, the order is marked paid and the money is settled to your linked bank account through Razorpay.'],
  ['What can I sell on CreateNest?', 'Handmade and hand-designed goods you made yourself, plus digital products you created — art, templates, e-books, fonts and printables. Everything listed must be your own work.'],
  ['Do my listings need approval?', 'Yes. Every new product starts as pending and an admin reviews it before it goes live. That keeps the marketplace free of resold or copied goods.'],
];
export default function Sell(){
  return <main className="px-4 pt-4 lg:pt-8">
    {/* Hero */}
    <section className="hero-3d text-white rounded-3xl p-5 lg:p-10 text-center [&>*]:relative [&>*]:z-10">
      <h1 className="font-display text-[28px] lg:text-5xl leading-tight font-bold">Open your shop and meet<br className="hidden lg:block" /> buyers who love handmade</h1>
      <p className="text-sm lg:text-base opacity-80 mt-3 max-w-xl mx-auto">Join the makers selling on CreateNest. List your first product in minutes — no listing fee, no monthly fee.</p>
      <div className="flex flex-wrap justify-center gap-2 mt-5">
        <Link href="/seller" className="bg-white text-nest-900 font-semibold px-6 py-3.5 rounded-full text-sm shadow-lg">Open your shop</Link>
        <a href="#how-it-works" className="border border-white/40 px-6 py-3.5 rounded-full text-sm">See how selling works ↓</a>
      </div>
    </section>
    {/* Steps progress */}
    <section id="how-it-works" className="mt-8">
      <h2 className="font-bold text-lg lg:text-2xl">Your shop, step by step</h2>
      <ol className="flex gap-2 mt-4 overflow-x-auto no-scrollbar" aria-label="Shop setup steps">
        {STEPS.map((s,i)=>(
          <li key={s} className={`shrink-0 flex items-center gap-2 rounded-full border px-3 py-2.5 text-xs font-semibold ${i===0?'bg-nest-600 text-white border-nest-600':'bg-white border-orange-200 text-gray-600'}`}>
            <span className={`w-6 h-6 rounded-full grid place-items-center text-[11px] ${i===0?'bg-white text-nest-600':'bg-orange-100 text-nest-600'}`}>{i+1}</span>{s}
          </li>
        ))}
      </ol>
      <p className="text-sm text-gray-500 mt-3">You&rsquo;ll walk through these steps from your seller dashboard — starting with your shop preferences.</p>
    </section>
    {/* Welcome panel */}
    <section className="mt-8 bg-white rounded-3xl border border-orange-100 p-4 lg:p-6">
      <h2 className="font-display text-2xl font-bold">Welcome, maker!</h2>
      <p className="text-sm text-gray-500 mt-1">We&rsquo;re glad you&rsquo;re here. Here&rsquo;s what happens next.</p>
      <ol className="mt-4 space-y-4">
        {WELCOME.map((w,i)=>(
          <li key={w.title} className="flex gap-3">
            <span className="shrink-0 w-7 h-7 rounded-full bg-nest-600 text-white grid place-items-center text-xs font-bold" aria-hidden="true">{i+1}</span>
            <div><p className="font-semibold text-[15px]">{w.title}</p><p className="text-sm text-gray-500">{w.text}</p></div>
          </li>
        ))}
      </ol>
      <Link href="/seller" className="btn-glossy inline-block text-white font-semibold px-6 py-3.5 rounded-full text-sm mt-5">Let&rsquo;s do this!</Link>
    </section>
    {/* Fees — honest, no invented numbers */}
    <section className="mt-8">
      <h2 className="font-bold text-lg lg:text-2xl">Simple &amp; secure</h2>
      <ul className="mt-3 space-y-2 text-[15px]">
        <li className="bg-white rounded-2xl border border-orange-100 p-4">✓ <b>No listing fee</b> — putting a product up costs nothing.</li>
        <li className="bg-white rounded-2xl border border-orange-100 p-4">✓ <b>No monthly fee</b> — CreateNest charges no subscription.</li>
        <li className="bg-white rounded-2xl border border-orange-100 p-4">✓ <b>5% commission per sale</b> — on a ₹500 sale, ₹25 is CreateNest&apos;s and ₹475 is yours, deducted from your payout. The buyer pays the same price either way.</li>
        <li className="bg-white rounded-2xl border border-orange-100 p-4">✓ <b>Secure payments</b> — buyers pay through Razorpay (UPI, cards); Razorpay&rsquo;s standard processing charges apply.</li>
        <li className="bg-white rounded-2xl border border-orange-100 p-4">✓ <b>Automatic payouts</b> — verified payments settle to your bank account via Razorpay.</li>
      </ul>
    </section>
    {/* Seller stories — real shops already on CreateNest, no invented quotes */}
    <section className="mt-8">
      <h2 className="font-bold text-lg lg:text-2xl">Shops already selling on CreateNest</h2>
      <p className="text-sm text-gray-500 mt-1">Real shops, real makers — meet a few of them.</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-5 mt-3">
        {SHOPS.map(s=>(
          <Link key={s.id} href={`/shop/${s.id}`} className="card-3d bg-white rounded-2xl border border-orange-100 overflow-hidden">
            <img src={s.banner_url} alt={s.name} className="h-24 w-full object-cover" loading="lazy" />
            <div className="p-4"><p className="font-semibold">{s.name}</p><p className="text-xs text-gray-500 mt-1">★ {s.rating} · {s.sales.toLocaleString()} sales</p><p className="text-sm text-gray-600 line-clamp-3 mt-2">{s.description}</p></div>
          </Link>
        ))}
      </div>
    </section>
    {/* FAQ */}
    <section className="mt-8">
      <h2 className="font-bold text-lg lg:text-2xl">Frequently asked questions</h2>
      <div className="mt-3 space-y-3">
        {FAQS.map(([q,a])=>(
          <details key={q} className="bg-white rounded-2xl border border-orange-100 p-4">
            <summary className="font-semibold text-[15px] cursor-pointer">{q}</summary>
            <p className="text-sm text-gray-600 mt-2">{a}</p>
          </details>
        ))}
      </div>
    </section>
    {/* Final CTA */}
    <section className="mt-8 hero-3d text-white rounded-3xl p-6 lg:p-10 text-center [&>*]:relative [&>*]:z-10">
      <h2 className="font-display text-2xl lg:text-4xl font-bold">Ready to start selling?</h2>
      <p className="text-sm lg:text-base opacity-80 mt-2">In just a few minutes your shop can be open for business.</p>
      <Link href="/seller" className="inline-block mt-4 bg-white text-nest-900 font-semibold px-6 py-3.5 rounded-full text-sm shadow-lg">Open your shop</Link>
    </section>
  </main>;
}
