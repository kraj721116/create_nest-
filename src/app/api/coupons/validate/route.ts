import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fetchCouponByCode, isValidCodeFormat, validateCoupon } from '@/lib/coupons';

// POST /api/coupons/validate { code, subtotal } — buyer-facing, no sign-in needed.
// The coupon is looked up and the discount computed server-side; the client
// never supplies a discount amount. Returns 400 with a clear message when the
// code is not found, inactive, expired, not yet valid, below the minimum order,
// or past its usage limit.
export async function POST(req: Request) {
  try {
    const { code, subtotal } = await req.json();
    if (!code || !isValidCodeFormat(code))
      return NextResponse.json({ error: 'Enter a valid coupon code (3-20 letters and numbers)' }, { status: 400 });
    const amount = Number(subtotal);
    if (!Number.isFinite(amount) || amount < 0)
      return NextResponse.json({ error: 'Invalid order total' }, { status: 400 });
    const admin = createAdminClient();
    const coupon = await fetchCouponByCode(admin, code);
    const result = validateCoupon(coupon, amount);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({
      code: result.coupon.code,
      discount_type: result.coupon.discount_type,
      discount_value: Number(result.coupon.discount_value),
      discount: result.discount,
    });
  } catch (e: any) { return NextResponse.json({ error: e.message || 'Could not validate coupon' }, { status: 500 }); }
}
