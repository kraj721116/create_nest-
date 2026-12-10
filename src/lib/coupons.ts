// Coupon rules — shared by /api/coupons/validate and /api/orders so the rules
// can never drift apart. The discount is ALWAYS computed server-side from the
// real DB order total (subtotal + shipping, the same base both callers pass);
// the client only ever sends the coupon code.

export type CouponRow = {
  id: string; code: string; discount_type: 'percent' | 'fixed'; discount_value: number;
  min_order_amount: number; max_discount_amount: number | null; usage_limit: number | null;
  used_count: number; valid_from: string | null; valid_until: string | null; is_active: boolean;
};

export function normalizeCode(code: string): string {
  return String(code || '').toUpperCase().trim();
}

export function isValidCodeFormat(code: string): boolean {
  return /^[A-Z0-9]{3,20}$/.test(normalizeCode(code));
}

// Pure discount math (used by the tests too): percent is capped by
// max_discount_amount when set; fixed is capped at the subtotal; the
// discount can never exceed the subtotal and is rounded to paise.
export function computeDiscount(coupon: CouponRow, subtotal: number): number {
  let d = 0;
  if (coupon.discount_type === 'percent') {
    d = subtotal * (Number(coupon.discount_value) / 100);
    if (coupon.max_discount_amount != null) d = Math.min(d, Number(coupon.max_discount_amount));
  } else {
    d = Number(coupon.discount_value);
  }
  d = Math.min(d, subtotal);
  return Math.max(0, Math.round(d * 100) / 100);
}

export function validateCoupon(
  coupon: CouponRow | null,
  subtotal: number,
): { ok: true; coupon: CouponRow; discount: number } | { ok: false; error: string } {
  if (!coupon) return { ok: false, error: 'Coupon code not found. Check the code and try again.' };
  if (!coupon.is_active) return { ok: false, error: 'This coupon is not active.' };
  const now = Date.now();
  if (coupon.valid_from && new Date(coupon.valid_from).getTime() > now)
    return { ok: false, error: 'This coupon is not valid yet.' };
  if (coupon.valid_until && new Date(coupon.valid_until).getTime() < now)
    return { ok: false, error: 'This coupon has expired.' };
  if (subtotal < Number(coupon.min_order_amount))
    return { ok: false, error: `This coupon needs a minimum order of ₹${Number(coupon.min_order_amount)}.` };
  if (coupon.usage_limit != null && coupon.used_count >= coupon.usage_limit)
    return { ok: false, error: 'This coupon has reached its usage limit.' };
  return { ok: true, coupon, discount: computeDiscount(coupon, subtotal) };
}

// Look up a coupon by code with the service-role client (coupons are not
// publicly readable — validation goes through the API only).
export async function fetchCouponByCode(admin: any, code: string): Promise<CouponRow | null> {
  const { data } = await admin.from('coupons').select('*').eq('code', normalizeCode(code)).maybeSingle();
  return (data as CouponRow) || null;
}
