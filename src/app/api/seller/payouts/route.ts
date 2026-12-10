import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { computeShopPayout } from '@/lib/payouts';

// GET /api/seller/payouts — seller-only. The caller's own shop payout summary
// (gross, refunded, platform fee deducted, already paid, net payable) + their own
// payout history, newest first. No other shop's numbers are ever returned.
export async function GET(){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const { data: shop } = await admin.from('shops').select('id,name').eq('owner_id',user.id).single();
    if(!shop) return NextResponse.json({ shop: null, summary: null, payouts: [] });
    const summary = await computeShopPayout(admin, shop.id);
    const { data: payouts, error } = await admin.from('payouts').select('*').eq('shop_id',shop.id).order('created_at',{ascending:false});
    if(error) throw error;
    return NextResponse.json({ shop, summary, payouts: payouts||[] });
  }catch(e:any){ return NextResponse.json({error:e.message||'Failed to load payouts'},{status:500}); }
}
