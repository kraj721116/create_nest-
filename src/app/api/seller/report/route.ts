import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/seller/report — seller-only sales report for the caller's own shop,
// computed from real rows only. Revenue = paid orders only (order_items of this
// shop). Returns zeros / empty lists when there is no data — never hardcoded.
export async function GET(){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const { data: shop } = await admin.from('shops').select('id').eq('owner_id',user.id).single();
    const empty = {
      totals: { revenue: 0, orderCount: 0, paidOrderCount: 0, unitsSold: 0 },
      daily: [] as { date:string; revenue:number; orders:number }[],
      monthly: [] as { month:string; revenue:number; orders:number }[],
      topProducts: [] as { title:string; revenue:number; qty:number }[],
    };
    if(!shop) return NextResponse.json(empty);
    const { data: items } = await admin.from('order_items').select('order_id,product_id,product_title,price,qty').eq('shop_id',shop.id);
    const allItems = items||[];
    if(!allItems.length) return NextResponse.json(empty);
    const orderIds = [...new Set(allItems.map((i:any)=>i.order_id))];
    const { data: orders } = await admin.from('orders').select('id,total,status,payment_status,created_at').in('id',orderIds);
    const paidIds = new Set((orders||[]).filter((o:any)=>o.payment_status==='paid').map((o:any)=>o.id));
    const orderDate: Record<string,string> = {};
    for(const o of (orders||[])) orderDate[o.id]=String(o.created_at).slice(0,10);
    const paidItems = allItems.filter((i:any)=>paidIds.has(i.order_id));
    const revenue = paidItems.reduce((a:any,i:any)=>a+Number(i.price||0)*Number(i.qty||0),0);
    const unitsSold = paidItems.reduce((a:any,i:any)=>a+Number(i.qty||0),0);
    const paidOrderCount = paidIds.size;

    // Daily revenue, last 30 days (paid orders only), oldest first.
    const days: { date:string; revenue:number; orders:number }[] = [];
    const byDay: Record<string,{revenue:number;orders:Set<string>}> = {};
    for(let i=29;i>=0;i--){
      const d = new Date(); d.setDate(d.getDate()-i);
      const key = d.toISOString().slice(0,10);
      byDay[key] = { revenue: 0, orders: new Set() };
      days.push({ date: key, revenue: 0, orders: 0 });
    }
    for(const it of paidItems){
      const key = orderDate[it.order_id];
      if(byDay[key]){ byDay[key].revenue += Number(it.price||0)*Number(it.qty||0); byDay[key].orders.add(it.order_id); }
    }
    for(const d of days){ d.revenue = byDay[d.date].revenue; d.orders = byDay[d.date].orders.size; }

    // Monthly totals, last 6 months (paid orders only), oldest first.
    const months: { month:string; revenue:number; orders:number }[] = [];
    const byMonth: Record<string,{revenue:number;orders:Set<string>}> = {};
    for(let i=5;i>=0;i--){
      const d = new Date(); d.setMonth(d.getMonth()-i);
      const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      byMonth[key] = { revenue: 0, orders: new Set() };
      months.push({ month: key, revenue: 0, orders: 0 });
    }
    for(const it of paidItems){
      const key = (orderDate[it.order_id]||'').slice(0,7);
      if(byMonth[key]){ byMonth[key].revenue += Number(it.price||0)*Number(it.qty||0); byMonth[key].orders.add(it.order_id); }
    }
    for(const m of months){ m.revenue = byMonth[m.month].revenue; m.orders = byMonth[m.month].orders.size; }

    // Top 5 products by revenue (paid orders only).
    const prodRev: Record<string,{title:string;revenue:number;qty:number}> = {};
    for(const it of paidItems){
      const pk = it.product_id || it.product_title;
      prodRev[pk] = prodRev[pk] || { title: it.product_title, revenue: 0, qty: 0 };
      prodRev[pk].revenue += Number(it.price||0)*Number(it.qty||0);
      prodRev[pk].qty += Number(it.qty||0);
    }
    const topProducts = Object.values(prodRev).sort((a,b)=>b.revenue-a.revenue).slice(0,5);

    return NextResponse.json({
      totals: { revenue, orderCount: paidOrderCount, paidOrderCount, unitsSold },
      daily: days,
      monthly: months,
      topProducts,
    });
  }catch(e:any){ return NextResponse.json({error:e.message||'Failed to load report'},{status:500}); }
}
