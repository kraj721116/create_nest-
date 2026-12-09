import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isValidCodeFormat, normalizeCode } from '@/lib/coupons';

// GET /api/admin/coupons — admin-only. All coupons newest-first with used_count.
// POST {code, discount_type, discount_value, min_order_amount?, max_discount_amount?, usage_limit?, valid_from?, valid_until?} — create.
// PATCH {coupon_id, is_active?, discount_value?, min_order_amount?, max_discount_amount?, usage_limit?, valid_from?, valid_until?} — edit / toggle active (code is immutable).
// DELETE {coupon_id} — only when the coupon has never been used (used_count = 0).
// No coupon is ever pre-seeded: the admin creates every code from the dashboard.

function validateFields(b: any): string | null {
  if (b.discount_type !== undefined && !['percent', 'fixed'].includes(b.discount_type))
    return "discount_type must be 'percent' or 'fixed'";
  if (b.discount_value !== undefined) {
    const v = Number(b.discount_value);
    if (!Number.isFinite(v) || v <= 0) return 'discount_value must be greater than 0';
    if (b.discount_type === 'percent' && v > 100) return 'Percent discount cannot be more than 100';
    if (b.discount_type === 'fixed' && v > 100000) return 'Fixed discount cannot be more than ₹1,00,000';
  }
  if (b.min_order_amount !== undefined && (!Number.isFinite(Number(b.min_order_amount)) || Number(b.min_order_amount) < 0))
    return 'min_order_amount must be 0 or more';
  if (b.max_discount_amount !== undefined && b.max_discount_amount !== null && (!Number.isFinite(Number(b.max_discount_amount)) || Number(b.max_discount_amount) < 0))
    return 'max_discount_amount must be 0 or more';
  if (b.usage_limit !== undefined && b.usage_limit !== null && (!Number.isInteger(Number(b.usage_limit)) || Number(b.usage_limit) < 1))
    return 'usage_limit must be 1 or more';
  if (b.valid_from && b.valid_until && new Date(b.valid_until).getTime() <= new Date(b.valid_from).getTime())
    return 'valid_until must be after valid_from';
  if ((b.valid_from && isNaN(new Date(b.valid_from).getTime())) || (b.valid_until && isNaN(new Date(b.valid_until).getTime())))
    return 'valid_from / valid_until must be valid dates';
  return null;
}

export async function GET() {
  try {
    await requireRole('admin');
    const admin = createAdminClient();
    const { data, error } = await admin.from('coupons').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return NextResponse.json({ coupons: data || [] });
  } catch (e: any) { return NextResponse.json({ error: e.message || 'Not authorized' }, { status: 403 }); }
}

export async function POST(req: Request) {
  try {
    const adminProfile = await requireRole('admin');
    const b = await req.json();
    if (!b.code || !isValidCodeFormat(b.code))
      return NextResponse.json({ error: 'Coupon code must be 3-20 characters, letters and numbers only (e.g. WELCOME10)' }, { status: 400 });
    if (!['percent', 'fixed'].includes(b.discount_type))
      return NextResponse.json({ error: "discount_type must be 'percent' or 'fixed'" }, { status: 400 });
    const fieldErr = validateFields(b);
    if (fieldErr) return NextResponse.json({ error: fieldErr }, { status: 400 });
    const admin = createAdminClient();
    const { data, error } = await admin.from('coupons').insert({
      code: normalizeCode(b.code),
      discount_type: b.discount_type,
      discount_value: Number(b.discount_value),
      min_order_amount: Number(b.min_order_amount || 0),
      max_discount_amount: b.max_discount_amount == null || b.max_discount_amount === '' ? null : Number(b.max_discount_amount),
      usage_limit: b.usage_limit == null || b.usage_limit === '' ? null : Number(b.usage_limit),
      valid_from: b.valid_from || null,
      valid_until: b.valid_until || null,
      is_active: b.is_active !== false,
      created_by: adminProfile.id,
    }).select().single();
    if (error) {
      if (String((error as any).code) === '23505' || String(error.message || '').includes('duplicate'))
        return NextResponse.json({ error: 'A coupon with this code already exists' }, { status: 400 });
      throw error;
    }
    return NextResponse.json({ coupon: data }, { status: 201 });
  } catch (e: any) { return NextResponse.json({ error: e.message || 'Not authorized' }, { status: 403 }); }
}

export async function PATCH(req: Request) {
  try {
    await requireRole('admin');
    const b = await req.json();
    if (!b.coupon_id) return NextResponse.json({ error: 'coupon_id required' }, { status: 400 });
    const fieldErr = validateFields(b);
    if (fieldErr) return NextResponse.json({ error: fieldErr }, { status: 400 });
    const patch: Record<string, any> = {};
    if (b.is_active !== undefined) patch.is_active = Boolean(b.is_active);
    if (b.discount_value !== undefined) patch.discount_value = Number(b.discount_value);
    if (b.min_order_amount !== undefined) patch.min_order_amount = Number(b.min_order_amount);
    if (b.max_discount_amount !== undefined) patch.max_discount_amount = b.max_discount_amount == null || b.max_discount_amount === '' ? null : Number(b.max_discount_amount);
    if (b.usage_limit !== undefined) patch.usage_limit = b.usage_limit == null || b.usage_limit === '' ? null : Number(b.usage_limit);
    if (b.valid_from !== undefined) patch.valid_from = b.valid_from || null;
    if (b.valid_until !== undefined) patch.valid_until = b.valid_until || null;
    if (!Object.keys(patch).length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    const admin = createAdminClient();
    const { data, error } = await admin.from('coupons').update(patch).eq('id', b.coupon_id).select().single();
    if (error) throw error;
    return NextResponse.json({ coupon: data });
  } catch (e: any) { return NextResponse.json({ error: e.message || 'Not authorized' }, { status: 403 }); }
}

export async function DELETE(req: Request) {
  try {
    await requireRole('admin');
    const { coupon_id } = await req.json();
    if (!coupon_id) return NextResponse.json({ error: 'coupon_id required' }, { status: 400 });
    const admin = createAdminClient();
    const { data: coupon, error: fErr } = await admin.from('coupons').select('id,used_count').eq('id', coupon_id).single();
    if (fErr || !coupon) return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });
    if (Number(coupon.used_count) > 0)
      return NextResponse.json({ error: `Cannot delete: this coupon has already been used ${coupon.used_count} time(s). Deactivate it instead.` }, { status: 400 });
    const { error } = await admin.from('coupons').delete().eq('id', coupon_id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (e: any) { return NextResponse.json({ error: e.message || 'Not authorized' }, { status: 403 }); }
}
