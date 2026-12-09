import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
// POST /api/admin/shops {shop_id, is_approved:boolean} — admin-only shop approval/suspension.
// A shop whose is_approved is false is invisible to the public (see 002_rls.sql:
// "shops read approved"); approving it here is what makes a seller's listings public.
export async function POST(req: Request){
  try{
    await requireRole('admin');
    const { shop_id, is_approved } = await req.json();
    if(!shop_id || typeof is_approved!=='boolean') return NextResponse.json({error:'shop_id and is_approved are required'},{status:400});
    const admin = createAdminClient();
    const { error } = await admin.from('shops').update({is_approved}).eq('id',shop_id);
    if(error) throw error;
    return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
