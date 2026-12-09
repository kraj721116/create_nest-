// SERVER ONLY — never import from a client component.
// Order notifications: in-app rows + optional Resend email.
// Both helpers NEVER throw and NEVER claim success they did not achieve:
// - createNotification catches insert errors and only logs them, so a
//   notification failure can never break an order, a payment or a refund.
// - sendOrderEmail sends via Resend ONLY when RESEND_API_KEY and
//   NOTIFICATIONS_FROM_EMAIL are both set. Otherwise it returns
//   { emailed:false, reason:'email_not_configured' } and does nothing —
//   in-app notifications still work. The sender address comes from the env
//   var only; there is no invented default sender.
import type { SupabaseClient } from '@supabase/supabase-js';

export type NotificationType =
  | 'order_placed' | 'order_paid' | 'order_shipped' | 'order_delivered' | 'order_cancelled'
  | 'refund_requested' | 'refund_approved' | 'refund_rejected' | 'refund_refunded'
  | 'new_order' | 'new_message';

export async function createNotification(
  admin: SupabaseClient,
  input: { userId: string; type: NotificationType; orderId?: string | null; title: string; body?: string },
): Promise<void> {
  try {
    const { error } = await admin.from('notifications').insert({
      user_id: input.userId,
      type: input.type,
      order_id: input.orderId ?? null,
      title: input.title,
      body: input.body ?? '',
    });
    if (error) console.error('[notify] insert failed', error.message);
  } catch (e) {
    // Never throw: a notification must never break the operation that triggered it.
    console.error('[notify] insert failed', e);
  }
}

export async function sendOrderEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ emailed: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFICATIONS_FROM_EMAIL;
  if (!apiKey || !from) return { emailed: false, reason: 'email_not_configured' };
  if (!input.to) return { emailed: false, reason: 'no_recipient' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: input.to, subject: input.subject, text: input.text }),
    });
    if (!res.ok) {
      console.error('[notify] Resend error', res.status, await res.text().catch(() => ''));
      return { emailed: false, reason: `resend_${res.status}` };
    }
    return { emailed: true };
  } catch (e) {
    console.error('[notify] email send failed', e);
    return { emailed: false, reason: 'send_failed' };
  }
}

// Short, stable order reference for notification text (first 8 chars of the uuid).
export function shortOrderId(id: string): string {
  return String(id || '').slice(0, 8).toUpperCase();
}
