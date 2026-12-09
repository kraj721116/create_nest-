import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getRazorpay, getRazorpayKeyId } from '@/lib/razorpay';

// POST /api/payments/razorpay/create-order { orderId }
// Authenticated buyer only. The amount is re-read from the database
// (orders.total / payments.amount) — client prices are never trusted.
// Creates a Razorpay order in INR paise with receipt = the app order id,
// and records the Razorpay order id on the payments row (provider_ref).
// Returns { orderId (Razorpay), amount (paise), currency, keyId }.
export async function POST(req: Request) {
  try {
    const sb = createServerSupabase();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    const body = await req.json();
    const orderId: string | undefined = body?.orderId;
    if (!orderId || typeof orderId !== 'string') {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    // Buyer can only read their own orders/payments (RLS), and we double-check ownership.
    const { data: order, error: oErr } = await sb
      .from('orders')
      .select('id,buyer_id,total,status,payment_status')
      .eq('id', orderId)
      .single();
    if (oErr || !order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    if (order.buyer_id !== user.id) return NextResponse.json({ error: 'Not your order' }, { status: 403 });
    if (order.payment_status === 'paid' || order.status === 'paid') {
      return NextResponse.json({ error: 'Order is already paid' }, { status: 400 });
    }

    const { data: payment, error: pErr } = await sb
      .from('payments')
      .select('id,amount,status')
      .eq('order_id', orderId)
      .eq('status', 'pending')
      .single();
    if (pErr || !payment) return NextResponse.json({ error: 'Pending payment not found' }, { status: 404 });

    // Amount from the DB only. payments.amount is the amount /api/orders stored
    // from DB product prices; fall back to orders.total if they ever differ.
    const amountRupees = Number(payment.amount ?? order.total);
    if (!Number.isFinite(amountRupees) || amountRupees <= 0) {
      return NextResponse.json({ error: 'Invalid order amount' }, { status: 400 });
    }
    const amountPaise = Math.round(amountRupees * 100);
    if (amountPaise < 100) {
      return NextResponse.json({ error: 'Amount below Razorpay minimum (₹1)' }, { status: 400 });
    }

    const rzp = getRazorpay();
    const keyId = getRazorpayKeyId();
    const rzpOrder = await rzp.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: order.id, // uuid = 36 chars, Razorpay receipt limit is 40
      notes: { order_id: order.id, app: 'CreateNest' },
    });

    // Record the Razorpay order id server-side (admin client: buyers cannot
    // update payments under RLS). provider_ref is overwritten with the
    // razorpay_payment_id on successful verification.
    const admin = createAdminClient();
    const { error: uErr } = await admin
      .from('payments')
      .update({ provider: 'razorpay', provider_ref: rzpOrder.id, method: 'razorpay' })
      .eq('id', payment.id);
    if (uErr) throw uErr;

    return NextResponse.json({
      orderId: rzpOrder.id,
      amount: amountPaise,
      currency: 'INR',
      keyId,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Could not create Razorpay order' }, { status: 500 });
  }
}
