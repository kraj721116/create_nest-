import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { SETTING_DEFAULTS, getPlatformSettings } from '@/lib/settings';

// GET /api/settings — public. Returns ONLY the safe display subset (site name
// + support email) for the header/footer/contact page. Fee internals
// (shipping fee, free-delivery threshold, min order, platform fee) are never
// exposed here. On any error the honest defaults are returned so the
// header/footer keep working.
export async function GET() {
  try {
    const admin = createAdminClient();
    const s = await getPlatformSettings(admin);
    return NextResponse.json({ site_name: s.site_name, support_email: s.support_email });
  } catch {
    return NextResponse.json({ site_name: SETTING_DEFAULTS.site_name, support_email: SETTING_DEFAULTS.support_email });
  }
}
