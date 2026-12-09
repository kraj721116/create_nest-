import { NextResponse } from 'next/server';
import { createServerSupabase, getCurrentProfile } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { maskKycRecord, validateKyc } from '@/lib/kyc';

// GET /api/seller/kyc — the signed-in seller's own KYC record (masked), or null.
export async function GET(){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const { data, error } = await admin.from('seller_kyc').select('*').eq('user_id',user.id).maybeSingle();
    if(error) throw error;
    return NextResponse.json({kyc: maskKycRecord(data)});
  }catch(e:any){ return NextResponse.json({error:e.message||'Failed to load KYC'},{status:500}); }
}

// POST /api/seller/kyc — create/update the caller's KYC (upsert by user_id).
// Server-side validation only; status is ALWAYS forced to 'pending' (never client-chosen)
// and any old rejection note is cleared, so a re-submission goes back for admin review.
// Responses contain masked values only — full account / Aadhaar / PAN numbers never leave the server.
export async function POST(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const profile = await getCurrentProfile();
    if(!profile) return NextResponse.json({error:'Profile not found — finish signing up first'},{status:400});
    if(profile.is_suspended) return NextResponse.json({error:'Account suspended'},{status:403});

    const body = await req.json();
    const checked = validateKyc(body);
    if(!checked.ok) return NextResponse.json({error:checked.error},{status:400});

    const admin = createAdminClient();
    const { data: shop } = await admin.from('shops').select('id').eq('owner_id',user.id).maybeSingle();
    const { data, error } = await admin.from('seller_kyc').upsert({
      user_id: user.id, shop_id: shop?.id ?? null, ...checked.value,
      status: 'pending', admin_note: null,
    }, { onConflict:'user_id' }).select().single();
    if(error) throw error;
    return NextResponse.json({kyc: maskKycRecord(data)});
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not save KYC'},{status:500}); }
}
