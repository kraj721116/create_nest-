// ── Delhivery live tracking (provider-isolated) ─────────────────────────────
// Docs (Delhivery official API docs, via delhivery-express-api-doc.readme.io;
// corroborated by multiple independent integrations):
//   GET https://track.delhivery.com/api/v1/packages/json/?token=<TOKEN>&waybill=<AWB>&verbose=2
//   Header: Authorization: Token <API_TOKEN>  (the token is also sent as a
//   ?token= query parameter — Delhivery expects both.)
// Success envelope:
//   { ShipmentData: [ { Shipment: {
//       AWB, Origin, Destination, ExpectedDeliveryDate, PickedupDate, DeliveryDate,
//       Status: { Status, StatusDateTime, StatusLocation, Instructions, StatusType, StatusCode },
//       Scans: [ { ScanDetail: { Scan, ScanDateTime, ScannedLocation, Instructions, StatusCode, ScanType } } ]
//   } } ] }
// Not-found envelope: { Success: false, Error: "<message>" } — or an empty ShipmentData.
// This file is pure: it never calls the network and never reads the token.
// The server route (src/app/api/tracking/live/route.ts) does the fetch.

// Delhivery tracking API — confirmed from Delhivery's official API docs.
export const DELHIVERY_API_BASE = 'https://track.delhivery.com';
export const DELHIVERY_TRACK_PATH = '/api/v1/packages/json/';

export function buildDelhiveryTrackUrl(waybill: string, token: string): string {
  const u = new URL(DELHIVERY_API_BASE + DELHIVERY_TRACK_PATH);
  u.searchParams.set('token', token);
  u.searchParams.set('waybill', waybill);
  u.searchParams.set('verbose', '2');
  return u.toString();
}

export function isDelhiveryCarrier(carrier: string | null | undefined): boolean {
  return /delhivery/i.test(String(carrier || ''));
}

// Official courier tracking pages (verified against the couriers' own sites).
// Where only the homepage could be confirmed, the homepage is linked — never
// a guessed deep link.
const COURIER_TRACKING_URLS: { match: RegExp; url: string }[] = [
  { match: /delhivery/i, url: 'https://www.delhivery.com/tracking' },
  { match: /dtdc/i, url: 'https://www.dtdc.in/tracking/shipment-tracking.asp' },
  { match: /blue\s*dart/i, url: 'https://www.bluedart.com/tracking' },
  { match: /india\s*post|indiapost|speed\s*post/i, url: 'https://www.indiapost.gov.in/' },
  { match: /ecom/i, url: 'https://ecomexpress.in/' },
  { match: /xpressbees/i, url: 'https://www.xpressbees.com/' },
];

/** Official tracking-page URL for a courier name, or null when unknown. */
export function courierTrackingUrl(carrier: string | null | undefined): string | null {
  const name = String(carrier || '');
  for (const c of COURIER_TRACKING_URLS) if (c.match.test(name)) return c.url;
  return null;
}

export type LiveStatusEvent = { status: string; location: string | null; time: string | null };
export type LiveTrackingSuccess = {
  live: true;
  courier: string;
  tracking_number: string;
  current_status: string;
  status_location: string | null;
  status_time: string | null;
  expected_delivery_date: string | null;
  delivered: boolean;
  status_history: LiveStatusEvent[];
};
export type LiveTrackingFailure = { live: false; ok: false; detail: string };

/**
 * Parse a Delhivery /api/v1/packages/json/ response into the normalised
 * live-tracking shape. Returns { ok:false, detail } when Delhivery reports
 * the waybill as unknown or the payload has no usable shipment — the caller
 * must surface that as "unavailable", never invent a status.
 */
export function parseDelhiveryResponse(json: any, waybill: string): LiveTrackingSuccess | LiveTrackingFailure {
  if (!json || typeof json !== 'object') return { live: false, ok: false, detail: 'Delhivery returned an unreadable response.' };
  if (json.Success === false) {
    const msg = typeof json.Error === 'string' && json.Error.trim() ? json.Error.trim() : 'Waybill not found with Delhivery.';
    return { live: false, ok: false, detail: msg.slice(0, 120) };
  }
  const data = Array.isArray(json.ShipmentData) ? json.ShipmentData : [];
  if (!data.length || !data[0] || typeof data[0].Shipment !== 'object' || !data[0].Shipment) {
    return { live: false, ok: false, detail: 'Waybill not found with Delhivery.' };
  }
  const sh = data[0].Shipment;
  const st = (sh.Status && typeof sh.Status === 'object') ? sh.Status : {};
  const currentStatus = typeof st.Status === 'string' && st.Status.trim() ? st.Status.trim() : null;
  if (!currentStatus) return { live: false, ok: false, detail: 'Delhivery returned no status for this waybill.' };
  const scans = Array.isArray(sh.Scans) ? sh.Scans : [];
  const history: LiveStatusEvent[] = [];
  for (const s of scans) {
    const d = s && typeof s === 'object' ? s.ScanDetail : null;
    if (!d || typeof d.Scan !== 'string' || !d.Scan.trim()) continue;
    history.push({
      status: d.Scan.trim(),
      location: typeof d.ScannedLocation === 'string' && d.ScannedLocation.trim() ? d.ScannedLocation.trim() : null,
      time: typeof d.ScanDateTime === 'string' && d.ScanDateTime.trim() ? d.ScanDateTime.trim() : null,
    });
  }
  // Oldest first (chronological journey); scans usually arrive newest-first.
  history.sort((a, b) => {
    const ta = a.time ? Date.parse(a.time) : 0;
    const tb = b.time ? Date.parse(b.time) : 0;
    return ta - tb;
  });
  const delivered = st.StatusType === 'DL' || currentStatus.toLowerCase() === 'delivered';
  return {
    live: true,
    courier: 'Delhivery',
    tracking_number: typeof sh.AWB === 'string' && sh.AWB ? sh.AWB : waybill,
    current_status: currentStatus,
    status_location: typeof st.StatusLocation === 'string' && st.StatusLocation.trim() ? st.StatusLocation.trim() : null,
    status_time: typeof st.StatusDateTime === 'string' && st.StatusDateTime.trim() ? st.StatusDateTime.trim() : null,
    expected_delivery_date: typeof sh.ExpectedDeliveryDate === 'string' && sh.ExpectedDeliveryDate.trim() ? sh.ExpectedDeliveryDate.trim() : null,
    delivered,
    status_history: history,
  };
}
