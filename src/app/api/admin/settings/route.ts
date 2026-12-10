import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPlatformSettings, validateSetting } from '@/lib/settings';

// GET /api/admin/settings — admin-only. All settings as key/value pairs.
// PATCH {settings: {key: value}} — admin-only. Validates every key/value;
// unknown keys are rejected with 400. Changing platform_fee_percent changes
// the fee recorded on NEW orders only (see src/app/api/orders/route.ts);
// the buyer total never changes and past orders keep their stored rate.
export async function GET() {
  try {
    await requireRole('admin');
    const admin = createAdminClient();
    const settings = await getPlatformSettings(admin);
    return NextResponse.json({ settings });
  } catch (e: any) { return NextResponse.json({ error: e.message || 'Not authorized' }, { status: 403 }); }
}

export async function PATCH(req: Request) {
  try {
    await requireRole('admin');
    const b = await req.json();
    const input = b.settings;
    if (!input || typeof input !== 'object' || Array.isArray(input))
      return NextResponse.json({ error: 'settings object required, e.g. {settings:{site_name:"CreateNest"}}' }, { status: 400 });
    const keys = Object.keys(input);
    if (!keys.length) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    for (const k of keys) {
      const err = validateSetting(k, input[k]);
      if (err) return NextResponse.json({ error: err }, { status: 400 });
    }
    const admin = createAdminClient();
    const rows = keys.map(k => ({
      key: k,
      value: k === 'site_name' || k === 'support_email' ? String(input[k]).trim() : Number(input[k]),
    }));
    const { error } = await admin.from('platform_settings').upsert(rows, { onConflict: 'key' });
    if (error) throw error;
    const settings = await getPlatformSettings(admin);
    return NextResponse.json({ settings });
  } catch (e: any) { return NextResponse.json({ error: e.message || 'Not authorized' }, { status: 403 }); }
}
