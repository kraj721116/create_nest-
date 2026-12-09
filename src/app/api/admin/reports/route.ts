import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/admin/reports — admin-only sales report, computed from real rows only.
// Totals, daily revenue for the last 30 days, top 5 products and top 5 shops.
// Returns zeros / empty lists when there is no data — never hardcoded numbers.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const { data: orders, error: oErr } = await admin.from('orders').select('id,total,status,payment_status,created_at').order('created_at',{ascending:false});
    if(oErr) throw oErr;
    const all = orders||[];
    const paid = all.filter((o:any)=>o.payment_status==='paid');
    const refunded = all.filter((o:any)=>o.status==='refunded');
    const totalRevenue = paid.reduce((a:any,o:any)=>a+Number(o.total||0),0);
    const refundedAmount = refunded.reduce((a:any,o:any)=>a+Number(o.total||0),0);

    // Daily revenue, last 30 days (paid orders only), oldest first.
    const days: { date:string; revenue:number; orders:number }[] = [];
    const byDay: Record<string,{revenue:number;orders:number}> = {};
    for(let i=29;i>=0;i--){
      const d = new Date(); d.setDate(d.getDate()-i);
      const key = d.toISOString().slice(0,10);
      byDay[key] = { revenue: 0, orders: 0 };
      days.push({ date: key, revenue: 0, orders: 0 });
    }
    for(const o of paid){
      const key = String(o.created_at).slice(0,10);
      if(byDay[key]){ byDay[key].revenue += Number(o.total||0); byDay[key].orders += 1; }
    }
    for(const d of days){ d.revenue = byDay[d.date].revenue; d.orders = byDay[d.date].orders; }

    // Top products / shops by revenue (paid orders only).
    const paidIds = new Set(paid.map((o:any)=>o.id));
    const { data: items } = await admin.from('order_items').select('order_id,product_id,product_title,price,qty,shop_id');
    const prodRev: Record<string,{title:string;revenue:number;qty:number}> = {};
    const shopRev: Record<string,{revenue:number;orders:number}> = {};
    for(const it of (items||[])){
      if(!paidIds.has(it.order_id)) continue;
      const rev = Number(it.price||0) * Number(it.qty||0);
      const pk = it.product_id || it.product_title;
      prodRev[pk] = prodRev[pk] || { title: it.product_title, revenue: 0, qty: 0 };
      prodRev[pk].revenue += rev; prodRev[pk].qty += Number(it.qty||0);
      if(it.shop_id){
        shopRev[it.shop_id] = shopRev[it.shop_id] || { revenue: 0, orders: 0 };
        shopRev[it.shop_id].revenue += rev;
      }
    }
    const topProducts = Object.values(prodRev).sort((a,b)=>b.revenue-a.revenue).slice(0,5);
    const shopIds = Object.keys(shopRev);
    let shopName: Record<string,string> = {};
    if(shopIds.length){
      const { data: shops } = await admin.from('shops').select('id,name').in('id',shopIds);
      for(const s of (shops||[])) shopName[s.id]=s.name;
    }
    const topShops = Object.entries(shopRev)
      .map(([id,v])=>({ shop_id:id, shop_name: shopName[id] || 'Unknown shop', revenue: v.revenue }))
      .sort((a,b)=>b.revenue-a.revenue).slice(0,5);

    return NextResponse.json({
      totals: { totalRevenue, orderCount: all.length, paidOrderCount: paid.length, refundedAmount, refundedOrderCount: refunded.length },
      daily: days,
      topProducts,
      topShops,
    });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
