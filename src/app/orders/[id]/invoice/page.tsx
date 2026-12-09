'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { money } from '@/lib/format';

// Printable invoice — no PDF library; the browser's Print / Save as PDF is
// the download path. HONESTY: no tax rate, tax split or product code is shown
// anywhere. The document is called "Tax Invoice" ONLY when the seller provided
// a GSTIN; otherwise it is a "Bill / Receipt" and says so plainly.
export default function InvoicePage(){
  const params = useParams(); const id = String(params?.id || '');
  const [inv,setInv]=useState<any>(null); const [err,setErr]=useState(''); const [loading,setLoading]=useState(true);
  useEffect(()=>{
    if(!id) return;
    fetch(`/api/orders/${id}/invoice-data`).then(async (r)=>{
      const d = await r.json();
      if(!r.ok) throw new Error(d.error||'Could not load invoice');
      setInv(d.invoice);
    }).catch((e:any)=>setErr(e.message||'Could not load invoice')).finally(()=>setLoading(false));
  },[id]);
  if(loading) return <main className="p-6 text-center text-sm text-gray-500">Loading invoice…</main>;
  if(err || !inv) return <main className="p-6 text-center"><p className="text-4xl">🧾</p><h1 className="font-bold text-xl mt-2">Invoice not available</h1><p className="text-sm text-gray-600 mt-2">{err || 'This invoice could not be loaded.'}</p><Link href="/orders" className="inline-block bg-nest-600 text-white px-5 py-3 rounded-full mt-4 no-print">Back to my orders</Link></main>;
  const isTaxInvoice = Boolean(inv.seller?.gstin);
  const paymentLabel = inv.payment_method==='razorpay' ? 'Razorpay (online)' : inv.payment_method==='manual' ? 'Manual payment' : inv.payment_method;
  return <main className="px-4 pt-4 pb-8 lg:max-w-2xl lg:mx-auto">
    <div className="no-print flex gap-2 mb-3">
      <Link href="/orders" className="text-xs border px-3 py-2 rounded-full">← My orders</Link>
      <button onClick={()=>window.print()} className="text-xs bg-nest-600 text-white px-4 py-2 rounded-full font-semibold">🖨️ Print / Save as PDF</button>
    </div>
    <article className="bg-white border rounded-2xl p-5 print:border-0 print:p-0">
      <div className="flex justify-between items-start">
        <div><p className="font-extrabold text-2xl"><span className="text-gray-900">Create</span><span className="text-nest-600">Nest</span></p><p className="text-xs text-gray-500">Handmade &amp; digital marketplace</p></div>
        <div className="text-right"><h1 className="font-bold text-lg">{isTaxInvoice ? 'Tax Invoice' : 'Bill / Receipt'}</h1><p className="text-xs text-gray-500">{inv.invoice_number}</p></div>
      </div>
      <hr className="my-4" />
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div><p className="font-semibold text-xs text-gray-500 uppercase">Billed to</p><p className="font-medium mt-1">{inv.buyer.name || 'Buyer'}</p><p className="text-gray-600">{inv.buyer.email}</p>{inv.buyer.gstin && <p className="text-gray-600">GSTIN: {inv.buyer.gstin}</p>}{inv.shipping_address && <p className="text-gray-600 mt-1">{inv.shipping_address.full_name}<br/>{inv.shipping_address.address_line1}<br/>{inv.shipping_address.city}{inv.shipping_address.state ? `, ${inv.shipping_address.state}` : ''}{inv.shipping_address.postal_code ? ` — ${inv.shipping_address.postal_code}` : ''}<br/>{inv.shipping_address.country}{inv.shipping_address.phone ? ` · ${inv.shipping_address.phone}` : ''}</p>}</div>
        <div><p className="font-semibold text-xs text-gray-500 uppercase">Sold by</p><p className="font-medium mt-1">{inv.seller?.name || 'CreateNest seller'}</p><p className="text-gray-600">GSTIN: {inv.seller?.gstin || 'Not provided'}</p><p className="text-gray-600 mt-2">Order: {inv.order_id}</p><p className="text-gray-600">Date: {new Date(inv.order_date).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</p><p className="text-gray-600">Payment: {paymentLabel}</p></div>
      </div>
      {inv.multi_shop && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2 mt-3">This order includes items from more than one shop; the seller shown above is the primary seller for this order.</p>}
      <table className="w-full text-sm mt-4 border-t">
        <thead><tr className="text-left text-xs text-gray-500"><th className="py-2">Item</th><th className="py-2 text-center">Qty</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Amount</th></tr></thead>
        <tbody>{inv.items.map((it:any,i:number)=><tr key={i} className="border-t"><td className="py-2 pr-2">{it.product_title}{it.product_type==='digital' && ' (digital)'}</td><td className="py-2 text-center">{it.qty}</td><td className="py-2 text-right">{money(it.price)}</td><td className="py-2 text-right">{money(it.line_total)}</td></tr>)}</tbody>
      </table>
      <div className="text-sm space-y-1 mt-3 border-t pt-3">
        <div className="flex justify-between"><span>Subtotal</span><span>{money(inv.subtotal)}</span></div>
        {inv.discount>0 && <div className="flex justify-between text-green-700"><span>Discount{inv.coupon_code ? ` (${inv.coupon_code})` : ''}</span><span>− {money(inv.discount)}</span></div>}
        <div className="flex justify-between"><span>Shipping</span><span>{inv.shipping>0 ? money(inv.shipping) : 'Free'}</span></div>
        <div className="flex justify-between font-bold text-base border-t pt-2"><span>Grand total</span><span>{money(inv.total)}</span></div>
      </div>
      <p className="text-xs text-gray-500 mt-4">Prices are inclusive of all taxes as applicable.</p>
      {!isTaxInvoice && <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2 mt-2">This is a bill/receipt, not a GST tax invoice — the seller has not provided a GSTIN.</p>}
    </article>
    <p className="no-print text-[11px] text-gray-400 text-center mt-3">Use your browser&apos;s Print dialog and choose “Save as PDF” to download this invoice.</p>
  </main>;
}
