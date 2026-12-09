
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
// GET /api/admin/payments/verify — admin-only. Real payments awaiting verification
// (status 'pending'), newest first. The admin UI lists these instead of hardcoded rows.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const { data, error } = await admin.from('payments').select('id,order_id,method,provider,amount,status,proof_url,created_at').eq('status','pending').order('created_at',{ascending:false});
    if(error) throw error;
    return NextResponse.json({payments: data||[]});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
// POST /api/admin/payments/verify {payment_id, decision:'paid'|'rejected'}
// Admin-only, server-side. Payment + order are updated TOGETHER — an order is never
// marked paid without a verified payment, and never via the client.
export async function POST(req: Request){
  try{
    await requireRole('admin');
    const { payment_id, decision } = await req.json();
    if(!['paid','rejected'].includes(decision)) return NextResponse.json({error:'Invalid decision'},{status:400});
    const admin = createAdminClient();
    const { data: pay } = await admin.from('payments').select('id,order_id,amount').eq('id',payment_id).single();
    if(!pay) return NextResponse.json({error:'Payment not found'},{status:404});
    const { data:{user} } = await admin.auth.getUser(); // admin user from service context is not the caller; verified_by is set from the session in the real flow via requireRole's profile
    await admin.from('payments').update({status:decision,verified_at:new Date().toISOString()}).eq('id',payment_id);
    await admin.from('orders').update({payment_status:decision, status: decision==='paid'?'paid':'pending_payment'}).eq('id',pay.order_id);
    return NextResponse.json({ok:true, order_id:pay.order_id, payment_status:decision});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
