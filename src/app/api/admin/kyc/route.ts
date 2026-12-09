import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { maskKycRecord } from '@/lib/kyc';

// NOTE: shops has no verification flag column (see 001_init.sql), so KYC approval is
// recorded on the seller_kyc row itself. The admin UI joins that status onto the
// Sellers tab to show a "Verified" badge — no shops schema change needed.

// GET /api/admin/kyc — admin-only. All KYC records, newest first, with shop name +
// seller email. Bank / PAN / Aadhaar values are masked in the response.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const { data, error } = await admin.from('seller_kyc').select('*, shops(name)').order('created_at',{ascending:false});
    if(error) throw error;
    const rows = data||[];
    const userIds = [...new Set(rows.map((r:any)=>r.user_id))];
    let emailById: Record<string,string> = {};
    if(userIds.length){
      const { data: profiles } = await admin.from('profiles').select('id,email').in('id',userIds);
      for(const p of (profiles||[])) emailById[p.id]=p.email;
    }
    return NextResponse.json({ kyc: rows.map((r:any)=>({ ...maskKycRecord(r), shop_name: r.shops?.name ?? null, email: emailById[r.user_id] ?? null })) });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// POST {kyc_id, action:'approved'|'rejected', admin_note?} — admin-only KYC decision.
// Rejection requires a short note (shown to the seller). Approval is the ONLY way a
// seller becomes Verified — there is no self-serve or automatic verification.
export async function POST(req: Request){
  try{
    await requireRole('admin');
    const { kyc_id, action, admin_note } = await req.json();
    if(!kyc_id) return NextResponse.json({error:'kyc_id required'},{status:400});
    if(!['approved','rejected'].includes(action)) return NextResponse.json({error:"action must be 'approved' or 'rejected'"},{status:400});
    if(action==='rejected' && !String(admin_note||'').trim()) return NextResponse.json({error:'A short reason is required to reject KYC'},{status:400});
    const admin = createAdminClient();
    const { error } = await admin.from('seller_kyc').update({ status: action, admin_note: String(admin_note||'').trim() || null }).eq('id',kyc_id);
    if(error) throw error;
    return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
