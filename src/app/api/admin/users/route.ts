import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const OWNER_EMAIL = 'kraj721116@gmail.com';

// GET /api/admin/users — admin-only. All users with role + suspension state.
export async function GET(){
  try{
    await requireRole('admin');
    const admin = createAdminClient();
    const { data, error } = await admin.from('profiles').select('id,email,full_name,role,is_suspended,created_at').order('created_at',{ascending:false});
    if(error) throw error;
    return NextResponse.json({ users: data||[] });
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}

// POST {user_id, is_suspended:boolean} — suspend / unsuspend a user.
// Never suspends the owner admin, and never changes anyone's role from here.
export async function POST(req: Request){
  try{
    await requireRole('admin');
    const { user_id, is_suspended } = await req.json();
    if(!user_id || typeof is_suspended !== 'boolean') return NextResponse.json({error:'user_id and is_suspended are required'},{status:400});
    const admin = createAdminClient();
    const { data: target, error: tErr } = await admin.from('profiles').select('id,email,role').eq('id',user_id).single();
    if(tErr || !target) return NextResponse.json({error:'User not found'},{status:404});
    if(target.email === OWNER_EMAIL) return NextResponse.json({error:'The owner admin cannot be suspended'},{status:400});
    const { error } = await admin.from('profiles').update({ is_suspended }).eq('id',user_id);
    if(error) throw error;
    return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Not authorized'},{status:403}); }
}
