import { NextResponse } from 'next/server';
import { createServerSupabase } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// GET /api/notifications — the signed-in user's own notifications, newest
// first (limit 50), plus the unread count for the header bell.
// PATCH /api/notifications {id?} | {all:true} — mark one notification, or all
// of the caller's notifications, as read. Only the caller's own rows are
// ever touched (user_id is always forced to the caller).
export async function GET(){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const admin = createAdminClient();
    const { data: rows, error } = await admin.from('notifications').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(50);
    if(error) throw error;
    const list = rows||[];
    return NextResponse.json({ notifications: list, unread_count: list.filter((n:any)=>!n.is_read).length });
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not load notifications'},{status:500}); }
}

export async function PATCH(req: Request){
  try{
    const sb = createServerSupabase();
    const { data:{user} } = await sb.auth.getUser();
    if(!user) return NextResponse.json({error:'Sign in required'},{status:401});
    const body = await req.json().catch(()=>({}));
    const admin = createAdminClient();
    if(body.all === true){
      const { error } = await admin.from('notifications').update({ is_read: true }).eq('user_id',user.id).eq('is_read',false);
      if(error) throw error;
    }else if(typeof body.id === 'string' && body.id.trim()){
      const { error } = await admin.from('notifications').update({ is_read: true }).eq('id',body.id.trim()).eq('user_id',user.id);
      if(error) throw error;
    }else{
      return NextResponse.json({error:'Provide an id or {all:true}'},{status:400});
    }
    return NextResponse.json({ok:true});
  }catch(e:any){ return NextResponse.json({error:e.message||'Could not update notifications'},{status:500}); }
}
