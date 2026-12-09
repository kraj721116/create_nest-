
import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
// POST {product_id, status:'approved'|'rejected'} — admin-only product approval.
export async function POST(req: Request){
  try{ await requireRole('admin'); const { product_id, status } = await req.json();
    if(!['approved','rejected'].includes(status)) return NextResponse.json({error:'Invalid status'},{status:400});
    const admin = createAdminClient();
    const { error } = await admin.from('products').update({status}).eq('id',product_id);
    if(error) throw error; return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
