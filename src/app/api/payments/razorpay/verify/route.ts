import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getRazorpay } from '@/lib/razorpay';
import { createNotification, sendOrderEmail, shortOrderId } from '@/lib/notify';

// POST /api/payments/razorpay/verify
// { orderId (app order uuid), razorpay_order_id, razorpay_payment_id, razorpay_signature }
// An order becomes paid ONLY here, and ONLY after the HMAC-SHA256 signature
// verifies against RAZORPAY_KEY_SECRET. On failure nothing is changed.
// On success the payments row and the order are updated TOGETHER via the
// service-role client (buyers cannot update payments/orders under RLS).
export async function POST(req: Request) {
  try {
    const sb = createServerSupabase();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    const body = await req.json();
    const orderId: string | undefined = body?.orderId;
    const razorpayOrderId: string | undefined = body?.razorpay_order_id;
    const razorpayPaymentId: string | undefined = body?.razorpay_payment_id;
    const signature: string | undefined = body?.razorpay_signature;
    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !signature) {
      return NextResponse.json({ error: 'Missing verification fields' }, { status: 400 });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return NextResponse.json({ error: 'Razorpay is not configured' }, { status: 500 });
    }

    // 1) Verify the HMAC-SHA256 signature (Razorpay's documented scheme).
    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return NextResponse.json({ error: 'Payment verification failed' }, { status: 400 });
    }

    // 2) Confirm the order belongs to the caller and is still pending, and
    // that this Razorpay order id is the one we created for it (anti-replay).
    const { data: order, error: oErr } = await sb
      .from('orders')
      .select('id,buyer_id,total,status,payment_status')
      .eq('id', orderId)
      .single();
    if (oErr || !order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    if (order.buyer_id !== user.id) return NextResponse.json({ error: 'Not your order' }, { status: 403 });
    if (order.payment_status === 'paid') {
      return NextResponse.json({ ok: true, order_id: order.id, payment_status: 'paid', already_paid: true });
    }

    const admin = createAdminClient();
    const { data: payment, error: pErr } = await admin
      .from('payments')
      .select('id,amount,status,provider_ref')
      .eq('order_id', orderId)
      .eq('status', 'pending')
      .single();
    if (pErr || !payment) return NextResponse.json({ error: 'Pending payment not found' }, { status: 404 });
    if (payment.provider_ref && payment.provider_ref !== razorpayOrderId) {
      return NextResponse.json({ error: 'Razorpay order does not match this order' }, { status: 400 });
    }

    // 3) Cross-check with Razorpay: the order must exist, be paid, and match
    // the DB amount (paise). This stops a valid signature for a different
    // (e.g. ₹1) Razorpay order being replayed against a larger app order.
    const rzp = getRazorpay();
    const rzpOrder: any = await rzp.orders.fetch(razorpayOrderId);
    const expectedPaise = Math.round(Number(payment.amount) * 100);
    if (!rzpOrder || rzpOrder.status !== 'paid' || Number(rzpOrder.amount) !== expectedPaise) {
      return NextResponse.json({ error: 'Razorpay order amount/status mismatch' }, { status: 400 });
    }

    // 4) Only now — signature verified + amount matched — mark paid, together.
    const now = new Date().toISOString();
    const { error: payErr } = await admin
      .from('payments')
      .update({ status: 'paid', provider: 'razorpay', provider_ref: razorpayPaymentId, verified_at: now })
      .eq('id', payment.id);
    if (payErr) throw payErr;
    const { error: ordErr } = await admin
      .from('orders')
      .update({ status: 'paid', payment_status: 'paid' })
      .eq('id', orderId);
    if (ordErr) throw ordErr;

    // Notification (after success only): buyer gets order_paid + email when
    // configured. A failure here never changes the verification response.
    try {
      const ref = shortOrderId(orderId);
      await createNotification(admin, { userId: order.buyer_id, type: 'order_paid', orderId, title: 'Payment received', body: `Your payment of ₹${payment.amount} for order #${ref} is verified. Your order is confirmed.` });
      if (user.email) await sendOrderEmail({ to: user.email, subject: `Payment received — CreateNest #${ref}`, text: `Hi,\n\nYour payment of ₹${payment.amount} for order #${ref} is verified and your order is confirmed.\n\nThank you for shopping on CreateNest.\n\n— CreateNest` });
    } catch { /* notifications never break verification */ }

    return NextResponse.json({ ok: true, order_id: orderId, payment_status: 'paid' });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Verification failed' }, { status: 500 });
  }
}
