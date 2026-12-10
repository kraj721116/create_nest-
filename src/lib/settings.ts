// Platform settings — shared server-side helpers.
// The table (001_init.sql) stores one row per key with a jsonb scalar value
// (a string or a number). Defaults live here AND are seeded by migration 015;
// the live value comes from the table. platform_fee_percent is the
// seller-borne commission (5% since migration 020): /api/orders records it on
// each new order and src/lib/payouts.ts deducts it from the seller's payout.
// The buyer total never changes — the fee is never added to what a buyer pays.
export const SETTING_KEYS = ['site_name','support_email','default_shipping_fee','free_delivery_above','min_order_amount','platform_fee_percent'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
export const SETTING_DEFAULTS: Record<SettingKey, string> = {
  site_name: 'CreateNest',
  support_email: 'support@createnest.in',
  default_shipping_fee: '0',
  free_delivery_above: '0',
  min_order_amount: '0',
  platform_fee_percent: '0',
};

// A jsonb scalar (string or number) -> its string form; anything else -> default.
export function settingValue(raw: unknown, key: SettingKey): string {
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  return SETTING_DEFAULTS[key];
}

// Reads every setting through the service-role client (RLS is admin-only,
// so reads must go through the API, never PostgREST). Missing rows or a
// missing table fall back to the honest defaults — never throws.
export async function getPlatformSettings(admin: any): Promise<Record<SettingKey, string>> {
  const out: Record<SettingKey, string> = { ...SETTING_DEFAULTS };
  try {
    const { data, error } = await admin.from('platform_settings').select('key,value');
    if (error || !data) return out;
    for (const row of data) {
      const k = String(row.key);
      if ((SETTING_KEYS as readonly string[]).includes(k)) out[k as SettingKey] = settingValue(row.value, k as SettingKey);
    }
  } catch { /* defaults */ }
  return out;
}

export function getNumberSetting(s: Record<SettingKey, string>, key: SettingKey): number {
  const n = Number(s[key]);
  return Number.isFinite(n) && n >= 0 ? n : Number(SETTING_DEFAULTS[key]);
}

// Returns an error string, or null when the value is valid.
export function validateSetting(key: string, value: unknown): string | null {
  if (!(SETTING_KEYS as readonly string[]).includes(key)) return `Unknown setting: ${key}`;
  if (key === 'site_name') {
    if (typeof value !== 'string' || value.trim().length < 2 || value.trim().length > 60)
      return 'site_name must be 2-60 characters';
    return null;
  }
  if (key === 'support_email') {
    if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()))
      return 'support_email must be a valid email address';
    return null;
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return `${key} must be a number, 0 or more`;
  if (key === 'platform_fee_percent' && n > 100) return 'platform_fee_percent must be between 0 and 100';
  return null;
}
