import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { computePayoutSummaries } from '@/lib/payouts';

// GET /api/admin/payouts — admin-only. Per-shop payout report computed from real
// rows only (gross paid revenue − refunds − platform fee − already paid out =
// net payable, platform fee is the seller-borne commission stored per order)
// plus the full payout history, newest first.
// This route moves NO money — it only reports and records.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const shops = await computePayoutSummaries(admin);
    const { data: payouts, error } = await admin.from('payouts').select('*').order('created_at',{ascending:false});
    if(error) throw error;
    const shopName: Record<string,string> = {};
    for(const s of shops) shopName[s.shop_id]=s.shop_name;
    return NextResponse.json({ shops, payouts: (payouts||[]).map((p:any)=>({ ...p, shop_name: shopName[p.shop_id] ?? null })) });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// POST {shop_id, amount, period_start?, period_end?, reference?, admin_note?, status?}
// Records a payout only — it moves NO money. The admin pays the seller by
// bank/UPI first, then records it here with the transaction reference.
// amount must be > 0 and <= the shop's current net payable (recomputed
// server-side, so a stale form can never over-record). status defaults to
// 'paid' (paid_at = now) or 'pending' (paid_at = null).
export async function POST(req: Request){
  try{
    const me = await requireRole('admin');
    const { shop_id, amount, period_start, period_end, reference, admin_note, status } = await req.json();
    if(!shop_id) return NextResponse.json({error:'shop_id required'},{status:400});
    const amt = Number(amount);
    if(!Number.isFinite(amt) || amt <= 0) return NextResponse.json({error:'amount must be a number greater than 0'},{status:400});
    const st = status === undefined || status === null || status === '' ? 'paid' : status;
    if(!['pending','paid'].includes(st)) return NextResponse.json({error:"status must be 'pending' or 'paid'"},{status:400});
    let ps: string | null = null, pe: string | null = null;
    if(period_start){
      const d = new Date(period_start);
      if(Number.isNaN(d.getTime())) return NextResponse.json({error:'period_start is not a valid date'},{status:400});
      ps = period_start;
    }
    if(period_end){
      const d = new Date(period_end);
      if(Number.isNaN(d.getTime())) return NextResponse.json({error:'period_end is not a valid date'},{status:400});
      pe = period_end;
    }
    if(ps && pe && pe < ps) return NextResponse.json({error:'period_end must be on or after period_start'},{status:400});
    const admin = createAdminClient();
    const { data: shop } = await admin.from('shops').select('id,name').eq('id',shop_id).single();
    if(!shop) return NextResponse.json({error:'Shop not found'},{status:404});
    const summaries = await computePayoutSummaries(admin);
    const summary = summaries.find((s:any)=>s.shop_id===shop_id);
    const netPayable = summary ? summary.net_payable : 0;
    if(amt > netPayable) return NextResponse.json({error:`Amount ₹${amt} is more than this shop's net payable of ₹${netPayable}. Record only what is actually owed.`},{status:400});
    const { data, error } = await admin.from('payouts').insert({
      shop_id, amount: amt, period_start: ps, period_end: pe, status: st,
      reference: String(reference||'').trim() || null,
      admin_note: String(admin_note||'').trim() || null,
      paid_at: st==='paid' ? new Date().toISOString() : null,
      created_by: me.id,
    }).select().single();
    if(error) throw error;
    return NextResponse.json({ payout: data, shop_name: shop.name, net_payable: Math.round((netPayable - amt)*100)/100 });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
