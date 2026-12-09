import { NextResponse } from 'next/server';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  buildDelhiveryTrackUrl, courierTrackingUrl, isDelhiveryCarrier, parseDelhiveryResponse,
} from '@/lib/delhivery';

// GET /api/tracking/live?order_id=<uuid>  — or (admin only)
//     /api/tracking/live?tracking_number=<waybill>&courier=<name>
// Live courier status for one shipment. Signed-in only; the caller must own
// the order (buyer), own a shop on it (seller), or be admin. The Delhivery
// account API is called server-side with DELHIVERY_API_TOKEN only when the
// courier is Delhivery AND the token is configured. Nothing is cached in the
// DB — this is a live fetch on every request.
// Responses (never an invented status):
//   { live:true, courier, tracking_number, current_status, status_location,
//     status_time, expected_delivery_date, delivered, status_history: [...] }
//   { live:false, reason:'not_shipped' }          — no tracking number yet
//   { live:false, reason:'not_configured', ... }  — no Delhivery token set
//   { live:false, reason:'unsupported_courier', courier, courier_website }
//   { live:false, reason:'unavailable', detail }  — Delhivery error/timeout/unknown waybill
const TIMEOUT_MS = 10000;

export async function GET(req: Request) {
  try {
    const sb = createServerSupabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const url = new URL(req.url);
    const orderId = (url.searchParams.get('order_id') || '').trim();
    const directTracking = (url.searchParams.get('tracking_number') || '').trim();
    const directCourier = (url.searchParams.get('courier') || '').trim();
    const admin = createAdminClient();

    let trackingNumber: string | null = null;
    let carrier: string | null = null;

    if (orderId) {
      const { data: order } = await admin.from('orders').select('id,buyer_id').eq('id', orderId).single();
      if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      // Ownership: the buyer, the admin, or a seller with an item on this order.
      let allowed = order.buyer_id === user.id;
      if (!allowed) {
        const profile = await getCurrentProfile();
        if (profile?.role === 'admin') allowed = true;
      }
      if (!allowed) {
        const { data: shops } = await admin.from('shops').select('id').eq('owner_id', user.id);
        const shopIds = (shops || []).map((s: any) => s.id);
        if (shopIds.length) {
          const { data: ownItems } = await admin.from('order_items').select('id').eq('order_id', orderId).in('shop_id', shopIds).limit(1);
          if (ownItems && ownItems.length) allowed = true;
        }
      }
      if (!allowed) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
      const { data: shipment } = await admin.from('shipments').select('tracking_number,carrier').eq('order_id', orderId).single();
      trackingNumber = shipment?.tracking_number || null;
      carrier = shipment?.carrier || null;
      if (!trackingNumber) return NextResponse.json({ live: false, reason: 'not_shipped' });
    } else {
      // Direct waybill lookup is admin-only: it spends the owner's Delhivery
      // API quota, so an arbitrary signed-in user cannot burn it.
      if (!directTracking || !directCourier) return NextResponse.json({ error: 'order_id, or tracking_number + courier, is required' }, { status: 400 });
      const profile = await getCurrentProfile();
      if (profile?.role !== 'admin') return NextResponse.json({ error: 'Admin only' }, { status: 403 });
      trackingNumber = directTracking;
      carrier = directCourier;
    }

    const website = courierTrackingUrl(carrier);
    if (!isDelhiveryCarrier(carrier)) {
      return NextResponse.json({ live: false, reason: 'unsupported_courier', courier: carrier, courier_website: website });
    }
    const token = process.env.DELHIVERY_API_TOKEN;
    if (!token) {
      return NextResponse.json({ live: false, reason: 'not_configured', courier: carrier, tracking_number: trackingNumber, courier_website: website });
    }

    // Delhivery account API — token in both the query string and the
    // Authorization header, exactly as Delhivery's docs require.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(buildDelhiveryTrackUrl(trackingNumber!, token), {
        headers: { Authorization: `Token ${token}` },
        signal: controller.signal,
      });
    } catch (e: any) {
      clearTimeout(timer);
      if (e?.name === 'AbortError') return NextResponse.json({ live: false, reason: 'unavailable', detail: 'Delhivery did not respond in time.' });
      return NextResponse.json({ live: false, reason: 'unavailable', detail: 'Could not reach Delhivery.' });
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) return NextResponse.json({ live: false, reason: 'unavailable', detail: 'Delhivery rejected the API token.' });
      if (res.status === 404) return NextResponse.json({ live: false, reason: 'unavailable', detail: 'Waybill not found with Delhivery.' });
      return NextResponse.json({ live: false, reason: 'unavailable', detail: `Delhivery returned HTTP ${res.status}.` });
    }
    let json: any;
    try {
      json = await res.json();
    } catch {
      return NextResponse.json({ live: false, reason: 'unavailable', detail: 'Delhivery returned an unreadable response.' });
    }
    const parsed = parseDelhiveryResponse(json, trackingNumber!);
    if (!parsed.live) return NextResponse.json({ live: false, reason: 'unavailable', detail: parsed.detail });
    return NextResponse.json(parsed);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Could not fetch live status' }, { status: 500 });
  }
}
