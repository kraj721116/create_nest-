// Shared seller-payout math (server only) — used by /api/admin/payouts and
// /api/seller/payouts so both sides always agree on the same numbers.
//
// Net payable = gross paid revenue − refunded amount − already paid out,
// floored at 0. Platform fee is 0% — CreateNest charges sellers no platform
// fee, so the fee is always ₹0 and is shown as such.
//
// Gross revenue counts order_items of the shop on orders whose payment_status
// is 'paid' (same definition as the seller sales report). Refunds are recorded
// per order (full order amount); a multi-shop order's refund is split across
// its shops in proportion to each shop's item total on that order. Only
// refunds with status 'approved' or 'refunded' count — a merely 'requested'
// refund has not been agreed yet, and a 'rejected' one is never paid back.
export const PLATFORM_FEE_PERCENT = 0;

export type ShopPayoutSummary = {
  shop_id: string;
  shop_name: string;
  owner_id: string;
  owner_email: string | null;
  gross: number;
  refunded: number;
  platform_fee: number;
  platform_fee_percent: number;
  paid_out: number;
  pending_payouts: number;
  net_payable: number;
  paid_order_count: number;
  pending_order_count: number;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export async function computePayoutSummaries(admin: any): Promise<ShopPayoutSummary[]> {
  const { data: shops } = await admin.from('shops').select('id,name,owner_id').order('name');
  const shopList: any[] = shops || [];
  const ownerIds = [...new Set(shopList.map((s: any) => s.owner_id))];
  let emailById: Record<string, string> = {};
  if (ownerIds.length) {
    const { data: profiles } = await admin.from('profiles').select('id,email').in('id', ownerIds);
    for (const p of (profiles || [])) emailById[p.id] = p.email;
  }
  const { data: items } = await admin.from('order_items').select('order_id,shop_id,price,qty');
  const { data: orders } = await admin.from('orders').select('id,payment_status,status');
  const { data: refunds } = await admin.from('refunds').select('order_id,amount,status').in('status', ['approved', 'refunded']);
  const { data: payouts } = await admin.from('payouts').select('shop_id,amount,status');

  const orderById: Record<string, { payment_status: string; status: string }> = {};
  for (const o of (orders || [])) orderById[o.id] = { payment_status: o.payment_status, status: o.status };

  // Per-order item totals (all shops) and per-shop-per-order item totals.
  const orderItemTotal: Record<string, number> = {};
  const shopItemByOrder: Record<string, number> = {};
  for (const it of (items || [])) {
    const rev = Number(it.price || 0) * Number(it.qty || 0);
    orderItemTotal[it.order_id] = (orderItemTotal[it.order_id] || 0) + rev;
    const key = `${it.shop_id}:${it.order_id}`;
    shopItemByOrder[key] = (shopItemByOrder[key] || 0) + rev;
  }

  const gross: Record<string, number> = {};
  const paidOrders: Record<string, Set<string>> = {};
  const pendingOrders: Record<string, Set<string>> = {};
  for (const it of (items || [])) {
    const o = orderById[it.order_id];
    if (!o) continue;
    const rev = Number(it.price || 0) * Number(it.qty || 0);
    if (o.payment_status === 'paid') {
      gross[it.shop_id] = (gross[it.shop_id] || 0) + rev;
      (paidOrders[it.shop_id] = paidOrders[it.shop_id] || new Set()).add(it.order_id);
    } else if (o.payment_status === 'pending' && o.status !== 'cancelled' && o.status !== 'refunded') {
      (pendingOrders[it.shop_id] = pendingOrders[it.shop_id] || new Set()).add(it.order_id);
    }
  }

  // Refunds, split across the order's shops by item share.
  const refunded: Record<string, number> = {};
  for (const r of (refunds || [])) {
    const total = orderItemTotal[r.order_id] || 0;
    if (total <= 0) continue;
    const shopIds: string[] = [];
    for (const i of (items || [])) {
      if (i.order_id === r.order_id && !shopIds.includes(i.shop_id)) shopIds.push(i.shop_id);
    }
    for (const sid of shopIds) {
      const share = (shopItemByOrder[`${sid}:${r.order_id}`] || 0) / total;
      refunded[sid] = (refunded[sid] || 0) + Number(r.amount || 0) * share;
    }
  }

  const paidOut: Record<string, number> = {};
  const pendingPayouts: Record<string, number> = {};
  for (const p of (payouts || [])) {
    if (p.status === 'paid') paidOut[p.shop_id] = (paidOut[p.shop_id] || 0) + Number(p.amount || 0);
    else if (p.status === 'pending') pendingPayouts[p.shop_id] = (pendingPayouts[p.shop_id] || 0) + Number(p.amount || 0);
  }

  return shopList.map((s: any) => {
    const g = r2(gross[s.id] || 0);
    const ref = r2(refunded[s.id] || 0);
    const paid = r2(paidOut[s.id] || 0);
    const pend = r2(pendingPayouts[s.id] || 0);
    return {
      shop_id: s.id,
      shop_name: s.name,
      owner_id: s.owner_id,
      owner_email: emailById[s.owner_id] ?? null,
      gross: g,
      refunded: ref,
      platform_fee: 0,
      platform_fee_percent: PLATFORM_FEE_PERCENT,
      paid_out: paid,
      pending_payouts: pend,
      net_payable: Math.max(0, r2(g - ref - paid)),
      paid_order_count: paidOrders[s.id]?.size || 0,
      pending_order_count: pendingOrders[s.id]?.size || 0,
    };
  });
}

export async function computeShopPayout(admin: any, shopId: string): Promise<ShopPayoutSummary | null> {
  const { data: shop } = await admin.from('shops').select('id').eq('id', shopId).single();
  if (!shop) return null;
  const all = await computePayoutSummaries(admin);
  return all.find((s) => s.shop_id === shopId) ?? null;
}
